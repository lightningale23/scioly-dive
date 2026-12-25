import test from 'node:test';
import assert from 'node:assert/strict';
import {questionFor} from '../answer-bank.js';
import {today} from '../dive-storage.js';
import {isClosedList} from '../catalog-data/closed-lists.js';

// Calls api/judge.js the way Vercel would, with Gemini's HTTP API replaced by a stub.
async function call(handler, body, origin = 'https://lightningale23.github.io') {
  const headers = {}, res = {statusCode: 0, setHeader: (k, v) => { headers[k] = v; }, end: text => { res.body = text; }};
  await handler({method: 'POST', headers: {origin, 'x-forwarded-for': '203.0.113.9'}, body: JSON.stringify(body), url: '/api/judge'}, res);
  return {status: res.statusCode, headers, json: JSON.parse(res.body)};
}

test('the AI judge only rules on unlisted answers to current Dailies, once per answer', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url, options) => {
    const {answer} = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    asked.push(answer);
    const verdict = {'moment arn': {spelling: 'Moment arm', valid: true, tier: 'rare'}, 'qwerty': {spelling: 'quartz wedge', valid: true, tier: 'deep'},
      'bronchogenic cyst': {valid: true}, 'pumice stone': {valid: true, tier: 'rare'}, 'lever arm': {valid: true, tier: 'schooler'}}[answer] ?? {valid: false};
    return new Response(JSON.stringify({candidates: [{content: {parts: [{text: JSON.stringify(verdict)}]}}]}));
  };
  try {
    const {default: handler} = await import('../api/judge.js');
    const rounds = [0, 1, 2, 3, 4, 5, 6].map(round => questionFor(today(), round, undefined, 'Daily'));
    const question = rounds.find(q => isClosedList(q.prompt)) ?? rounds[0];
    const open = rounds.find(q => !isClosedList(q.prompt));
    const listed = open.bank.find(entry => entry.points === 85);

    const inList = await call(handler, {prompt: open.prompt, answer: listed.canonical});
    assert.deepEqual([inList.json.status, inList.json.points], ['valid', 85]);
    assert.equal(inList.headers['Access-Control-Allow-Origin'], 'https://lightningale23.github.io');

    const first = await call(handler, {prompt: open.prompt, answer: 'bronchogenic cyst'});
    const again = await call(handler, {prompt: open.prompt, answer: 'Bronchogenic Cyst'});
    assert.deepEqual([first.json.status, first.json.points, first.json.judged], ['valid', 85, true], 'Deep Cut unless the AI says rare');
    assert.deepEqual([again.json.status, again.json.points], ['valid', 85]);
    const rare = await call(handler, {prompt: open.prompt, answer: 'pumice stone'});
    assert.deepEqual([rare.json.status, rare.json.points], ['valid', 60]);
    const schooler = await call(handler, {prompt: open.prompt, answer: 'lever arm'});
    assert.deepEqual([schooler.json.status, schooler.json.points], ['valid', 30]);
    const rejected = await call(handler, {prompt: open.prompt, answer: 'pizza'});
    assert.equal(rejected.json.status, 'invalid');
    assert.deepEqual(asked, ['bronchogenic cyst', 'pumice stone', 'lever arm', 'pizza'], 'listed answers and repeat answers never reach the AI');

    // A misspelling the AI recognizes comes back as a suggestion, already judged, so confirming it is instant.
    const typo = await call(handler, {prompt: open.prompt, answer: 'moment arn'});
    assert.equal(typo.json.status, 'suggestion');
    const confirmed = await call(handler, {prompt: open.prompt, answer: typo.json.suggestion});
    assert.equal(confirmed.json.status, 'valid');
    // A distant respelling (an abbreviation spelled out) accepts the answer as typed.
    const expanded = await call(handler, {prompt: open.prompt, answer: 'qwerty'});
    assert.deepEqual([expanded.json.status, expanded.json.points], ['valid', 85]);
    assert.deepEqual(asked.slice(4), ['moment arn', 'qwerty'], 'the confirmed spelling never reaches the AI');

    // Every AI call is counted for the dev page.
    const {aiUsage} = await import('../judge.js');
    const usage = await aiUsage();
    assert.equal(usage.days[0].requests, asked.length);
    assert.equal(usage.days[0].judged, asked.length);
    assert(usage.minute.now + usage.minute.previous >= asked.length);

    // A closed list (fixed official answers) never reaches the AI. Checked on days that have one.
    if (isClosedList(question.prompt)) {
      const closed = await call(handler, {prompt: question.prompt, answer: 'moonstone'});
      assert.equal(closed.json.status, 'invalid');
      assert(!asked.includes('moonstone'), 'closed lists never reach the AI');
    }

    const stranger = await call(handler, {prompt: 'Name a country.', answer: 'France'});
    assert.equal(stranger.status, 400);
    const otherSite = await call(handler, {prompt: open.prompt, answer: listed.canonical}, 'https://example.com');
    assert.equal(otherSite.headers['Access-Control-Allow-Origin'], undefined);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GEMINI_API_KEY;
  }
});

test('the AI judge gets the rules scope of a scoped prompt, letter variants included', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  const {judgeAnswer} = await import('../judge.js');
  const {judgeScopes} = await import('../catalog-data/judge-scopes.js');
  const realFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push(JSON.parse(JSON.parse(options.body).contents[0].parts[0].text));
    return new Response(JSON.stringify({candidates: [{content: {parts: [{text: '{"valid": false}'}]}}]}));
  };
  try {
    const [prompt, scope] = Object.entries(judgeScopes)[0];
    await judgeAnswer(prompt + '\nInclude the letter E.', 'Hubble');
    await judgeAnswer('Name a noble gas.', 'neon');
    assert.equal(sent[0].scope, scope);
    assert.equal(sent[1].scope, undefined);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('by default only Flash-Lite models judge answers', async () => {
  const saved = {model: process.env.GEMINI_MODEL, fallback: process.env.GEMINI_FALLBACK_MODELS};
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_FALLBACK_MODELS;
  try {
    const {geminiModels} = await import('../judge.js');
    assert.ok(geminiModels().length > 1);
    for (const model of geminiModels()) assert.match(model, /flash-lite/);
  } finally {
    if (saved.model !== undefined) process.env.GEMINI_MODEL = saved.model;
    if (saved.fallback !== undefined) process.env.GEMINI_FALLBACK_MODELS = saved.fallback;
  }
});

test('a rate-limited model rests and the next model judges instead', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.GEMINI_MODEL = 'test-lite';
  process.env.GEMINI_FALLBACK_MODELS = 'test-other,gemma-test';
  const {judgeAnswer, aiUsage} = await import('../judge.js');
  const realFetch = globalThis.fetch;
  const called = [];
  const quota = id => new Response(JSON.stringify({error: {code: 429, message: 'Quota exceeded',
    details: [{'@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{quotaId: id}]},
      {'@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '30s'}]}}), {status: 429});
  globalThis.fetch = async (url, options) => {
    const model = decodeURIComponent(url.match(/models\/([^:]+):/)[1]);
    called.push(model);
    if (model === 'test-lite') return quota('GenerateRequestsPerDayPerProjectPerModel-FreeTier');
    if (model === 'test-other') return quota('GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
    // Gemma gets the instructions in its message and answers in plain text.
    assert.equal(JSON.parse(options.body).systemInstruction, undefined);
    return new Response(JSON.stringify({candidates: [{content: {parts: [{text: 'Verdict:\n```json\n{"valid": true, "tier": "rare"}\n```'}]}}]}));
  };
  try {
    assert.equal(await judgeAnswer('Name a noble gas.', 'neon'), '60');
    assert.deepEqual(called, ['test-lite', 'test-other', 'gemma-test']);
    // Both limited models now rest: the next answer goes straight to the one that works.
    assert.equal(await judgeAnswer('Name a noble gas.', 'argon'), '60');
    assert.deepEqual(called.slice(3), ['gemma-test']);
    const {models} = await aiUsage();
    assert.ok(models[0].rest.until - Date.now() > 60000, 'a daily limit rests the model until midnight Pacific');
    assert.ok(models[1].rest.until - Date.now() <= 30000, 'a per-minute limit rests it for the retry delay');
    assert.equal(models[2].judged, 2);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODELS;
  }
});
