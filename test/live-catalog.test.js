// The catalog as the site runs it: without the letter-rule prompts, which npm test turns on for every other file.
import test from 'node:test';
import assert from 'node:assert/strict';
delete process.env.LETTER_RULES;
const {questions, questionFor} = await import('../answer-bank.js');
const {pagesCatalog} = await import('../pages-catalog.mjs');
const {selection} = await import('../selection.js');
const {featuredDailies} = await import('../features.js');

test('the browser gets no answers, and picks the same Daily prompts as the server', () => {
  const {events, source, files} = pagesCatalog();
  const rows = events.flatMap(([, list]) => list);
  assert(rows.every(row => !row.prompt.includes('\n') && !('bank' in row)));
  assert.equal(files.size, rows.length);
  // This is downloaded by everyone who opens the site, so it has to stay small.
  assert(source.length < 150000, 'the browser catalog is ' + source.length + ' bytes');
  const days = Object.keys(featuredDailies).map(Number), last = Math.max(...days);
  for (const seed of [...days, last + 1, last + 2, last + 30]) for (let round = 0; round < 7; round++) {
    const [event, index] = selection(events, seed, round, undefined, 'Daily');
    assert.equal(events[event][1][index].prompt, questionFor(seed, round, undefined, 'Daily').prompt);
  }
  assert.equal(questions.length, events.length);
});
