// Buffer Party's room chat. One element that moves between the lobby, the game and the results, so a
// half-typed message survives the change of screen. In the lobby and results it is a box on the page; in the
// game it stays out of the way: new messages show for a few seconds, and / or the chat button opens it.
const SHOWN_FOR = 7000;
// The server's limit on one player's messages (say in party-room.js), checked here first so the answer is instant.
const LIMIT = 4, LIMIT_FOR = 8000;

export function partyChat({send, toAnswer, heard}) {
  const element = document.createElement('section');
  element.className = 'partyChat';
  element.setAttribute('aria-label', 'Room chat');
  element.innerHTML = `<div class="chatHead"><b>CHAT</b><span class="chatTurn">YOUR TURN!</span><button type="button" class="chatClose" aria-label="Close chat">×</button></div>
    <ol class="chatLog" role="log" aria-live="polite"></ol><p class="chatNote" role="status"></p>
    <form><input class="chatInput" maxlength="200" aria-label="Chat message" placeholder="Say something…" autocomplete="off" enterkeyhint="send"><button>SEND</button></form>`;
  const $ = selector => element.querySelector(selector), log = $('.chatLog'), input = $('.chatInput');
  let messages = [], muted = new Set(), you = null, seen = 0, inGame = false, isOpen = false;
  // Messages on their way to the server, shown at once. Each goes when its saved copy comes back.
  let waiting = [], sends = 0, times = [], name = '', line = Promise.resolve();
  let picked = 0; // the tapped message, which shows its MUTE button where there is no mouse to hover with

  function draw() {
    const low = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.replaceChildren(...[...messages.filter(message => !muted.has(message.from)), ...waiting].map(message => {
      const line = document.createElement('li'), name = document.createElement('b'), text = document.createElement('span');
      name.textContent = message.name; text.textContent = message.text;
      line.append(name, ' ', text);
      line.dataset.id = message.id;
      line.classList.toggle('mine', message.from === you);
      line.classList.toggle('sending', message.id < 0);
      line.classList.toggle('picked', message.id === picked);
      line.classList.toggle('new', performance.now() - message.at < SHOWN_FOR);
      if (message.from !== you) {
        const mute = document.createElement('button');
        mute.type = 'button'; mute.className = 'chatMute'; mute.dataset.mute = message.from; mute.textContent = 'MUTE'; mute.ariaLabel = 'Mute ' + message.name;
        line.append(' ', mute);
      }
      return line;
    }));
    if (muted.size) {
      const line = document.createElement('li'), undo = document.createElement('button');
      line.className = 'chatMuted';
      undo.type = 'button'; undo.className = 'chatMute'; undo.dataset.mute = 'none'; undo.textContent = 'UNMUTE';
      line.append(muted.size + (muted.size === 1 ? ' player' : ' players') + ' muted ', undo);
      log.append(line);
    }
    if (low || !isOpen) log.scrollTop = log.scrollHeight;
    badge();
  }
  function badge() {
    if (isOpen || !inGame) seen = messages.at(-1)?.id ?? 0;
    const count = messages.filter(message => message.id > seen && message.from !== you && !muted.has(message.from)).length;
    for (const button of document.querySelectorAll('[data-party=chat]')) { const text = count ? 'CHAT ' + count : 'CHAT'; if (button.textContent !== text) button.textContent = text; button.classList.toggle('unread', count > 0); }
  }
  function open(focus = true) { isOpen = true; element.classList.add('open'); if (focus) input.focus({preventScroll: true}); log.scrollTop = log.scrollHeight; badge(); }
  function close() { isOpen = false; element.classList.remove('open'); $('.chatNote').textContent = ''; badge(); if (inGame) toAnswer(); }

  element.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) {
      const id = Number(event.target.closest('li')?.dataset.id) || 0;
      picked = id === picked ? 0 : id;
      for (const line of log.children) line.classList.toggle('picked', Boolean(picked) && Number(line.dataset.id) === picked);
      return;
    }
    if (button.matches('.chatClose')) close();
    const who = button.dataset.mute;
    if (who) { who === 'none' ? muted.clear() : muted.add(Number(who)); picked = 0; draw(); }
  });
  element.addEventListener('keydown', event => { if (event.key === 'Escape' && inGame) { event.stopPropagation(); close(); } });
  $('form').onsubmit = event => {
    event.preventDefault();
    const text = input.value.trim(), note = $('.chatNote');
    if (!text) { if (inGame) close(); return; }
    const now = performance.now();
    times = times.filter(at => now - at < LIMIT_FOR);
    if (times.length >= LIMIT) { note.textContent = 'Too fast! Wait a few seconds.'; return; }
    times.push(now);
    const message = {id: -++sends, from: you, name, text, at: now};
    waiting.push(message);
    input.value = ''; note.textContent = '';
    draw(); log.scrollTop = log.scrollHeight;
    // In a game, back to the answer box: the message has shown.
    if (inGame) close();
    // One at a time, so they arrive in order. One that fails comes back to the box with the reason.
    line = line.then(async () => {
      const problem = await send(text);
      if (!problem || !element.isConnected) return;
      waiting = waiting.filter(entry => entry !== message); draw();
      if (!input.value) input.value = text;
      if (inGame && !isOpen) open(false);
      note.textContent = problem;
    });
  };
  // Lines fade out of the closed chat by themselves.
  const fade = setInterval(() => {
    for (const line of log.querySelectorAll('.new')) { const message = [...messages, ...waiting].find(entry => entry.id === Number(line.dataset.id)); if (!message || performance.now() - message.at > SHOWN_FOR) line.classList.remove('new'); }
  }, 500);
  return {
    element, open,
    last: () => messages.at(-1)?.id ?? 0,
    // New messages from the server. The first batch after a reload is history, so it doesn't pop up.
    take(list = [], me, called = '') {
      you = me; name = called;
      const first = !messages.length, fresh = list.filter(message => message.id > (messages.at(-1)?.id ?? 0));
      if (!fresh.length) return;
      if (!(first && fresh.length > 1) && fresh.some(message => message.from !== me && !muted.has(message.from))) heard();
      messages = [...messages, ...fresh.map(message => ({...message, at: (message.from === me && waiting.shift()?.at) || performance.now() - (first && fresh.length > 1 ? SHOWN_FOR : 0)}))].slice(-60);
      draw();
    },
    // Whether people are chatting, so the page should ask for messages more often.
    lively: () => element.contains(document.activeElement) || messages.length > 0 && performance.now() - messages.at(-1).at < 20000,
    place(slot, game) {
      const typing = document.activeElement === input;
      inGame = game;
      element.classList.toggle('float', game);
      slot.append(element);
      if (game) { isOpen = false; element.classList.remove('open'); } else open(typing);
      log.scrollTop = log.scrollHeight;
      badge();
    },
    // Called as this player's turn begins.
    turn(on) {
      const begins = on && !element.classList.contains('turn');
      element.classList.toggle('turn', on);
      if (begins && inGame && isOpen && !input.value) close();
    },
    focused: () => element.contains(document.activeElement),
    reset() { messages = []; waiting = []; muted = new Set(); seen = 0; input.value = ''; log.replaceChildren(); element.remove(); },
    stop() { clearInterval(fade); element.remove(); },
  };
}
