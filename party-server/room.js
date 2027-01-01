// One Buffer Party room on Cloudflare: a Durable Object that lives while its room does, holds every player's
// WebSocket and keeps the room in memory. The rules are party-room.js, the same as on Vercel; this file only says
// when they run and who hears about it. Every change is sent to everyone at once, so nobody polls.
// What the free plan charges for, and how little of it this uses:
// - Time awake. Only a game in progress keeps a timer (setTimeout); a lobby or a results screen has an alarm
//   instead, so the object sleeps and its sockets stay open.
// - Messages in, 20 to a request. Messages out are free, and the page's pings are answered without waking this.
// - Rows written: the room is saved at most once a second, so a restart (every deploy is one) loses a moment at most.
// A function of its base class, so the tests can run it without Cloudflare (test/party-server.test.js).
import {createHash} from 'node:crypto';
import {matchAnswer, normalize} from '../matching.js';
import {isClosedList} from '../catalog-data/closed-lists.js';
import {dailyDay} from '../daily-clock.js';
import {hasSlur} from '../party-slurs.js';
import {maskContacts, maskName, maskWords} from '../party-words.js';
import {accept, advance, bankFor, canAnswer, cleanDraft, cleanName, cleanSettings, isBanned, isUsed, join, kick, leave, newRoom, nextDue, outBy, pause, release, say, start, toLobby, view, HOLD} from '../party-room.js';

const IDLE = 1800000;          // a room closes this long after its last real action, however long its tabs stay open
const SAVE_AFTER = 1000, LIST_AGAIN = 120000;
const AI_PER_TURN = 2;         // new AI checks a turn, which stop the timer
const ASKS_PER_TURN = 8;       // and questions to Vercel at all, answers judged before included
const SOCKETS = 40, FLOOD = 150, FLOOD_FOR = 10000;
const hash = (text, length = 24) => createHash('sha256').update(text).digest('hex').slice(0, length);
const UUID = /^[\da-f-]{36}$/;
export const keyOf = key => UUID.test(key) ? hash(key) : null;
const browserOf = browser => UUID.test(browser) ? hash('browser:' + browser) : undefined;

export const partyRoom = Base => class extends Base {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx; this.env = env;
    this.room = null; this.draft = null; this.rates = new WeakMap(); this.asks = {};
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      this.room = await ctx.storage.get('room') ?? null;
      this.alarmAt = await ctx.storage.getAlarm();
      // Pages ignore an older version, and the last second before a restart may not have been saved.
      if (this.room) { this.room.version += 100; this.schedule(); }
    });
  }
  get lobby() { return this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')); }
  find(key) { return key && this.room?.players.find(player => player.key === key); }

  // ---- Called by the Worker ----
  // Opens the room with its first player. Null if the code is taken.
  async open(code, open, body) {
    if (this.room) return null;
    const now = Date.now();
    this.room = {...newRoom(code, open, body.settings, now), version: 0};
    return this.seat(body, now);
  }
  async enter(body) {
    if (!this.room) return {status: 404, error: 'No room has that code. It may have closed.'};
    const now = Date.now();
    this.refresh(now);
    if (isBanned(this.room, {key: keyOf(body.key), browser: browserOf(body.browser)})) return {status: 403, error: 'The host banned you from that room.'};
    return this.seat(body, now) ?? {status: 409, error: 'That room is full.'};
  }
  async seat(body, now) {
    const player = join(this.room, {key: keyOf(body.key), browser: browserOf(body.browser), name: maskName(cleanName(body.name)), buddy: body.buddy}, now);
    if (!player) return null;
    this.changed(now);
    await this.save();
    return view(this.room, player.id, now, this.draft);
  }

  // ---- Connections ----
  async fetch(request) {
    if (this.ctx.getWebSockets().length >= SOCKETS) return new Response('Too many connections', {status: 429});
    const {0: page, 1: socket} = new WebSocketPair();
    this.ctx.acceptWebSocket(socket);
    socket.serializeAttachment({network: request.headers.get('x-party-network')});
    return new Response(null, {status: 101, webSocket: page});
  }
  async webSocketMessage(socket, text) {
    if (typeof text !== 'string' || text.length > 4000) return socket.close(1009, 'Too long');
    const now = Date.now(), rate = this.rates.get(socket);
    if (!rate || now - rate.from > FLOOD_FOR) this.rates.set(socket, {from: now, count: 1});
    else if (++rate.count > FLOOD) return socket.close(1008, 'Too many messages');
    let body;
    try { body = JSON.parse(text); } catch { return; }
    if (!body || typeof body !== 'object') return;
    let reply;
    try { reply = await this.hear(socket, body, now); }
    catch (error) { console.error('Buffer Party failed:', error.message); reply = {error: 'The party server did not answer. Try again.'}; }
    if (reply && body.n) this.send(socket, {re: body.n, ...reply});
  }
  webSocketClose(socket, code) { try { socket.close(code >= 3000 && code < 5000 ? code : 1000); } catch {} }
  webSocketError() {}
  send(socket, value) { try { socket.send(JSON.stringify(value)); } catch {} }

  // A page's first message says who it is; the rest are what the player does. Returns the reply.
  async hear(socket, body, now) {
    const kept = socket.deserializeAttachment();
    if (body.action === 'hello') {
      kept.key = keyOf(body.key); kept.heard = Number(body.heard) || 0;
      socket.serializeAttachment(kept);
      const back = this.find(kept.key);
      if (back) back.seen = now;
      return void this.show(socket, now);
    }
    if (this.room && nextDue(this.room) <= now) this.run(); // a pop that came due a moment ago counts first
    const {room} = this, me = this.find(kept.key);
    if (!me) return void this.show(socket, now);
    me.seen = now;
    const says = body.action === 'state' && Array.isArray(body.says) ? body.says.slice(0, 4).filter(entry => typeof entry?.text === 'string') : [];
    // A slur that was sent, not just typed, goes nowhere: its sender is out and their network banned for a day.
    const slur = [...says.map(entry => entry.text), ...(body.action === 'answer' ? [body.answer] : [])].find(text => hasSlur(text));
    if (slur !== undefined) {
      kick(room, me.id, now, 'slur');
      this.changed(now);
      await this.lobby.ban(kept.network, {where: body.action === 'answer' ? 'answer' : 'chat', text: slur, name: me.name});
      return;
    }
    if (body.action === 'state') {
      const refused = [], before = room.chat?.at(-1)?.id;
      for (const {tag, text} of says) {
        const clean = maskWords(cleanDraft(text, 200).trim());
        if (say(room, me.id, room.open ? maskContacts(clean) : clean, now, Number(tag) || undefined)) refused.push(tag ?? 0);
      }
      if (room.chat?.at(-1)?.id !== before) this.changed(now);
      // What the holder has typed so far goes to the others by itself, since it changes several times a second.
      if (typeof body.draft === 'string' && canAnswer(room, me.id, body.turn, now)) {
        this.draft = {turn: room.turn, text: maskWords(cleanDraft(body.draft)), at: now};
        for (const other of this.ctx.getWebSockets()) if (other !== socket && other.deserializeAttachment()?.key) this.send(other, {draft: this.draft});
      }
      return refused.length ? {refused} : {ok: true};
    }
    if (body.action === 'answer') {
      if (typeof body.answer !== 'string' || !body.answer.trim() || body.answer.length > 80 || !Number.isInteger(body.turn)) return {error: 'Invalid answer'};
      return this.answer(kept.key, body.answer.trim(), body.turn, now);
    }
    const host = room.host === me.id, acts = {
      leave: () => leave(room, me.id, now),
      start: () => { if (room.phase === 'lobby' && host) { this.refresh(now); start(room, now, dailyDay(now)); } },
      // In a public room anyone can call the next game, since the host is a stranger who may be gone.
      again: () => { if (room.phase === 'over' && (room.open || host)) toLobby(room, now); },
      settings: () => {
        if (room.phase !== 'lobby' || !host) return;
        const next = cleanSettings(body.settings, room.settings);
        room.settings = {...next, size: Math.max(next.size, room.players.length)}; room.activeAt = now;
      },
      kick: () => { if (host && body.id !== me.id) kick(room, body.id, now); },
      ban: () => { if (host && body.id !== me.id) kick(room, body.id, now, true); },
    };
    if (!Object.hasOwn(acts, body.action)) return {error: 'Invalid request'};
    acts[body.action]();
    this.changed(now);
    return {ok: true};
  }

  // Judges one answer from the player holding the flask: the list first, then the AI, which Vercel asks
  // (api/judge.js), because the key, the limits and the verdicts given so far are there.
  async answer(key, typed, turn, now) {
    const {room} = this, holds = at => this.room === room && !room.hold && this.find(key) && canAnswer(room, this.find(key).id, turn, at);
    if (!holds(now)) return {status: 'late'};
    const {match, suggestion} = matchAnswer(bankFor(room), typed, room.prompt);
    if (match) {
      if (isUsed(room, match.canonical)) return {status: 'used'};
      accept(room, match, now);
      this.changed(now);
      return {status: 'valid'};
    }
    if (suggestion) return {status: 'suggestion', suggestion};
    if (isUsed(room, typed)) return {status: 'used'};
    if (isClosedList(room.prompt)) return {status: 'invalid'};
    if (this.asks.turn !== turn) this.asks = {turn, count: 0, known: new Map()};
    const {asks} = this, name = normalize(typed), {prompt} = room;
    let ruling = asks.known.get(name);
    if (!ruling) {
      if (++asks.count > ASKS_PER_TURN) return {status: 'unverified'};
      // The flask's timer stops while the AI may be thinking, at most twice a turn so nobody can stall.
      const fresh = room.checks < AI_PER_TURN;
      if (fresh) { pause(room, now); this.changed(now); }
      ruling = await this.ask(prompt, typed, fresh);
      if (ruling.status !== 'unverified') asks.known.set(name, ruling);
      now = Date.now();
      if (fresh && this.room === room && room.turn === turn && room.hold) { release(room, now); this.changed(now); }
    }
    if (!holds(now)) return {status: 'late'};
    if (ruling.status !== 'valid') return ruling;
    if (isUsed(room, typed)) return {status: 'used'};
    accept(room, {canonical: typed, points: ruling.points, judged: true}, now);
    this.changed(now);
    return {status: 'valid'};
  }
  async ask(prompt, answer, fresh) {
    try {
      if (!await this.lobby.mayAsk()) return {status: 'unverified'};
      const response = await fetch(this.env.JUDGE_URL, {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({party: true, prompt, answer, known: !fresh}), signal: AbortSignal.timeout(HOLD - 1500)});
      const {status, suggestion, points} = await response.json();
      if (status === 'suggestion' && suggestion) return {status, suggestion};
      if (status === 'valid' && points > 0) return {status, points};
      return {status: status === 'invalid' ? 'invalid' : 'unverified'};
    } catch { return {status: 'unverified'}; }
  }

  // ---- Time, saving and telling everyone ----
  // Who is still here: a page's pings are answered without waking this object, which notes only when.
  refresh(now) {
    for (const socket of this.ctx.getWebSockets()) {
      const player = this.find(socket.deserializeAttachment()?.key), pinged = this.ctx.getWebSocketAutoResponseTimestamp(socket);
      if (player && pinged) player.seen = Math.min(now, Math.max(player.seen, pinged.getTime()));
    }
  }
  // After anything happened: brings the room up to date, sends it to everyone and sets the clock.
  changed(now = Date.now()) {
    const {room} = this;
    this.refresh(now);
    advance(room, now, dailyDay(now));
    room.version++;
    if (!room.players.length) return this.close();
    for (const socket of this.ctx.getWebSockets()) this.show(socket, now);
    this.saving ??= setTimeout(() => this.save(), SAVE_AFTER);
    this.list(now);
    this.schedule(now);
  }
  // Sends one page the room as its player may see it, with only the chat it hasn't had.
  show(socket, now) {
    const kept = socket.deserializeAttachment();
    if (!kept?.key) return;
    const me = this.find(kept.key);
    if (!me) { this.send(socket, {gone: true, by: outBy(this.room, kept.key)}); socket.close(1000); return; }
    const seen = view(this.room, me.id, now, this.draft);
    seen.chat = seen.chat.filter(message => message.id > kept.heard);
    if (seen.chat.length) { kept.heard = seen.chat.at(-1).id; socket.serializeAttachment(kept); }
    this.send(socket, seen);
  }
  async save() {
    clearTimeout(this.saving); this.saving = null;
    if (this.room) await this.ctx.storage.put('room', this.room);
  }
  // A game needs its timer to the moment, and so does a public room about to start. Everything else can wait for
  // an alarm, which lets the object sleep. Setting one writes a row, so an alarm due sooner is left to ring.
  schedule(now = Date.now()) {
    clearTimeout(this.timer);
    const {room} = this, due = nextDue(room), exact = room.phase === 'play' || room.startAt;
    if (exact) this.timer = setTimeout(() => this.run(), Math.max(5, due - now));
    const wake = Math.max(now + 1000, Math.min(room.activeAt + IDLE, exact ? Infinity : due));
    if (this.alarmAt && this.alarmAt > now && this.alarmAt <= wake + 1000) return;
    this.alarmAt = wake;
    this.ctx.waitUntil(this.ctx.storage.setAlarm(wake));
  }
  run() {
    const now = Date.now(), {room} = this;
    if (!room) return;
    this.refresh(now);
    if (now - room.activeAt >= IDLE) return this.close();
    if (nextDue(room) <= now) return this.changed(now);
    this.list(now);
    this.schedule(now);
  }
  async alarm() { this.alarmAt = null; this.run(); }
  // Ends the room. Pages still open are told it is gone.
  close() {
    const {room} = this;
    clearTimeout(this.timer); clearTimeout(this.saving); this.saving = null;
    if (room.open) this.tell(null);
    const out = new Map(this.ctx.getWebSockets().map(socket => [socket, outBy(room, socket.deserializeAttachment()?.key)]));
    this.room = null; this.draft = null; this.alarmAt = null;
    for (const [socket, by] of out) { this.send(socket, {gone: true, by}); socket.close(1000); }
    this.ctx.waitUntil(this.ctx.storage.deleteAlarm().then(() => this.ctx.storage.deleteAll()));
  }
  // Keeps the list of public rooms right (lobby.js).
  list(now) {
    const {room} = this;
    if (!room.open) return;
    const {size, topic, hearts} = room.settings, entry = room.phase === 'lobby' ? {n: room.players.length, size, topic, hearts} : null, mark = JSON.stringify(entry);
    if (mark === this.mark && (!entry || now - this.listedAt < LIST_AGAIN)) return;
    this.mark = mark; this.listedAt = now;
    this.tell(entry, room.code);
  }
  tell(entry, code = this.room.code) { this.ctx.waitUntil(this.lobby.list(code, entry).catch(() => {})); }
};
