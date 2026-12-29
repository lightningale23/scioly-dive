import { createHash, createHmac, randomBytes, timingSafeEqual, scryptSync } from 'node:crypto';
import { dailyDay } from './daily-clock.js';

// Signs round receipts. Every server instance must share it, or a dive whose rounds were judged by two
// instances can't be recorded. Without DIVE_SECRET, shareSecret() keeps one in durable storage instead.
let secret = process.env.DIVE_SECRET || randomBytes(32);
let secretShared = Boolean(process.env.DIVE_SECRET);
export async function shareSecret() {
  if (secretShared || !durable) return;
  try {
    await data('SET', 'signing-secret', randomBytes(32).toString('hex'), 'NX');
    const stored = await data('GET', 'signing-secret');
    if (stored) { secret = stored; secretShared = true; }
  } catch { /* Storage is down: sign with this instance's own key and try again on the next request. */ }
}
// The current Daily's day number; it changes at midnight Pacific time (daily-clock.js).
export const today = () => dailyDay();
export const hash = value => createHash('sha256').update(value).digest('hex');
export const passwordHash = (password, salt) => scryptSync(password, salt, 64).toString('hex');
export const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const salt = () => randomBytes(16).toString('hex');
export function sign(value) {
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
  return payload + '.' + createHmac('sha256', secret).update(payload).digest('hex');
}
export function verify(token) {
  if (typeof token !== 'string' || !/^[\w-]+\.[a-f0-9]{64}$/.test(token)) return null;
  const [payload, signature] = token.split('.');
  if (!equal(signature, createHmac('sha256', secret).update(payload).digest('hex'))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
export function account(req) {
  const token = /(?:^|;\s*)dive_account=([^;]+)/.exec(req.headers.cookie || '')?.[1];
  const session = verify(token);
  return session?.type === 'account' && session.expires > Date.now() ? session.id : null;
}

// Upstash Redis over REST. Vercel's Upstash integration names the variables KV_REST_API_URL and
// KV_REST_API_TOKEN; a database created on Upstash directly uses UPSTASH_REDIS_REST_URL and _TOKEN.
const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const durable = Boolean(redisUrl && redisToken);
const memory = new Map(), expiry = new Map();
const PREFIX = 'scioly:v1:';
export async function data(command, key, ...args) {
  key = PREFIX + key;
  // MGET is the one command here that takes more keys.
  if (command === 'MGET') args = args.map(name => PREFIX + name);
  if (durable) {
    const response = await fetch(redisUrl, {
      method: 'POST', headers: { Authorization: 'Bearer ' + redisToken, 'Content-Type': 'application/json' },
      body: JSON.stringify([command, key, ...args]), signal: AbortSignal.timeout(3000),
    });
    const result = await response.json();
    if (!response.ok || result.error) throw new Error('Storage request failed');
    return result.result;
  }
  if (expiry.get(key) <= Date.now()) { memory.delete(key); expiry.delete(key); }
  if (command === 'GET') return memory.get(key) ?? null;
  if (command === 'MGET') return Promise.all([key, ...args].map(name => data('GET', name.slice(PREFIX.length))));
  if (command === 'SET') {
    if (args.includes('NX') && memory.has(key)) return null;
    if (memory.size < 10000 || memory.has(key)) memory.set(key, args[0]);
    const seconds = args.indexOf('EX') > 0 ? Number(args[args.indexOf('EX') + 1]) : 0;
    if (seconds) expiry.set(key, Date.now() + seconds * 1000); else expiry.delete(key);
    return 'OK';
  }
  if (command === 'ZADD') {
    if (!memory.has(key)) memory.set(key, new Map());
    const scores = memory.get(key);
    if (scores.has(args[2])) return 0;
    scores.set(args[2], args[1]);
    return 1;
  }
  if (command === 'ZREM') return args.filter(member => memory.get(key)?.delete(member)).length;
  if (command === 'ZSCORE') return memory.get(key)?.get(args[0]) ?? null;
  if (command === 'INCRBY') { const next = Number(memory.get(key) ?? 0) + Number(args[0]); memory.set(key, String(next)); return next; }
  if (command === 'HINCRBY') {
    if (!memory.has(key)) memory.set(key, {});
    const fields = memory.get(key);
    return fields[args[0]] = Number(fields[args[0]] ?? 0) + Number(args[1]);
  }
  if (command === 'HSET') { if (!memory.has(key)) memory.set(key, {}); memory.get(key)[args[0]] = args[1]; return 1; }
  if (command === 'HGET') return memory.get(key)?.[args[0]] ?? null;
  if (command === 'HDEL') return args.filter(field => memory.get(key)?.[field] !== undefined && delete memory.get(key)[field]).length;
  if (command === 'HGETALL') return Object.entries(memory.get(key) ?? {}).flat().map(String);
  if (command === 'INCR') { const next = Number(memory.get(key) ?? 0) + 1; memory.set(key, String(next)); return next; }
  if (command === 'EXPIRE') return memory.has(key) ? 1 : 0;
  if (command === 'ZRANGE') return [...(memory.get(key)?.entries() ?? [])].sort((a, b) => a[1] - b[1])
    .flatMap(([member, score]) => args.includes('WITHSCORES') ? [member, String(score)] : [member]);
  throw new Error('Unsupported storage command');
}

// Saves an object whose number `version` guards it: only if the stored one still has the version this change
// was made from (0 when nothing is stored yet). One storage command, so simultaneous changes can't be lost.
// The value starts with {"version":N, so the script can compare it without parsing the rest.
const SWAP = `local kept = redis.call('GET', KEYS[1])
local version = kept and string.match(kept, '^{"version":(%d+)') or '0'
if version ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return 1`;
export async function swap(key, before, value, seconds) {
  const text = JSON.stringify({ version: value.version, ...value });
  if (!durable) {
    // Checked and saved without waiting in between, so nothing else can run between the two.
    const full = 'scioly:v1:' + key;
    if (expiry.get(full) <= Date.now()) { memory.delete(full); expiry.delete(full); }
    const kept = memory.get(full);
    if ((kept ? JSON.parse(kept).version : 0) !== before) return false;
    memory.set(full, text);
    expiry.set(full, Date.now() + seconds * 1000);
    return true;
  }
  const response = await fetch(redisUrl, {
    method: 'POST', headers: { Authorization: 'Bearer ' + redisToken, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', SWAP, 1, 'scioly:v1:' + key, String(before), text, seconds]), signal: AbortSignal.timeout(3000),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error('Storage request failed');
  return Number(result.result) === 1;
}
