import test from 'node:test';
import assert from 'node:assert/strict';
import {soloParty} from '../party-solo.js';
import {bankFor} from '../party-room.js';

const setup = async options => {
  const clock = {at: 1e6};
  const game = soloParty({day: 20816, now: () => clock.at, random: () => .5, run: false, ...options});
  const first = await game.post({action: 'create', name: 'Toby', buddy: 0});
  const wait = ms => { for (const end = clock.at + ms; clock.at < end;) { clock.at = Math.min(end, clock.at + 150); game.step(); } };
  return {game, first, wait};
};
test('bots answer on their turns and pass the flask to the player', async () => {
  const {game, first, wait} = await setup({bots: 3, skill: 'sharp'});
  assert.equal(first.players.length, 4);
  assert.equal(first.phase, 'play');
  wait(4200); // the time to read the first prompt
  for (let i = 0; i < 60 && game.room.holder !== first.you; i++) wait(500);
  assert.equal(game.room.holder, first.you);
  const bank = bankFor(game.room), pick = bank.find(entry => !game.room.used.includes(entry.canonical.toLowerCase().replace(/[^a-z0-9]/g, ''))).canonical;
  const {status, room} = await game.post({action: 'answer', answer: pick, turn: game.room.turn});
  assert.equal(status, 'valid');
  assert.notEqual(room.holder, first.you);
});
test('silent bots let it pop, and the game ends with the player able to play again', async () => {
  const {game, first, wait} = await setup({bots: 1, skill: 'silent'});
  wait(5000); assert(game.control('win'));
  const over = await game.post({action: 'state'});
  assert.equal(over.phase, 'over'); assert.equal(over.winner, first.you);
  assert.equal((await game.post({action: 'again'})).phase, 'lobby');
  assert.equal((await game.post({action: 'start'})).phase, 'play');
});
test('freezing holds the flask’s age, and the stage buttons set it', async () => {
  const {game, wait} = await setup({bots: 2, skill: 'silent'});
  assert.equal(game.control('freeze', true), true);
  wait(5000); game.control('critical');
  wait(60000);
  assert.equal(Math.round((await game.post({action: 'state'})).age / 1000), 20);
  game.control('pop');
  assert((await game.post({action: 'state'})).pop);
  assert.equal(game.control('pop'), false);
});
