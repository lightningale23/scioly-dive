// Adds the optional letter-rule variants ("Include the letter E.") to every prompt with a large
// enough answer list. A dive uses at most one of these.
import { normalize } from './matching.js';

// Letters are tested on the same spelling the answer checker uses (fitsLetterRule), so a name such as
// "IL-2" or "H5" never makes a variant whose listed answers the checker would then reject.
export function expandCatalog(events) {
  const letters = normalize;
  for (const [,entries] of events) {
    for (const [prompt,bank] of [...entries]) {
      const groups = bank.split(';').map(item => item.trim().split('|'));
      if (groups.length < 18) continue;
      // Letters of each spelling are computed once, not once per letter and rule.
      const spelled = groups.map(names => names.map(name => [name, letters(name)]));
      for (const [phrase,test] of [
        ['Start with',(word,c)=>word.startsWith(c)],
        ['End with',(word,c)=>word.endsWith(c)],
        ['Include',(word,c)=>word.includes(c)],
      ]) {
        for (const c of 'abcdefghijklmnopqrstuvwxyz') {
          const matches = spelled.map(names=>names.filter(([,word])=>test(word,c)).map(([name])=>name)).filter(names=>names.length);
          // Keep a meaningful choice of answers and discard nearly redundant constraints.
          if (matches.length < 8 || matches.length >= groups.length*.9) continue;
          entries.push([prompt+'\n'+phrase+' the letter '+c.toUpperCase()+'.', matches.map(names=>names.join('|')).join('; ')]);
        }
      }
    }
  }
}
