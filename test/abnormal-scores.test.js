import test from 'node:test';
import assert from 'node:assert/strict';
import {abnormal,removedScores,sweep} from '../abnormal-scores.js';
import handler from '../api/dive.js';
import {data,sign,today} from '../dive-storage.js';

async function post(body){
  let text;
  const res={setHeader(){},end(value){text=value}};
  await handler({method:'POST',headers:{'content-type':'application/json'},body},res);
  return {code:res.statusCode,...JSON.parse(text)};
}
const finish=(points,dive=crypto.randomUUID())=>post({action:'complete',
  receipts:points.map((value,round)=>sign({type:'round',seed:today(),round,mode:'Daily',points:value,dive}))});

test('only implausible dives are abnormal',()=>{
  assert(abnormal(700)&&abnormal(600)&&abnormal(400,[100,100,100,100,0,0,0]));
  assert(!abnormal(595,Array(7).fill(85))&&!abnormal(555,[100,100,100,85,85,85,0]));
});

test('an all-Krillion dive stays off the curve, and a strong one is counted',async()=>{
  const strong=await finish([100,85,85,60,60,30,30]);
  assert.deepEqual([strong.count,strong.spread],[1,{450:1}]);
  const dive=crypto.randomUUID(),perfect=await finish(Array(7).fill(100),dive);
  assert.deepEqual([perfect.code,perfect.score,perfect.percentile,perfect.spread],[200,7000,100,{450:1}]);
  assert.deepEqual(await removedScores(),[{day:today(),points:700}]);
  await data('SET','resetcode:day:'+today(),'TESTCD');
  assert.equal((await post({action:'reset-code',code:'testcd',dive})).code,200);
  assert.deepEqual(await removedScores(),[],'a reset clears the removed game too');
});

test('the daily sweep removes stored abnormal totals once and leaves the rest',async()=>{
  const day=today()-5,key='scores:'+day;
  for(const [id,score] of [['a',7000],['b',7000],['c',5950],['d',2500]])await data('ZADD',key,'NX',score,id);
  assert.equal((await sweep()).removed,2);
  assert.deepEqual(await data('ZRANGE',key,0,-1),['d','c']);
  assert.deepEqual(await removedScores(),[{day,points:700},{day,points:700}]);
  assert.equal((await sweep()).removed,0);
  assert.equal((await removedScores()).length,2);
});

test('/dev’s list of removed scores needs the password',async()=>{
  assert.equal((await post({action:'dev-removed'})).code,401);
});
