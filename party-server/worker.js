// Buffer Party's server on Cloudflare (party.sciokrillion.com): one Durable Object per room (room.js) and one for
// what rooms share (lobby.js). This part runs once per request: it lets a player in, then hands their
// WebSocket to the room. Settings are in wrangler.jsonc; build.mjs makes the bundle. It needs no secrets.
import {DurableObject} from 'cloudflare:workers';
import {createHash, randomInt} from 'node:crypto';
import {hasSlur, networkKey} from '../party-slurs.js';
import {partyLobby} from './lobby.js';
import {keyOf, partyRoom} from './room.js';

export class PartyRoom extends partyRoom(DurableObject) {}
export class PartyLobby extends partyLobby(DurableObject) {}

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells a word
const newCode = () => Array.from({length: 4}, () => LETTERS[randomInt(LETTERS.length)]).join('');
const ALLOWED = /^(https:\/\/sciokrillion\.com|http:\/\/localhost:\d+)$/;
// Cloudflare's free limits start over at midnight UTC.
const resting = () => `Buffer Party has used up today’s playing time. It opens again at ${new Date(Math.ceil(Date.now() / 86400000) * 86400000).toLocaleTimeString('en-US', {hour: 'numeric', timeZone: 'America/Los_Angeles'})} Pacific time. The Daily still works.`;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin'), known = ALLOWED.test(origin ?? ''), {pathname} = new URL(request.url);
    const reply = (status, value) => Response.json(value, {status, headers: {'Cache-Control': 'no-store', ...(known && {'Access-Control-Allow-Origin': origin, Vary: 'Origin'})}});
    const lobby = () => env.LOBBY.get(env.LOBBY.idFromName('lobby')), room = code => env.ROOMS.get(env.ROOMS.idFromName(code));
    try {
      if (pathname === '/') return reply(200, {ok: true, server: 'Buffer Party'});
      if (pathname === '/bans') {
        // From the /dev page, by way of Vercel (api/dive.js), which passes on the owner's key.
        const key = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
        if (createHash('sha256').update(key).digest('hex') !== env.DEV_KEY_HASH) return reply(401, {error: 'Password required.'});
        return reply(200, {bans: await lobby().bans((await request.json()).lift)});
      }
      if (!known) return reply(403, {error: 'Not from here'});
      const network = networkKey(request.headers.get('CF-Connecting-IP')) ?? '';
      const code = /^\/room\/([A-Z]{4})$/.exec(pathname)?.[1];
      if (code) {
        if (request.headers.get('Upgrade') !== 'websocket') return reply(426, {error: 'WebSocket required'});
        const headers = new Headers(request.headers);
        headers.set('x-party-network', network);
        return await room(code).fetch(new Request(request, {headers}));
      }
      if (pathname === '/rooms') return reply(200, {rooms: await lobby().rooms()});
      if (pathname !== '/enter' || request.method !== 'POST') return reply(404, {error: 'Not found'});
      const text = await request.text(), body = text.length < 8000 ? JSON.parse(text) : null;
      if (!body || typeof body !== 'object' || !keyOf(body.key)) return reply(400, {error: 'Invalid request'});
      const no = await lobby().admit(network);
      if (no) return reply(no.status, no);
      if (hasSlur(body.name, true)) {
        await lobby().ban(network, {where: 'name', text: body.name});
        return reply(403, {error: 'That name has a slur in it, so your network is banned from Buffer Party for 24 hours.'});
      }
      if (body.action === 'join') {
        const asked = String(body.code ?? '').toUpperCase();
        if (!/^[A-Z]{4}$/.test(asked)) return reply(400, {error: 'A room code is four letters.'});
        const seat = await room(asked).enter(body);
        return reply(seat.status ?? 200, seat);
      }
      if (body.action === 'quick') {
        const waiting = (await lobby().rooms()).filter(({n, size}) => n < size).sort((a, b) => b.n - a.n);
        for (const {code} of waiting.slice(0, 4)) { const seat = await room(code).enter(body); if (!seat.status) return reply(200, seat); }
        delete body.settings;
      } else if (body.action !== 'create') return reply(400, {error: 'Invalid request'});
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = newCode(), seat = await room(code).open(code, body.action === 'quick' || body.open === true, body);
        if (seat) return reply(200, seat);
      }
      throw new Error('No free code');
    } catch (error) {
      console.error('Buffer Party failed:', error.message);
      return reply(503, {error: /free tier|exceeded/i.test(error.message) ? resting() : 'The party server did not answer. Try again.'});
    }
  },
};
