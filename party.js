// The Buffer Party page (/buffer-party): the landing page, a room's lobby, the game and its result.
// The rules live on the server (party-room.js, api/party.js); this file draws the room it sends about once
// a second and posts what the player does. The flask's timer is never sent, so nothing here knows when it
// will pop: the flask's color and pH only show how long it has been going.
import {buddies} from './party-buddies.js';
import {burst, floatText, flash, fxOn, rain, shake} from './fx.js';
import {eventCategories} from './daily-balance.js';

// The flask, drawn from pixels: g is glass, w is the liquid, o a bubble in it.
const FLASK = ['..ggggggg..', '...g...g...', '...g...g...', '...g...g...', '...g...g...', '..g.....g..', '..gwwwwwg..', '.gwwwwowwg.', '.gwwowwwwg.', 'gwwwwwwwwwg', 'gwwwwwwowwg', 'gwowwwwwwwg', 'ggggggggggg'];
const flaskArt = '<svg viewBox="0 0 11 13" aria-hidden="true">' + FLASK.flatMap((row, y) => [...row].map((cell, x) => cell === '.' ? '' :
  `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${{g: '#d8ecf7', w: 'currentColor', o: '#ffffff'}[cell]}"/>`)).join('') + '</svg>';
// Universal indicator, from a fresh buffer to an exhausted one, by seconds since the flask was lit.
const INDICATOR = [[0, '#8f7bff'], [6, '#4aa8ff'], [11, '#3ddc84'], [16, '#d8e04a'], [21, '#ffab3d'], [26, '#ff4d5e']];
const settingLabels = {hearts: 'Hearts', turn: 'Shortest turn', size: 'Players', topic: 'Topic'};
const settingChoices = {
  hearts: [1, 2, 3, 5].map(n => [n, n + (n === 1 ? ' heart' : ' hearts')]),
  turn: [6, 8, 12].map(n => [n, n + ' seconds']),
  size: [2, 3, 4, 6, 8, 10].map(n => [n, 'Up to ' + n]),
  topic: ['All events', ...Object.keys(eventCategories)].map(name => [name, name]),
};
const rules = ['Everyone gets the same prompt. When you hold the flask, type an answer to pass it on.',
  'No repeats: an answer someone already gave this round won’t count.',
  'The flask pops after a hidden 10 to 30 seconds, and the timer keeps running as it is passed. If it is nearly out, the next player still gets a fair turn, a little shorter each time.',
  'Holding it when it pops costs a heart. Wrong answers only cost time.',
  'Rarer answers score more, and every 600 points earns a heart.',
  'The last player with a heart wins.'];

export function mountParty({app, draw, read, save, tone, escapeText, tierNames, tierColors, eventEmoji, chip, link}) {
  const me = {name: '', buddy: Math.floor(Math.random() * buddies.length), ...read('party', {})};
  if (!buddies[me.buddy]) me.buddy = 0;
  // The seat is kept per tab, so a reload returns to the same room.
  const seat = (() => { try { return JSON.parse(sessionStorage.getItem('scioly-party-seat')); } catch { return null; } })();
  let code = null, key = seat?.key ?? crypto.randomUUID(), room = null, seen = {}, timer = null, asking = false, busy = false, failures = 0, litAt = 0, screen = '';
  const keep = () => { try { code ? sessionStorage.setItem('scioly-party-seat', JSON.stringify({code, key})) : sessionStorage.removeItem('scioly-party-seat'); } catch {} };
  const linked = () => /^#([a-z]{4})$/i.exec(location.hash)?.[1].toUpperCase();
  const $ = selector => app.querySelector(selector);
  // Only touches the page when the markup changed, so a poll never closes an open menu or restarts motion.
  const put = (element, html) => { if (element && element.shown !== html) { element.innerHTML = html; element.shown = html; } };

  async function post(body) {
    const response = await fetch('/api/party', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({key, code, ...body}), signal: AbortSignal.timeout(18000)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || 'The party server did not answer. Try again.'), {status: response.status});
    return result;
  }
  function wait() {
    clearTimeout(timer);
    if (!code) return;
    const pace = document.hidden ? 6000 : failures ? Math.min(8000, 1000 * 2 ** failures) : room?.phase === 'play' ? 900 : 2200;
    timer = setTimeout(poll, pace);
  }
  async function poll() {
    if (asking || !code) return;
    asking = true;
    const asked = code;
    try {
      const next = await post({action: 'state'});
      failures = 0;
      if (asked === code) take(next);
    } catch { failures++; if (failures === 3) say('Lost the signal. Trying again…'); }
    asking = false;
    wait();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && code) { clearTimeout(timer); poll(); } });
  addEventListener('hashchange', () => { if (linked() && linked() !== code) location.reload(); });

  // A room from the server. Replies can arrive out of order, so an older version is ignored.
  function take(next) {
    if (next.gone) return lost();
    if (room && room.code === next.code && next.v < room.v) return;
    room = next; code = next.code;
    litAt = performance.now() - (next.age ?? 0);
    if (linked() !== code) history.replaceState(null, '', '#' + code);
    keep(); show();
  }
  // Dropped from the room: a phone that slept through the lobby takes its seat again; otherwise it's over.
  async function lost() {
    const old = code;
    code = null; room = null; keep();
    try { await enter({action: 'join', code: old}); } catch (error) { landing(error.message); }
  }
  async function enter(body) {
    const next = await post({name: me.name, buddy: me.buddy, ...body});
    seen = {}; take(next); wait();
  }
  async function act(action, more) {
    if (busy) return;
    busy = true;
    try { take(await post({action, ...more})); } catch (error) { say(error.message); }
    busy = false;
  }
  async function exit() {
    const old = code;
    clearTimeout(timer); code = null; room = null; keep();
    history.replaceState(null, '', location.pathname);
    landing();
    post({action: 'leave', code: old}).catch(() => {});
  }
  const say = text => { const note = $('.partyNote'); if (note) note.textContent = text; };

  // ---- Landing ----
  const buddyButtons = () => buddies.map(([face, name], i) => `<button type="button" data-buddy="${i}" aria-pressed="${i === me.buddy}"><span aria-hidden="true">${face}</span>${name}</button>`).join('');
  function landing(message = '') {
    screen = 'landing';
    const invited = linked();
    app.innerHTML = `<section class="party"><h1>BUFFER PARTY</h1>
      <p class="partyLead">Name an answer and pass the flask before the buffer breaks. Last one standing wins.</p>
      <p class="partyNote" role="status">${escapeText(message)}</p>
      <div class="partyBox"><label>YOUR NAME<input id="partyName" maxlength="14" autocomplete="nickname" placeholder="Name your diver" value="${escapeText(me.name)}"></label>
        <div class="buddies" role="group" aria-label="Pick a buddy">${buddyButtons()}</div></div>
      <div class="partyPair">
        <div class="partyBox partyStack"><h2>PLAY WITH FRIENDS</h2>
          <form class="partyJoin"><label>ROOM CODE<input id="partyCode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${invited ?? ''}"></label><button class="partyButton${invited ? ' main' : ''}">JOIN</button></form>
          <button class="partyButton${invited ? '' : ' main'}" data-party="host">HOST A PRIVATE ROOM</button></div>
        <div class="partyBox partyStack"><h2>PLAY WITH ANYONE</h2>
          <button class="partyButton" data-party="quick">QUICK PLAY</button><button class="partyButton" data-party="public">HOST A PUBLIC ROOM</button>
          <p>In public rooms you appear as your buddy, not your name.</p></div>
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
      const list = await post({action: 'list'}).then(reply => reply.rooms, () => null);
      if (screen !== 'landing') return;
      put($('#partyRooms'), !list ? '<p>The room list is unavailable right now.</p>' : !list.length ? '<p>No public rooms are waiting. Start one with Quick play.</p>' :
        '<ul class="partyRooms">' + list.map(({code, n, size, topic, hearts}) => `<li><button class="partyButton" data-join="${escapeText(code)}" ${n >= size ? 'disabled' : ''}>${escapeText(topic)}<span>${hearts} ♥ · ${n} of ${size}</span></button></li>`).join('') + '</ul>');
    }
    roomsTimer = setTimeout(rooms, 10000);
  }

  // ---- Lobby ----
  const player = id => room.players.find(entry => entry.id === id);
  const face = entry => `<span aria-hidden="true">${buddies[entry.buddy][0]}</span>`;
  function lobby() {
    const host = room.host === room.you;
    if (screen !== 'lobby') {
      screen = 'lobby';
      app.innerHTML = `<section class="party"><h1>BUFFER PARTY</h1><div class="partyBox partyCode"></div><p class="partyNote" role="status"></p>
        <div class="partyBox"><h2 id="crewCount"></h2><ul class="partyCrew"></ul></div>
        <div class="partyBox"><h2>ROOM SETTINGS</h2><div class="partySettings"></div></div><div id="partyStart"></div>
        <details class="partyBox"><summary>HOW TO PLAY</summary><ol class="partyRules">${rules.map(rule => '<li>' + rule + '</li>').join('')}</ol></details>
        <div class="partyFoot"><button class="chip" data-party="leave">LEAVE ROOM</button></div></section>`;
      draw();
    }
    put($('.partyCode'), `<p>${room.open ? 'PUBLIC' : 'PRIVATE'} ROOM CODE</p><strong>${room.code}</strong><div class="row"><button class="partyButton" data-party="copy">COPY LINK</button>${navigator.share ? '<button class="partyButton" data-party="share">SHARE…</button>' : ''}</div>`);
    put($('#crewCount'), `PLAYERS ${room.players.length} OF ${room.settings.size}`);
    put($('.partyCrew'), room.players.map(entry => `<li class="${entry.id === room.you ? 'you' : ''}${entry.away ? ' away' : ''}">${face(entry)}<b>${escapeText(entry.name)}</b>${entry.id === room.host ? '<small>HOST</small>' : ''}${host && entry.id !== room.you ? `<button data-remove="${entry.id}" aria-label="Remove ${escapeText(entry.name)}">×</button>` : ''}</li>`).join(''));
    put($('.partySettings'), Object.entries(settingChoices).map(([name, choices]) => host
      ? `<label>${settingLabels[name]}<select data-setting="${name}">${choices.map(([value, label]) => `<option value="${value}" ${room.settings[name] === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`
      : `<p>${settingLabels[name]}<br><b>${choices.find(([value]) => value === room.settings[name])?.[1] ?? room.settings[name]}</b></p>`).join(''));
    const enough = room.players.length > 1;
    const starting = room.startsIn != null ? `Starts by itself in ${Math.ceil(room.startsIn / 1000)} seconds.` : '';
    put($('#partyStart'), host ? `<button class="partyButton main" data-party="start" ${enough ? '' : 'disabled'}>${enough ? 'START' : 'WAITING FOR ANOTHER PLAYER'}</button>${starting && `<p class="partyLead">${starting}</p>`}`
      : `<p class="partyLead">${starting || 'Waiting for ' + escapeText(player(room.host)?.name ?? 'the host') + ' to start.'}</p>`);
  }

  // ---- Game ----
  function game() {
    const mine = player(room.you), playing = mine.hearts > 0, dockKind = playing ? 'answer' : 'watch';
    if (screen !== 'game') {
      screen = 'game';
      app.innerHTML = `<section class="partyGame"><div class="partyTop"><span></span><button class="chip" data-party="leave">LEAVE</button></div>
        <article class="promptCard"></article>
        <div class="partyTable"><ul class="seats"></ul><div class="flask" hidden>${flaskArt}<span></span></div><p class="partySay" role="status"></p></div>
        <div class="partyDock"></div></section>`;
      scrollTo(0, 0);
      draw();
    }
    const dock = $('.partyDock');
    if (dock.kind !== dockKind) {
      dock.kind = dockKind;
      dock.innerHTML = playing ? `<form class="answerDock"><output class="guessFeedback" aria-live="polite"></output><div class="inputMeter"><input class="answer" maxlength="80" aria-label="Your answer" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="go"></div><button class="diveSubmit" type="submit">PASS IT</button></form>`
        : `<p class="partyWatch">${mine.answers || room.pop?.id === room.you || room.round > 1 ? 'You’re out. Watch how it ends!' : 'Watching this game. You’re in the next one.'}</p>`;
      if (playing) {
        $('.answerDock').onsubmit = event => { event.preventDefault(); submit(); };
        $('.answer').focus({preventScroll: true});
      }
    }
    const input = $('.answer'), waiting = room.age < 0;
    $('.partyTop span').textContent = `ROUND ${room.round}`;
    put($('.promptCard'), `<p class="event">${eventEmoji[room.event] ?? ''} ${escapeText(room.event)}</p><h1>${escapeText(room.prompt)}</h1>`);
    if (seen.round !== room.round) {
      seen.round = room.round;
      if (input) { input.value = ''; feedback(''); }
    }
    const holding = room.holder === room.you;
    $('.partyGame').classList.toggle('mine', holding && !waiting);
    if (input) input.placeholder = holding ? 'Your turn! Type an answer…' : 'Get an answer ready…';
    seats($('.seats'));
    if (holding && !waiting && seen.turn !== room.turn) { seen.turn = room.turn; feedback(''); tone(660); }
    speak();
    const pop = room.pop && room.pop.round + ':' + room.pop.id;
    if (pop && seen.pop !== pop) popped();
    seen.pop = pop ?? seen.pop;
    const last = room.last && room.round + ':' + room.last.turn;
    if (last && seen.last !== last) scored();
    seen.last = last ?? seen.last;
    tick();
  }
  function seats(list) {
    const ids = room.players.map(entry => entry.id).join();
    if (list.ids !== ids) {
      list.ids = ids;
      list.innerHTML = room.players.map(entry => `<li class="seat" data-seat="${entry.id}"><span class="face" aria-hidden="true">${buddies[entry.buddy][0]}</span><b>${escapeText(entry.name)}</b><span class="hearts"></span><span class="heartMeter" aria-hidden="true"><i></i></span></li>`).join('');
    }
    for (const entry of room.players) {
      const element = list.querySelector(`[data-seat="${entry.id}"]`), out = entry.hearts < 1;
      element.className = 'seat' + (entry.id === room.you ? ' you' : '') + (entry.id === room.holder ? ' turn' : '') + (out ? ' out' : '') + (entry.away ? ' away' : '');
      put(element.querySelector('.hearts'), out ? 'OUT' : `<span aria-hidden="true">${'♥'.repeat(entry.hearts)}</span><span class="srOnly">${entry.hearts} ${entry.hearts === 1 ? "heart" : "hearts"}</span>`);
      element.style.setProperty('--full', entry.meter / 6 + '%');
    }
  }
  const nameOf = id => id === room.you ? 'You' : escapeText(player(id)?.name ?? 'Someone');
  function speak() {
    let line;
    if (room.pop) {
      const you = room.pop.id === room.you, {examples} = room.pop;
      line = (room.pop.away ? nameOf(room.pop.id) + (you ? ' were' : ' was') + ' away too long' : 'POP! ' + nameOf(room.pop.id) + (room.pop.out ? (you ? ' are out' : ' is out') : (you ? ' lose' : ' loses') + ' a heart'))
        + (examples.length ? '<small>Nobody said: ' + examples.map(escapeText).join(' · ') + '</small>' : '');
    } else {
      const {last} = room, turn = room.age < 0 ? 'Get ready. ' + (room.holder === room.you ? 'You go first!' : nameOf(room.holder) + ' goes first.')
        : room.checking ? 'Checking that one. The timer is stopped.' : room.holder === room.you ? 'You have the flask!' : nameOf(room.holder) + ' has the flask';
      line = turn + (last ? `<small style="--ink:${tierColors[last.points]}">${nameOf(last.id)}: “${escapeText(last.answer)}” <em>+${last.points} ${tierNames[last.points]}</em>${last.heart ? ' · earned a heart!' : ''}${last.fact ? '<br>' + escapeText(last.fact) : ''}</small>` : '');
    }
    put($('.partySay'), line);
  }
  const middle = id => { const box = $(`[data-seat="${id}"]`)?.getBoundingClientRect(); return box && [box.left + box.width / 2, box.top]; };
  function popped() {
    const at = middle(room.pop.id);
    tone(room.pop.id === room.you ? 90 : 150);
    if (!at) return;
    burst(at[0], at[1] - 30, {colors: ['#ff4d5e', '#ffab3d', '#d8ecf7'], count: 44, power: 1.2, emoji: ['💥', '🧪']});
    if (room.pop.id === room.you) { flash('#ff4d5e'); shake(2); }
  }
  function scored() {
    const {id, points} = room.last, at = middle(id);
    tone(points >= 60 ? 600 : 480);
    if (!at) return;
    floatText('+' + points, at[0], at[1] + 10, tierColors[points]);
    if (points >= 85) burst(at[0], at[1] + 20, {colors: [tierColors[points], '#ffffff'], count: points === 100 ? 60 : 24, emoji: [eventEmoji[room.event] ?? '🧪']});
    if (points === 100) rain(['⚛️', '🦐', '🏅'], 20);
  }
  // Moves the flask over its holder and colors it by how long it has been going.
  function tick() {
    const flask = $('.flask');
    if (!flask || room?.phase !== 'play') return;
    const target = room.holder != null && $(`[data-seat="${room.holder}"]`), age = (performance.now() - litAt) / 1000;
    flask.hidden = !target;
    if (!target) return;
    flask.style.left = target.offsetLeft + target.offsetWidth / 2 + 'px';
    flask.style.top = target.offsetTop + 'px';
    flask.classList.toggle('flip', target.offsetLeft + target.offsetWidth / 2 > flask.parentElement.offsetWidth - 90);
    const shade = INDICATOR.filter(([from]) => age >= from).pop() ?? INDICATOR[0];
    flask.style.color = shade[1];
    flask.style.setProperty('--beat', Math.max(.25, 1.2 - age * .04) + 's');
    flask.classList.toggle('lit', age >= 0); flask.classList.toggle('hot', age >= 21);
    flask.querySelector('span').textContent = age < 0 ? Math.ceil(-age) : 'pH ' + Math.max(2, 7.4 - Math.max(0, age) * .15).toFixed(1);
  }
  setInterval(() => {
    if (screen !== 'game' || !room) return;
    // The first turn begins between polls.
    if (room.age < 0 && performance.now() >= litAt) { room.age = 0; show(); } else tick();
  }, 200);

  function feedback(html, miss) {
    const output = $('.guessFeedback');
    if (output) { output.innerHTML = html; output.classList.toggle('miss', Boolean(miss)); }
  }
  async function submit() {
    const input = $('.answer'), typed = input.value.trim(), turn = room.turn, round = room.round;
    if (!typed || busy) return;
    if (room.pop || room.holder !== room.you || room.age < 0) return feedback('Hold that thought until you have the flask.');
    busy = true; feedback('Checking…');
    // readOnly, not disabled, so a phone's keyboard stays up.
    input.readOnly = true;
    let reply;
    try { reply = await post({action: 'answer', answer: typed, turn}); } catch (error) { reply = {status: 'error', message: error.message}; }
    busy = false; input.readOnly = false;
    if (reply.gone) return lost();
    if (reply.room) take(reply.room);
    if (!input.isConnected || room?.round !== round) return;
    const shown = escapeText(typed);
    if (reply.status === 'valid') { input.value = ''; feedback(''); }
    else if (reply.status === 'suggestion') { input.value = reply.suggestion; feedback(`<s>${shown}</s> → <strong>${escapeText(reply.suggestion)}</strong><small>submit again to confirm · or edit</small>`); }
    else if (reply.status === 'late') feedback('Too late! The flask had moved on.', true);
    else { feedback({used: `“${shown}” was already said.`, invalid: `“${shown}” doesn’t count. Try another.`, unverified: `Could not verify “${shown}”. Try another.`}[reply.status] ?? escapeText(reply.message ?? 'Try again.'), true); input.select(); }
    input.focus({preventScroll: true});
  }

  // ---- Result ----
  function over() {
    const winner = player(room.winner), won = room.winner === room.you, caller = room.open || room.host === room.you;
    if (screen !== 'over') {
      screen = 'over';
      if (document.activeElement?.matches('input')) document.activeElement.blur();
      app.innerHTML = '<section class="party"><h1></h1><p class="partyLead"></p><p class="partyNote" role="status"></p><div class="partyBox partyTableBox"></div><div id="partyAgain"></div><div class="partyFoot"><button class="chip" data-party="leave">LEAVE ROOM</button></div></section>';
      scrollTo(0, 0);
      tone(won ? 760 : 300);
      if (won && fxOn()) { burst(innerWidth / 2, innerHeight * .25, {count: 60, power: 1.4, emoji: ['🧪', '🏅', eventEmoji[room.event]]}); rain(['🏅', '🧪', '⚛️'], 22); }
      draw();
    }
    put($('.party h1'), won ? 'YOU WIN!' : winner ? escapeText(winner.name) + ' WINS' : 'GAME OVER');
    put($('.partyLead'), `${room.round} ${room.round === 1 ? 'round' : 'rounds'}${room.pop ? '. The last flask popped on ' + (room.pop.id === room.you ? 'you' : escapeText(player(room.pop.id)?.name ?? 'someone who left')) : ''}.`);
    const order = room.players.filter(entry => entry.answers || entry.id === room.winner || entry.id === room.pop?.id || entry.points).sort((a, b) => (b.id === room.winner) - (a.id === room.winner) || b.points - a.points);
    put($('.partyTableBox'), '<table class="partyScores"><thead><tr><th>PLAYER</th><th>RAREST ANSWER</th><th class="num">ANSWERS</th><th class="num">POINTS</th></tr></thead><tbody>' + order.map(entry =>
      `<tr class="${entry.id === room.winner ? 'won' : ''}"><td>${face(entry)} ${escapeText(entry.name)}</td><td>${entry.best ? escapeText(entry.best.answer) + `<small>${tierNames[entry.best.points]}</small>` : '–'}</td><td class="num">${entry.answers}</td><td class="num">${entry.points}</td></tr>`).join('') + '</tbody></table>');
    put($('#partyAgain'), caller ? '<button class="partyButton main" data-party="again">PLAY AGAIN</button>' : `<p class="partyLead">Waiting for ${escapeText(player(room.host)?.name ?? 'the host')} to start another.</p>`);
  }
  function show() {
    if (room.phase === 'lobby') { seen = {}; lobby(); }
    else if (room.phase === 'play') game();
    else over();
  }

  const invite = () => link + '#' + code;
  async function copy() { try { await navigator.clipboard.writeText(invite()); say('Link copied.'); } catch { say(invite()); } }
  app.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    const {buddy, join, remove, party} = control.dataset;
    if (buddy) {
      me.buddy = Number(buddy); save('party', me);
      for (const button of app.querySelectorAll('[data-buddy]')) button.setAttribute('aria-pressed', String(button === control));
    }
    if (join) go({action: 'join', code: join});
    if (remove) act('remove', {id: Number(remove)});
    if (party === 'host') go({action: 'create', open: false});
    if (party === 'public') go({action: 'create', open: true});
    if (party === 'quick') go({action: 'quick'});
    if (party === 'start') act('start');
    if (party === 'again') act('again');
    if (party === 'leave') exit();
    if (party === 'copy') copy();
    if (party === 'share') navigator.share({title: 'Buffer Party', text: 'Join my Buffer Party on ScioKrillion. Room code ' + code, url: invite()}).catch(error => { if (error.name !== 'AbortError') copy(); });
  });
  app.addEventListener('change', event => {
    const name = event.target.dataset.setting;
    if (name) act('settings', {settings: {[name]: name === 'topic' ? event.target.value : Number(event.target.value)}});
  });

  landing();
  // Back to the room this tab was in, unless its link names another one.
  if (seat?.code && (!linked() || linked() === seat.code)) { code = seat.code; say('Back to your room…'); poll(); }
}
