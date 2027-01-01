// The rules of Buffer Party, the multiplayer mode (inspired by Krillion's Puffer Party): players take turns
// naming answers to one prompt and pass a flask of buffer along. The flask has a hidden timer that keeps
// running as it is passed; whoever holds it when the buffer breaks loses a heart. Last player left wins.
// A room is one plain JSON object. Every function here takes it and the time, so the tests can play a whole
// game without waiting; api/party.js loads, saves and answers requests. Nothing here may reach the client
// except through view(), which leaves out the timer (popAt), the answers used and the players' keys.
import {normalize} from './matching.js';
import {questions, partyQuestions} from './answer-bank.js';
import {featuredDailies, pausedEvents} from './features.js';
import {eventCategories} from './daily-balance.js';
import {buddyNames, FUSE_MIN, FUSE_MAX, METER} from './party-buddies.js';

export const LAG = 1200;            // extra time on each turn's minimum, since players hear of it by polling
export const BREAK = 2000;          // pause after a pop, before the next prompt
export const PROMPT_TIME = 60000;    // a prompt nobody pops on ends with the first answer after this long
export const AGAIN = 1500;           // the shorter pause when the same prompt goes on
export const SWITCH = 2000;          // a new prompt sinks for this long; play and the timer begin when it settles
export const FIRST = 3000;           // the first prompt gets longer, since pages in the lobby poll less often
export const MAX_PLAYERS = 10;
export const PUBLIC_WAIT = 20000;   // a public room starts this long after its second player joins
export const LOBBY_AWAY = 300000;   // no word for this long: dropped from the lobby (long enough to send a link)
export const PUBLIC_AWAY = 40000;   // sooner in a public one, so strangers never wait on someone who left
export const GAME_AWAY = 45000;     // no word for this long: out when their turn comes
export const NAME_MAX = 200, CHAT_KEPT = 30; // messages kept in one room
export const HOLD = 9000;           // longest the timer stops for one AI check
export const TOPICS = ['All events', ...Object.keys(eventCategories)];
export const defaults = {hearts: 3, turn: 8, size: 8, topic: TOPICS[0]};
const choices = {hearts: [1, 2, 3, 4, 5], turn: [5, 8, 12], size: [2, 3, 4, 6, 8, 10], topic: TOPICS};
export function cleanSettings(settings, base = defaults) {
  return Object.fromEntries(Object.keys(defaults).map(key => [key, choices[key].includes(settings?.[key]) ? settings[key] : base[key]]));
}
// What the holder has typed so far, as the others may see it.
export const cleanDraft = (text, most = 80) => String(text ?? '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').slice(0, most);
export const cleanName = name => String(name ?? '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ')
  // Stacked accents could spill over the page. NAME_MAX is only a safety stop: every poll sends the names.
  .replace(/(\p{M}{2})\p{M}+/gu, '$1').trim().slice(0, NAME_MAX);

// Prompts come from Buffer Party's own list (catalog-data/party-prompts.js, never in a Daily) and from Dailies
// already played, but never from today's or one pinned for the next two weeks, so a party can't spoil a Daily
// or use up the never-seen prompts each new one needs.
let pools = {};
export function promptPool(day, topic = TOPICS[0]) {
  if (pools.day !== day) pools = {day, all: playedPrompts(day)};
  return pools[topic] ??= topic === TOPICS[0] ? pools.all : pools.all.filter(([event]) => eventCategories[topic]?.includes(event));
}
function playedPrompts(day) {
  const played = new Map(), coming = new Set();
  for (const [key, rounds] of Object.entries(featuredDailies)) for (const [event, prompt] of rounds) {
    if (Number(key) < day) played.set(prompt, [event, prompt]);
    else if (Number(key) <= day + 14) coming.add(prompt);
  }
  const own = partyQuestions.flatMap(([event, rows]) => rows.map(row => [event, row.prompt]));
  return [...own, ...played.values()].filter(([event, prompt]) => !coming.has(prompt) && !pausedEvents.includes(event) && rowFor(event, prompt));
}
const findRow = (list, event, prompt) => list.find(([name]) => name === event)?.[1].find(row => row.prompt === prompt);
const rowFor = (event, prompt) => findRow(partyQuestions, event, prompt) ?? findRow(questions, event, prompt);
export const bankFor = room => rowFor(room.event, room.prompt).bank;

export function newRoom(code, open, settings, now) {
  return {code, open: Boolean(open), settings: cleanSettings(settings), phase: 'lobby', players: [], host: null, nextId: 1,
    round: 0, turn: 0, asked: [], banned: [], kicked: [], activeAt: now};
}
// Adds a player, or finds the one who already has this key (a reload). Returns null when the room is full.
export function join(room, {key, browser, name, buddy}, now) {
  const known = room.players.find(player => player.key === key);
  room.kicked = (room.kicked ?? []).filter(entry => entry !== key);
  room.slurs = (room.slurs ?? []).filter(entry => entry !== key);
  if (known) { known.seen = now; return known; }
  if (room.players.length >= room.settings.size) return null;
  const id = room.nextId++;
  buddy = Number.isInteger(buddy) && buddyNames[buddy] ? buddy : 0;
  const shown = cleanName(name) || buddyNames[buddy] + ' ' + id;
  const player = {id, key, ...(browser && {browser}), name: shown, buddy, hearts: 0, meter: 0, points: 0, answers: 0, seen: now};
  room.players.push(player);
  room.host ??= id;
  room.activeAt = now;
  if (room.open && room.phase === 'lobby' && room.players.length >= 2) room.startAt = Math.max(room.startAt ?? now + PUBLIC_WAIT, now + 8000);
  return player;
}
// Adds a chat message, already filtered. Returns why not, if it wasn't added. Its id is the time and a random
// part, so two servers never give out the same one. `tag` is the page's own number for it: a repeat is ignored.
export function say(room, id, text, now, tag) {
  const player = room.players.find(entry => entry.id === id), chat = room.chat ?? [];
  if (!player || !text) return 'empty';
  if (tag && chat.some(message => message.from === id && message.tag === tag)) return null;
  if (chat.filter(message => message.from === id && now - message.at < 8000).length >= 4) return 'slow';
  const number = Math.max(Math.floor(now) * 1000 + Math.floor(Math.random() * 1000), (chat.at(-1)?.id ?? 0) + 1);
  room.chat = [...chat, {id: number, from: id, name: player.name, text, at: now, ...(tag && {tag})}].slice(-CHAT_KEPT);
  room.activeAt = now;
  return null;
}
// The host takes someone out. After a kick they may join again; a ban keeps out their tab and their browser.
// Nobody has an account, so another browser or a private window gets around a ban.
// `ban` is 'slur' when the site itself takes them out (party-slurs.js); their network's ban is kept apart.
export function kick(room, id, now, ban = false) {
  const player = room.players.find(entry => entry.id === id);
  if (!player) return;
  if (ban === 'slur') room.slurs = [...room.slurs ?? [], player.key].slice(-50);
  else if (ban) room.banned = [...room.banned ?? [], player.key, ...(player.browser ? [player.browser] : [])];
  else room.kicked = [...room.kicked ?? [], player.key].slice(-50);
  leave(room, id, now);
}
export const isBanned = (room, {key, browser}) => (room.banned ?? []).some(entry => entry === key || entry === browser);
// Why someone who isn't in the room any more was taken out, if they were.
export const outBy = (room, key) => room?.slurs?.includes(key) ? 'slur' : room?.banned?.includes(key) ? 'ban' : room?.kicked?.includes(key) ? 'kick' : undefined;
const gone = (room, now) => room.players.filter(player => now - player.seen > (room.open ? PUBLIC_AWAY : LOBBY_AWAY));
export const alive = room => room.players.filter(player => player.hearts > 0);
export function leave(room, id, now) {
  const player = room.players.find(entry => entry.id === id);
  if (!player) return;
  if (room.phase === 'play') {
    const next = after(room, id), holding = room.holder === id && !room.pop;
    player.hearts = 0;
    room.players = room.players.filter(entry => entry !== player);
    if (alive(room).length < 2) finish(room);
    else if (holding) pass(room, id, next, now);
  } else room.players = room.players.filter(entry => entry !== player);
  if (room.holder === id) room.holder = null;
  if (room.host === id) room.host = room.players[0]?.id ?? null;
  if (room.players.length < 2) delete room.startAt;
  room.activeAt = now;
}
export function start(room, now, day, random = Math.random) {
  for (const player of gone(room, now)) leave(room, player.id, now);
  if (room.players.length < 2) return false;
  for (const player of room.players) Object.assign(player, {hearts: room.settings.hearts, meter: 0, bar: [], points: 0, answers: 0, best: null});
  for (let i = room.players.length - 1; i > 0; i--) { // a new seating each game
    const j = Math.floor(random() * (i + 1));
    [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
  }
  Object.assign(room, {phase: 'play', round: 0, winner: null, pop: null, last: null, activeAt: now});
  delete room.startAt;
  light(room, room.players[0].id, now + FIRST, day, random);
  return true;
}
export function toLobby(room, now) {
  Object.assign(room, {phase: 'lobby', holder: null, pop: null, last: null, hold: null, activeAt: now});
  for (const player of room.players) player.hearts = 0;
  if (room.open && room.players.length >= 2) room.startAt = now + PUBLIC_WAIT;
}
// The first pop on a prompt starts its last lap: everyone else still in takes one more turn on it, and only
// then does a new prompt come. room.lap holds who has yet to take theirs (null before the first pop).
const lapLeft = room => room.lap.filter(id => room.players.some(player => player.id === id && player.hearts > 0));
// A fresh flask and a fresh prompt. Play begins at `at`; the timer runs from then. litAt is when the current
// turn began: the page's gauge restarts from it on every pass, while popAt carries over.
function light(room, holder, at, day, random) {
  let pool = promptPool(day, room.settings.topic);
  if (!pool.length) pool = promptPool(day);
  let fresh = pool.filter(([, prompt]) => !room.asked.includes(prompt));
  if (!fresh.length) { room.asked = []; fresh = pool; }
  [room.event, room.prompt] = fresh[Math.floor(random() * fresh.length)];
  room.asked = [...room.asked, room.prompt].slice(-60);
  Object.assign(room, {round: room.round + 1, used: [], promptAt: at, lap: null, fresh: null});
  for (const player of room.players) player.now = null; // each player's latest answer on this prompt
  fuse(room, holder, at, random);
}
// A fresh flask for the prompt in play.
// Whoever gets it first can't lose it before FUSE_MIN; fuseAt is when it was lit.
function fuse(room, holder, at, random) {
  Object.assign(room, {last: null, hold: null, litAt: at, fuseAt: at, fuseEnd: at + Math.max(FUSE_MIN + random() * (FUSE_MAX - FUSE_MIN), room.settings.turn * 1000 + LAG)});
  cap(room, random);
  room.holder = holder; room.turn++; room.checks = 0;
}
// Nobody holds the flask for the shared timer's full 30 seconds: a turn ends at the latest 4 to 8 seconds after the
// shortest one (12 to 16 for the usual 8). Drawn anew each turn, so the end can't be counted down to.
// fuseEnd is the shared timer, which goes on for the next player; popAt is when this turn pops.
function cap(room, random) {
  room.popAt = Math.min(room.fuseEnd, room.litAt + Math.max(FUSE_MIN, (room.settings.turn + 4) * 1000) + random() * (room.settings.turn < 6 ? 3000 : 4000));
}
// The next player still in, clockwise.
function after(room, id) {
  const at = room.players.findIndex(player => player.id === id), n = room.players.length;
  for (let i = 1; i < n; i++) { const player = room.players[(at + i) % n]; if (player.hearts > 0) return player.id; }
  return null;
}
// Hands the flask on from `id`; `next` is the player after them. When that ends the last lap, advance()
// brings the new prompt, starting with `next`.
function pass(room, id, next, now, random) {
  if (!room.lap && now - room.promptAt >= PROMPT_TIME) room.lap = [id]; // time's up, but never in the middle of a turn
  if (room.lap) {
    room.lap = lapLeft(room).filter(entry => entry !== id);
    if (!room.lap.length) { room.fresh = next; room.holder = null; room.hold = null; return; }
    next = room.lap[0];
  }
  give(room, next, now, random);
}
function give(room, id, now, random = Math.random) {
  room.holder = id; room.turn++; room.checks = 0; room.hold = null; room.litAt = now;
  // As in Bomb Party: the next player inherits the time left, or the shortest turn if less than that is left.
  room.fuseEnd = Math.max(room.fuseEnd ?? room.popAt, now + room.settings.turn * 1000 + LAG);
  cap(room, random);
}
// How long this turn is safe: until its shortest turn has passed and the flask is FUSE_MIN old, less LAG so the
// buffer always looks critical a moment before it can pop. Worked out from what everyone has seen, never from
// popAt, so it gives nothing of the hidden timer away.
const safeFor = room => Math.max(room.settings.turn * 1000, (room.fuseAt ?? -Infinity) + FUSE_MIN - LAG - room.litAt);
function finish(room) {
  room.phase = 'over'; room.winner = alive(room)[0]?.id ?? null; room.hold = null;
}
// The meter's sections, one per answer in the order given: [the answer's points, how much of it still shows].
// Buying a heart uses up the oldest, leaving the newest `total` points.
function newest(bar = [], total) {
  const kept = [];
  for (const [points, size] of [...bar].reverse()) {
    const left = Math.min(size, total);
    if (left > 0) kept.unshift([points, left]);
    total -= left;
  }
  return kept;
}
// Points above the meter's top become a heart, up to one more than everyone starts with (at least four).
const mostHearts = room => Math.max(4, room.settings.hearts + 1);
function fill(room, player) {
  const most = mostHearts(room);
  let gained = false;
  while (player.meter >= METER && player.hearts > 0 && player.hearts < most) { player.meter -= METER; player.hearts++; gained = true; }
  player.meter = Math.min(player.meter, METER);
  if (gained) player.bar = newest(player.bar, player.meter);
  return gained;
}
// Brings the room up to the present: pops, new prompts, public starts and absent players. Returns
// whether anything changed. `examples` names a few unused answers to show when a flask pops.
export function advance(room, now, day, random = Math.random) {
  let changed = false;
  for (let step = 0; step < 50; step++) {
    if (room.phase === 'lobby') {
      for (const player of gone(room, now)) { const active = room.activeAt; leave(room, player.id, now); room.activeAt = active; changed = true; }
      if (room.startAt && now >= room.startAt) { changed = true; delete room.startAt; start(room, now, day, random); }
      return changed;
    }
    if (room.phase !== 'play') return changed;
    if (room.fresh) {
      const {last} = room; // the answer that ended the lap still shows
      light(room, room.players.some(player => player.id === room.fresh && player.hearts > 0) ? room.fresh : alive(room)[0].id, now + SWITCH, day, random);
      room.last = last; changed = true;
      continue;
    }
    if (room.pop) {
      if (now < room.pop.until) return changed;
      const {next, done} = room.pop, lap = done ? [] : lapLeft(room);
      room.pop = null;
      if (lap.length) { room.lap = lap; fuse(room, lap[0], now, random); }
      else light(room, room.players.some(player => player.id === next && player.hearts > 0) ? next : alive(room)[0].id, now + SWITCH, day, random);
      changed = true;
      continue;
    }
    // An AI check that never came back stops holding the timer.
    if (room.hold) {
      if (now < room.hold.until) return changed;
      release(room, room.hold.until); changed = true;
    }
    const holder = room.players.find(player => player.id === room.holder);
    const away = holder && now >= room.litAt && now - holder.seen > GAME_AWAY;
    if (!away && now < room.popAt) return changed;
    changed = true;
    const next = after(room, room.holder);
    holder.hearts = away ? 0 : holder.hearts - 1;
    fill(room, holder);
    const at = room.players.indexOf(holder);
    room.lap = room.lap ? lapLeft(room).filter(id => id !== holder.id)
      : [...room.players.slice(at + 1), ...room.players.slice(0, at)].filter(player => player.hearts > 0).map(player => player.id);
    const done = !room.lap.length || alive(room).length < 2;
    const free = bankFor(room).filter(entry => entry.points < 100 && !room.used.includes(normalize(entry.canonical)));
    // Unused answers are named only once nobody has to answer this prompt again.
    const examples = !done ? [] : Array.from({length: Math.min(3, free.length)}, () => free.splice(Math.floor(random() * free.length), 1)[0].canonical);
    room.pop = {id: holder.id, out: holder.hearts < 1, away, examples, done, answered: room.used.length, until: now + (done ? BREAK : AGAIN), next};
    if (alive(room).length < 2) finish(room);
  }
  return changed;
}
// When advance() next has something to do if nobody acts: what the Cloudflare server sets its clock by.
export function nextDue(room) {
  if (room.phase === 'lobby') return Math.min(room.startAt ?? Infinity, ...room.players.map(player => player.seen + (room.open ? PUBLIC_AWAY : LOBBY_AWAY) + 1));
  if (room.phase !== 'play') return Infinity;
  if (room.fresh) return 0;
  if (room.pop) return room.pop.until;
  if (room.hold) return room.hold.until;
  const holder = room.players.find(player => player.id === room.holder);
  return Math.min(room.popAt, holder ? Math.max(room.litAt, holder.seen + GAME_AWAY + 1) : Infinity);
}
// Whether this player may answer now, on the turn they think it is.
export const canAnswer = (room, id, turn, now) => room.phase === 'play' && !room.pop && room.holder === id && room.turn === turn && now >= room.litAt;
// Stops the timer while the AI checks an answer. release() starts it again.
export function pause(room, now) { room.hold = {at: now, until: now + HOLD}; room.checks++; room.activeAt = now; }
export function release(room, now) {
  if (!room.hold) return;
  // The turn's age skips the pause too, so the gauge on the page stays true.
  const paused = Math.min(now, room.hold.until) - room.hold.at;
  room.popAt += paused; room.litAt += paused; room.fuseAt += paused; room.fuseEnd = (room.fuseEnd ?? room.popAt - paused) + paused; room.promptAt += paused;
  room.hold = null;
}
export const isUsed = (room, name) => room.used.includes(normalize(name));
// An accepted answer: points toward a heart, and the flask moves on.
export function accept(room, {canonical, points, judged, fact}, now, random) {
  const player = room.players.find(entry => entry.id === room.holder);
  room.used.push(normalize(canonical));
  player.seen = now;
  player.points += points; player.answers++;
  player.now = {answer: canonical, points};
  // Someone who can't hold another heart keeps a full meter, so only what fits is added.
  const most = mostHearts(room), size = player.hearts < most ? points : Math.min(points, METER - player.meter);
  player.meter += size;
  if (size > 0) player.bar = [...player.bar ?? [], [points, size]];
  if (points > (player.best?.points ?? 0)) player.best = {answer: canonical, points};
  room.last = {id: player.id, answer: canonical, points, judged: Boolean(judged), heart: fill(room, player), ...(fact && {fact}), turn: room.turn};
  room.activeAt = now;
  pass(room, player.id, after(room, player.id), now, random);
}
// What one player's browser may know. The timer itself stays secret: only how long this turn has lasted and
// how long it is sure to be safe are sent. `draft` ({turn, text, at}) is what the holder is typing; it is kept apart from the room, so letters
// never compete with answers to save it.
export function view(room, id, now, draft) {
  const playing = room.phase === 'play';
  return {
    v: room.version, code: room.code, open: room.open, settings: room.settings, phase: room.phase, you: id, host: room.host, now, round: room.round,
    startsIn: room.startAt ? Math.max(0, room.startAt - now) : null,
    players: room.players.map(({id, name, buddy, hearts, meter, bar, points, answers, best, now: said, seen}) => ({id, name, buddy, hearts, meter, bar: bar ?? [], points, answers, best: best ?? null, said: said ?? null, away: now - seen > GAME_AWAY})),
    chat: (room.chat ?? []).map(({id, from, name, text}) => ({id, from, name, text})),
    ...(room.phase !== 'lobby' && {
      event: room.event, prompt: room.prompt, holder: room.pop || !playing ? null : room.holder, turn: room.turn, last: room.last,
      age: (room.hold ? room.hold.at : now) - room.litAt, ready: playing ? safeFor(room) : null, checking: Boolean(room.hold), winner: room.winner ?? null, answered: room.used.length,
      lap: room.lap?.length ?? null,
      draft: playing && !room.pop && draft?.turn === room.turn ? {text: draft.text, at: draft.at} : null,
      pop: room.pop && {id: room.pop.id, out: room.pop.out, away: room.pop.away, examples: room.pop.examples, done: room.pop.done, answered: room.pop.answered, round: room.round, left: Math.max(0, room.pop.until - now)},
    }),
  };
}
