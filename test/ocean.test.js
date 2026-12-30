import test from 'node:test';
import assert from 'node:assert/strict';
import {icons,makeGrid} from '../ocean-icons.js';
import {oceanLayout,levelAt} from '../ocean-layout.js';
import {FLOOR} from '../sea-floor.js';
import {events} from '../prompts.js';

test('every official event has a picture at each level',()=>{
 const names=events.map(event=>event.name??event[0]);
 for(const [event] of icons)assert.ok(names.includes(event),event);
 for(const name of new Set(names))assert.deepEqual([...new Set(icons.filter(([event])=>event===name).map(([,level])=>level))].sort(),[0,1,2],name);
 assert.equal(new Set(icons.map(([,,name])=>name)).size,icons.length);
});
test('every picture paints real colors in every frame, and moves',()=>{
 for(const [,,name,paint] of icons){
   const frames=[...Array(16)].map((_,n)=>{const d=makeGrid();paint(d,n/16);return d.cells});
   for(const cells of frames){
     assert.ok(cells.filter(Boolean).length>25,name);
     for(const color of cells)if(color)assert.match(color,/^#[0-9a-f]{6}$/,name);
   }
   assert.ok(new Set(frames.map(String)).size>1,name);
 }
});
test('each dive deals its own order, rarer pictures deeper, with no event back before all have been seen',()=>{
 const order=seed=>oceanLayout(seed).map(slot=>slot.icon[2]).join();
 assert.equal(order('a'),order('a'));
 assert.equal(new Set([...Array(200)].map((_,i)=>order('dive-'+i))).size,200);
 for(let i=0;i<200;i++){
   const slots=oceanLayout('dive-'+i),names=slots.map(slot=>slot.icon[0]);
   assert.equal(new Set(names.slice(0,23)).size,23);
   assert.equal(new Set(slots.map(slot=>slot.icon)).size,slots.length);
   for(const {icon,depth} of slots.slice(0,23))assert.equal(icon[1],levelAt(depth));
   for(let n=1;n<names.length;n++)assert.ok(!names.slice(Math.max(0,n-5),n).includes(names[n]));
   assert.ok(slots.at(-1).depth>FLOOR-300&&slots.at(-1).depth<FLOOR-90);
 }
});
