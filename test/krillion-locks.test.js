import test from 'node:test';
import assert from 'node:assert/strict';
import {questions, partyQuestions, questionFor, lockedKrillion} from '../answer-bank.js';
import {krillionLocks} from '../catalog-data/krillion-locks.js';
import {krillionHolds} from '../catalog-data/krillion-holds.js';
import { dailyDay } from '../daily-clock.js';

const rows = new Map([...questions, ...partyQuestions].flatMap(([, entries]) => entries).map(row => [row.prompt, row]));
test('every Krillion lock names an answer that is still on its prompt', () => {
  for (const [prompt, answer] of Object.entries(krillionLocks)) {
    assert(rows.has(prompt), 'locked prompt was removed or reworded: ' + prompt);
    const winner = rows.get(prompt).bank.find(entry => entry.points === 100);
    assert.equal(winner.canonical, lockedKrillion(prompt), 'locked Krillion moved: ' + prompt);
    assert(rows.get(prompt).bank.some(entry => entry.canonical === answer), 'locked Krillion left its list: ' + prompt);
  }
});
test('every Daily played so far has its Krillions locked (run npm run lock-krillions)', () => {
  const today = dailyDay();
  for (let day = 20784; day <= today; day++) for (let round = 0; round < 7; round++) {
    const {prompt} = questionFor(day, round, undefined, 'Daily');
    assert(Object.hasOwn(krillionLocks, prompt), 'unlocked prompt on day ' + day + ': ' + prompt);
  }
});
test('a held Krillion applies only on its own day', () => {
  for (const [day, held] of Object.entries(krillionHolds)) for (const [prompt, answer] of Object.entries(held)) {
    assert(rows.get(prompt).bank.some(entry => entry.canonical === answer), 'held answer is not on its prompt: ' + prompt);
    assert.equal(lockedKrillion(prompt, Number(day)), answer);
    assert.equal(lockedKrillion(prompt, Number(day) + 1), krillionLocks[prompt]);
  }
});
