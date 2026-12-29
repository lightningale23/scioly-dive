// Buffer Party's slur ban (server only; the owner's request, 2026-12-29): a slur in a sent chat message, a
// submitted answer or a name bans that network from Buffer Party for a day. One match can block a whole
// school's Wi-Fi, so this list holds only words with no innocent meaning. Everything else, swearing and
// words that are also science or everyday terms included, is only masked by party-words.js.
import {data, hash} from './dive-storage.js';

export const BAN_FOR = 86400000;
const KEY = 'party-bans';
// Left out on purpose, since each also means something harmless: dyke, chink, retard, tranny, coon, spic, fag,
// kaffir (lime), the singular of the third pattern (a Spanish nickname).
const ALWAYS = [/(?<!s)n+i+g{2,}(?:e+r+|a+(?!r))/, /\bf+a+g{2,}[oi]+t+[sz]*\b/, /\bwetbacks?\b/, /\b(?:rag|towel)[ -]?heads?\b/, /\bporch monkeys?\b/, /\bjigg?aboos?\b/];
// Some people are really called these.
const NOT_IN_NAMES = [/\bkikes\b/, /(?<!\bhan[ -]?)\bgooks?\b(?!-)/, /\bbeaners?\b/, /\bching[ -]?chong\b/];
const LOOKALIKES = {1: 'i', '!': 'i', '|': 'i', 3: 'e', 4: 'a', '@': 'a', 0: 'o', 5: 's', $: 's', 9: 'g'};
export function hasSlur(text, isName = false) {
  if (typeof text !== 'string') return false;
  const plain = text.slice(0, 400).normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().replace(/[1!|34@05$9]/g, sign => LOOKALIKES[sign])
    // Letters spelled out one at a time count as the word.
    .replace(/(?<![a-z])[a-z](?:[\s._*-]+[a-z](?![a-z])){3,}/g, run => run.replace(/[^a-z]/g, ''));
  return [...ALWAYS, ...isName ? [] : NOT_IN_NAMES].some(word => word.test(plain));
}

// A visitor's network, as a hash: their IPv4 address, or the /64 a home or phone gets under IPv6.
export function networkOf(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (!ip) return null;
  if (!ip.includes(':')) return hash('network:' + ip).slice(0, 24);
  const [head, tail] = ip.split('::').map(part => part ? part.split(':') : []);
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return hash('network:' + groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')).slice(0, 24);
}
// What was said is kept with the ban, for the owner to judge mistakes by on /dev.
export async function banNetwork(network, {where, text, name}) {
  if (!network) return;
  await data('HSET', KEY, network, JSON.stringify({at: Date.now(), where, text: String(text).slice(0, 200), name: String(name ?? '').slice(0, 60)}));
  await data('EXPIRE', KEY, 2 * BAN_FOR / 1000);
}
// How many milliseconds of a network's ban are left.
export async function banLeft(network) {
  const kept = network && await data('HGET', KEY, network);
  return kept ? Math.max(0, JSON.parse(kept).at + BAN_FOR - Date.now()) : 0;
}
export async function bans() {
  const flat = await data('HGETALL', KEY) ?? [], list = [];
  for (let i = 0; i < flat.length; i += 2) list.push({id: flat[i], ...JSON.parse(flat[i + 1])});
  const over = list.filter(ban => ban.at + BAN_FOR <= Date.now());
  if (over.length) await data('HDEL', KEY, ...over.map(ban => ban.id));
  return list.filter(ban => !over.includes(ban)).map(ban => ({...ban, until: ban.at + BAN_FOR})).sort((a, b) => b.at - a.at);
}
export const liftBan = id => data('HDEL', KEY, id);
