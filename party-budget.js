// Buffer Party's daily budget (the owner's yes, 2026-12-30). It shares Upstash's free 500,000 commands and
// Vercel's free million function calls a month with the Daily, so each day it may use only so many of each;
// past that, only Buffer Party pauses, until midnight Pacific. At `soft` no new game starts and lobbies close,
// while games already going play on; at `hard` those stop too, so the Daily's share can't be touched.
// 31 days at `hard` come to 434,000 commands and 899,000 calls.
// Each server instance counts what it does in memory and adds it to the day's shared totals now and then, so
// the counting itself costs only a few percent, and is counted as well.
// Environment (optional): PARTY_DAILY_COMMANDS and PARTY_DAILY_CALLS replace the soft limits.
import {data, today} from './dive-storage.js';

const soft = {commands: Number(process.env.PARTY_DAILY_COMMANDS || 12000), calls: Number(process.env.PARTY_DAILY_CALLS || 26000)};
const hard = {commands: soft.commands * 7 / 6, calls: soft.calls * 29 / 26};
const EVERY = 100, OFTEN = 60000; // added to the shared totals after this many commands or calls, or this long
const keyOf = (kind, day) => `party-used:${kind}:${day}`;
let tally = null, adding = null;
const fresh = day => ({day, shared: {commands: 0, calls: 0}, mine: {commands: 0, calls: 0}, at: 0});
const now = () => tally?.day === today() ? tally : tally = fresh(today());

export const spend = (kind, amount = 1) => { now().mine[kind] += amount; };
const reached = limit => { const {shared, mine} = now(); return ['commands', 'calls'].some(kind => shared[kind] + mine[kind] >= limit[kind]); };
// How paused Buffer Party is: 0 open, 1 no new games, 2 everything.
export const pausedNow = () => reached(hard) ? 2 : reached(soft) ? 1 : 0;

// Shares this instance's count and learns everyone else's, when it is time to.
export async function settle() {
  const kept = now(), {mine} = kept;
  // At the hard limit nothing more is spent, not even on counting.
  if (kept.at && reached(hard)) return;
  if (adding) return kept.at ? undefined : adding; // only a server's very first request waits for the totals
  if (kept.at && mine.commands < EVERY && mine.calls < EVERY && Date.now() - kept.at < OFTEN) return;
  const sent = {commands: mine.commands + 2, calls: mine.calls};
  adding = (async () => {
    try {
      const totals = await Promise.all(['commands', 'calls'].map(kind => data('INCRBY', keyOf(kind, kept.day), sent[kind])));
      ['commands', 'calls'].forEach((kind, i) => { kept.shared[kind] = Number(totals[i]); });
      mine.commands -= sent.commands - 2; mine.calls -= sent.calls;
      if (totals[1] === sent.calls) { // the day's first: clear these away later
        kept.mine.commands += 2;
        await Promise.all(['commands', 'calls'].map(kind => data('EXPIRE', keyOf(kind, kept.day), 172800)));
      }
    } catch { /* Storage is down: keep counting here and try again later. */ }
    kept.at = Date.now();
  })().finally(() => { adding = null; });
  return adding;
}
// For the /dev page.
export async function partyUsage() {
  const [commands, calls] = await data('MGET', keyOf('commands', today()), keyOf('calls', today()));
  return {commands: Number(commands ?? 0), calls: Number(calls ?? 0), soft};
}
