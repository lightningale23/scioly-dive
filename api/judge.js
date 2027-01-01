// AI judging for the static Pages site. The browser calls this only when an answer isn't in the
// prompt's list. It accepts only prompts from the Dailies around today, enforces letter rules
// locally, caches every verdict (each answer is judged once per prompt, and every player gets the
// same ruling), limits calls per visitor and per day, and logs accepted answers for review.
// Buffer Party's rooms on Cloudflare (party-server/room.js) ask here too, with `party`, about Buffer Party's
// prompts; those share one daily limit instead (PARTY_JUDGE_LIMIT, default 120). With `known`, only a verdict
// already given counts.
// Environment: GEMINI_API_KEY (see judge.js), ALLOWED_ORIGINS (comma-separated; defaults to the
// GitHub Pages origin), JUDGE_DAILY_LIMIT (default 900 new judgments a day), JUDGE_VISITOR_LIMIT
// (default 60 a day), REVIEW_TOKEN (lets scripts/accepted-answers.mjs read the accepted log).
// Durable caching needs Upstash Redis (KV_REST_API_URL and _TOKEN from Vercel's integration, or
// UPSTASH_REDIS_REST_URL and _TOKEN); without it, the cache and
// limits live in memory and reset when the function restarts.
import {fitsLetterRule, matchAnswer} from '../matching.js';
import {questionFor} from '../answer-bank.js';
import {data, durable, hash, today} from '../dive-storage.js';
import {geminiModels, judgeAnswer, judgeConfigured, judgmentKey, ruling} from '../judge.js';
import {isClosedList} from '../catalog-data/closed-lists.js';
import {bankFor, promptPool} from '../party-room.js';

const origins = (process.env.ALLOWED_ORIGINS || 'https://lightningale23.github.io').split(',').map(origin => origin.trim());
const dailyLimit = Number(process.env.JUDGE_DAILY_LIMIT || 900);
const visitorLimit = Number(process.env.JUDGE_VISITOR_LIMIT || 60);
const partyLimit = Number(process.env.PARTY_JUDGE_LIMIT || 120);

function dailyQuestion(prompt) {
  for (const day of [today(), today() - 1, today() + 1]) for (let round = 0; round < 7; round++) {
    const question = questionFor(day, round, undefined, 'Daily');
    if (question.prompt === prompt) return question;
  }
  return null;
}
function partyQuestion(prompt) {
  const found = promptPool(today()).find(([, name]) => name === prompt);
  return found ? {prompt, bank: bankFor({event: found[0], prompt})} : null;
}
// Counts toward a limit; returns false once the limit is passed.
async function underLimit(key, limit) {
  const count = Number(await data('INCR', key));
  if (count === 1) await data('EXPIRE', key, 172800);
  return count <= limit;
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  const reply = (code, value) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(value));
  };
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  try {
    if (req.method === 'GET' && new URL(req.url, 'http://local').searchParams.has('health')) {
      // Says whether judging can run, without revealing any key. ?health=deep also makes one test call.
      const health = {configured: judgeConfigured(), provider: process.env.GEMINI_API_KEY ? 'gemini' : judgeConfigured() ? 'azure' : null,
        model: process.env.GEMINI_API_KEY ? geminiModels()[0] : undefined, models: process.env.GEMINI_API_KEY ? geminiModels() : undefined, durableStorage: durable,
        storageVariables: Object.keys(process.env).filter(name => /^(KV_|UPSTASH_|REDIS_)/.test(name)).sort(), reviewTokenSet: Boolean(process.env.REVIEW_TOKEN)};
      if (new URL(req.url, 'http://local').searchParams.get('health') === 'deep' && health.configured) {
        try { health.testJudgment = await judgeAnswer('Name a noble gas.', 'neon'); } catch (error) { health.error = String(error.message).slice(0, 200); }
      }
      if (new URL(req.url, 'http://local').searchParams.get('health') === 'models' && process.env.GEMINI_API_KEY) {
        const list = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {headers: {'x-goog-api-key': process.env.GEMINI_API_KEY}});
        health.models = ((await list.json()).models ?? []).filter(model => model.supportedGenerationMethods?.includes('generateContent')).map(model => model.name.replace('models/', ''));
      }
      return reply(200, health);
    }
    if (req.method === 'GET') {
      // Accepted-answer log for review: GET /api/judge?day=20784 with Authorization: Bearer REVIEW_TOKEN.
      const token = process.env.REVIEW_TOKEN;
      if (!token || req.headers.authorization !== 'Bearer ' + token) return reply(403, {error: 'Review token required'});
      const day = Number(new URL(req.url, 'http://local').searchParams.get('day') ?? today());
      const entries = await data('ZRANGE', 'accepted:' + day, 0, -1);
      return reply(200, {day, accepted: (entries ?? []).map(entry => JSON.parse(entry))});
    }
    if (req.method !== 'POST') return reply(405, {error: 'Method unavailable'});
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    const {prompt, answer} = body ?? {};
    if (typeof prompt !== 'string' || typeof answer !== 'string' || !answer.trim() || answer.length > 80) return reply(400, {error: 'Invalid request'});
    const party = body.party === true, question = party ? partyQuestion(prompt) : dailyQuestion(prompt);
    if (!question) return reply(400, {error: 'Not a current prompt'});
    const {match} = matchAnswer(question.bank, answer, prompt);
    if (match) return reply(200, {status: 'valid', points: match.points, canonical: match.canonical});
    if (!fitsLetterRule(prompt, answer) || isClosedList(prompt)) return reply(200, {status: 'invalid'});
    if (!judgeConfigured()) return reply(200, {status: 'unverified'});

    const key = judgmentKey(hash, prompt, answer);
    let verdict = await data('GET', key), fresh = false;
    if (verdict == null) {
      if (body.known === true) return reply(200, {status: 'unverified'});
      const visitor = hash(String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown');
      if (party ? !await underLimit('party-judge:' + today(), partyLimit)
        : !await underLimit('judge-day:' + today(), dailyLimit) || !await underLimit('judge-visitor:' + today() + ':' + visitor, visitorLimit))
        return reply(200, {status: 'unverified'});
      const judged = await judgeAnswer(prompt, answer);
      await data('SET', key, judged, 'NX');
      verdict = await data('GET', key) ?? judged;
      fresh = true;
    }
    const {points, suggestion, listed} = ruling(verdict, {bank: question.bank, prompt, answer});
    const log = (text, value) => data('ZADD', 'accepted:' + today(), 'NX', Date.now(), JSON.stringify({prompt, answer: text, points: value}));
    if (suggestion) {
      // The AI took it for a misspelling: suggest the fix, already judged, so confirming it is instant.
      if (!listed && await data('SET', judgmentKey(hash, prompt, suggestion), String(points), 'NX')) await log(suggestion, points);
      return reply(200, {status: 'suggestion', suggestion});
    }
    if (fresh && points) await log(answer.trim(), points);
    return reply(200, points ? {status: 'valid', points, judged: true} : {status: 'invalid'});
  } catch (error) {
    console.error('AI judge failed:', error.message);
    // A short reason (no secrets) shows in the browser's network panel, which helps diagnose outages.
    return reply(200, {status: 'unverified', reason: String(error.message).slice(0, 120)});
  }
}
