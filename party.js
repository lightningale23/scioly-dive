// The Buffer Party page (/buffer-party): the landing page, a room's lobby, the game and its result.
// The rules live on the server (party-room.js); this file draws the room it sends and posts what the player
// does. On Cloudflare (party-server/, through party-line.js) the server sends every change by itself; on Vercel
// (api/party.js) the page asks about once a second. The flask's timer is never sent, so nothing here knows when it
// will pop: the acid in the flask (party-flask.js) only shows how long this turn has lasted, and turns critical when a
// pop becomes possible.
import {buddies, METER, strainAt} from './party-buddies.js';
import {bubbles, burst, floatText, flash, fxOn, rain, shake} from './fx.js';
import {acidity, BREAKING, drawFlask, FLASK_H, FLASK_W, indicator, MENDING, REFILLING} from './party-flask.js';
import {partyChat} from './party-chat.js';
import {eventCategories} from './daily-balance.js';
import {partyLine} from './party-line.js';
import {partyHost, partyLive} from './features.js';

// Names for the CSS and the ticking only; the page never spells them out.
// How long the flask stays with whoever answered while the base goes in.
const LINGER = 550;
const STAGES = [[0, 'stable'], [.6, 'unstable'], [1, 'critical']];
const stageAt = (list, age) => list.filter(([from]) => age >= from).pop() ?? list[0];

// The table is a flat circle seen from an angle: a point at `angle` (0 right, 90° nearest you) and `reach`
// (1 at the seats) lands on screen nearer and bigger toward the front.
const TILT = .22;
function project({cx, cy, rx, ry}, angle, reach = 1) {
  const near = Math.sin(angle) * reach, scale = 1 / (1 - TILT * near);
  return [cx + rx * Math.cos(angle) * reach * scale, cy + ry * near * scale, scale];
}
const ring = (view, reach, drop = 0) => Array.from({length: 73}, (_, i) => {
  const [x, y] = project(view, Math.PI * 2 * i / 72, reach);
  return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (y + drop).toFixed(1);
}).join('');
const settingLabels = {hearts: 'Hearts', turn: 'Shortest turn', size: 'Players', topic: 'Topic'};
const settingChoices = {
  hearts: [1, 2, 3, 4, 5].map(n => [n, n + (n === 1 ? ' heart' : ' hearts')]),
  turn: [5, 8, 12].map(n => [n, n + ' seconds']),
  size: [2, 3, 4, 6, 8, 10].map(n => [n, 'Up to ' + n]),
  topic: ['All events', ...Object.keys(eventCategories)].map(name => [name, name]),
};
const rules = ['Everyone gets the same prompt. When you hold the flask, type an answer and press Enter (Go on a phone) to pass it on.',
  'No repeats: an answer someone already gave this round won’t count.',
  'The flask holds a bicarbonate buffer, and acid keeps dripping in. Each H⁺ uses up one blue HCO₃⁻ and fizzes off as CO₂. With none left, the pH crashes and it can break at any moment.',
  'A right answer pours in base: OH⁻ turns the CO₂ back into HCO₃⁻, and the mended buffer goes to the next player.',
  'Everyone shares one hidden timer of 10 to 30 seconds. It keeps running as the flask is passed, and starts over after a pop or with a new prompt. If it is nearly out, the next player still gets the shortest turn, usually 8 seconds. No turn lasts more than 8 seconds longer than that.',
  'Everyone sees what the player with the flask is typing.',
  'Holding it when it pops costs a heart. Wrong answers only cost time.',
  'After the first pop on a prompt, everyone else still in takes one more turn on it. Then a new prompt starts. If nobody pops for a minute, the next answer brings a new prompt.',
  'A new prompt sinks onto the table. Read it on the way down: you can answer once it settles, and the timer only starts then.',
  `Rarer answers score more, and every ${METER} points earns a heart. Each answer adds a section to your bar in its rarity’s color; a full bar is a heart.`,
  'The last player with a heart wins.',
  'Using a slur in the chat, an answer or your name bans your network from Buffer Party for 24 hours.',
  'Press / to chat with the room, or use the chat button. Everyone in the room sees your name and messages.'];

export function mountParty({app, draw, read, save, sound, escapeText, tierNames, tierColors, eventEmoji, chip, link, solo}) {
  // `solo` (party-solo.js, from the /dev page) stands in for the server: no seat to keep and no link to share.
  const closing = new AbortController(), until = {signal: closing.signal};
  // ?cloudflare tries the new server before it is switched on. On a developer's computer that is `wrangler dev`.
  const trying = !partyLive && new URLSearchParams(location.search).has('cloudflare'), here = location.pathname + (trying ? '?cloudflare' : '');
  const line = solo || !partyLive && !trying ? null : partyLine({
    host: location.hostname === 'localhost' ? 'http://localhost:8787' : partyHost,
    greeting: () => ({key, heard: chat.last()}),
    push: next => { failures = 0; if (!next.draft || next.v) take(next); else if (room) room.draft = next.draft; },
    dropped: () => { sent = {}; if (!code) return; failures++; if (failures === 3) say('Lost the signal. Trying again…'); wait(); },
  });
  const me = {name: '', buddy: Math.floor(Math.random() * buddies.length), ...read('party', {})};
  if (!buddies[me.buddy]) me.buddy = 0;
  // Lets a host's ban cover this browser's other tabs.
  if (!me.browser) { me.browser = crypto.randomUUID(); save('party', me); }
  // The seat is kept per tab, so a reload returns to the same room.
  const seat = solo ? null : (() => { try { return JSON.parse(sessionStorage.getItem('scioly-party-seat')); } catch { return null; } })();
  let code = null, key = seat?.key ?? crypto.randomUUID(), room = null, seen = {}, timer = null, asking = false, busy = false, failures = 0, litAt = 0, brokeAt = -BREAKING, mended = null, strain = 0, startsAt = null, stocked = false, stockedAt = -REFILLING, ending = null, screen = '', sent = {}, typing = {};
  const chat = partyChat({
    heard: () => sound('chat'),
    spoke: () => soon(),
    toAnswer: () => $('.answer')?.focus({preventScroll: true}),
  });
  // Names can be any length, so lines of text show a shortened one.
  const brief = name => { const letters = [...name]; return letters.length > 22 ? letters.slice(0, 21).join('') + '…' : name; };
  const keep = () => { if (solo) return; try { code ? sessionStorage.setItem('scioly-party-seat', JSON.stringify({code, key})) : sessionStorage.removeItem('scioly-party-seat'); } catch {} };
  const linked = () => solo ? undefined : /^#([a-z]{4})$/i.exec(location.hash)?.[1].toUpperCase();
  const $ = selector => app.querySelector(selector);
  // Only touches the page when the markup changed, so a poll never closes an open menu or restarts motion.
  const put = (element, html) => { if (element && element.shown !== html) { element.innerHTML = html; element.shown = html; } };

  async function post(body) {
    if (solo) return solo.post(body);
    if (line) return line.post({code, ...body});
    const response = await fetch('/api/party', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({key, code, heard: chat.last(), ...body}), signal: AbortSignal.timeout(18000)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || 'The party server did not answer. Try again.'), {status: response.status});
    return result;
  }
  function wait() {
    clearTimeout(timer);
    if (!code) return;
    // The Cloudflare server sends changes by itself: all that is left is to connect, and again if that is lost.
    if (line) { if (!line.on) timer = setTimeout(poll, failures ? Math.min(8000, 500 * 2 ** failures) : 0); return; }
    const pace = solo ? 200 : document.hidden ? 6000 : failures ? Math.min(8000, 1000 * 2 ** failures) : room?.phase === 'play' ? 800 : 1500;
    // Asks again right as a pause ends, so nobody misses the start of a new prompt's descent.
    if (!solo && room?.pop && room.phase === 'play' && !failures && !document.hidden) return void (timer = setTimeout(poll, Math.min(pace, Math.max(100, room.pop.left + 40))));
    timer = setTimeout(poll, pace);
  }
  // With a live connection, what is being typed and chat messages go out as they come, a few times a second at most.
  let going = null, again = false;
  function soon() { if (line && code) going ??= setTimeout(() => { going = null; poll(); }, 200); }
  async function poll() {
    if (asking) again = true;
    if (asking || !code) return;
    asking = true;
    const asked = code;
    try {
      // While holding the flask, what is typed so far goes along for the others to see.
      const input = $('.answer'), text = room?.holder === room?.you && room?.age >= 0 ? input?.value : undefined;
      const fresh = text !== undefined && (sent.turn !== room.turn ? text !== '' : sent.text !== text);
      if (fresh) sent = {turn: room.turn, text};
      // So do chat messages, which then cost no request or storage of their own.
      const says = chat.outgoing();
      const next = await post({action: 'state', ...(fresh && {draft: text, turn: room.turn}), ...(says.length && {says})});
      failures = 0;
      if (asked === code) chat.sent(says, next.refused);
      if (asked === code) take(next);
    } catch { sent = {}; if (!line) { failures++; if (failures === 3) say('Lost the signal. Trying again…'); } }
    asking = false;
    if (again) { again = false; soon(); }
    wait();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden || !code) return; if (line?.on) return line.check(); clearTimeout(timer); poll(); }, until);
  addEventListener('hashchange', () => { if (linked() && linked() !== code) location.reload(); }, until);

  // A room from the server. Replies can arrive out of order, so an older version is ignored.
  function take(next) {
    if (next.gone) return code ? lost(next.by) : undefined;
    if (!next.code || room && room.code === next.code && next.v < room.v) return;
    room = next; code = next.code;
    litAt = performance.now() - (next.age ?? 0);
    startsAt = next.startsIn == null ? null : performance.now() + next.startsIn;
    if (!solo && linked() !== code) history.replaceState(null, '', '#' + code);
    keep(); show();
    chat.take(next.chat, next.you, next.players?.find(entry => entry.id === next.you)?.name);
  }
  // Dropped from the room: a phone that slept through the lobby takes its seat again; otherwise it's over.
  async function lost(by) {
    const old = code;
    code = null; room = null; keep(); line?.close();
    if (by) {
      history.replaceState(null, '', here);
      return landing(by === 'limit' ? 'Buffer Party has used up today’s playing time, so this room closed. It opens again at midnight Pacific time. The Daily still works.' : by === 'slur' ? 'You used a slur, so your network is banned from Buffer Party for 24 hours.' : by === 'ban' ? `The host banned you from room ${old}.` : `The host kicked you out of room ${old}. You can join again with its code.`);
    }
    try { await enter({action: 'join', code: old}); } catch (error) { landing(error.message); }
  }
  async function enter(body) {
    const next = await post({name: me.name, buddy: me.buddy, browser: me.browser, ...body});
    seen = {}; take(next); wait();
  }
  // One at a time, in order, so a setting changed just before START still counts.
  let queue = Promise.resolve();
  const act = (action, more) => queue = queue.then(async () => {
    if (!code) return;
    try { take(await post({action, ...more})); } catch (error) { say(error.message); }
  });
  async function exit() {
    if (solo) return solo.quit();
    const old = code;
    clearTimeout(timer); code = null; room = null; keep();
    history.replaceState(null, '', here);
    landing();
    if (line) return line.leave();
    post({action: 'leave', code: old}).catch(() => {});
  }
  const say = text => { const note = $('.partyNote'); if (note) note.textContent = text; };

  // ---- Landing ----
  const buddyButtons = () => buddies.map(([face, name], i) => `<button type="button" data-buddy="${i}" aria-pressed="${i === me.buddy}"><span aria-hidden="true">${face}</span>${name}</button>`).join('');
  function landing(message = '') {
    if (message) scrollTo(0, 0);
    screen = 'landing'; chat.reset();
    const invited = linked();
    app.innerHTML = `<section class="party"><h1>BUFFER PARTY</h1>
      <p class="partyLead">Name an answer and pass the flask before the acid breaks the buffer. Last one standing wins.</p>
      <p class="partyNote" role="status">${escapeText(message)}</p>
      <div class="partyBox"><label>YOUR NAME<input id="partyName" autocomplete="nickname" placeholder="Name your diver" value="${escapeText(me.name)}"></label>
        <div class="buddies" role="group" aria-label="Pick a buddy">${buddyButtons()}</div></div>
      <div class="partyPair">
        <div class="partyBox partyStack"><h2>PLAY WITH FRIENDS</h2>
          <form class="partyJoin"><label>ROOM CODE<input id="partyCode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${invited ?? ''}"></label><button class="partyButton${invited ? ' main' : ''}">JOIN</button></form>
          <button class="partyButton${invited ? '' : ' main'}" data-party="host">HOST A PRIVATE ROOM</button></div>
        <div class="partyBox partyStack"><h2>PLAY WITH ANYONE</h2>
          <button class="partyButton" data-party="quick">QUICK PLAY</button><button class="partyButton" data-party="public">HOST A PUBLIC ROOM</button></div>
      </div>
      <div class="partyBox"><h2>PUBLIC ROOMS</h2><div id="partyRooms"><p>Looking for rooms…</p></div></div>
      <details class="partyBox"><summary>HOW TO PLAY</summary><ol class="partyRules">${rules.map(rule => '<li>' + rule + '</li>').join('')}</ol></details>
      <div class="partyFoot">${chip('/', '← DAILY DIVE')}</div></section>`;
    $('#partyName').oninput = event => { me.name = event.target.value; save('party', me); };
    $('.partyJoin').onsubmit = event => {
      event.preventDefault();
      const typed = $('#partyCode').value.trim().toUpperCase();
      if (!/^[A-Z]{4}$/.test(typed)) return say('A room code is four letters.');
      go({action: 'join', code: typed});
    };
    rooms();
    draw();
  }
  async function go(body) {
    if (busy) return;
    busy = true; say('Opening the room…');
    for (const button of app.querySelectorAll('.partyButton')) button.disabled = true;
    try { await enter(body); }
    catch (error) { say(error.message); for (const button of app.querySelectorAll('.partyButton')) button.disabled = false; }
    busy = false;
  }
  let roomsTimer;
  async function rooms() {
    clearTimeout(roomsTimer);
    if (screen !== 'landing') return;
    if (!document.hidden) {
      let resting;
      const list = await post({action: 'list'}).then(reply => { resting = reply.resting; return reply.rooms; }, () => null);
      if (screen !== 'landing') return;
      put($('#partyRooms'), resting ? `<p>${escapeText(resting)}</p>` : !list ? '<p>The room list is unavailable right now.</p>' : !list.length ? '<p>No public rooms are waiting. Start one with Quick play.</p>' :
        '<ul class="partyRooms">' + list.map(({code, n, size, topic, hearts}) => `<li><button class="partyButton" data-join="${escapeText(code)}" ${n >= size ? 'disabled' : ''}>${escapeText(topic)}<span>${hearts} ♥ · ${n} of ${size}</span></button></li>`).join('') + '</ul>');
    }
    roomsTimer = setTimeout(rooms, 10000);
  }

  // ---- Lobby ----
  const player = id => room.players.find(entry => entry.id === id);
  const face = entry => `<span aria-hidden="true">${buddies[entry.buddy][0]}</span>`;
  function lobby() {
    const host = room.host === room.you, staying = screen === 'lobby';
    if (!staying) {
      screen = 'lobby';
      app.innerHTML = `<section class="party"><h1>BUFFER PARTY</h1><div class="partyBox partyCode"></div><p class="partyNote" role="status"></p>
        <div class="partyBox"><h2 id="crewCount"></h2><ul class="partyCrew"></ul></div>
        <div class="partyBox"><h2>ROOM SETTINGS</h2><div class="partySettings"></div></div><div id="partyStart"></div><div class="chatSlot"></div>
        <details class="partyBox"><summary>HOW TO PLAY</summary><ol class="partyRules">${rules.map(rule => '<li>' + rule + '</li>').join('')}</ol></details>
        <div class="partyFoot"><button class="chip" data-party="leave">LEAVE ROOM</button></div></section>`;
      chat.place($('.chatSlot'), false);
      draw();
    }
    put($('.partyCode'), `<p>${room.open ? 'PUBLIC' : 'PRIVATE'} ROOM CODE</p><strong>${room.code}</strong><div class="row"${solo ? ' hidden' : ''}><button class="partyButton" data-party="copy">COPY LINK</button>${navigator.share ? '<button class="partyButton" data-party="share">SHARE…</button>' : ''}</div>`);
    // Someone came in or left while this page was on the lobby.
    const crew = room.players.length;
    if (staying && seen.crew && crew !== seen.crew) sound(crew > seen.crew ? 'join' : 'leave');
    seen.crew = crew;
    put($('#crewCount'), `PLAYERS ${room.players.length} OF ${room.settings.size}`);
    put($('.partyCrew'), room.players.map(entry => `<li class="${entry.id === room.you ? 'you' : ''}${entry.away ? ' away' : ''}">${face(entry)}<b title="${escapeText(entry.name)}">${escapeText(entry.name)}</b>${entry.id === room.host ? '<small>HOST</small>' : ''}${host && entry.id !== room.you ? `<button data-manage="${entry.id}" aria-label="Kick or ban ${escapeText(entry.name)}">⋯</button>` : ''}</li>`).join(''));
    put($('.partySettings'), Object.entries(settingChoices).map(([name, choices]) => host
      ? `<label>${settingLabels[name]}<select data-setting="${name}">${choices.map(([value, label]) => `<option value="${value}" ${room.settings[name] === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`
      : `<p>${settingLabels[name]}<br><b>${choices.find(([value]) => value === room.settings[name])?.[1] ?? room.settings[name]}</b></p>`).join(''));
    const enough = room.players.length > 1;
    const starting = room.startsIn != null ? `Starts by itself in ${Math.ceil(room.startsIn / 1000)} seconds.` : '';
    put($('#partyStart'), host ? `<button class="partyButton main" data-party="start" ${enough ? '' : 'disabled'}>${enough ? 'START' : 'WAITING FOR ANOTHER PLAYER'}</button>${starting && `<p class="partyLead">${starting}</p>`}`
      : `<p class="partyLead">${starting || 'Waiting for ' + escapeText(brief(player(room.host)?.name ?? 'the host')) + ' to start.'}</p>`);
  }

  // ---- Game ----
  const chatButton = '<button type="button" class="chip chatButton" data-party="chat" title="Press / to chat">CHAT</button>';
  function game() {
    const mine = player(room.you), ended = room.phase === 'over', playing = mine.hearts > 0 && !ended, dockKind = ended ? 'ended' : playing ? 'answer' : 'watch';
    if (screen !== 'game') {
      screen = 'game';
      app.innerHTML = `<section class="partyGame"><div class="partyTop"><span></span>${chatButton}<button class="chip" data-party="leave">LEAVE</button></div>
        <div class="partyTable"><div class="middle"><article class="promptCard"></article><p class="partySay" role="status"></p></div><svg class="bench" aria-hidden="true"><path class="side"/><path class="top"/><path class="grain"/><path class="beam"/></svg><ul class="seats"></ul><div class="flask" hidden><i><canvas width="${FLASK_W}" height="${FLASK_H}" aria-hidden="true"></canvas></i></div></div>
        <div class="partyDock"></div></section>`;
      chat.place($('.partyGame'), true);
      scrollTo(0, 0);
      draw();
    }
    const dock = $('.partyDock');
    if (dock.kind !== dockKind) {
      dock.kind = dockKind;
      // Keeps its height at the end, so the table doesn't move while the last flask breaks.
      dock.style.minHeight = ended ? dock.offsetHeight + 'px' : '';
      dock.innerHTML = playing ? `<form class="answerDock"><output class="guessFeedback" aria-live="polite"></output><div class="inputMeter"><input class="answer" maxlength="80" aria-label="Your answer" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="go"></div>${chatButton}</form>`
        : `<p class="partyWatch">${ended ? 'That’s the game!' : mine.answers || room.pop?.id === room.you || room.round > 1 ? 'You’re out. Watch how it ends!' : 'Watching this game. You’re in the next one.'} ${chatButton}</p>`;
      chat.take([], room.you);
      if (playing) {
        $('.answerDock').onsubmit = event => { event.preventDefault(); submit(); };
        $('.answer').oninput = soon;
        $('.answer').focus({preventScroll: true});
      }
    }
    const input = $('.answer'), waiting = room.age < 0;
    $('.partyTop span').textContent = `ROUND ${room.round}` + (room.lap ? ` · ${room.lap === 1 ? 'LAST TURN' : 'LAST ' + room.lap + ' TURNS'}` : '');
    put($('.promptCard'), `<p class="event">${eventEmoji[room.event] ?? ''} ${escapeText(room.event)}</p><h1>${escapeText(room.prompt)}</h1>`);
    if (seen.round !== room.round) {
      seen.round = room.round;
      if (input) { input.value = ''; feedback(''); }
    }
    const holding = room.holder === room.you;
    $('.partyGame').classList.toggle('mine', holding && !waiting);
    $('.partyGame').classList.toggle('waiting', waiting);
    if (input) input.placeholder = waiting ? 'Read the prompt…' : holding ? 'Your turn! Type an answer, then Enter' : 'Get an answer ready…';
    seats($('.seats'));
    if (waiting) sink(); else if (seen.sinking === room.round) settle();
    chat.turn(holding && !waiting);
    let begins = false;
    if (holding && !waiting && seen.turn !== room.turn) { seen.turn = room.turn; feedback(''); begins = true; soon(); }
    speak();
    const pop = popKey();
    if (pop && seen.pop !== pop) popped();
    seen.pop = pop ?? seen.pop;
    const last = room.last && room.round + ':' + room.last.turn;
    const answered = last && seen.last !== last;
    if (answered) scored();
    seen.last = last ?? seen.last;
    // Your turn is heard after the answer that passed the flask to you.
    if (begins) sound('turn', {delay: answered ? .3 : 0});
    tick();
  }
  // A new prompt sinks onto the table like something dropped in water, readable almost at once: it slips in
  // from above, then goes down slowly, swaying, with bubbles coming off it. It settles exactly when it can be answered, which is also when
  // the flask's timer starts, so no countdown is shown.
  let sinking = null;
  function sink() {
    const wait = litAt - performance.now();
    if (seen.sinking === room.round || wait < 200) return;
    seen.sinking = room.round;
    const round = room.round;
    setTimeout(() => begin(round), wait);
    if (!fxOn()) return;
    const card = $('.promptCard'), box = card.getBoundingClientRect(), drift = Math.min(200, Math.max(24, box.top - 8)), entry = box.bottom + 20 - drift, sway = Math.min(22, box.left + 4), steps = 30;
    $('.middle').classList.add('sinking');
    sinking = card.animate(Array.from({length: steps + 1}, (_, i) => {
      const left = 1 - i / steps, swing = i / steps * Math.PI * 3.5; // the sway dies out as it settles
      return {translate: `${(Math.sin(swing) * sway * left).toFixed(1)}px ${(-drift * (.6 * left + .4 * left ** 2) - entry * left ** 9).toFixed(1)}px`, rotate: (Math.cos(swing) * 3.2 * left).toFixed(2) + 'deg'};
    }), {duration: Math.max(150, wait - 30)});
  }
  function trail() {
    if (!sinking || Math.random() < .35) return;
    const box = $('.promptCard').getBoundingClientRect();
    if (box.top > 0) bubbles(box.left + box.width * Math.random(), box.top + 4, 2, 10);
  }
  function settle() {
    seen.sinking = null;
    sinking?.cancel(); sinking = null;
    $('.middle').classList.remove('sinking');
    sound('settle', {volume: .9});
    if (!fxOn()) return;
    const card = $('.promptCard'), box = card.getBoundingClientRect();
    card.animate([{translate: '0 0', scale: '1 1'}, {translate: '0 4px', scale: '1.015 .96', offset: .3}, {translate: '0 -2px', scale: '.995 1.01', offset: .65}, {translate: '0 0', scale: '1 1'}], {duration: 520, easing: 'ease-in-out'});
    card.animate([{boxShadow: '0 0 0 3px #ffe588,0 0 40px #ffe588'}, {boxShadow: '0 0 0 14px #ffe58800,0 0 40px #ffe58800'}], {duration: 600, easing: 'ease-out'});
    for (const x of [.04, .5, .96]) bubbles(box.left + box.width * x, box.bottom - 4, 3, 26);
  }
  // The first turn on a prompt begins between polls.
  function begin(round = room?.round) {
    if (screen === 'game' && room && !ending && room.round === round && room.age < 0 && performance.now() >= litAt - 5) { room.age = 0; show(); }
  }
  function seats(list) {
    const ids = room.players.map(entry => entry.id).join();
    if (list.ids !== ids) {
      list.ids = ids;
      list.innerHTML = room.players.map(entry => `<li class="seat" data-seat="${entry.id}"><span class="face" aria-hidden="true">${buddies[entry.buddy][0]}</span><b title="${escapeText(entry.name)}">${escapeText(entry.name)}</b><span class="hearts"></span><span class="heartMeter" aria-hidden="true"><i></i></span><span class="said"></span><span class="typing" aria-hidden="true" hidden><i></i></span><button type="button" class="manage" data-manage="${entry.id}" aria-label="Kick or ban ${escapeText(entry.name)}" title="Kick or ban" hidden>⋯</button></li>`).join('');
    }
    layout();
    for (const entry of room.players) {
      const element = list.querySelector(`[data-seat="${entry.id}"]`), out = entry.hearts < 1;
      element.className = 'seat' + (entry.id === room.you ? ' you' : '') + (entry.id === room.holder ? ' turn' : '') + (out ? ' out' : '') + (entry.away ? ' away' : '') + (ending?.crowned && entry.id === room.winner ? ' winner' : '');
      put(element.querySelector('.hearts'), out ? 'OUT' : `<span aria-hidden="true">${'♥'.repeat(entry.hearts)}</span><span class="srOnly">${entry.hearts} ${entry.hearts === 1 ? "heart" : "hearts"}</span>`);
      element.querySelector('.manage').hidden = room.host !== room.you || entry.id === room.you || Boolean(ending);
      // One section per answer, in its rarity's color, with a thin gap after each.
      let from = 0;
      const stops = entry.bar.map(([points, size]) => { const start = from, end = from += size / METER * 100, gap = end - Math.min(.9, size / METER * 25); return `${tierColors[points]} ${start}% ${gap}%,#0e192b ${gap}% ${end}%`; });
      // Under each card: that player's latest answer on this prompt, or the one that has just ended the last.
      const said = entry.said ?? (room.last?.id === entry.id ? room.last : null);
      put(element.querySelector('.said'), said ? escapeText(said.answer) : '');
      element.style.setProperty('--ink', tierColors[said?.points] ?? 'inherit');
      element.querySelector('.hearts').classList.toggle('many', entry.hearts > 4);
      element.style.setProperty('--full', entry.meter / METER * 100 + '%');
      element.style.setProperty('--bar', stops.length ? `linear-gradient(90deg,${stops.join()})` : 'none');
    }
  }
  const nameOf = id => id === room.you ? 'You' : escapeText(brief(player(id)?.name ?? 'Someone'));
  function speak() {
    let line;
    if (ending?.crowned) {
      const winner = player(room.winner);
      line = `<b>${room.winner === room.you ? 'YOU WIN!' : winner ? escapeText(brief(winner.name)) + ' WINS!' : 'GAME OVER'}</b>`;
    } else if (ending && !ending.popped) line = 'Nobody else is left in the game';
    else if (room.pop) {
      const you = room.pop.id === room.you, {examples} = room.pop;
      line = (room.pop.away ? nameOf(room.pop.id) + (you ? ' were' : ' was') + ' away too long' : 'POP! ' + nameOf(room.pop.id) + (room.pop.out ? (you ? ' are out' : ' is out') : (you ? ' lose' : ' loses') + ' a heart'))
        + (room.pop.done ? '' : '<small>Same prompt for ' + (room.lap === 1 ? 'one more player' : room.lap + ' more players') + '</small>')
        + (examples.length ? '<small>Nobody said: ' + examples.map(escapeText).join(' · ') + '</small>' : '')
        // A Krillion's fun fact waits for the pause: longer text during play would shrink the table.
        + (room.last?.fact ? `<small>${escapeText(room.last.answer)}: ${escapeText(room.last.fact)}</small>` : '');
    } else {
      const mine = room.holder === room.you, who = nameOf(room.holder);
      line = room.age < 0 ? '<b class="newPrompt">NEW PROMPT</b>' + (mine ? 'You go first' : who + ' goes first') : room.checking ? 'Checking that one…' : mine ? 'Your turn!' : who + '’s turn';
      if (room.last?.heart) line += `<small>${nameOf(room.last.id)} earned a heart!</small>`;
    }
    put($('.partySay'), line);
    $('.partySay').classList.toggle('pop', Boolean(room.pop) && !ending?.crowned && ending?.popped !== false);
  }
  // What the holder is typing shows under their card. It arrives a few letters at a time, so this types
  // them out in between.
  function typed() {
    if (!$('.seats')) return;
    const on = room.draft && room.holder != null && room.holder !== room.you;
    if (!on || typing.turn !== room.turn) typing = {turn: room.turn, shown: '', at: 0};
    if (on && room.draft.at >= typing.at) { typing.at = room.draft.at; typing.text = room.draft.text; }
    const goal = [...(on ? typing.text : '')], now = [...typing.shown];
    let same = 0;
    while (same < now.length && now[same] === goal[same]) same++;
    const left = now.length - same + goal.length - same, step = fxOn() ? Math.ceil(left / 6) : left;
    typing.shown = (now.length > same ? now.slice(0, Math.max(same, now.length - step)) : goal.slice(0, same + step)).join('');
    for (const seat of app.querySelectorAll('.seat')) {
      const line = seat.querySelector('.typing'), here = Number(seat.dataset.seat) === room.holder && typing.shown;
      line.hidden = !here;
      if (here && line.firstChild.textContent !== typing.shown) line.firstChild.textContent = typing.shown;
    }
  }
  const middle = id => { const box = $(`[data-seat="${id}"]`)?.getBoundingClientRect(); return box && [box.left + box.width / 2, box.top]; };
  const popKey = () => room.pop && [room.pop.round, room.pop.id, room.pop.out].join(':');
  function popped() {
    const at = middle(room.pop.id);
    // The flask breaks where it stands, if this page saw who was holding it.
    if (table?.holder === room.pop.id) brokeAt = performance.now();
    const mine = room.pop.id === room.you;
    sound('pop', {volume: mine ? 1 : .6, loss: !mine ? '' : room.pop.out ? 'out' : 'heart'});
    if (room.pop.id === room.you && $('.answer')) { $('.answer').value = ''; feedback(''); }
    if (!at) return;
    burst(at[0], at[1], {colors: ['#ff4d5e', '#ffab3d', '#d8ecf7'], count: 60, power: 1.4, emoji: ['💥', '🧪']});
    if (room.pop.id === room.you) { flash('#ff4d5e'); shake(2); }
  }
  function scored() {
    const {id, points} = room.last, at = middle(id);
    // Your own answers are louder than everyone else's.
    const volume = id === room.you ? 1 : .5;
    sound('catch', {points, volume});
    if (room.last.heart) sound('heart', {volume, delay: .6});
    // Base for the buffer, poured where this page last saw the flask.
    if (fxOn() && table?.holder === id) {
      mended = {at: performance.now(), from: Math.max(.35, strain), id};
      const flask = $('.flask i').getBoundingClientRect();
      setTimeout(() => { if (screen === 'game') burst(flask.left + flask.width / 2, flask.top + flask.height * .5, {colors: ['#2f6bff', '#2dc4b2', '#ffffff'], count: 18, power: .7}); }, 420);
    }
    if (!at) return;
    floatText('+' + points, at[0], at[1] + 10, tierColors[points]);
    if (points >= 85) burst(at[0], at[1] + 20, {colors: [tierColors[points], '#ffffff'], count: points === 100 ? 60 : 24, emoji: [eventEmoji[room.event] ?? '🧪']});
    if (points === 100) rain(['⚛️', '🦐', '🏅'], 20);
  }
  // Seats everyone evenly around the table, in turn order clockwise, with this player nearest the screen.
  let table = null;
  const angleOf = id => { const n = room.players.length, at = room.players.findIndex(entry => entry.id === id), front = room.players.findIndex(entry => entry.id === room.you); return Math.PI / 2 + (at - front) / n * Math.PI * 2; };
  function layout() {
    const box = $('.partyTable'), w = box.clientWidth, h = box.clientHeight, first = box.querySelector('.seat');
    if (!first || !w || !h) return;
    // With room for it, the prompt sits in the middle of the table; otherwise it goes above.
    const wide = w >= 620 && h >= 500, card = box.querySelector('.promptCard');
    box.classList.toggle('wide', wide);
    const sw = first.offsetWidth, sh = first.offsetHeight, top = wide ? 0 : card.offsetHeight + 6, mark = [w, h, sw, sh, card.offsetHeight, room.players.map(entry => entry.id)].join();
    if (table?.mark === mark && table.box === box) return;
    // The far seats rise 1/(1+TILT) of the depth above the middle and the near ones 1/(1-TILT) below it, and
    // each has a line for its answer below.
    const back = 1 / (1 + TILT), front = 1 / (1 - TILT), room4 = Math.max(60, h - top - sh * 1.12 - 28);
    const widest = (w - sw * 1.04) / 2 / 1.03, ry = Math.min(room4 / (back + front), widest * (wide ? .62 : 1)), rx = Math.min(widest, ry / .5);
    const spare = room4 - ry * (back + front), cy = top + sh * .52 + spare / 2 + ry * back, middle = box.querySelector('.middle');
    table = {mark, box, cx: w / 2, cy, rx, ry, sw, sh, top, half: wide ? card.offsetHeight / 2 + 8 : 16};
    middle.style.setProperty('--cy', cy - (wide ? 6 : 0) + 'px'); middle.style.setProperty('--wide', Math.min(430, rx * 1.05) + 'px');
    for (const entry of room.players) {
      const [x, y, scale] = project(table, angleOf(entry.id)), seat = box.querySelector(`[data-seat="${entry.id}"]`);
      seat.style.left = x + 'px'; seat.style.top = y + 'px'; seat.style.zIndex = Math.round(y);
      seat.dataset.side = x < w * .3 ? 'left' : x > w * .7 ? 'right' : '';
      seat.style.setProperty('--near', (.9 + (scale - back) / (front - back) * .22).toFixed(3));
    }
    const draw = (name, path) => box.querySelector('.' + name).setAttribute('d', path), thick = Math.max(8, ry * .13);
    draw('side', ring(table, .84, thick) + 'Z'); draw('top', ring(table, .84) + 'Z');
    draw('grain', ring(table, .5) + 'Z' + ring(table, .25) + 'Z');
    table.fresh = true;
  }
  // Where the flask stands: as near its holder as it can be without covering a card or the prompt, a little
  // smaller where there is no room. The acid bottle sticks out on one side (`flip` for the left).
  function spot() {
    const {cx, cy, rx, ry, sw, sh, half, top, box} = table, wide = box.classList.contains('wide'), angle = angleOf(room.holder), [hx, hy] = project(table, angle);
    const text = wide ? Math.min(430, rx * 1.05) / 2 : 105;
    const taken = [[cx - text, cy - half, cx + text, cy + half + (wide ? 34 : 14)], ...room.players.map(({id}) => {
      const [x, y, scale] = project(table, angleOf(id)), near = .9 + (scale - .82) / .46 * .22;
      // The holder's typing shows under the card.
      return [x - sw * near / 2 - 5, y - sh * near / 2 - 5, x + sw * near / 2 + 5, y + sh * near / 2 + (id === room.holder && id !== room.you ? 30 : 5)];
    })];
    let best = null;
    for (const size of [1, .85, .7, .55, .42]) {
      const tall = Math.min(124, Math.max(80, ry * .66)) * size;
      for (const flip of [hx > cx + 5, hx <= cx + 5]) for (let y = top + tall * 1.12; y < box.clientHeight; y += 6) for (let x = tall * .6; x < box.clientWidth - tall * .6; x += 6) {
        const area = [x - tall * (flip ? .57 : .42), y - tall * 1.1, x + tall * (flip ? .42 : .57), y];
        const covered = taken.reduce((sum, other) => sum + Math.max(0, Math.min(area[2], other[2]) - Math.max(area[0], other[0])) * Math.max(0, Math.min(area[3], other[3]) - Math.max(area[1], other[1])), 0);
        const off = Math.hypot((x - cx) / rx, (y - cy) / ry) > .9 ? 40 : 0;
        const cost = Math.hypot(x - hx, y - tall / 2 - hy) + covered * .4 + off + (1 - size) * 160;
        if (!best || cost < best.cost) best = {x, y, tall, flip, cost};
      }
    }
    return best ?? {x: cx, y: cy, tall: 40, flip: false};
  }
  // The light on the table, pointing at a player.
  function beam(id) {
    const angle = angleOf(id), [x1, y1] = project(table, angle - .2, .86), [x2, y2] = project(table, angle + .2, .86);
    $('.beam').setAttribute('d', `M${table.cx} ${table.cy}L${x1} ${y1}L${x2} ${y2}Z`);
  }
  // Slides the flask along the table to its holder and shows how long the turn has lasted: acid uses up the
  // buffer and the color turns, the screen's edge glows and the ticking speeds up. All of it follows the flask's
  // age this turn, never its hidden timer.
  let nextTick = 0;
  const ownStrain = () => strainAt(room.checking ? room.age : performance.now() - litAt, room.ready ?? room.settings.turn * 1000);
  // What the flask shows: this turn's strain, or for a moment after an answer, the last turn's being undone by the
  // base. Everything else (the glow, the ticking) starts over at once.
  function strained() {
    const now = performance.now(), own = ownStrain();
    if (mended && (now - mended.at >= MENDING || !fxOn())) mended = null;
    if (!mended) return own;
    const p = Math.min(1, Math.max(0, (now - mended.at) / MENDING - .12) / .7);
    return Math.max(own, mended.from * (1 - p * p * (3 - 2 * p)));
  }
  function paint() {
    const flask = $('.flask');
    if (!flask || flask.hidden || room?.phase !== 'play' && !ending) return;
    const now = performance.now(), since = (now - brokeAt) / BREAKING;
    drawFlask(flask.querySelector('canvas').getContext('2d'), {strain: strained(), time: now, moving: fxOn(),
      flip: flask.dataset.flip === 'true', broken: room.holder == null && since < 1 ? since : null, base: mended && room.holder != null ? (now - mended.at) / MENDING : null,
      refill: room.holder != null && now - stockedAt < REFILLING ? (now - stockedAt) / REFILLING : null});
  }
  function tick() {
    const flask = $('.flask');
    if (!flask || room?.phase !== 'play' && !ending) return;
    layout();
    const game = $('.partyGame'), holding = room.holder != null && table;
    if (room.checking) litAt = performance.now() - room.age;
    const age = (performance.now() - litAt) / 1000;
    strain = ownStrain();
    if (mended && performance.now() - mended.at >= MENDING) mended = null;
    const heat = strain < 1 ? strain * .7 : Math.min(1, strain - .3);
    const breaking = !holding && performance.now() - brokeAt < BREAKING;
    flask.hidden = !holding && !breaking;
    game.classList.toggle('idle', !holding && !ending?.crowned);
    const [, stage] = stageAt(STAGES, strain), color = ending?.crowned ? '#ffe588' : indicator(breaking ? 2 : acidity(strain));
    game.dataset.stage = breaking ? 'broken' : holding && (mended || performance.now() - stockedAt < REFILLING) ? 'mended' : !holding || age < 0 ? 'idle' : stage;
    game.style.setProperty('--heat', holding ? heat.toFixed(3) : ending?.crowned && room.winner === room.you ? .45 : 0); game.style.setProperty('--shade', color);
    game.style.setProperty('--beat', Math.max(.22, 1.1 - heat * .9).toFixed(2) + 's');
    if (!holding) { if (!fxOn()) paint(); table && (table.holder = null); stocked = false; return; }
    // The answer's base goes in where it was given; then the flask moves on.
    if (table.lit !== room.holder) beam(table.lit = room.holder);
    if (table.fresh || table.holder !== room.holder && !(mended && table.holder === mended.id && performance.now() - mended.at < LINGER)) {
      const moved = table.holder != null && table.holder !== room.holder;
      table.holder = room.holder; table.fresh = false;
      const {x, y, tall, flip} = spot(), arriving = !stocked && age < 1.5 && fxOn();
      if (!stocked && age < 1.5) sound('refill', {volume: .8});
      else if (moved) sound('pass');
      stocked = true;
      // A new flask drops in where it is needed instead of sliding from where the last one broke.
      flask.style.transition = arriving ? 'none' : '';
      flask.dataset.flip = flip;
      flask.style.left = x + 'px'; flask.style.top = y + 'px'; flask.style.setProperty('--tall', tall + 'px');
      if (arriving) {
        stockedAt = performance.now();
        paint();
        flask.firstChild.animate([{translate: '0 -120px', opacity: 0, easing: 'ease-in'}, {translate: '0 0', opacity: 1, offset: .6, easing: 'ease-out'}, {translate: '0 -10px', offset: .8, easing: 'ease-in'}, {translate: '0 0'}], {duration: REFILLING * .34});
      }
      if (moved && fxOn()) flask.firstChild.animate([{translate: '0 0'}, {translate: '0 -34px', offset: .45}, {translate: '0 0'}], {duration: 420, easing: 'ease-in-out'});
    }
    if (!fxOn()) paint();
    if (age < 0 || room.checking) return;
    const now = performance.now();
    // This runs every 100 ms, so each drip is scheduled just ahead to keep the rhythm even.
    if (now >= nextTick - 100) {
      const due = Math.max(now, nextTick);
      nextTick = due + Math.max(280, 1000 - heat * 800);
      sound('acid', {heat, critical: stage === 'critical', volume: room.holder === room.you ? 1 : .45, delay: (due - now) / 1000});
      if (strain > .6) { const box = flask.getBoundingClientRect(); bubbles(box.left + box.width / 2, box.top + 6, 2, 8); }
    }
  }
  const beat = setInterval(() => {
    // Nothing arrives while a public room waits to start, so the page counts down by itself.
    if (line && screen === 'lobby' && room && startsAt != null) { room.startsIn = Math.max(0, startsAt - performance.now()); lobby(); }
    if (screen !== 'game' || !room) return;
    if (ending) finale();
    else { begin(); tick(); trail(); }
    typed();
  }, 100);
  const painting = setInterval(() => { if (screen === 'game' && room && fxOn()) paint(); }, 40);

  function feedback(html, miss) {
    const output = $('.guessFeedback');
    if (output) { output.innerHTML = html; output.classList.toggle('miss', Boolean(miss)); }
  }
  async function submit() {
    const input = $('.answer'), typed = input.value.trim(), turn = room.turn, round = room.round;
    if (!typed || busy) return;
    if (room.holder === room.you && room.age < 0) return feedback('Wait for the prompt to settle.');
    if (room.pop || room.holder !== room.you) return feedback('Hold that thought until you have the flask.');
    busy = true; feedback('Checking…'); sound('ping');
    // readOnly, not disabled, so a phone's keyboard stays up.
    input.readOnly = true;
    let reply;
    try { reply = await post({action: 'answer', answer: typed, turn}); } catch (error) { reply = {status: 'error', message: error.message}; }
    busy = false; input.readOnly = false;
    if (reply.gone) return lost(reply.by);
    if (reply.room) take(reply.room);
    if (!input.isConnected || room?.round !== round) return;
    const shown = escapeText(typed);
    if (reply.status !== 'valid') sound(reply.status === 'suggestion' ? 'hint' : 'no');
    if (reply.status === 'valid') { input.value = ''; feedback(''); }
    else if (reply.status === 'suggestion') { input.value = reply.suggestion; feedback(`<s>${shown}</s> → <strong>${escapeText(reply.suggestion)}</strong><small>submit again to confirm · or edit</small>`); }
    else if (reply.status === 'late') feedback('Too late! The flask had moved on.', true);
    else { feedback({used: `“${shown}” was already said.`, invalid: `“${shown}” doesn’t count. Try another.`, unlisted: `“${shown}” isn’t on the list. (A real room would ask the AI.)`, unverified: `Could not verify “${shown}”. Try another.`}[reply.status] ?? escapeText(reply.message ?? 'Try again.'), true); input.select(); }
    input.focus({preventScroll: true});
  }

  // ---- The end of a game ----
  // The table stays up a few seconds: the last flask breaks, then the light turns to the winner, then it all
  // fades into the results. Only a page that was showing the game plays it.
  const LAST_POP = 2400, CROWN = 2800, FADE = 350;
  function finale() {
    const now = performance.now();
    if (!ending) {
      const popped = Boolean(room.pop) && seen.pop !== popKey();
      ending = {popped, crownAt: now + (popped ? LAST_POP : 1200)};
    }
    const crowns = !ending.crowned && now >= ending.crownAt;
    if (crowns) ending.crowned = true;
    if (now >= ending.crownAt + CROWN + (fxOn() ? FADE : 0)) { ending = null; return over(true); }
    game();
    $('.partyGame').classList.toggle('crowned', Boolean(ending.crowned));
    $('.partyGame').classList.toggle('leaving', now >= ending.crownAt + CROWN);
    if (!crowns) return;
    const won = room.winner === room.you, at = middle(room.winner);
    sound(won ? 'win' : 'end');
    if (!at) return;
    if (table) beam(room.winner);
    burst(at[0], at[1] + 20, {count: won ? 60 : 30, power: won ? 1.4 : 1, emoji: ['🏅', '🧪', eventEmoji[room.event] ?? '⚛️']});
    if (won) rain(['🏅', '🧪', '⚛️'], 22);
  }

  // ---- Result ----
  function over(arriving = false) {
    const winner = player(room.winner), won = room.winner === room.you, caller = room.open || room.host === room.you;
    if (screen !== 'over') {
      screen = 'over';
      if (document.activeElement?.matches('.answer')) document.activeElement.blur();
      app.innerHTML = '<section class="party' + (arriving ? ' arriving' : '') + '"><h1></h1><p class="partyLead"></p><p class="partyNote" role="status"></p><div class="partyBox partyTableBox"></div><div id="partyAgain"></div><div class="chatSlot"></div><div class="partyFoot"><button class="chip" data-party="leave">LEAVE ROOM</button></div></section>';
      chat.place($('.chatSlot'), false);
      scrollTo(0, 0);
      draw();
    }
    put($('.party h1'), won ? 'YOU WIN!' : winner ? escapeText(brief(winner.name)) + ' WINS' : 'GAME OVER');
    put($('.partyLead'), `${room.round} ${room.round === 1 ? 'round' : 'rounds'}${room.pop ? '. The last flask popped on ' + (room.pop.id === room.you ? 'you' : escapeText(brief(player(room.pop.id)?.name ?? 'someone who left'))) : ''}.`);
    const order = room.players.filter(entry => entry.answers || entry.id === room.winner || entry.id === room.pop?.id || entry.points).sort((a, b) => (b.id === room.winner) - (a.id === room.winner) || b.points - a.points);
    put($('.partyTableBox'), '<table class="partyScores"><thead><tr><th>PLAYER</th><th>RAREST ANSWER</th><th class="num">ANSWERS</th><th class="num">POINTS</th></tr></thead><tbody>' + order.map(entry =>
      `<tr class="${entry.id === room.winner ? 'won' : ''}"><td>${face(entry)} ${escapeText(entry.name)}</td><td>${entry.best ? escapeText(entry.best.answer) + `<small>${tierNames[entry.best.points]}</small>` : '–'}</td><td class="num">${entry.answers}</td><td class="num">${entry.points}</td></tr>`).join('') + '</tbody></table>');
    put($('#partyAgain'), caller ? '<button class="partyButton main" data-party="again">PLAY AGAIN</button>' : `<p class="partyLead">Waiting for ${escapeText(brief(player(room.host)?.name ?? 'the host'))} to start another.</p>`);
  }
  // The host's choice for one player, in the lobby or during a game.
  const box = document.createElement('dialog');
  box.className = 'partyManage'; box.setAttribute('aria-labelledby', 'manageTitle');
  function manage(id) {
    const who = player(id);
    if (!who || room.host !== room.you || id === room.you) return;
    box.who = id;
    box.innerHTML = `<h2 id="manageTitle">${face(who)} ${escapeText(brief(who.name))}</h2>
      <button type="button" class="partyButton" value="kick">KICK<small>Takes them out. They can join again.</small></button>
      <button type="button" class="partyButton ban" value="ban">BAN<small>Takes them out and keeps them out of this room.</small></button>
      <button type="button" class="partyButton" value="">CANCEL</button>`;
    document.body.append(box);
    if (!box.open) box.showModal();
  }
  box.addEventListener('click', event => {
    const choice = event.target.closest('button');
    if (!choice && event.target !== box) return;
    if (choice?.value) act(choice.value, {id: box.who});
    box.close();
  });
  box.addEventListener('close', () => { box.remove(); if (screen === 'game') $('.answer')?.focus({preventScroll: true}); });

  function show() {
    if (box.open && (!player(box.who) || room.host !== room.you || room.phase === 'over')) box.close();
    if (room.phase !== 'over') ending = null;
    if (room.phase === 'lobby') { seen = {crew: seen.crew}; lobby(); }
    else if (room.phase === 'play') game();
    else if (screen === 'game') finale();
    else over();
  }

  const invite = () => link + (trying ? '?cloudflare' : '') + '#' + code;
  async function copy() { try { await navigator.clipboard.writeText(invite()); say('Link copied.'); } catch { say(invite()); } }
  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    const {buddy, join, manage: who, party} = control.dataset;
    if (buddy) {
      me.buddy = Number(buddy); save('party', me);
      for (const button of app.querySelectorAll('[data-buddy]')) button.setAttribute('aria-pressed', String(button === control));
    }
    if (join) go({action: 'join', code: join});
    if (who) manage(Number(who));
    if (party === 'host') go({action: 'create', open: false});
    if (party === 'public') go({action: 'create', open: true});
    if (party === 'quick') go({action: 'quick'});
    if (party === 'start') act('start');
    if (party === 'again') act('again');
    if (party === 'leave') exit();
    if (party === 'chat') chat.open();
    if (party === 'copy') copy();
    if (party === 'share') navigator.share({title: 'Buffer Party', text: 'Join my Buffer Party on ScioKrillion. Room code ' + code, url: invite()}).catch(error => { if (error.name !== 'AbortError') copy(); });
  }, until);
  // "/" opens the chat, except where it is being typed into something.
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || !chat.element.isConnected) return;
    const at = document.activeElement;
    if (at?.matches('input,select,textarea') && !(at.matches('.answer') && !at.value)) return;
    event.preventDefault();
    chat.open();
  }, until);
  app.addEventListener('change', event => {
    const name = event.target.dataset.setting;
    if (name) act('settings', {settings: {[name]: name === 'topic' ? event.target.value : Number(event.target.value)}});
  }, until);

  // Takes the page away again, for the /dev page's other tools.
  const close = () => { closing.abort(); line?.close(); clearTimeout(timer); clearInterval(beat); clearInterval(painting); chat.stop(); box.close(); code = null; room = null; screen = ''; };
  if (solo) { me.name ||= 'You'; enter({action: 'create'}); return close; }
  landing();
  // Back to the room this tab was in, unless its link names another one.
  if (seat?.code && (!linked() || linked() === seat.code)) { code = seat.code; say('Back to your room…'); poll(); }
  return close;
}
