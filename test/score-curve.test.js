import test from 'node:test';
import assert from 'node:assert/strict';
import {curveMarkup,density,standing,tally} from '../score-curve.js';
import handler from '../api/dive.js';
import {data,today} from '../dive-storage.js';

async function post(body){
  let text;
  const res={setHeader(){},end(value){text=value}};
  await handler({method:'POST',headers:{'content-type':'application/json'},body},res);
  return {code:res.statusCode,...JSON.parse(text)};
}

test('the curve peaks where scores gather and marks the player on the line',()=>{
  const spread=tally([200,250,250,275,300,600,NaN,900]);
  assert.deepEqual(spread,{200:1,250:2,275:1,300:1,600:1});
  assert.deepEqual(standing(spread,275),{count:6,percentile:50});
  const height=density(spread);
  assert(height(255)>.95&&height(255)<=1&&height(600)<height(255)&&height(0)<.1);
  for(const points of [0,275,700]){
    const html=curveMarkup(spread,points);
    assert.equal(html.match(/class="curveLine"/g).length,1);
    assert(!/NaN|undefined/.test(html));
  }
  assert(!/NaN|undefined|YOU|curveYou/.test(curveMarkup({275:3})),'without a score, no player is marked');
  assert(!/NaN/.test(curveMarkup({},100)),'no scores yet draws a flat line');
});

test('the server counts every score for a day, anonymously',async()=>{
  const day=today()-3;
  for(const [id,score] of [['a',2750],['b',2750],['c',4000]])await data('ZADD','scores:'+day,'NX',score,id);
  const reply=await post({action:'spread',day});
  assert.deepEqual([reply.code,reply.spread,reply.global],[200,{275:2,400:1},false]);
  assert.equal((await post({action:'spread',day:today()+1})).code,400);
  assert.equal((await post({action:'spread',day:'x'})).code,400);
});

test('a finished Daily is counted and its reply carries the spread',async()=>{
  const dive=crypto.randomUUID(),seed=today(),receipts=[];
  for(let round=0;round<7;round++)receipts.push((await post({action:'validate',seed,round,mode:'Daily',dive,answer:''})).receipt);
  const reply=await post({action:'complete',receipts});
  assert.deepEqual([reply.code,reply.score,reply.count,reply.spread],[200,0,1,{0:1}]);
});

test('a reset code takes the player’s old game out of the curve, and the replay counts',async()=>{
  const seed=today(),key='scores:'+seed;
  const before=(await post({action:'spread',day:seed})).spread[0]??0;
  const play=async()=>{
    const dive=crypto.randomUUID(),receipts=[];
    for(let round=0;round<7;round++)receipts.push((await post({action:'validate',seed,round,mode:'Daily',dive,answer:''})).receipt);
    return {dive,reply:await post({action:'complete',receipts})};
  };
  await data('SET','resetcode:day:'+seed,'TESTCD');
  await data('ZADD',key,'NX',2100,'someone else');
  const old=await play();
  assert.equal(old.reply.spread[0],before+1);
  assert.equal((await post({action:'reset-code',code:'WRONG1',dive:old.dive})).code,401);
  assert.equal((await data('ZRANGE',key,0,-1)).length,before+2,'a wrong code removes nothing');
  assert.equal((await post({action:'reset-code',code:'testcd',dive:old.dive})).code,200);
  const {spread}=await post({action:'spread',day:seed});
  assert.deepEqual([spread[0]??0,spread[210]],[before,1],'only the old game is gone');
  assert.equal((await play()).reply.spread[0],before+1,'the replay is counted once');
});

test('without DIVE_SECRET, instances sharing storage accept each other’s receipts',async()=>{
  const realFetch=globalThis.fetch,store=new Map(),saved={...process.env};
  globalThis.fetch=async(url,{body})=>{
    const [command,key,value]=JSON.parse(body);
    if(command==='SET'&&!store.has(key))store.set(key,value);
    return Response.json({result:command==='GET'?store.get(key)??null:'OK'});
  };
  delete process.env.DIVE_SECRET;
  Object.assign(process.env,{UPSTASH_REDIS_REST_URL:'http://redis.test',UPSTASH_REDIS_REST_TOKEN:'t'});
  try{
    const one=await import('../dive-storage.js?one'),two=await import('../dive-storage.js?two');
    assert.equal(two.verify(one.sign({round:1})),null);
    await Promise.all([one.shareSecret(),two.shareSecret()]);
    assert.deepEqual(two.verify(one.sign({round:1})),{round:1});
  }finally{
    globalThis.fetch=realFetch;
    for(const name of ['UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'])if(!(name in saved))delete process.env[name];
    if(saved.DIVE_SECRET)process.env.DIVE_SECRET=saved.DIVE_SECRET;
  }
});
