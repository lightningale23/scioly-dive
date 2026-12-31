import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/party.js';
import {featuredDailies} from '../features.js';
import {data, swap, today} from '../dive-storage.js';
import {partyQuestions} from '../answer-bank.js';
import * as party from '../party-room.js';
import {maskContacts, maskName, maskWords} from '../party-words.js';

const DAY = 20816, half = () => 0.5;
function game(names = ['Ada', 'Bo', 'Cy'], settings = {hearts: 2}) {
  const room = party.newRoom('BCDF', false, settings, 0);
  names.forEach((name, i) => party.join(room, {key: 'k' + i, name, buddy: i}, 0));
  assert(party.start(room, 0, DAY, half));
  return room;
}
const awake = (room, now) => room.players.forEach(player => { player.seen = now; });
const free = room => party.bankFor(room).find(entry => !party.isUsed(room, entry.canonical));

test('party prompts never spoil the live Daily or one planned for the next two weeks', () => {
  for (const day of [DAY, today()]) {
    const pool = party.promptPool(day).map(([, prompt]) => prompt);
    assert(pool.length > 50);
    for (let d = day; d <= day + 14; d++) for (const [, prompt] of featuredDailies[d] ?? []) assert(!pool.includes(prompt), prompt);
  }
  for (const topic of party.TOPICS) assert(party.promptPool(DAY, topic).length >= 5, topic);
  // Its own prompts are always in, whatever the day.
  const own = partyQuestions.flatMap(([, rows]) => rows.map(row => row.prompt)), pool = new Set(party.promptPool(DAY).map(([, prompt]) => prompt));
  for (const prompt of own) assert(pool.has(prompt), prompt);
});

test('the timer keeps running as the flask is passed, with a fair minimum turn', () => {
  const room = game(), first = room.holder, popAt = room.popAt;
  assert.equal(room.fuseEnd, party.FIRST + 20000);
  assert.equal(popAt, party.FIRST + 14000); // nobody holds it that long
  assert(!party.canAnswer(room, first, room.turn, party.FIRST - 1));
  assert(party.canAnswer(room, first, room.turn, party.FIRST));
  party.accept(room, free(room), party.FIRST + 1000, half);
  assert.equal(party.view(room, 1, party.FIRST + 1500).age, 500); // the page's flask starts over
  assert.equal(room.fuseEnd, party.FIRST + 20000); // the shared timer goes on
  assert.equal(room.popAt, party.FIRST + 15000);
  assert.notEqual(room.holder, first);
  party.accept(room, free(room), popAt - 1000, half);
  assert.equal(room.popAt, popAt - 1000 + 8000 + party.LAG); // nearly out: topped up to the shortest turn
  const slow = game(undefined, {turn: 12});
  assert(slow.popAt >= party.FIRST + 12000);
});

test('after a pop everyone else still takes a turn on the prompt, then a new one starts', () => {
  const room = game(), [a, b, c] = room.players.map(player => player.id), {prompt} = room, hearts = id => room.players.find(player => player.id === id).hearts;
  assert.equal(room.holder, a);
  awake(room, room.popAt);
  assert(!party.advance(room, room.popAt - 1, DAY, half));
  assert(party.advance(room, room.popAt, DAY, half));
  assert.equal(hearts(a), 1);
  assert.deepEqual([room.pop.done, room.pop.examples.length, party.view(room, a, 0).lap], [false, 0, 2]); // no spoilers yet
  assert(!party.canAnswer(room, a, room.turn, room.popAt));
  let now = room.pop.until;
  party.advance(room, now, DAY, half);
  assert.deepEqual([room.pop, room.holder, room.prompt, room.round], [null, b, prompt, 1]);
  // Bo answers, then Cy pops too: the prompt is finished.
  const said = free(room); party.accept(room, said, now + 100);
  assert.deepEqual([room.holder, room.prompt], [c, prompt]);
  now = room.popAt; awake(room, now); party.advance(room, now, DAY, half);
  assert.deepEqual([hearts(c), room.pop.done, room.pop.examples.length], [1, true, 3]);
  const over = room.pop.until; party.advance(room, over, DAY, half);
  assert.deepEqual([room.holder, room.round, room.lap], [a, 2, null]);
  assert(!party.canAnswer(room, a, room.turn, over + party.SWITCH - 1));
  assert.notEqual(room.prompt, prompt);
});

test('a prompt nobody pops on changes with the first answer after its time is up', () => {
  const room = game(), {prompt} = room, end = party.FIRST + party.PROMPT_TIME;
  for (let now = party.FIRST; now < end; now += 7000) { party.accept(room, free(room), now); party.advance(room, now, DAY, half); assert.deepEqual([room.prompt, room.round], [prompt, 1]); }
  awake(room, end); assert(!party.advance(room, end + 1, DAY, half)); // nobody is cut off mid-turn
  party.accept(room, free(room), end + 500); party.advance(room, end + 500, DAY, half);
  assert.equal(room.round, 2); assert.notEqual(room.prompt, prompt);
  assert.equal(room.litAt, end + 500 + party.SWITCH); // time to read it
  assert.equal(room.fuseEnd, room.litAt + 20000); // and the timer waits for it to settle
});

test('an answer or a leaver can end the last lap', () => {
  for (const end of ['answer', 'leave']) {
    const room = game(), [a, b, c] = room.players.map(player => player.id), {prompt} = room;
    awake(room, room.popAt); party.advance(room, room.popAt, DAY, half);
    const now = room.pop.until; party.advance(room, now, DAY, half);
    party.accept(room, free(room), now);
    assert.equal(room.holder, c);
    if (end === 'answer') party.accept(room, free(room), now + 50); else party.leave(room, c, now + 50);
    party.advance(room, now + 50, DAY, half);
    assert.deepEqual([room.holder, room.round, room.litAt], [a, 2, now + 50 + party.SWITCH]);
    assert.notEqual(room.prompt, prompt);
    assert(room.last); // the answer that ended it still shows
    assert(b);
  }
});

test('the last player with a heart wins, and the room can play again', () => {
  const room = game(['Ada', 'Bo'], {hearts: 1}), loser = room.holder;
  awake(room, room.popAt);
  party.advance(room, room.popAt, DAY, half);
  assert.equal(room.phase, 'over');
  assert.notEqual(room.winner, loser);
  party.toLobby(room, room.popAt);
  assert(party.start(room, room.popAt, DAY, half));
});

test('450 points earn a heart, up to four or one more than the start', () => {
  const room = game(['Ada', 'Bo'], {hearts: 3}), [ada] = room.players;
  ada.meter = 440; room.holder = ada.id;
  party.accept(room, {canonical: 'x', points: 60}, 5000);
  assert.deepEqual([ada.hearts, ada.meter, room.last.heart], [4, 50, true]);
  ada.meter = 440; room.holder = ada.id;
  party.accept(room, {canonical: 'y', points: 60}, 5000);
  assert.deepEqual([ada.hearts, ada.meter, room.last.heart], [4, 450, false]);
  // Rooms start with three hearts, and a fourth can be earned.
  const usual = game(['Bo', 'Cy'], {}), [first] = usual.players;
  assert.equal(first.hearts, 3);
  first.meter = 440; usual.holder = first.id;
  party.accept(usual, {canonical: 'x', points: 60}, 5000);
  assert.equal(first.hearts, 4);
});

test('each answer adds a section to the meter, and a heart uses up the oldest', () => {
  const room = game(['Ada', 'Bo'], {hearts: 2}), [ada] = room.players;
  const say = (points, i) => { room.holder = ada.id; party.accept(room, {canonical: 'a' + i, points}, 5000); };
  [10, 30, 60, 85, 100].forEach(say);
  assert.deepEqual(party.view(room, 1, 5000).players[0].bar, [[10, 10], [30, 30], [60, 60], [85, 85], [100, 100]]);
  [100, 100, 85, 85].forEach((points, i) => say(points, 'b' + i)); // 655 in all: one heart and 205 left
  assert.deepEqual([ada.hearts, ada.meter, ada.bar], [3, 205, [[100, 35], [85, 85], [85, 85]]]);
});

test('an AI check stops the timer, and one that never returns lets it run again', () => {
  const room = game(), popAt = room.popAt;
  party.pause(room, 10000); party.release(room, 13000);
  assert.equal(room.popAt, popAt + 3000);
  assert.equal(party.view(room, 1, 13000).age, 10000 - party.FIRST); // the gauge skips the pause too
  party.pause(room, popAt); awake(room, popAt);
  assert(!party.advance(room, popAt + 1000, DAY, half));
  party.advance(room, popAt + party.HOLD, DAY, half);
  assert.equal(room.hold, null);
  assert.equal(room.popAt, popAt + 3000 + party.HOLD);
});

test('leaving hands the flask on, and an absent player is out when their turn comes', () => {
  const room = game(), first = room.holder;
  party.leave(room, first, 5000);
  assert.equal(room.phase, 'play');
  assert(room.players.some(player => player.id === room.holder));
  assert(room.players.some(player => player.id === room.host));
  const [a, b] = room.players; b.seen = 60000; a.seen = 0; room.holder = a.id; room.popAt = 1e9;
  party.advance(room, 60000, DAY, half);
  assert.equal(room.phase, 'over'); assert.equal(room.winner, b.id);
});

test('a player’s view hides the timer, the answers used and the keys', () => {
  const room = game(); party.accept(room, free(room), 5000);
  const sent = JSON.stringify(party.view(room, 1, 5000));
  for (const secret of ['popAt', 'used', '"key"', 'k0', 'litAt', 'fuseEnd', 'fuseAt', String(room.popAt)]) assert(!sent.includes(secret), secret);
});

test('players go by the name they typed, however long, in public rooms too', () => {
  const room = party.newRoom('BCDF', true, {}, 0), long = 'The Very Long Name of a Thermodynamics Team Captain';
  assert.equal(party.join(room, {key: 'a', name: long, buddy: 2}, 0).name, long);
  assert.equal(party.join(room, {key: 'b', name: ' ', buddy: 2}, 0).name, 'Helix 2');
});

test('someone who closed the page leaves a public lobby, and the next player hosts', () => {
  const room = party.newRoom('BCDF', true, {}, 0);
  party.join(room, {key: 'a', buddy: 0}, 0); party.join(room, {key: 'b', buddy: 1}, 15000);
  room.startAt = 1e9;
  party.advance(room, party.PUBLIC_AWAY + 1, DAY, half);
  assert.deepEqual([room.players.length, room.host, room.startAt], [1, 2, undefined]);
});

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
async function call(n, body) {
  let reply, code;
  const res = {setHeader() {}, end(text) { reply = JSON.parse(text); }, set statusCode(value) { code = value; }};
  await handler({method: 'POST', headers: {'content-type': 'application/json', 'x-forwarded-for': 'test'}, body: {key: uuid(n), ...body}}, res);
  return {code, ...reply};
}
test('a room over the API: create, join, start, answer', async () => {
  const made = await call(1, {action: 'create', name: 'Ada', buddy: 1});
  assert.equal(made.code.length, 4);
  const {code} = made;
  assert.equal((await call(2, {action: 'join', code: 'aeio', name: 'Bo'})).code, 404);
  await call(2, {action: 'join', code: code.toLowerCase(), name: 'Bo <b>'});
  assert.equal((await call(2, {action: 'start', code})).phase, 'lobby'); // only the host starts
  assert.equal((await call(9, {action: 'state', code})).gone, true); // only players can look
  const started = await call(1, {action: 'start', code});
  assert.equal(started.phase, 'play');
  const holder = started.players.find(player => player.id === started.holder).name === 'Ada' ? 1 : 2;
  const early = await call(holder, {action: 'answer', code, answer: 'x', turn: started.turn});
  assert.equal(early.status, 'late');
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + party.FIRST + 200;
    const bank = party.bankFor(started), pick = bank[0].canonical;
    assert.equal((await call(3 - holder, {action: 'answer', code, answer: pick, turn: started.turn})).status, 'late');
    // Two copies of one answer at once count once.
    const both = await Promise.all([1, 2].map(() => call(holder, {action: 'answer', code, answer: pick, turn: started.turn})));
    assert.deepEqual(both.map(reply => reply.status).sort(), ['late', 'valid']);
    const now = both.find(reply => reply.status === 'valid').room;
    assert.equal(now.last.answer, pick);
    assert.notEqual(now.holder, started.holder);
    // What the holder types shows for the others, but only the holder's own words on the current turn.
    await call(holder, {action: 'state', code, draft: 'not my turn', turn: now.turn});
    assert.equal((await call(holder, {action: 'state', code})).draft, null);
    await call(3 - holder, {action: 'state', code, draft: 'mito\u202e', turn: now.turn});
    assert.equal((await call(holder, {action: 'state', code})).draft.text, 'mito');
    assert.equal((await call(3 - holder, {action: 'answer', code, answer: pick, turn: now.turn})).status, 'used');
    assert.equal((await call(3 - holder, {action: 'answer', code, answer: 'zzqx nonsense', turn: now.turn})).status.match(/invalid|unverified/)?.length, 1);
  } finally { Date.now = realNow; }
});

test('quick play fills a waiting public room, and a kicked player may come back but a banned one stays out', async () => {
  const one = await call(11, {action: 'quick', buddy: 0}), two = await call(12, {action: 'quick', buddy: 1});
  assert.equal(one.code, two.code);
  assert(two.startsIn > 0);
  assert((await call(13, {action: 'list'})).rooms.some(room => room.code === one.code));
  const {code} = one, browser = crypto.randomUUID();
  await call(12, {action: 'kick', code, id: one.you}); // only the host can
  assert.equal((await call(11, {action: 'state', code})).players.length, 2);
  await call(11, {action: 'kick', code, id: two.you});
  assert.equal((await call(12, {action: 'state', code})).by, 'kick');
  const back = await call(12, {action: 'join', code, browser});
  assert.equal(back.players.length, 2);
  assert(!JSON.stringify(back).includes('browser'));
  await call(11, {action: 'ban', code, id: back.you});
  assert.equal((await call(12, {action: 'state', code})).by, 'ban');
  assert.equal((await call(12, {action: 'join', code})).code, 403);
  assert.equal((await call(14, {action: 'join', code, browser})).code, 403); // another tab of that browser
  assert.equal((await call(14, {action: 'join', code})).players.length, 2);
});

test('the word filter masks slurs but not science', () => {
  for (const text of ['flame retardant', 'rapeseed oil', 'dyke swarm', 'anal canal', 'sex chromosome', 'shiitake', 'Scunthorpe', 'arsenic', 'titration']) assert.equal(maskWords(text), text);
  assert(!maskWords('well fuck this').includes('fuck')); assert(!maskWords('kys').includes('kys'));
  assert(maskName('penis').includes('*'));
  assert.equal(maskContacts('see www.example.com or a.b@c.org, 408-555-0100 x'), 'see [hidden] or [hidden] [hidden] x');
  assert.equal(maskContacts('pH 7.4 at 298.15 K, 6.022e23'), 'pH 7.4 at 298.15 K, 6.022e23');
});

test('chat reaches the room once, is filtered, and slows down floods', async () => {
  const {code} = await call(21, {action: 'create', open: true, name: 'Ada'});
  await call(22, {action: 'join', code, name: 'Bo'});
  assert.deepEqual((await call(21, {action: 'say', code, text: ' hi, call 408-555-0100 '})).chat.map(({name, text}) => [name, text]), [['Ada', 'hi, call [hidden]']]);
  const {chat: [hi]} = await call(22, {action: 'state', code});
  assert.equal((await call(22, {action: 'state', code, heard: hi.id})).chat.length, 1); // sent again for 30 s, in case another server's turn up late
  assert.equal((await call(22, {action: 'state', code, heard: hi.id + 31e6})).chat.length, 0);
  assert.equal((await call(29, {action: 'say', code, text: 'not in the room'})).gone, true);
  for (let i = 0; i < 3; i++) assert.equal((await call(21, {action: 'say', code, text: 'again'})).refused, undefined);
  assert.equal((await call(21, {action: 'state', code, says: [{tag: 7, text: 'again'}]})).refused[0], 7);
  // A poll that is sent twice says its message once.
  for (let i = 0; i < 2; i++) assert.equal((await call(22, {action: 'state', code, says: [{tag: 8, text: 'me too'}]})).refused, undefined);
  assert.equal((await call(21, {action: 'state', code})).chat.filter(message => message.text === 'me too').length, 1);
});

test('chat is not saved by itself, but goes along with the next save, or after a while if someone missed it', async () => {
  const {code} = await call(23, {action: 'create', name: 'Ada'});
  await call(24, {action: 'join', code, name: 'Bo'});
  const stored = async () => JSON.parse(await data('GET', 'party:' + code)), before = await stored();
  await call(23, {action: 'state', code, says: [{tag: 1, text: 'hello'}]});
  assert.deepEqual([(await stored()).version, (await call(24, {action: 'state', code})).chat.length], [before.version, 1]);
  const realNow = Date.now;
  try {
    // Everyone has had it, so it can wait however long.
    Date.now = () => realNow() + 8000;
    await call(23, {action: 'state', code});
    assert.equal((await stored()).version, before.version);
    await call(23, {action: 'settings', code, settings: {hearts: 5}});
    assert.deepEqual((await stored()).chat.map(message => message.text), ['hello']);
    // Bo's polls go to another server: saved for that one after 7 s.
    const {version} = await stored();
    await call(23, {action: 'state', code, says: [{tag: 2, text: 'still there?'}]});
    Date.now = () => realNow() + 14000;
    await call(23, {action: 'state', code});
    assert.equal((await stored()).version, version);
    Date.now = () => realNow() + 15500;
    await call(23, {action: 'state', code});
    assert.deepEqual((await stored()).chat.map(message => message.text), ['hello', 'still there?']);
  } finally { Date.now = realNow; }
});

test('swap saves only over the version it was read at', async () => {
  assert(await swap('swap-test', 0, {version: 1}, 60));
  assert(!await swap('swap-test', 0, {version: 1}, 60));
  assert(await swap('swap-test', 1, {version: 2}, 60));
});

test('the flask’s buffer holds its pH until the acid has used it up', async () => {
  const {acidity, drops, indicator, IONS} = await import('../party-flask.js');
  assert.equal(drops(0), 0);
  assert.equal(Math.round(drops(1)), IONS);
  let last = Infinity;
  for (let turns = 0; turns < 4; turns += .05) {
    const pH = acidity(turns);
    assert.ok(pH <= last + 1e-9 && pH >= 1.5 && pH <= 8.3, `pH ${pH} at ${turns}`);
    assert.match(indicator(pH), /^rgb\(\d+,\d+,\d+\)$/);
    last = pH;
  }
  // Half used up, the pH is the pKa; the crash comes only after the last of the buffer.
  assert.ok(Math.abs(acidity(.5) - 6.35) < .05);
  assert.ok(acidity(.9) > 5 && acidity(1.2) < 3);
});

test('kicking whoever holds the flask passes it on, and kicking the last rival ends the game', () => {
  const room = game(), [a, b, c] = room.players.map(player => player.id);
  party.kick(room, a, 5000);
  assert.equal(room.holder, b);
  party.kick(room, c, 6000, true);
  assert.deepEqual([room.phase, room.winner], ['over', b]);
});

test('slurs are told apart from science, names and ordinary swearing', async () => {
  const {hasSlur} = await import('../party-slurs.js'), {questions} = await import('../answer-bank.js');
  const slur = ['n', 'i', 'g', 'g', 'e', 'r'], one = slur.join('');
  for (const text of [one, one.toUpperCase() + 'S', 'you ' + one + '!', slur.join(' '), slur.join('.'), 'n1gg3r', one.replace('er', 'a'), 'xx' + one + 'xx', 'f4gg0t']) assert(hasSlur(text), text);
  for (const text of ['Niger', 'Nigeria', 'snigger', 'niggardly', 'denigrate', 'flame retardant', 'retard the spark', 'dyke swarm', 'chink in the armor', 'raccoon', 'kaffir lime', 'transmission tranny',
    'spic and span', 'Aspergillus niger', 'fuck', 'shit', 'a b c d e f', 'N I G H T', 'pH 7.4', 'big garage', 'han gook', '', undefined]) assert(!hasSlur(text), text);
  assert(!hasSlur('Kim Gook-jin', true)); assert(!hasSlur('Kike', true)); assert(!hasSlur('Kike'));
  for (const [event, rows] of questions) for (const row of rows) for (const entry of row.bank) assert(!hasSlur(entry.canonical), event + ': ' + entry.canonical);
});

test('a slur takes its sender out and bans their network for a day, until it is lifted', async () => {
  const {bans, liftBan, networkOf} = await import('../party-slurs.js');
  const from = async (ip, n, body) => {
    let reply, code;
    const res = {setHeader() {}, end(text) { reply = JSON.parse(text); }, set statusCode(value) { code = value; }};
    await handler({method: 'POST', headers: {'content-type': 'application/json', 'x-forwarded-for': ip}, body: {key: uuid(n), ...body}}, res);
    return {...reply, status: code};
  };
  const slur = ['n', 'i', 'g', 'g', 'e', 'r'].join('');
  const {code} = await from('10.0.0.1', 61, {action: 'create', name: 'Ada'});
  await from('10.0.0.2', 62, {action: 'join', code, name: 'Bo'});
  assert.equal((await from('10.0.0.2', 62, {action: 'say', code, text: 'well shit'})).by, undefined);
  assert.equal((await from('10.0.0.2', 63, {action: 'say', code, text: slur})).gone, true); // not in the room: no ban
  assert.equal((await bans()).length, 0);
  assert.equal((await from('10.0.0.2', 62, {action: 'say', code, text: slur})).by, 'slur');
  const seen = await from('10.0.0.1', 61, {action: 'state', code});
  assert.deepEqual([seen.players.length, seen.chat.length], [1, 1]);
  assert.equal((await from('10.0.0.2', 62, {action: 'state', code})).by, 'slur');
  for (const action of ['join', 'create', 'quick']) assert.equal((await from('10.0.0.2', 64, {action, code})).status, 403);
  assert.equal((await from('10.0.0.3', 65, {action: 'join', code, name: slur})).status, 403);
  assert.equal((await from('10.0.0.3', 65, {action: 'join', code, name: 'Cy'})).status, 403);
  const list = await bans();
  assert.deepEqual(list.map(ban => ban.where).sort(), ['chat', 'name']);
  await liftBan(list.find(ban => ban.where === 'chat').id);
  assert.equal((await from('10.0.0.2', 62, {action: 'join', code, name: 'Bo'})).players.length, 2);
  const realNow = Date.now;
  try { Date.now = () => realNow() + 86400001; assert.equal((await bans()).length, 0); } finally { Date.now = realNow; }
  const network = ip => networkOf({headers: {'x-forwarded-for': ip}});
  assert.equal(network('2001:db8:0:1::5'), network('2001:0db8:0:0001:aa:bb:cc:dd'));
  assert.notEqual(network('2001:db8:0:1::5'), network('2001:db8:0:2::5'));
  assert.equal(network(''), null);
});

test('the flask always looks critical before it can pop, and starts every turn calm', async () => {
  const {strainAt} = await import('../party-buddies.js');
  for (const turn of [5, 8, 12]) for (let run = 0; run < 60; run++) {
    let now = 0, seed = run;
    const random = () => { const x = Math.sin(++seed * 91.7 + run) * 43758.5; return x - Math.floor(x); }, room = game(undefined, {turn});
    room.fuseEnd = room.litAt + Math.max(10000 + random() * 20000, turn * 1000 + party.LAG);
    room.popAt = Math.min(room.popAt, room.fuseEnd);
    const strain = at => { const seen = party.view(room, 1, at); return strainAt(seen.age, seen.ready); };
    for (let step = 0; step < 12 && room.phase === 'play'; step++) {
      now = room.litAt;
      assert.equal(strain(now), 0);
      assert(room.popAt - now >= turn * 1000);
      assert(room.popAt - now <= Math.max(13000, (turn + 8) * 1000));
      assert(room.popAt <= room.fuseEnd);
      assert(strain(room.popAt - 1000) >= 1, `turn ${turn}: ${strain(room.popAt - 1000)}`);
      assert(party.view(room, 1, now).ready <= Math.max(turn * 1000, 10000)); // and never later than it must be
      const at = now + 500 + random() * 9000;
      awake(room, at);
      if (at < room.popAt) party.accept(room, free(room), at, random);
      else { party.advance(room, room.popAt, DAY, random); if (room.pop) party.advance(room, room.pop.until, DAY, random); }
      if (room.fresh) party.advance(room, at, DAY, random);
    }
  }
});

test('one save says everyone polling is still here, and a new player is never called gone', async t => {
  t.mock.timers.enable({apis: ['Date'], now: Date.now()});
  const send = (key, body) => new Promise(done => handler({method: 'POST', headers: {'content-type': 'application/json'}, socket: {remoteAddress: '203.0.113.9'}, body: {key, ...body}},
    {setHeader() {}, end: text => done(JSON.parse(text))}));
  const [a, b, c] = Array.from({length: 3}, () => crypto.randomUUID());
  const {code} = await send(a, {action: 'create', name: 'Ann', buddy: 0});
  for (const key of [b, c]) await send(key, {action: 'join', code, name: 'Bo', buddy: 1});
  const before = (await send(a, {action: 'state', code})).v;
  let last;
  // Two and a half minutes of polling, once every 5 seconds each: well past every "away" limit.
  for (let i = 0; i < 30; i++) { t.mock.timers.tick(5000); for (const key of [a, b, c]) last = await send(key, {action: 'state', code}); }
  assert.equal(last.players.length, 3);
  assert(last.players.every(player => !player.away));
  assert(last.v - before <= 7, 'saved ' + (last.v - before) + ' times');
  // The api keeps a copy of a room for a moment. A second server's copy can be older than someone's seat.
  const other = (await import('../api/party.js?second')).default, d = crypto.randomUUID();
  const ask = key => new Promise(done => other({method: 'POST', headers: {'content-type': 'application/json'}, socket: {}, body: {key, action: 'state', code}}, {setHeader() {}, end: text => done(JSON.parse(text))}));
  await ask(a);
  await send(d, {action: 'join', code, name: 'Di', buddy: 2});
  assert.equal((await ask(d)).players?.length, 4);
});

test('the daily budget stops new games first, then everything, and only until the next day', async t => {
  const {spend, pausedNow, settle, partyUsage} = await import('../party-budget.js');
  // Its own day, so the other tests' rooms are unaffected.
  t.mock.timers.enable({apis: ['Date'], now: Date.now() + 5 * 86400000});
  const {code} = await call(31, {action: 'create', name: 'Ada'});
  await call(32, {action: 'join', code, name: 'Bo'});
  const lobby = await call(33, {action: 'create', name: 'Cy'});
  assert.equal((await call(31, {action: 'start', code})).phase, 'play');
  t.mock.timers.tick(61000);
  await settle();
  const {commands, soft} = await partyUsage();
  assert(commands > 10, 'counted ' + commands);
  spend('commands', soft.commands - commands);
  assert.equal(pausedNow(), 1);
  assert.equal((await call(34, {action: 'create', name: 'Di'})).code, 429);
  assert.match((await call(34, {action: 'list'})).resting, /midnight/);
  assert.equal((await call(33, {action: 'state', code: lobby.code})).by, 'limit');
  assert((await call(31, {action: 'state', code})).players); // a game that is going plays on
  spend('calls', soft.calls * 2);
  assert.equal(pausedNow(), 2);
  assert.equal((await call(31, {action: 'state', code})).by, 'limit');
  t.mock.timers.tick(86400000);
  assert.equal(pausedNow(), 0);
  assert.equal((await call(34, {action: 'create', name: 'Di'})).code.length, 4);
});
