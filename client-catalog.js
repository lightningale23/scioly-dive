// Both builds replace this module with a prompt-only catalog (pages-catalog.mjs), so no browser downloads
// every answer. Unbundled, the rows carry their answers.
export {questions as events} from './answer-bank.js';
export {packs} from './prompts.js';
