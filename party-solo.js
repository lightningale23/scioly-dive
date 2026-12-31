// A one-player Buffer Party for the /dev page: the real rules (party-room.js) and the real page (party.js),
// but the room lives in this browser and bots fill the other seats, so it costs no storage and no AI checks.
// `post` answers the page's requests the way api/party.js does; `control` is what the DEV tab's buttons do.
import {matchAnswer} from './matching.js';
import {cleanDraft, say, accept, advance, alive, bankFor, canAnswer, cleanSettings, isUsed, join, newRoom, PROMPT_TIME, kick, start, toLobby, view} from './party-room.js';
import {buddyNames} from './party-buddies.js';

// How often each kind of bot fails to answer and lets the flask run.
export const BOT_MISSES = {sharp: 0, normal: .15, shaky: .5, silent: 1};

export function soloParty({day, bots = 4, skill = 'normal', now = Date.now, random = Math.random, run = true}) {
  const room = newRoom('TEST', false, {size: 10}, now());
  let me = null, plan = null, draft = null, echo = null, frozen = null, version = 1, last = now(), loop = null;
  const awake = at => { for (const player of room.players) player.seen = at; };
  const shown = () => ({...view(room, me, now(), draft), v: version, solo: true});
  const mine = () => room.players.find(player => player.id === me);

  // One step of time: the flask's timer, then whichever bot is holding it.
  function step() {
    const at = now(), passed = at - last;
    last = at;
    awake(at);
    if (frozen && room.phase === 'play' && !room.pop && at > room.litAt) { room.litAt += passed; room.fuseAt += passed; room.fuseEnd += passed; room.promptAt += passed; room.popAt += passed; if (plan) { plan.from += passed; plan.at += passed; } }
    if (advance(room, at, day, random)) version++;
    if (echo && at >= echo.at) { say(room, echo.id, echo.text, at); echo = null; version++; }
    if (room.phase !== 'play' || room.pop || room.holder === me) { plan = null; return; }
    if (plan?.turn !== room.turn) {
      // Bots name listed answers, never the Krillion.
      const open = bankFor(room).filter(entry => entry.points < 100 && !isUsed(room, entry.canonical));
      const from = Math.max(at, room.litAt) + 800, miss = !open.length || random() < BOT_MISSES[skill];
      plan = {turn: room.turn, from, at: from + 700 + random() * 3000, miss, pick: open[Math.floor(random() * open.length)]};
    }
    // They type it letter by letter; one that is going to miss gets stuck halfway.
    if (plan.pick && at >= plan.from) {
      const word = plan.pick.canonical, share = Math.min(plan.miss ? .5 : 1, (at - plan.from) / (plan.at - plan.from - 250));
      const text = word.slice(0, Math.ceil(word.length * share));
      if (draft?.turn !== room.turn || draft.text !== text) draft = {turn: room.turn, text, at};
    }
    if (plan.miss || at < plan.at) return;
    accept(room, plan.pick, at);
    version++;
  }
  function answer({answer, turn}) {
    const at = now(), typed = String(answer).trim();
    if (!canAnswer(room, me, turn, at)) return {status: 'late'};
    const {match, suggestion} = matchAnswer(bankFor(room), typed, room.prompt);
    if (suggestion) return {status: 'suggestion', suggestion};
    if (!match) return {status: 'unlisted'};
    if (isUsed(room, match.canonical)) return {status: 'used'};
    accept(room, match, at);
    return {status: 'valid'};
  }
  const acts = {
    create({name, buddy}) {
      const at = now();
      me = join(room, {key: 'me', name, buddy}, at).id;
      for (let i = 1; i <= Math.min(9, Math.max(1, bots)); i++) {
        const face = (buddy + i) % buddyNames.length;
        join(room, {key: 'bot' + i, name: buddyNames[face] + ' bot', buddy: face}, at);
      }
      start(room, at, day, random);
    },
    // Chat messages come with a poll. A bot answers now and then, so there is a chat to look at.
    state({says = []}) {
      if (!says.length) return;
      const at = now(), others = room.players.filter(player => player.id !== me), lines = ['beep boop', 'good luck!', 'my circuits are warming up', 'nice one', 'who brought the flask?'];
      const refused = says.filter(({tag, text}) => say(room, me, cleanDraft(text, 200).trim(), at, tag)).map(({tag}) => tag);
      if (refused.length < says.length && others.length) echo ??= {at: at + 1500, id: others[Math.floor(random() * others.length)].id, text: lines[Math.floor(random() * lines.length)]};
      return {refused};
    },
    start() { if (room.phase === 'lobby') start(room, now(), day, random); },
    again() { if (room.phase === 'over') toLobby(room, now()); },
    settings({settings}) {
      const next = cleanSettings(settings, room.settings);
      if (room.phase === 'lobby') room.settings = {...next, size: Math.max(next.size, room.players.length)};
    },
    kick({id}) { if (id !== me) kick(room, id, now()); },
    ban({id}) { if (id !== me) kick(room, id, now(), true); },
  };
  async function post(body) {
    step();
    const reply = body.action === 'answer' ? answer(body) : null;
    const more = reply ? null : acts[body.action]?.(body);
    if (room.fresh) advance(room, now(), day, random);
    if (body.action !== 'state') version++;
    return reply ? {...reply, room: shown()} : {...shown(), ...more};
  }

  // Makes this turn look some shortest turns old, with at least six more seconds to watch it.
  const age = turns => { const at = now(); room.litAt = at - turns * room.settings.turn * 1000; room.fuseAt = -1e9; room.popAt = Math.max(room.popAt, at + 6000); };
  const controls = {
    unstable: () => age(.6), critical: () => age(1),
    pop() { frozen = false; room.litAt = Math.min(room.litAt, now()); room.popAt = now(); },
    mine() { if (mine()?.hearts > 0) { if (room.lap && !room.lap.includes(me)) room.lap.unshift(me); room.holder = me; room.turn++; room.checks = 0; room.litAt = Math.max(room.litAt, now()); room.popAt = Math.max(room.popAt, room.litAt + 8000); } },
    heart() { if (mine()?.hearts > 0) mine().hearts++; },
    // Leaves one bot on its last heart, holding a flask that pops now.
    win() { for (const player of alive(room)) if (player.id !== me) player.hearts = 0; const [bot] = room.players.filter(player => player.id !== me); if (mine()?.hearts > 0 && bot) { bot.hearts = 1; room.holder = bot.id; room.turn++; controls.pop(); } },
  };
  // Returns whether the button did anything: most need a flask in play.
  function control(name, value) {
    step();
    if (name === 'skill') { if (Object.hasOwn(BOT_MISSES, value)) { skill = value; plan = null; } return true; }
    if (name === 'freeze') { frozen = Boolean(value); return true; }
    if (room.phase !== 'play' || room.pop || !Object.hasOwn(controls, name)) return false;
    controls[name]();
    version++;
    step();
    return true;
  }
  // For the DEV tab only: this is the hidden timer.
  const status = () => ({phase: room.phase, round: room.round, frozen: Boolean(frozen), holder: room.players.find(player => player.id === room.holder)?.name ?? null,
    popsIn: room.phase === 'play' && !room.pop ? Math.max(0, room.popAt - now()) : null, left: alive(room).length,
    promptIn: room.phase === 'play' && !room.lap ? Math.max(0, room.promptAt + PROMPT_TIME - now()) : null});
  if (run) loop = setInterval(step, 150);
  return {post, control, status, step, room, stop: () => clearInterval(loop)};
}
