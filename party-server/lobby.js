// What Buffer Party's rooms on Cloudflare share, in one Durable Object: the list of public rooms, the networks
// banned for a slur, and two limits. It sleeps unless someone is arriving.
import {BAN_FOR} from '../party-slurs.js';

const LIST_FOR = 300000, TRIES = 80, TRIES_FOR = 600000;
// Questions to Vercel's AI judge a day. Each costs the Daily's database 1 or 2 commands of its 500,000 a month,
// and about 12 when the AI is really asked, which api/judge.js limits by itself.
const ASKS = 3000;
const day = () => new Date().toISOString().slice(0, 10);

export const partyLobby = Base => class extends Base {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.tries = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.waiting = await ctx.storage.get('rooms') ?? {};
      this.asks = await ctx.storage.get('asks') ?? {};
    });
  }
  // Whether someone may come in. Returns why not, or null.
  async admit(network) {
    const now = Date.now();
    if (this.tries.size > 5000) this.tries.clear();
    const tried = this.tries.get(network);
    // Generous, since a whole school can share one address.
    if (!tried || now - tried.from > TRIES_FOR) this.tries.set(network, {from: now, count: 1});
    else if (++tried.count > TRIES) return {status: 429, error: 'Too many tries. Wait a few minutes.'};
    const ban = network && await this.ctx.storage.get('ban:' + network), left = ban ? ban.at + BAN_FOR - now : 0;
    if (left <= 0) return null;
    const hours = Math.ceil(left / 3600000);
    return {status: 403, error: `Someone on your network used a slur, so it’s banned from Buffer Party for ${hours > 1 ? hours + ' more hours' : 'up to an hour more'}. The Daily still works.`};
  }
  async rooms() {
    const now = Date.now();
    return Object.entries(this.waiting).filter(([, room]) => now - room.at < LIST_FOR).map(([code, {n, size, topic, hearts}]) => ({code, n, size, topic, hearts}));
  }
  // A room's line in the list, or null to take it off.
  async list(code, entry) {
    const now = Date.now();
    if (!entry && !this.waiting[code]) return;
    this.waiting = Object.fromEntries(Object.entries(this.waiting).filter(([other, room]) => other !== code && now - room.at < LIST_FOR));
    if (entry) this.waiting[code] = {...entry, at: now};
    await this.ctx.storage.put('rooms', this.waiting);
  }
  async mayAsk() {
    if (this.asks.day !== day()) this.asks = {day: day(), count: 0};
    if (this.asks.count >= ASKS) return false;
    this.asks.count++;
    await this.ctx.storage.put('asks', this.asks);
    return true;
  }
  // What was said is kept with the ban, for the owner to judge mistakes by on /dev.
  async ban(network, {where, text, name}) {
    if (network) await this.ctx.storage.put('ban:' + network, {at: Date.now(), where, text: String(text).slice(0, 200), name: String(name ?? '').slice(0, 60)});
  }
  async bans(lift) {
    if (typeof lift === 'string') await this.ctx.storage.delete('ban:' + lift);
    const now = Date.now(), kept = [];
    for (const [key, ban] of await this.ctx.storage.list({prefix: 'ban:'})) {
      if (ban.at + BAN_FOR > now) kept.push({id: key.slice(4), ...ban, until: ban.at + BAN_FOR});
      else await this.ctx.storage.delete(key);
    }
    return kept.sort((a, b) => b.at - a.at);
  }
};
