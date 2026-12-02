import pluralize from 'pluralize';
// Catalog strings repeat across hundreds of prompts, so normalized forms are memoized.
const normalized=new Map();
export const normalize=value=>{
  let key=normalized.get(value);
  if(key===undefined){key=value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');if(normalized.size<100000)normalized.set(value,key)}
  return key;
};

// Optimal string alignment distance also recognizes a single adjacent transposition.
function distance(a,b) {
  let previous=Array.from({length:b.length+1},(_,i)=>i), older=previous;
  for(let i=1;i<=a.length;i++){
    const row=[i];
    for(let j=1;j<=b.length;j++){
      row[j]=Math.min(previous[j]+1,row[j-1]+1,previous[j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],older[j-2]+1);
    }
    older=previous;previous=row;
  }
  return previous[b.length];
}

// Sound-alike spellings ("sulfer" for "sulphur", "fosforous") fold together before comparing.
const fold=key=>key.replace(/ph/g,'f').replace(/ck/g,'k').replace(/qu/g,'kw').replace(/ae|oe/g,'e').replace(/y/g,'i').replace(/z/g,'s').replace(/(.)\1+/g,'$1');
// Typos allowed: about one per three letters, none under four letters.
const allowance=length=>length<4?0:length<6?1:length<9?2:length<13?3:4;

// Whether two spellings could be the same word with typos: at most about two letters in five differ.
export function closeSpelling(a,b){
  const x=normalize(a),y=normalize(b);
  if(!x||!y)return false;
  const limit=Math.max(2,Math.floor(Math.max(x.length,y.length)*0.4));
  return Math.min(distance(x,y),distance(fold(x),fold(y)))<=limit;
}
export function fitsLetterRule(prompt,answer){
  const rule=prompt.match(/\n(Start with|End with|Include) the letter ([A-Z])/);
  if(!rule)return true;
  const spelling=normalize(answer),letter=rule[2].toLowerCase();
  return rule[1]==='Include'?spelling.includes(letter):rule[1]==='Start with'?spelling.startsWith(letter):spelling.endsWith(letter);
}

const indexes=new WeakMap();
function indexFor(bank){
  let index=indexes.get(bank);
  if(index)return index;
  const exact=new Map(), byLength=new Map();
  for(const entry of bank){
    // "Boyle\u2019s law" also matches "Boyle law": players often drop the possessive.
    const names=[entry.canonical,...entry.aliases];
    for(const name of names)if(/['\u2019]s\b/.test(name))names.push(name.replace(/['\u2019]s\b/g,''));
    for(const name of names){
      const key=normalize(name);
      if(!exact.has(key))exact.set(key,entry);
      if(!byLength.has(key.length))byLength.set(key.length,[]);
      byLength.get(key.length).push([key,entry,fold(key)]);
    }
  }
  for(const entry of bank)exact.set(normalize(entry.canonical),entry);
  index={exact,byLength};indexes.set(bank,index);return index;
}
const unitNames={A:'ampere',F:'farad',H:'henry','Ω':'ohm',S:'siemens',V:'volt',W:'watt',C:'coulomb',N:'newton',Pa:'pascal',m:'metre',g:'gram',s:'second',J:'joule',K:'kelvin',Hz:'hertz',T:'tesla',rad:'radian',mol:'mole',L:'litre',l:'litre'};
const prefixNames={'':'',Q:'quetta',R:'ronna',Y:'yotta',Z:'zetta',E:'exa',P:'peta',T:'tera',G:'giga',M:'mega',k:'kilo',h:'hecto',da:'deca',d:'deci',c:'centi',m:'milli',μ:'micro',u:'micro',n:'nano',p:'pico',f:'femto',a:'atto',z:'zepto',y:'yocto',r:'ronto',q:'quecto'};
const unitSymbols=new Map();
for(const [unit,name] of Object.entries(unitNames)){
  for(const [prefix,full] of Object.entries(prefixNames))unitSymbols.set(prefix+unit,full+name);
}
export function matchAnswer(bank,answer,prompt=''){
  if(/^\d+$/.test(bank[0].canonical)){
    let typed=answer.trim().toLowerCase().replace(/\s+/g,' ');
    const number=typed.match(/^\+?(\d+)(?:\.0+)?( degrees?|°)?$/);
    if(number)typed=String(Number(number[1]))+(number[2]?.replace(/^ degree$/,' degrees')??'');
    return {match:bank.find(entry=>[entry.canonical,...entry.aliases].includes(typed))};
  }
  const typed=answer.trim().replace(/^(?:a|an|the)\s+/i,'');
  if(prompt.endsWith('Unit names and symbols both count.')){
    const symbol=unitSymbols.get(typed.normalize('NFKC'));
    if(symbol)return {match:indexFor(bank).exact.get(symbol)};
  }
  // Accept a term written together with its recognized abbreviation.
  const gloss=typed.match(/^(.+?)\s*\(([^()]+)\)$/);
  if(gloss){
    const {exact}=indexFor(bank);
    const full=exact.get(normalize(gloss[1]));
    if(full && full===exact.get(normalize(gloss[2])))return {match:full};
  }
  const guess=normalize(typed);
  if(!guess)return {};
  const {exact,byLength}=indexFor(bank);
  const rule=prompt.match(/\n(Start with|End with|Include) the letter ([A-Z])/);
  const letter=rule?.[2].toLowerCase();
  const fits=!rule||(rule[1]==='Start with'?guess.startsWith(letter):rule[1]==='End with'?guess.endsWith(letter):guess.includes(letter));
  // Listed spellings already obey the letter rule; derived ones (a dropped possessive) must too.
  const direct=exact.get(normalize(answer))??exact.get(guess);
  if(direct)return fits?{match:direct}:{};
  if(fits){
    const equivalents=[pluralize.singular(typed),typed.replace(/colour/gi,'color').replace(/centre/gi,'center').replace(/fibre/gi,'fiber')];
    for(const variant of equivalents){
      const match=exact.get(normalize(variant));
      if(match)return {match};
    }
  }
  const threshold=allowance(guess.length);
  if(!threshold)return {};
  // A sound-alike slip costs half an edit. Ties go to a spelling with the same first letter
  // (players rarely miss that), then the closer length; a tie that remains suggests nothing.
  const folded=fold(guess);
  let best=[threshold+1],suggestion,ambiguous=false;
  for(let length=Math.max(4,guess.length-threshold-1);length<=guess.length+threshold+1;length++){
    for(const [key,entry,foldedKey] of byLength.get(length)??[]){
      if(Math.abs(key.length-guess.length)>threshold+1)continue;
      const d=Math.min(distance(guess,key),distance(folded,foldedKey)+0.5);
      if(d>threshold||d>allowance(key.length))continue;
      const rank=[d,Number(key[0]!==guess[0]),Math.abs(key.length-guess.length)];
      const order=rank.findIndex((value,i)=>value!==best[i]);
      if(order<0){if(suggestion!==entry)ambiguous=true;continue}
      if(rank[order]<(best[order]??Infinity)){best=rank;suggestion=entry;ambiguous=false}
    }
  }
  return {suggestion:ambiguous?undefined:suggestion?.canonical};
}
