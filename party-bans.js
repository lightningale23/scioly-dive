// Where the Vercel version of Buffer Party (api/party.js) keeps its slur bans (party-slurs.js): the Daily's database.
// The Cloudflare version keeps its own, in party-server/lobby.js.
import {data} from './dive-storage.js';
import {BAN_FOR, networkKey} from './party-slurs.js';

const KEY = 'party-bans';
export const networkOf = req => networkKey(req.headers['x-forwarded-for'] || req.socket?.remoteAddress);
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
