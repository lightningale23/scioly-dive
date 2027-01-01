// Buffer Party's rooms. The page polls `state` about once a second while a game runs; everything else is a
// player's action. A room is one JSON value in storage, changed only by change(), which saves nothing if
// someone else saved first and tries again, so two requests at once can't undo each other.
// Storage requests are the scarce resource (Upstash's free plan has a monthly limit, shared with the Daily's
// scores): each server instance reuses a room it read less than READ_FOR ago, a room expires 30 minutes
// after its last real action however long its tabs stay open, and only so many can open a day.
// Chat uses none of it (the owner's request, 2026-12-30): messages come with polls that are made anyway, wait in
// this server's memory, and are saved only as part of the room's next save. See `unsaved`.
// Environment (all optional): PARTY_DAILY_ROOMS (default 40), PARTY_JUDGE_LIMIT (default 120 AI checks a day).
import {randomInt} from 'node:crypto';
import {matchAnswer} from '../matching.js';
import {isClosedList} from '../catalog-data/closed-lists.js';
import {partyOpen} from '../features.js';
import * as storage from '../dive-storage.js';
import {pausedNow, settle, spend} from '../party-budget.js';
import {judgeAnswer, judgeConfigured, judgmentKey, ruling} from '../judge.js';
import {banLeft, banNetwork, networkOf} from '../party-bans.js';
import {hasSlur} from '../party-slurs.js';
import {maskContacts, maskName, maskWords} from '../party-words.js';
import {accept, advance, bankFor, canAnswer, cleanDraft, cleanName, cleanSettings, isBanned, isUsed, join, kick, leave, newRoom, outBy, pause, release, say, start, toLobby, view, CHAT_KEPT, HOLD} from '../party-room.js';

const {hash, today} = storage;
// Everything stored here counts toward the day's budget (party-budget.js). Upstash bills a swap as three commands.
const data = (...args) => { spend('commands'); return storage.data(...args); };
const swap = (...args) => { spend('commands', 3); return storage.swap(...args); };
const READ_FOR = 500, READ_WAITING = 1000, IDLE = 1800, LIST_FOR = 300000, SEEN_EVERY = 20000, AI_PER_TURN = 2;
const CHAT_WAIT = 7000, CHAT_AGAIN = 30000; // longer than a hidden tab's 6 s between polls; how far back a poll is sent messages again
const dailyRooms = Number(process.env.PARTY_DAILY_ROOMS || 40), judgeLimit = Number(process.env.PARTY_JUDGE_LIMIT || 120);
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells a word
const newCode = () => Array.from({length: 4}, () => LETTERS[randomInt(LETTERS.length)]).join('');
const roomKey = code => 'party:' + code, draftKey = code => 'party-draft:' + code;

const recent = new Map(); // code -> {room, draft, at}
function remember(code, room, draft) {
  if (recent.size > 200) recent.clear();
  recent.set(code, {room: addChat(code, room), draft, at: Date.now()});
}
// Chat messages this server has that storage doesn't: code -> [{message, told: keys of who has had it}]. The next
// save of the room, whatever it is for, takes them along. Vercel nearly always runs one server, so everyone's polls
// find them here; if it runs two, a message someone hasn't had after CHAT_WAIT is worth a save (`stranded`).
const unsaved = new Map();
function addChat(code, room) {
  const waiting = unsaved.get(code);
  if (!room || !waiting?.length) return room;
  const kept = new Set((room.chat ?? []).map(message => message.id));
  room.chat = [...room.chat ?? [], ...waiting.map(entry => entry.message).filter(message => !kept.has(message.id))].sort((a, b) => a.id - b.id).slice(-CHAT_KEPT);
  room.activeAt = Math.max(room.activeAt, waiting.at(-1).message.at);
  return room;
}
function savedChat(code, ids) {
  const left = (unsaved.get(code) ?? []).filter(entry => !ids.has(entry.message.id));
  if (left.length) unsaved.set(code, left); else unsaved.delete(code);
}
const stranded = (code, room, now) => (unsaved.get(code) ?? []).some(({message, told}) => now - message.at > CHAT_WAIT
  && room.players.some(player => !told.has(player.key) && now - player.seen < 2 * SEEN_EVERY));
// The room and what its holder is typing, in one storage command.
async function load(code) {
  const [room, draft] = (await data('MGET', roomKey(code), draftKey(code))).map(text => text ? JSON.parse(text) : null);
  return {room: addChat(code, room), draft};
}
// When each player last polled this server: code -> Map(key -> time). A room is saved to say someone is still
// here, and that one save (or any other) speaks for everyone heard from, instead of one save each.
const heardFrom = new Map();
function hear(code, key, now) {
  if (!heardFrom.has(code)) { if (heardFrom.size > 200) heardFrom.clear(); heardFrom.set(code, new Map()); }
  heardFrom.get(code).set(key, now);
}
// Brings a loaded room's `seen` times up to date. Returns whether one was old enough to be worth saving.
function vouch(code, room) {
  const times = heardFrom.get(code) ?? new Map();
  let overdue = false;
  for (const player of room.players) {
    const at = times.get(player.key) ?? 0;
    if (at - player.seen > SEEN_EVERY) overdue = true;
    player.seen = Math.max(player.seen, at);
  }
  return overdue;
}
const reading = new Map(); // code -> a read already on its way, shared by polls that arrive together
const glance = async code => {
  const kept = recent.get(code);
  const fresh = kept?.room && kept.room.phase !== 'play' ? READ_WAITING : READ_FOR;
  if (kept && Date.now() - kept.at < fresh) return kept;
  if (reading.has(code)) return reading.get(code);
  const read = load(code).then(({room, draft}) => {
    // A change saved here meanwhile is newer than this read.
    const now = recent.get(code);
    if (now !== kept && now?.room && room && now.room.version > room.version) return now;
    remember(code, room, draft);
    return {room, draft};
  }).finally(() => reading.delete(code));
  reading.set(code, read);
  return read;
};
// Loads a room, brings it up to date, lets `act` change it and saves it. `act` returns the reply, and may
// return {skip: true} to say it changed nothing. Returns null when the room is gone. With `quick`, the first try
// starts from a room this server read moments ago: saving still fails if that copy is out of date.
async function change(code, act, quick = false) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const kept = quick && attempt === 0 ? recent.get(code) : null, copy = kept?.room && Date.now() - kept.at < 2000;
    const {room, draft} = copy ? {room: structuredClone(kept.room), draft: kept.draft} : await load(code);
    if (!room) { remember(code, null); return null; }
    const now = Date.now(), before = room.version;
    const overdue = vouch(code, room);
    const moved = advance(room, now, today());
    const result = act(room, now, overdue) ?? {};
    if (room.fresh) advance(room, now, today()); // an answer or a leaver ended the last lap: on to a new prompt
    if (copy && result.skip) continue;
    if (!moved && result.skip) { remember(code, room, draft); return {room, draft, ...result}; }
    room.version = before + 1;
    const left = Math.ceil((room.activeAt - now) / 1000) + IDLE;
    const chat = new Set((room.chat ?? []).map(message => message.id));
    if (await swap(roomKey(code), before, room, Math.max(1, room.players.length ? left : 1))) {
      savedChat(code, chat);
      remember(code, room, draft);
      if (room.open) await list(room, now);
      return {room, draft, ...result};
    }
    await new Promise(resolve => setTimeout(resolve, 15 + randomInt(60)));
  }
  throw new Error('Room is busy');
}

// Public rooms waiting for players: {code: {n, size, topic, hearts, at}}, one shared value.
const listKey = 'party-list';
let listed = {rooms: {}, at: 0};
async function readList() {
  const text = await data('GET', listKey);
  const {version = 0, rooms = {}} = text ? JSON.parse(text) : {};
  const now = Date.now();
  return {version, rooms: Object.fromEntries(Object.entries(rooms).filter(([, room]) => now - room.at < LIST_FOR))};
}
const shownList = () => Object.entries(listed.rooms).map(([code, {n, size, topic, hearts}]) => ({code, n, size, topic, hearts}));
async function list(room, now) {
  const waiting = room.phase === 'lobby' && room.players.length > 0;
  const mark = waiting ? room.players.length + ':' + JSON.stringify(room.settings) : '';
  const kept = marks.get(room.code);
  if (kept && kept.mark === mark && (!waiting || now - kept.at < 120000)) return;
  if (marks.size > 500) marks.clear();
  marks.set(room.code, {mark, at: now});
  for (let attempt = 0; attempt < 6; attempt++) {
    const {version, rooms} = await readList();
    if (waiting) rooms[room.code] = {n: room.players.length, size: room.settings.size, topic: room.settings.topic, hearts: room.settings.hearts, at: now};
    else delete rooms[room.code];
    if (await swap(listKey, version, {version: version + 1, rooms}, 3600)) { listed = {rooms, at: Date.now()}; return; }
  }
}
const marks = new Map();

async function under(key, limit, seconds) {
  const count = Number(await data('INCR', key));
  if (count === 1) await data('EXPIRE', key, seconds);
  return count <= limit;
}
const RESTING = 'Buffer Party has used up today’s playing time. It opens again at midnight Pacific time. The Daily still works.';
class Refusal extends Error { constructor(code, message) { super(message); this.code = code; } }

async function create(open, body, key) {
  if (!await under('party-rooms:' + today(), dailyRooms, 172800)) throw new Refusal(429, 'All of today’s rooms are taken. Join a friend’s room, or try again after midnight Pacific time.');
  for (let attempt = 0; attempt < 8; attempt++) {
    const now = Date.now(), room = newRoom(newCode(), open, body.settings, now);
    const player = join(room, {...body, key}, now);
    room.version = 1;
    if (!await swap(roomKey(room.code), 0, room, IDLE)) continue;
    remember(room.code, room);
    if (open) await list(room, now);
    return view(room, player.id, now);
  }
  throw new Error('No free code');
}
async function enter(code, body, key) {
  const done = await change(code, (room, now) => {
    if (isBanned(room, {key, browser: body.browser})) return {banned: true, skip: true};
    const player = join(room, {...body, key}, now);
    return player ? {id: player.id} : {full: true, skip: true};
  });
  if (!done) throw new Refusal(404, 'No room has that code. It may have closed.');
  if (done.banned) throw new Refusal(403, 'The host banned you from that room.');
  if (done.full) throw new Refusal(409, 'That room is full.');
  return view(done.room, done.id, Date.now());
}

// Judges one answer from the player holding the flask.
async function answer(code, key, {answer, turn}) {
  const typed = answer.trim(), missed = status => ({skip: true, status});
  // The list decides first, inside one change.
  const settle = (room, id, now, entry) => isUsed(room, entry.canonical) ? missed('used') : (accept(room, entry, now), {status: 'valid'});
  const first = await change(code, (room, now) => {
    const me = room.players.find(player => player.key === key);
    if (!me) return missed('gone');
    if (room.hold || !canAnswer(room, me.id, turn, now)) return missed('late');
    const {match, suggestion} = matchAnswer(bankFor(room), typed, room.prompt);
    if (match) return settle(room, me.id, now, match);
    if (suggestion) return {...missed('suggestion'), suggestion};
    if (isUsed(room, typed)) return missed('used');
    return missed(isClosedList(room.prompt) ? 'invalid' : 'unlisted');
  }, true);
  if (!first || first.status !== 'unlisted') return first;
  // Then a verdict the AI has already given, for the Daily or another party, and last a new one. The flask's
  // timer stops while the AI thinks, at most twice a turn so nobody can stall.
  const {prompt} = first.room, cacheKey = judgmentKey(hash, prompt, typed);
  let verdict = await data('GET', cacheKey), held = false;
  if (verdict == null && judgeConfigured() && first.room.checks < AI_PER_TURN && await under('party-judge:' + today(), judgeLimit, 172800)) {
    const paused = await change(code, (room, now) => {
      const me = room.players.find(player => player.key === key);
      if (!me || room.hold || room.checks >= AI_PER_TURN || !canAnswer(room, me.id, turn, now)) return missed('late');
      pause(room, now);
    });
    if (!paused || paused.status === 'late') return paused;
    held = true;
    spend('commands', 10); // what judge.js stores for one check: usage counts and which models are resting
    try {
      verdict = await Promise.race([judgeAnswer(prompt, typed), new Promise((_, fail) => setTimeout(() => fail(new Error('slow')), HOLD - 1500).unref?.())]);
      if (verdict != null) await data('SET', cacheKey, verdict, 'NX');
    } catch { verdict = null; }
  }
  return change(code, (room, now) => {
    if (held) release(room, now);
    const same = room.players.find(player => player.key === key);
    const say = (status, more) => ({status, skip: !held, ...more});
    if (!same || !canAnswer(room, same.id, turn, now)) return say('late');
    if (verdict == null) return say('unverified');
    const {points, suggestion} = ruling(verdict, {bank: bankFor(room), prompt, answer: typed});
    if (suggestion) return say('suggestion', {suggestion});
    if (!points) return say('invalid');
    accept(room, {canonical: typed, points, judged: true}, now);
    return {status: 'valid', points};
  }).then(async done => {
    // A newly accepted answer joins the log that `npm run accepted` reads.
    if (held && done?.points) await data('ZADD', 'accepted:' + today(), 'NX', Date.now(), JSON.stringify({prompt, answer: typed, points: done.points})).catch(() => {});
    if (done?.suggestion) await data('SET', judgmentKey(hash, prompt, done.suggestion), String(verdict).split('>')[0], 'NX');
    return done;
  });
}

export default async function handler(req, res) {
  let heard = 0;
  const reply = (code, value) => {
    // Only the chat messages this page may not have had yet. One from another server can turn up late, so the
    // last few are sent again, and the page skips those it knows.
    const room = value.room ?? value;
    if (room.chat) room.chat = room.chat.filter(message => message.id > heard - CHAT_AGAIN * 1000);
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(value));
  };
  try {
    if (!partyOpen) return reply(404, {error: 'Buffer Party is closed right now.'});
    if (req.method !== 'POST') return reply(405, {error: 'Method unavailable'});
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return reply(415, {error: 'JSON required'});
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body);
    if (!body || typeof body !== 'object') return reply(400, {error: 'Invalid request'});
    heard = Number(body.heard) || 0;
    const typedName = body.name;
    if (body.name) body.name = maskName(cleanName(body.name));
    // Pages from before chat came with polls.
    if (body.action === 'say') Object.assign(body, {action: 'state', says: [{text: body.text}]});
    const {action} = body, code = String(body.code ?? '').toUpperCase();
    // Past the day's budget only games already going play on, and past its end not even those.
    spend('calls');
    await settle();
    const paused = pausedNow();
    if (paused && action === 'list') return reply(200, {rooms: [], resting: RESTING});
    if (paused === 2 && action === 'state') return reply(200, {gone: true, by: 'limit'});
    if (paused === 2 || paused && ['create', 'join', 'quick', 'start', 'again'].includes(action)) throw new Refusal(429, RESTING);
    if (action === 'list') {
      if (Date.now() - listed.at > 5000) listed = {rooms: (await readList()).rooms, at: Date.now()};
      return reply(200, {rooms: shownList()});
    }
    // A player is a random key their tab made up; only its hash is stored, and it is never shown to others.
    if (typeof body.key !== 'string' || !/^[\da-f-]{36}$/.test(body.key)) return reply(400, {error: 'Invalid request'});
    const key = hash(body.key).slice(0, 24);
    // The browser's own random id, only so a ban covers its other tabs.
    body.browser = typeof body.browser === 'string' && /^[\da-f-]{36}$/.test(body.browser) ? hash('browser:' + body.browser).slice(0, 24) : undefined;
    const address = hash(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim());
    if (['create', 'join', 'quick'].includes(action)) {
      // Generous, since a whole school can share one address.
      if (!await under('party-tries:' + address, 80, 600)) return reply(429, {error: 'Too many tries. Wait a few minutes.'});
      spend('commands'); // banLeft's own read
      const network = networkOf(req), left = await banLeft(network);
      if (left) { const hours = Math.ceil(left / 3600000); return reply(403, {error: `Someone on your network used a slur, so it’s banned from Buffer Party for ${hours > 1 ? hours + ' more hours' : 'up to an hour more'}. The Daily still works.`}); }
      if (hasSlur(typedName, true)) {
        await banNetwork(network, {where: 'name', text: typedName});
        return reply(403, {error: 'That name has a slur in it, so your network is banned from Buffer Party for 24 hours.'});
      }
      if (action === 'create') return reply(200, await create(body.open === true, body, key));
      if (action === 'quick') {
        const {rooms} = await readList();
        for (const [waiting] of Object.entries(rooms).filter(([, room]) => room.n < room.size).sort((a, b) => b[1].n - a[1].n).slice(0, 4)) {
          const seat = await enter(waiting, body, key).catch(error => { if (error instanceof Refusal) return null; throw error; });
          if (seat) return reply(200, seat);
        }
        return reply(200, await create(true, {...body, settings: undefined}, key));
      }
    }
    if (!/^[A-Z]{4}$/.test(code)) return reply(400, {error: 'A room code is four letters.'});
    if (action === 'join') return reply(200, await enter(code, body, key));

    const gone = room => ({gone: true, by: outBy(room, key)});
    const mine = room => room?.players.find(player => player.key === key);
    const says = action === 'state' && Array.isArray(body.says) ? body.says.slice(0, 4).filter(entry => typeof entry?.text === 'string') : [];
    // A slur that was sent, not just typed, goes nowhere: its sender is out and their network banned for a day.
    const slur = [...says.map(entry => entry.text), ...(action === 'answer' ? [body.answer] : [])].find(text => hasSlur(text));
    if (slur !== undefined) {
      let name;
      const done = await change(code, (room, now) => { const me = mine(room); if (!me) return {skip: true}; name = me.name; kick(room, me.id, now, 'slur'); });
      if (name === undefined) return reply(200, gone(done?.room));
      await banNetwork(networkOf(req), {where: action === 'answer' ? 'answer' : 'chat', text: slur, name});
      return reply(200, {gone: true, by: 'slur'});
    }
    if (action === 'state') {
      let {room, draft} = await glance(code), me = mine(room);
      // Someone who joined on another server isn't in an older copy: look again before calling them gone.
      if (!me) { ({room, draft} = await load(code)); remember(code, room, draft); me = mine(room); }
      if (paused && me && room.phase === 'lobby') return reply(200, {gone: true, by: 'limit'});
      const now = Date.now();
      if (me) hear(code, key, now);
      const refused = [];
      for (const {tag, text} of me ? says : []) {
        const clean = maskWords(cleanDraft(text, 200).trim()), last = room.chat?.at(-1)?.id;
        if (say(room, me.id, room.open ? maskContacts(clean) : clean, now, Number(tag) || undefined)) refused.push(tag ?? 0);
        else if (room.chat.at(-1).id !== last) {
          if (unsaved.size > 200) unsaved.clear();
          unsaved.set(code, [...unsaved.get(code) ?? [], {message: room.chat.at(-1), told: new Set()}].slice(-CHAT_KEPT));
          const kept = recent.get(code);
          if (kept) addChat(code, kept.room);
        }
      }
      // Most polls only read. One saves when something is due, or to say this player is still here.
      const strays = me && stranded(code, room, now);
      if (me && (strays || now - me.seen > SEEN_EVERY || advance(structuredClone(room), now, today()))) {
        const done = await change(code, (fresh, at, overdue) => ({skip: !overdue && !strays}), true);
        room = done?.room; draft = done?.draft; me = mine(room);
      }
      // The holder's own polls carry what they have typed so far, for the others to see.
      if (me && typeof body.draft === 'string' && canAnswer(room, me.id, body.turn, now)) {
        draft = {turn: room.turn, text: maskWords(cleanDraft(body.draft)), at: now};
        await data('SET', draftKey(code), JSON.stringify(draft), 'EX', 60);
        const kept = recent.get(code);
        if (kept) kept.draft = draft;
      }
      if (me) for (const entry of unsaved.get(code) ?? []) entry.told.add(key);
      return reply(200, me ? {...view(room, me.id, Date.now(), draft), ...(refused.length && {refused})} : gone(room));
    }
    if (action === 'answer') {
      if (typeof body.answer !== 'string' || !body.answer.trim() || body.answer.length > 80 || !Number.isInteger(body.turn)) return reply(400, {error: 'Invalid answer'});
      const done = await answer(code, key, body), me = mine(done?.room);
      if (!me) return reply(200, gone(done?.room));
      return reply(200, {status: done.status, suggestion: done.suggestion, room: view(done.room, me.id, Date.now(), done.draft)});
    }
    const acts = {
      leave: (room, me, now) => leave(room, me.id, now),
      start: (room, me, now) => { if (room.phase === 'lobby' && room.host === me.id) start(room, now, today()); },
      // In a public room anyone can call the next game, since the host is a stranger who may be gone.
      again: (room, me, now) => { if (room.phase === 'over' && (room.open || room.host === me.id)) toLobby(room, now); },
      settings: (room, me, now) => {
        if (room.phase !== 'lobby' || room.host !== me.id) return;
        const next = cleanSettings(body.settings, room.settings);
        room.settings = {...next, size: Math.max(next.size, room.players.length)}; room.activeAt = now;
      },
      kick: (room, me, now) => { if (room.host === me.id && body.id !== me.id) kick(room, body.id, now); },
      ban: (room, me, now) => { if (room.host === me.id && body.id !== me.id) kick(room, body.id, now, true); },
    };
    if (!Object.hasOwn(acts, action)) return reply(400, {error: 'Invalid request'});
    const done = await change(code, (room, now) => { const me = mine(room); if (!me) return {skip: true}; me.seen = now; return acts[action](room, me, now); });
    const me = mine(done?.room);
    return reply(200, me ? view(done.room, me.id, Date.now(), done.draft) : gone(done?.room));
  } catch (error) {
    if (error instanceof Refusal) return reply(error.code, {error: error.message});
    console.error('Buffer Party failed:', error.message);
    return reply(503, {error: 'The party server did not answer. Try again.'});
  }
}
