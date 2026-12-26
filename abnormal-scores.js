import { data, today } from './dive-storage.js';

// Scores no honest dive reaches, kept off everyone's score curve (the owner's request, 2026-12-26).
// Two signs, either one is enough:
// - a total of 600 points or more: seven Deep Cuts make 595, so this takes at least one Krillion with
//   almost nothing below a Deep Cut (about 5% of real dives reach even 350);
// - four or more One in a Krillion answers, each picked to be the answer the fewest experts would type.
// Older scores were stored as totals only, so the daily sweep can use just the first sign.
export const ABNORMAL_POINTS = 600;
export const ABNORMAL_KRILLIONS = 4;
export const abnormal = (points, rounds = []) =>
  points >= ABNORMAL_POINTS || rounds.filter(value => value === 100).length >= ABNORMAL_KRILLIONS;

// Removed scores move to one list ("<day>:<anonymous ID>" by score), so a wrong call can be put back.
const REMOVED = 'removed-scores', SWEPT = 'swept-day', FIRST_DAY = 20784;
export const setAside = (day, id, score) => data('ZADD', REMOVED, 'NX', score, day + ':' + id);
export const forgetRemoved = (day, ids) => data('ZREM', REMOVED, ...ids.map(id => day + ':' + id));
export async function removedScores() {
  const rows = await data('ZRANGE', REMOVED, 0, -1, 'WITHSCORES') ?? [];
  const list = [];
  for (let i = 0; i < rows.length; i += 2) {
    list.push({ day: Number(rows[i].split(':')[0]), points: Number(rows[i + 1]) / 10 });
  }
  return list.sort((a, b) => b.day - a.day || b.points - a.points);
}

// Takes abnormal totals out of every Daily since the last sweep (all of them the first time), plus the
// two before it. Running it again changes nothing, so it is safe for anyone to call.
export async function sweep(last = today()) {
  const swept = Number(await data('GET', SWEPT) ?? 0);
  const from = Math.min(last, Math.max(FIRST_DAY, swept - 2));
  let checked = 0, removed = 0;
  for (let day = from; day <= last; day++) {
    const key = 'scores:' + day;
    const rows = await data('ZRANGE', key, 0, -1, 'WITHSCORES') ?? [];
    for (let i = 0; i < rows.length; i += 2) {
      checked++;
      const score = Number(rows[i + 1]);
      if (!abnormal(score / 10)) continue;
      await setAside(day, rows[i], score);
      removed += await data('ZREM', key, rows[i]);
    }
  }
  await data('SET', SWEPT, String(last));
  return { from, to: last, checked, removed };
}
