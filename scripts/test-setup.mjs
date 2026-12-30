// npm test builds the letter-rule prompts too, although the site leaves them out while only the Daily is
// offered (letterRules in features.js), so they still work when the other modes come back.
process.env.LETTER_RULES = '1';
