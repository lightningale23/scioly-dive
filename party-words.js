// The word filter for Buffer Party's names, chat and live typing (server only: api/party.js). Matches are
// replaced with asterisks, never refused, so a false alarm costs one word. The word list is the obscenity
// package's. Chat and answers let through words that Science Olympiad events use; names don't.
import {RegExpMatcher, TextCensor, asteriskCensorStrategy, englishDataset, englishRecommendedTransformers, DataSet, pattern} from 'obscenity';

const scienceWords = ['anal', 'anus', 'dyke', 'ejaculate', 'penis', 'scat', 'semen', 'sex', 'vagina'];
const fine = ['retardant', 'retardation', 'retarder', 'retarding', 'rapeseed', 'shiitake', 'dick test'];
const matcher = keep => new RegExpMatcher({
  ...new DataSet().addAll(englishDataset).removePhrasesIf(phrase => !keep(phrase.metadata.originalWord))
    .addPhrase(phrase => phrase.setMetadata({originalWord: 'kys'}).addPattern(pattern`|kys|`).addPattern(pattern`kill yourself`).addPattern(pattern`kill urself`)).build(),
  ...englishRecommendedTransformers,
});
const strict = matcher(() => true), science = matcher(word => !scienceWords.includes(word));
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());
function mask(text, words) {
  const allowed = [];
  for (const word of fine) for (let at = text.toLowerCase().indexOf(word); at >= 0; at = text.toLowerCase().indexOf(word, at + 1)) allowed.push([at, at + word.length]);
  const found = words.getAllMatches(text, true).filter(({startIndex, endIndex}) => !allowed.some(([from, to]) => startIndex >= from && endIndex < to));
  return censor.applyTo(text, found);
}
export const maskName = text => mask(text, strict);
export const maskWords = text => mask(text, science);
// Links, emails and phone numbers, hidden in public rooms, where the players are strangers.
const CONTACT = /\S+@\S+\.\S+|\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|net|org|gg|io|co|me|tv|app|xyz|link|edu)\b\S*|\+?\d(?:[\s().-]*\d){9,}/gi;
export const maskContacts = text => text.replace(CONTACT, '[hidden]');
