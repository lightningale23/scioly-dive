// The Buffer Party page's side of the Cloudflare server (party-server/): one WebSocket to the room, which the
// server sends every change to, so the page never polls. Getting into a room is an ordinary request first.
// `push` gets what the server sends by itself, and `dropped` is called when the connection is lost.
const PING_EVERY = 6000, SILENT = 5000;
const NO_ANSWER = 'The party server did not answer. Try again.';

export function partyLine({host, greeting, push, dropped}) {
  let line = null, opening = null, asked = 0;
  const waiting = new Map();
  async function request(path, body) {
    // Sent as plain text, so the browser doesn't ask for permission first with a request of its own.
    const response = await fetch(host + path, {...(body && {method: 'POST', body: JSON.stringify(body)}), signal: AbortSignal.timeout(12000)}).catch(() => { throw new Error(NO_ANSWER); });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error || NO_ANSWER), {status: response.status});
    return result;
  }
  // Lets go of the connection. Only one that was lost, not one closed on purpose, is reported.
  function end(mine, lost) {
    if (!mine || mine.ended) return;
    mine.ended = true;
    clearInterval(mine.beat); clearTimeout(mine.check);
    if (line === mine) { line = null; opening = null; }
    for (const [id, {from, fail}] of waiting) if (from === mine) { waiting.delete(id); fail(new Error(NO_ANSWER)); }
    try { mine.close(); } catch {}
    if (lost) dropped();
  }
  // A phone can lose its connection without being told, so the page asks for a sign of life.
  function ping(mine) {
    if (mine.readyState !== 1 || mine.check) return;
    mine.send('ping');
    mine.check = setTimeout(() => end(mine, true), SILENT);
  }
  function open(code) {
    return opening ??= new Promise((done, fail) => {
      const mine = line = new WebSocket(host.replace(/^http/, 'ws') + '/room/' + code);
      mine.check = setTimeout(() => end(mine, true), SILENT);
      const heard = () => { clearTimeout(mine.check); mine.check = null; };
      mine.onopen = () => {
        heard();
        mine.send(JSON.stringify({action: 'hello', ...greeting()}));
        mine.beat = setInterval(() => ping(mine), PING_EVERY);
        done(mine);
      };
      mine.onmessage = ({data}) => {
        heard();
        if (mine.ended || data === 'pong') return;
        const {re, ...message} = JSON.parse(data), call = waiting.get(re);
        if (!re) return push(message);
        waiting.delete(re);
        if (message.error) call?.fail(new Error(message.error)); else call?.done(message);
      };
      mine.onclose = () => { fail(new Error(NO_ANSWER)); end(mine, true); };
    });
  }
  return {
    get on() { return line?.readyState === 1; },
    open,
    async post({action, code, ...body}) {
      if (action === 'list') return request('/rooms');
      if (['create', 'join', 'quick'].includes(action)) return request('/enter', {action, code, ...greeting(), ...body});
      const mine = await open(code);
      return new Promise((done, fail) => { waiting.set(++asked, {from: mine, done, fail}); mine.send(JSON.stringify({n: asked, action, ...body})); });
    },
    // Back from another tab or a locked phone: is it still connected?
    check() { if (line) ping(line); },
    leave() { if (line?.readyState === 1) line.send('{"action":"leave"}'); end(line); },
    close() { end(line); },
  };
}
