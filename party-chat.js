// Buffer Party's room chat. One element that moves between the lobby, the game and the results, so a
// half-typed message survives the change of screen. In the lobby and results it is a box on the page; in the
// game it stays out of the way: new messages show for a few seconds, and / or the chat button opens it.
const SHOWN_FOR = 7000;

export function partyChat({send, toAnswer}) {
  const element = document.createElement('section');
  element.className = 'partyChat';
  element.setAttribute('aria-label', 'Room chat');
  element.innerHTML = `<div class="chatHead"><b>CHAT</b><span class="chatTurn">YOUR TURN!</span><button type="button" class="chatClose" aria-label="Close chat">×</button></div>
    <ol class="chatLog" role="log" aria-live="polite"></ol><p class="chatNote" role="status"></p>
    <form><input class="chatInput" maxlength="200" aria-label="Chat message" placeholder="Say something…" autocomplete="off" enterkeyhint="send"><button>SEND</button></form>`;
  const $ = selector => element.querySelector(selector), log = $('.chatLog'), input = $('.chatInput');
  let messages = [], muted = new Set(), you = null, seen = 0, inGame = false, isOpen = false, sending = false;

  function draw() {
    const low = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.replaceChildren(...messages.filter(message => !muted.has(message.from)).map(message => {
      const line = document.createElement('li'), name = document.createElement('b'), text = document.createElement('span');
      name.textContent = message.name; text.textContent = message.text;
      line.append(name, ' ', text);
      line.dataset.id = message.id;
      line.classList.toggle('mine', message.from === you);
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
    if (!button) return;
    if (button.matches('.chatClose')) close();
    const who = button.dataset.mute;
    if (who) { who === 'none' ? muted.clear() : muted.add(Number(who)); draw(); }
  });
  element.addEventListener('keydown', event => { if (event.key === 'Escape' && inGame) { event.stopPropagation(); close(); } });
  $('form').onsubmit = async event => {
    event.preventDefault();
    const text = input.value.trim(), note = $('.chatNote');
    if (!text) { if (inGame) close(); return; }
    if (sending) return;
    sending = true; note.textContent = '';
    const problem = await send(text);
    sending = false;
    if (problem) { note.textContent = problem; return; }
    if (input.value.trim() === text) input.value = '';
    // In a game, back to the answer box: the message has shown.
    if (inGame && !input.value) close();
  };
  // Lines fade out of the closed chat by themselves.
  const fade = setInterval(() => {
    for (const line of log.querySelectorAll('.new')) { const message = messages.find(entry => entry.id === Number(line.dataset.id)); if (!message || performance.now() - message.at > SHOWN_FOR) line.classList.remove('new'); }
  }, 500);
  return {
    element, open,
    last: () => messages.at(-1)?.id ?? 0,
    // New messages from the server. The first batch after a reload is history, so it doesn't pop up.
    take(list = [], me) {
      you = me;
      const first = !messages.length, fresh = list.filter(message => message.id > (messages.at(-1)?.id ?? 0));
      if (!fresh.length) return;
      messages = [...messages, ...fresh.map(message => ({...message, at: performance.now() - (first && fresh.length > 1 ? SHOWN_FOR : 0)}))].slice(-60);
      draw();
    },
    recent: () => messages.length > 0 && performance.now() - messages.at(-1).at < 20000,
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
    reset() { messages = []; muted = new Set(); seen = 0; input.value = ''; log.replaceChildren(); element.remove(); },
    stop() { clearInterval(fade); element.remove(); },
  };
}
