import { bans, liftBan } from '../party-bans.js';
import {matchAnswer} from '../matching.js';
import { partyUsage } from '../party-budget.js';
import { normalize, questionFor } from '../answer-bank.js';
import { packs } from '../prompts.js';
import { modeAllowed, partyHost } from '../features.js';
import { account, data, durable, equal, hash, passwordHash, salt, shareSecret, sign, today, verify } from '../dive-storage.js';
import { aiUsage, judgeAnswer, judgmentKey, ruling } from '../judge.js';
import { isClosedList } from '../catalog-data/closed-lists.js';
import { DAY_MS } from '../daily-clock.js';
import { standing } from '../score-curve.js';
import { abnormal, forgetRemoved, removedScores, setAside } from '../abnormal-scores.js';
import { readFile } from 'node:fs/promises';
import { randomBytes, scrypt } from 'node:crypto';

// The /dev page's password. This repository is public, so neither the password nor anything that
// opens the page is stored here: only the SHA-256 of a slow scrypt key derived from the password.
// Signing in derives that key and checks its hash; the key then becomes the HttpOnly dive_dev cookie,
// and the tools' code (dev-tools.js) is sent only to a request carrying it. Set DEV_KEY_HASH (and
// DEV_SALT) in Vercel's environment variables to change the password without a commit.
const DEV_SALT = process.env.DEV_SALT || '5534ea98199fdf7075341ff92e44eec2';
const DEV_KEY_HASH = process.env.DEV_KEY_HASH || 'f6dcb85152269240b11aef8e6c2c80692958492fd334a3a40b7db913e45aefec';
const devKey = password => new Promise((resolve, reject) => scrypt(password, DEV_SALT, 32,
  { N: 1 << 16, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }, (error, key) => error ? reject(error) : resolve(key.toString('hex'))));
const devAllowed = req => {
  const key = /(?:^|;\s*)dive_dev=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  return Boolean(key) && equal(hash(key), DEV_KEY_HASH);
};
// The reset code the owner gives players so they can play today's Daily again (the small form at the
// bottom of the results page). Each Daily gets its own random code, made the first time it is asked
// for and kept in storage for a few days; the owner reads it on the /dev page (action dev-reset-code).
// Codes are compared after uppercasing and dropping everything but letters and digits.
export const resetCodeKey = code => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function resetCode(day) {
  const key = 'resetcode:day:' + day;
  const fresh = Array.from(randomBytes(6), byte => CODE_LETTERS[byte % CODE_LETTERS.length]).join('');
  await data('SET', key, fresh, 'NX', 'EX', 4 * 86400);
  return await data('GET', key) ?? fresh;
}
let devSource;
const loadDevSource = async () => devSource ??= await readFile(new URL('../dev-tools.js', import.meta.url), 'utf8')
  .catch(() => readFile(process.cwd() + '/dev-tools.js', 'utf8'));

async function validate(body) {
  const { seed, round, mode, answer, first, dive } = body;
  if (!Number.isInteger(seed) || seed < 0 || seed > 100000 ||
      !Number.isInteger(round) || round < 0 || round > 6 ||
      typeof dive !== 'string' || !/^[\da-f-]{36}$/.test(dive) ||
      typeof answer !== 'string' || answer.length > 100 ||
      !['Daily', 'Archive', 'Unlimited', ...packs.map(pack => pack[0])].includes(mode) || !modeAllowed(mode) ||
      (mode === 'Daily' && (seed !== today() || first != null)) ||
      (first != null && (!Number.isInteger(first) || first < 0 || first > 6))) return null;

  const { prompt, bank } = questionFor(seed, round, first, mode);
  if (body.prompt!==undefined && body.prompt!==prompt) return {status:'catalog_changed'};
  const normalized = normalize(answer);
  const {match,suggestion}=matchAnswer(bank,answer,prompt);
  if(suggestion)return {status:'suggestion',suggestion};
  let points = match?.points ?? 0;
  let status = answer ? 'invalid' : 'skipped';
  if (match) status = 'valid';
  else if (normalized && !/^\d+$/.test(bank[0].canonical) && !isClosedList(prompt)) {
    const key = judgmentKey(hash, prompt, answer);
    try {
      let verdict = await data('GET', key);
      if (verdict == null) {
        const judged = await judgeAnswer(prompt, answer);
        if (judged != null) {
          await data('SET', key, judged, 'NX');
          verdict = await data('GET', key) ?? judged;
        }
      }
      if (verdict == null) status = 'unverified';
      else {
        const ruled = ruling(verdict, { bank, prompt, answer });
        if (ruled.suggestion) {
          // The AI took it for a misspelling: suggest the fix, already judged, so confirming it is instant.
          if (!ruled.listed) await data('SET', judgmentKey(hash, prompt, ruled.suggestion), String(ruled.points), 'NX');
          return { status: 'suggestion', suggestion: ruled.suggestion };
        }
        status = ruled.points ? 'valid' : 'invalid';
        points = ruled.points;
      }
    } catch {
      status = 'unverified';
    }
  }
  if (mode !== 'Daily' && normalized) {
    await data('SET', 'practice:' + hash(JSON.stringify([prompt, normalized])),
      JSON.stringify({ prompt, answer: normalized, status, points })).catch(() => {});
  }
  if(answer && status!=='valid')return {status};
  return {
    // An answer the AI judge accepted has no list entry: name it as typed and flag it AI-checked.
    points, status, canonical: match?.canonical ?? (answer ? answer.trim() : undefined), judged: !match && status === 'valid' || undefined, fact: match?.points === 100 ? match.fact : undefined,
    bank,
    examples: bank.filter(entry => entry !== match).slice(0, 3).map(entry => entry.canonical),
    receipt: sign({ type: 'round', seed, round, mode, points, dive }),
  };
}

// Everyone's scores for a Daily, as anonymous counts by points ({"275": 3}), for the results curve.
async function scoreSpread(seed) {
  const rows = await data('ZRANGE', 'scores:' + seed, 0, -1, 'WITHSCORES') ?? [];
  const spread = {};
  for (let i = 1; i < rows.length; i += 2) {
    const points = Number(rows[i]) / 10;
    spread[points] = (spread[points] ?? 0) + 1;
  }
  return spread;
}
// Reopened results ask again each time, so each instance reuses an answer for 15 seconds.
const spreads = new Map();
async function recentSpread(seed) {
  const kept = spreads.get(seed);
  if (kept?.until > Date.now()) return kept.spread;
  const spread = await scoreSpread(seed);
  if (spreads.size > 50) spreads.clear();
  spreads.set(seed, { spread, until: Date.now() + 15000 });
  return spread;
}

// Each diver's score for a Daily is stored under an anonymous ID made from their account or dive.
const scoreId = (seed, id) => hash(sign({ type: 'score', seed, id }));

// A reset takes the player's finished game out of the day's scores and out of their synced dives, so
// the replay counts instead. The dive ID is random and known only to the browser that played it.
async function removeGame(seed, { dive, score }, user) {
  await shareSecret();
  const key = 'scores:' + seed;
  const ids = [user, typeof dive === 'string' && /^[\da-f-]{36}$/.test(dive) && dive].filter(Boolean).map(id => scoreId(seed, id));
  let removed = ids.length ? await data('ZREM', key, ...ids) : 0;
  if (ids.length) await forgetRemoved(seed, ids);
  // Games finished before 2026-12-26's update didn't save their dive ID. On that one Daily, take out one
  // equal score instead (the curve is anonymous, so equal scores are interchangeable).
  if (!dive && !removed && seed === LEGACY_RESET_DAY && Number.isInteger(score)) {
    const rows = await data('ZRANGE', key, 0, -1, 'WITHSCORES') ?? [];
    const at = rows.findIndex((value, i) => i % 2 === 1 && Number(value) === score);
    if (at > 0) removed = await data('ZREM', key, rows[at - 1]);
  }
  if (user) {
    const date = new Date(seed * DAY_MS).toISOString().slice(0, 10);
    const old = (await data('ZRANGE', 'history:' + user, 0, -1) ?? []).filter(entry => {
      const record = JSON.parse(entry.slice(entry.indexOf(':') + 1));
      return record.mode === 'Daily' && record.date === date;
    });
    if (old.length) await data('ZREM', 'history:' + user, ...old);
  }
  spreads.delete(seed);
}
const LEGACY_RESET_DAY = 20814;

async function complete(body, user) {
  if (!Array.isArray(body.receipts) || body.receipts.length !== 7) return null;
  const rounds = body.receipts.map(verify);
  const first = rounds[0];
  if (!first || !rounds.every((item, index) => item?.type === 'round' && item.round === index &&
      item.seed === first.seed && item.mode === first.mode && item.dive === first.dive)) return null;
  const score = rounds.reduce((sum, item) => sum + item.points * 10, 0);
  const { mode, dive, seed } = first;
  const date = new Date((mode === 'Daily' ? seed : today()) * DAY_MS).toISOString().slice(0, 10);
  if (user) {
    const record = JSON.stringify({ score, date, mode });
    await data('ZADD', 'history:' + user, 'NX', Date.now(), dive + ':' + record);
    if (packs.some(pack => pack[0] === mode)) await data('SET', 'pack:' + user + ':' + mode, '1');
  }
  if (mode !== 'Daily') return { score };
  const key = 'scores:' + seed;
  const anonymousId = scoreId(seed, user || dive);
  // An abnormal score never joins the curve; the player still sees their own result against it.
  if (abnormal(score / 10, rounds.map(item => item.points))) await setAside(seed, anonymousId, score);
  else await data('ZADD', key, 'NX', score, anonymousId);
  const recordedScore = Number(await data('ZSCORE', key, anonymousId) ?? score);
  const spread = await scoreSpread(seed);
  return { score, ...standing(spread, recordedScore / 10), spread, global: durable };
}

async function profile(user) {
  if (!user) return { signedIn: false, available: durable && Boolean(process.env.DIVE_SECRET) };
  const history = await data('ZREVRANGE', 'history:' + user, 0, 24);
  const unlocked = await Promise.all(packs.map(async ([title]) => await data('GET', 'pack:' + user + ':' + title) ? title : null));
  return { signedIn: true, history: history.map(entry => JSON.parse(entry.slice(entry.indexOf(':') + 1))), packs: unlocked.filter(Boolean) };
}

export default async function handler(req, res) {
  const reply = (code, value) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(value));
  };
  try {
    if (req.headers.cookie?.includes('dive_account=')) await shareSecret();
    const user = account(req);
    if (req.method === 'GET') return reply(200, await profile(user));
    if (req.method !== 'POST') return reply(405, { error: 'Method unavailable' });
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return reply(415, { error: 'JSON required' });
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    if (!body || typeof body !== 'object') return reply(400, { error: 'Invalid request' });
    if (body.action === 'spread') {
      if (!Number.isInteger(body.day) || body.day < 0 || body.day > today()) return reply(400, { error: 'Unknown day.' });
      return reply(200, { spread: await recentSpread(body.day), global: durable });
    }
    if (body.action === 'validate' || body.action === 'complete') {
      await shareSecret();
      const result = await (body.action === 'validate' ? validate(body) : complete(body, user));
      return reply(result ? 200 : 400, result ?? { error: 'Invalid dive request' });
    }
    const secure = process.env.VERCEL ? '; Secure' : '';
    if (body.action === 'dev-tools') {
      if (!devAllowed(req)) return reply(401, { error: 'Password required.' });
      return reply(200, { source: await loadDevSource() });
    }
    if (body.action === 'dev-ai') {
      if (!devAllowed(req)) return reply(401, { error: 'Password required.' });
      return reply(200, await aiUsage());
    }
    if (body.action === 'dev-reset-code') {
      if (!devAllowed(req)) return reply(401, { error: 'Password required.' });
      const day = today();
      return reply(200, { day, today: await resetCode(day), tomorrow: await resetCode(day + 1), durable });
    }
    if (body.action === 'dev-removed') {
      if (!devAllowed(req)) return reply(401, { error: 'Password required.' });
      return reply(200, { removed: await removedScores() });
    }
    if (body.action === 'dev-bans') {
      if (!devAllowed(req)) return reply(401, { error: 'Password required.' });
      // Buffer Party's Cloudflare server keeps its own bans and takes the same key (party-server/worker.js).
      const key = /dive_dev=([a-f0-9]{64})/.exec(req.headers.cookie)[1];
      const there = await fetch(partyHost + '/bans', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: JSON.stringify({ lift: body.lift }), signal: AbortSignal.timeout(4000) })
        .then(response => response.ok ? response.json() : null).catch(() => null);
      if (typeof body.lift === 'string') await liftBan(body.lift);
      return reply(200, { bans: [...there?.bans ?? [], ...await bans()].sort((a, b) => b.at - a.at), used: await partyUsage(), cloudflare: Boolean(there) });
    }
    if (body.action === 'dev-logout') {
      res.setHeader('Set-Cookie', 'dive_dev=; Max-Age=0; Path=/api; HttpOnly; SameSite=Strict' + secure);
      return reply(200, { ok: true });
    }
    if (body.action === 'reset-code') {
      if (typeof body.code !== 'string' || !body.code.trim() || body.code.length > 64) return reply(400, { error: 'Enter a code.' });
      // At most 10 tries per address every 10 minutes.
      const address = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      const tries = await data('INCR', 'resettries:' + hash(address)).catch(() => 1);
      if (tries === 1) await data('EXPIRE', 'resettries:' + hash(address), 600).catch(() => {});
      if (tries > 10) return reply(429, { error: 'Too many tries. Wait 10 minutes.' });
      const day = today();
      if (!equal(hash(resetCodeKey(body.code)), hash(await resetCode(day)))) return reply(401, { error: 'That code doesn’t work.' });
      await removeGame(day, body, user);
      return reply(200, { ok: true, day });
    }
    if (body.action === 'dev-login') {
      if (typeof body.password !== 'string' || !body.password || body.password.length > 128) return reply(400, { error: 'Enter the password.' });
      // At most 10 tries per address every 10 minutes.
      const address = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
      const tries = await data('INCR', 'devlogin:' + hash(address)).catch(() => 1);
      if (tries === 1) await data('EXPIRE', 'devlogin:' + hash(address), 600).catch(() => {});
      if (tries > 10) return reply(429, { error: 'Too many tries. Wait 10 minutes.' });
      const key = await devKey(body.password);
      if (!equal(hash(key), DEV_KEY_HASH)) return reply(401, { error: 'Wrong password.' });
      res.setHeader('Set-Cookie', 'dive_dev=' + key + '; Max-Age=2592000; Path=/api; HttpOnly; SameSite=Strict' + secure);
      return reply(200, { ok: true });
    }
    const cookie = 'dive_account=';
    const flags = '; Path=/; HttpOnly; SameSite=Strict' + secure;
    if (body.action === 'signout') {
      res.setHeader('Set-Cookie', cookie + '; Max-Age=0' + flags);
      return reply(200, await profile(null));
    }
    if (!durable || !process.env.DIVE_SECRET) return reply(503, { error: 'Accounts are unavailable on this server.' });
    const { username, password } = body;
    if (!['register', 'signin'].includes(body.action) || typeof username !== 'string' || !/^[a-z0-9_]{3,32}$/i.test(username) ||
        typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return reply(400, { error: 'Use a 3–32 character username and a password of at least 12 characters.' });
    }
    const id = hash(username.toLowerCase());
    const key = 'account:' + id;
    if (body.action === 'register') {
      const uniqueSalt = salt();
      const stored = await data('SET', key, JSON.stringify({ salt: uniqueSalt, digest: passwordHash(password, uniqueSalt) }), 'NX');
      if (!stored) return reply(409, { error: 'That username is unavailable.' });
    } else {
      const stored = JSON.parse(await data('GET', key) ?? 'null');
      const digest = passwordHash(password, stored?.salt ?? id);
      if (!equal(stored?.digest, digest)) return reply(401, { error: 'Username or password is incorrect.' });
    }
    const expires = Date.now() + 30 * 86400000;
    res.setHeader('Set-Cookie', cookie + sign({ type: 'account', id, expires }) + '; Max-Age=2592000' + flags);
    return reply(200, await profile(id));
  } catch {
    return reply(503, { error: 'Dive service temporarily unavailable.' });
  }
}
