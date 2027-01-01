// Buffer Party's Cloudflare server (party-server/), with Cloudflare's side of it played by the fakes below.
// `npx wrangler dev` runs the real thing locally; the page uses it at http://localhost:4173/buffer-party?cloudflare.
import test from 'node:test';
import assert from 'node:assert/strict';
import {partyRoom} from '../party-server/room.js';
import {partyLobby} from '../party-server/lobby.js';
import * as party from '../party-room.js';
import judge from '../api/judge.js';
import {data, hash, today} from '../dive-storage.js';
import {judgmentKey} from '../judge.js';

class Base { constructor(ctx, env) { Object.assign(this, {ctx, env}); } }
const Room = partyRoom(Base), Lobby = partyLobby(Base);
globalThis.WebSocketRequestResponsePair ??= class {};
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function context(kept = new Map()) {
  const sockets = [], clock = {alarm: null, writes: 0};
  const storage = {
    async get(key) { return structuredClone(kept.get(key)); },
    async put(key, value) { clock.writes++; kept.set(key, structuredClone(value)); },
    async delete(key) { kept.delete(key); },
    async deleteAll() { kept.clear(); },
    async list({prefix}) { return new Map([...kept].filter(([key]) => key.startsWith(prefix))); },
    async getAlarm() { return clock.alarm; },
    async setAlarm(at) { clock.writes++; clock.alarm = at; },
    async deleteAlarm() { clock.alarm = null; },
  };
  return {kept, sockets, clock, storage, setWebSocketAutoResponse() {}, blockConcurrencyWhile: run => run(), waitUntil() {},
    getWebSockets: () => sockets.filter(socket => !socket.closed), getWebSocketAutoResponseTimestamp: socket => socket.pinged ?? null};
}
async function server() {
  const lobby = new Lobby(context(), {}), env = {LOBBY: {idFromName: name => name, get: () => lobby}, JUDGE_URL: 'https://judge.test/'};
  const ctx = context(), room = new Room(ctx, env);
  await settle();
  return {lobby, env, ctx, room};
}
// A page with a socket to the room: `got` is every message, `room()` the last one that was the whole room.
async function page(room, n, network = 'net' + n) {
  let kept = {network};
  const got = [], socket = {closed: false, got, send: text => got.push(JSON.parse(text)), close() { this.closed = true; },
    serializeAttachment(value) { kept = structuredClone(value); }, deserializeAttachment: () => structuredClone(kept)};
  room.ctx.sockets.push(socket);
  let id = 0;
  const post = async body => { await room.webSocketMessage(socket, JSON.stringify({n: ++id, ...body})); return got.find(message => message.re === id); };
  await post({action: 'hello', key: uuid(n)});
  return {socket, got, post, room: () => got.findLast(message => message.code)};
}

test('a game on the Cloudflare server: joining, typing, answering and popping, with nobody polling', async t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1.8e12});
  const {room, ctx} = await server();
  const made = await room.open('BCDF', false, {key: uuid(1), name: 'Ada', settings: {hearts: 1}});
  assert.equal(await room.open('BCDF', false, {key: uuid(9)}), null); // the code is taken
  assert.equal((await room.enter({key: uuid(2), name: 'Bo'})).players.length, 2);
  const ada = await page(room, 1), bo = await page(room, 2), stranger = await page(room, 7);
  assert.equal(stranger.got.at(-1).gone, true); assert(stranger.socket.closed);
  assert.equal(ada.room().you, made.you);
  await bo.post({action: 'start'});
  assert.equal(ada.room().phase, 'lobby'); // only the host starts
  await ada.post({action: 'start'});
  assert.equal(bo.room().phase, 'play');
  t.mock.timers.tick(party.FIRST + 100);
  const [holder, other] = ada.room().holder === ada.room().you ? [ada, bo] : [bo, ada], {turn} = holder.room(), pick = party.bankFor(holder.room())[0].canonical;
  await holder.post({action: 'state', draft: 'mito\u202e', turn});
  assert.equal(other.got.at(-1).draft.text, 'mito');
  await other.post({action: 'state', draft: 'not my turn', turn});
  assert.equal(holder.got.filter(message => message.draft && !message.code).length, 0);
  assert.equal((await other.post({action: 'answer', answer: pick, turn})).status, 'late');
  assert.equal((await holder.post({action: 'answer', answer: pick, turn})).status, 'valid');
  assert.equal(other.room().last.answer, pick);
  assert.equal(other.room().holder, other.room().you);
  assert(!/popAt|"key"|fuseEnd|"used"/.test(JSON.stringify(other.got)));
  // Then nothing is sent by anyone, and the flask pops by itself.
  t.mock.timers.tick(20000);
  assert.equal(holder.room().phase, 'over');
  assert.equal(holder.room().winner, holder.room().you);
  await settle();
  t.mock.timers.tick(2000); await settle(); // the last save
  const {writes} = ctx.clock;
  t.mock.timers.tick(600000);
  assert.equal(ctx.clock.writes, writes); // a finished game costs nothing while it waits
});

test('a restarted server carries the game on, and pages take its word for it', async t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1.8e12});
  const {room, ctx, env} = await server();
  await room.open('BCDF', false, {key: uuid(1)}); await room.enter({key: uuid(2)});
  const ada = await page(room, 1);
  await ada.post({action: 'start'});
  t.mock.timers.tick(1100); await settle();
  await ada.post({action: 'state', says: [{tag: 1, text: 'not saved yet'}]});
  const again = new Room(context(ctx.kept), env);
  await settle();
  const back = await page(again, 1);
  assert.equal(back.room().phase, 'play'); assert.equal(back.room().prompt, ada.room().prompt);
  assert(back.room().v > ada.room().v);
});

test('chat is sent once to each page, filtered, and a slur bans its network', async () => {
  const {room, lobby} = await server(), slur = ['n', 'i', 'g', 'g', 'e', 'r'].join('');
  await room.open('BCDF', true, {key: uuid(1), name: 'Ada'}); await room.enter({key: uuid(2), name: 'Bo'});
  const ada = await page(room, 1), bo = await page(room, 2);
  for (let i = 0; i < 2; i++) await ada.post({action: 'state', says: [{tag: 5, text: 'hi, call 408-555-0100'}]});
  await ada.post({action: 'settings', settings: {hearts: 5}});
  assert.deepEqual(bo.got.flatMap(message => message.chat ?? []).map(({name, text}) => [name, text]), [['Ada', 'hi, call [hidden]']]);
  for (let i = 0; i < 3; i++) await ada.post({action: 'state', says: [{text: 'again'}]});
  assert.deepEqual((await ada.post({action: 'state', says: [{tag: 9, text: 'again'}]})).refused, [9]);
  assert.equal(await lobby.admit('net2'), null);
  await bo.post({action: 'state', says: [{text: slur}]});
  assert.equal(bo.got.at(-1).by, 'slur'); assert(bo.socket.closed);
  assert.equal(ada.room().players.length, 1); assert(!JSON.stringify(ada.got).includes(slur));
  assert.equal((await lobby.admit('net2')).status, 403);
  const [ban] = await lobby.bans();
  assert.equal(ban.name, 'Bo');
  assert.deepEqual(await lobby.bans(ban.id), []);
  assert.equal(await lobby.admit('net2'), null);
});

test('public rooms are listed while they wait, kicks and bans hold, and an empty or idle room closes', async t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1.8e12});
  const {room, lobby, ctx} = await server();
  await room.open('BCDF', true, {key: uuid(1)});
  const two = await room.enter({key: uuid(2)});
  assert.deepEqual((await lobby.rooms()).map(({code, n}) => [code, n]), [['BCDF', 2]]);
  const ada = await page(room, 1), bo = await page(room, 2);
  await bo.post({action: 'kick', id: 1}); assert.equal(ada.room().players.length, 2); // only the host can
  await ada.post({action: 'kick', id: two.you}); assert.equal(bo.got.at(-1).by, 'kick');
  const back = await room.enter({key: uuid(2), browser: uuid(50)});
  await ada.post({action: 'ban', id: back.you});
  assert.equal((await room.enter({key: uuid(3), browser: uuid(50)})).status, 403);
  // Someone whose page stopped pinging leaves the lobby; someone still pinging stays until the room has idled out.
  await room.enter({key: uuid(4)});
  let turns = 0;
  while (ctx.clock.alarm && turns++ < 200) {
    t.mock.timers.setTime(ctx.clock.alarm); ada.socket.pinged = new Date(); ctx.clock.alarm = null;
    await room.alarm(); await settle();
    if (turns === 3) assert.equal(ada.room().players.length, 1);
  }
  assert.equal(ada.got.at(-1).gone, true); assert.equal(room.room, null); assert.equal(ctx.kept.size, 0);
  assert(Date.now() - 1.8e12 >= 1800000 && Date.now() - 1.8e12 < 1900000);
  assert.deepEqual(await lobby.rooms(), []);
  assert.equal((await room.enter({key: uuid(4)})).status, 404);
});

test('an unlisted answer goes to the AI on Vercel, with the timer stopped twice a turn at most', async t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1.8e12});
  const {room} = await server(), asked = [];
  t.mock.method(globalThis, 'fetch', async (url, {body}) => {
    asked.push(JSON.parse(body));
    return Response.json(asked.at(-1).answer.startsWith('fine') ? {status: 'valid', points: 60} : {status: 'invalid'});
  });
  await room.open('BCDF', false, {key: uuid(1)}); await room.enter({key: uuid(2)});
  const ada = await page(room, 1), bo = await page(room, 2);
  await ada.post({action: 'start'});
  t.mock.timers.tick(party.FIRST + 100);
  const [holder, other] = ada.room().holder === ada.room().you ? [ada, bo] : [bo, ada], {turn} = holder.room();
  const say = answer => holder.post({action: 'answer', answer, turn});
  assert.equal((await say('zzqx one')).status, 'invalid');
  assert(other.got.some(message => message.checking)); assert.equal(other.room().checking, false);
  await say('zzqx one'); // remembered, so not asked again
  await say('zzqx two'); await say('zzqx three');
  assert.deepEqual(asked.map(({party, answer, known}) => [party, answer, known]), [[true, 'zzqx one', false], [true, 'zzqx two', false], [true, 'zzqx three', true]]);
  assert.equal((await say('fine zzqx')).status, 'valid');
  assert.deepEqual([other.room().last.points, other.room().last.judged], [60, true]);
});

test('the AI judge takes Buffer Party’s prompts from its server, and only those it may play', async () => {
  const ask = async body => { let reply; await judge({method: 'POST', headers: {}, body}, {setHeader() {}, end(text) { reply = JSON.parse(text); }}); return reply; };
  process.env.GEMINI_API_KEY = 'test';
  try {
    const [, prompt] = party.promptPool(today())[0];
    await data('SET', judgmentKey(hash, prompt, 'zzqx'), '60');
    assert.deepEqual(await ask({party: true, prompt, answer: 'zzqx', known: true}), {status: 'valid', points: 60, judged: true});
    assert.equal((await ask({party: true, prompt, answer: 'zzqy', known: true})).status, 'unverified');
    assert.match((await ask({prompt, answer: 'zzqx'})).error ?? '', /Not a current/);
    assert.match((await ask({party: true, prompt: 'Name anything.', answer: 'zzqx'})).error, /Not a current/);
  } finally { delete process.env.GEMINI_API_KEY; }
});

test('nextDue is exactly when a room moves on by itself', () => {
  const DAY = 20816, room = party.newRoom('BCDF', true, {hearts: 1}, 0);
  for (const key of ['a', 'b', 'c']) party.join(room, {key}, 0);
  let steps = 0;
  while (room.phase !== 'over' && steps++ < 50) {
    const due = party.nextDue(room);
    assert(!party.advance(structuredClone(room), due - 1, DAY), 'too late at step ' + steps);
    assert(party.advance(room, due, DAY), 'too early at step ' + steps);
    for (const player of room.players) player.seen = due;
  }
  assert.equal(room.phase, 'over'); assert.equal(party.nextDue(room), Infinity);
});
