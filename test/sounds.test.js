import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {soundBoard} from '../dev-tools.js';
import {render, sounds, stepOf} from '../sounds.js';

// Enough of Web Audio to write a sound down; it refuses the values a browser would throw on.
function paper() {
  const param = () => ({value: 0, setValueAtTime(v, t) { assert.ok(Number.isFinite(v) && t >= 0); }, linearRampToValueAtTime(v, t) { assert.ok(Number.isFinite(v) && t >= 0); }, exponentialRampToValueAtTime(v, t) { assert.ok(v > 0 && t >= 0); }});
  const node = () => ({connect() {}, start() {}, stop() {}, gain: param(), frequency: param(), Q: param()});
  return {sampleRate: 100, currentTime: 0, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: (_, length) => ({sampleRate: 100, getChannelData: () => new Float32Array(length)})};
}
const length = (name, options) => { const context = paper(); return render(context, {}, name, options); };

test('sounds are short', () => {
  for (const name of Object.keys(sounds)) assert.ok(length(name) <= 1.2, name + ' ' + length(name));
  for (const points of [10, 30, 60, 85, 100]) assert.ok(length('catch', {points}) <= 1.3 && length('land', {points}) <= 1.1);
  for (const metal of ['ribbon', 'bronze', 'silver', 'gold']) assert.ok(length('medal', {metal}) <= 1.2);
  for (const loss of ['', 'heart', 'out']) assert.ok(length('pop', {loss}) <= 1);
  // What repeats or interrupts must be over before the next one.
  for (const name of ['count', 'tap', 'ping', 'no', 'acid', 'urgent', 'chat', 'pass']) assert.ok(length(name) <= .32, name);
});
test('each tier is one step up the scale', () => assert.deepEqual([10, 15, 30, 60, 85, 100].map(stepOf), [0, 0, 1, 2, 3, 4]));
test('the pages only ask for sounds that exist', () => {
  for (const file of ['game.js', 'party.js']) {
    const text = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    // The first argument of each call: one name, or a choice between two.
    const names = [...text.matchAll(/\bsound\(([^{\n]*?)[,)]/g)].flatMap(([, first]) => [...first.replace(/=== ?'\w+'/g, '').matchAll(/'(\w+)'/g)].map(match => match[1]));
    assert.ok(names.length > 5, file);
    for (const name of names) assert.ok(Object.hasOwn(sounds, name), file + ' ' + name);
  }
  // Every sound can be heard on /dev.
  const board = soundBoard.flatMap(([, list]) => list.map(([, name]) => name));
  assert.deepEqual([...new Set(board)].sort(), [...Object.keys(sounds)].filter(name => name !== 'line').sort());
});
