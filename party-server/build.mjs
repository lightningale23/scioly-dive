// Bundles Buffer Party's Cloudflare server into party-dist/worker.js. wrangler runs this before each deploy
// (wrangler.jsonc). The answer lists go in already scored, each as text that is only read when its prompt comes
// up, because scoring them all when the Worker starts would take a third of its one second.
import {build} from 'esbuild';
import {questions, partyQuestions} from '../answer-bank.js';
import {encodeBank} from '../pages-catalog.mjs';

const pack = list => list.map(([event, rows]) => [event, rows.map(row => [row.prompt, JSON.stringify(encodeBank(row.bank))])]);
const source = `const unpack = list => list.map(([event, rows]) => [event, rows.map(([prompt, text]) => {
  let bank;
  return {prompt, get bank() { return bank ??= JSON.parse(text).map(([canonical, aliases, points, fact]) => ({canonical, aliases, points, ...(fact && {fact})})); }};
})]);
const packed = ${JSON.stringify([pack(questions), pack(partyQuestions)])};
export const questions = unpack(packed[0]), partyQuestions = unpack(packed[1]);`;
await build({
  entryPoints: [new URL('worker.js', import.meta.url).pathname], outfile: new URL('../party-dist/worker.js', import.meta.url).pathname,
  bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], target: 'es2024', minify: true, external: ['cloudflare:*', 'node:*'],
  plugins: [{name: 'scored-answers', setup(b) {
    b.onResolve({filter: /\/answer-bank\.js$/}, () => ({path: 'answers', namespace: 'answers'}));
    b.onLoad({filter: /.*/, namespace: 'answers'}, () => ({contents: source, loader: 'js'}));
  }}],
});
