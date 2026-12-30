import {icons,makeGrid,GRID} from './ocean-icons.js';
// Where the event pictures of ocean-icons.js hang in the water. Each dive deals its own order from its random
// ID, so no two dives scroll past the same things, but one dive keeps its order through every round, a reload
// and the climb back up. Events come out of a shuffled bag, so none returns until all 23 have been seen, and
// the picture shown gets rarer with depth: everyday ones first, rarer concepts further down.

const [W,H]=GRID;
// The last one hangs clear of the ocean floor at 7,000 m (sea-floor.js).
const FIRST=140,GAP=160,DEEPEST=6900;
// The level of picture that belongs at a depth. Most dives end between 1,000 and 2,500 m.
export const levelAt=m=>m<900?0:m<1900?1:2;

function randomFrom(text){
 let a=2166136261;for(const c of String(text))a=Math.imul(a^c.charCodeAt(0),16777619);
 return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
}
function shuffled(list,random){
 const a=[...list];
 for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
// A dive's pictures from the top down: [{icon, depth in meters, side (0 left, 1 right), across (0 to 1 within that side)}].
export function oceanLayout(seed){
 const random=randomFrom(seed),events=[...new Set(icons.map(([event])=>event))],used=new Set(),slots=[];
 let bag=[],recent=[],side=random()<.5?0:1;
 for(let at=FIRST;at<DEEPEST;at+=GAP){
   const depth=Math.round(at+(random()-.5)*50);
   if(!bag.length){
     // The start of a new bag keeps clear of the events just seen at the end of the last one.
     bag=shuffled(events,random);
     bag=[...bag.filter(e=>!recent.includes(e)),...bag.filter(e=>recent.includes(e))];
   }
   const event=bag.shift(),level=levelAt(depth);
   recent=[...recent,event].slice(-6);
   // This depth's level if the event has one left, otherwise the closest to it.
   const [icon]=shuffled(icons.filter(icon=>icon[0]===event&&!used.has(icon)),random).sort((a,b)=>Math.abs(a[1]-level)-Math.abs(b[1]-level));
   used.add(icon);slots.push({icon,depth,side,across:random()});
   side=1-side;
 }
 return slots;
}

// Every picture is painted once, as a small strip holding all the frames of its loop at one pixel per cell, and
// then stamped onto the scene enlarged: one drawImage each, where painting it cell by cell would take hundreds
// of fillRects on every repaint.
const FRAMES=16,strips=new Map();
function strip(icon){
 if(strips.has(icon))return strips.get(icon);
 const canvas=document.createElement('canvas');canvas.width=W*FRAMES;canvas.height=H;
 const g=canvas.getContext('2d'),image=g.createImageData(W*FRAMES,H);
 let left=W,right=0,bottom=0;
 for(let n=0;n<FRAMES;n++){
   const d=makeGrid();icon[3](d,n/FRAMES);
   d.cells.forEach((color,i)=>{
     if(!color)return;
     const x=i%W,y=(i-x)/W,at=(y*W*FRAMES+n*W+x)*4,rgb=parseInt(color.slice(1),16);
     image.data.set([rgb>>16,rgb>>8&255,rgb&255,255],at);
     left=Math.min(left,x);right=Math.max(right,x);bottom=Math.max(bottom,y);
   });
 }
 g.putImageData(image,0,0);
 const made={canvas,middle:(left+right+1)/2,bottom:bottom+1};
 strips.set(icon,made);
 return made;
}

let dealt=null;
// Draws the pictures on screen. y for a depth matches the depth ruler in draw() (game.js).
export function drawOcean(g,w,h,depth,marker,step,t,seed){
 if(dealt?.seed!==seed)dealt={seed,slots:oceanLayout(seed)};
 const u=w<=540?2:w<=900?3:4,width=W*u;
 g.save();g.imageSmoothingEnabled=false;g.font='14px VT323,monospace';g.textAlign='center';
 dealt.slots.forEach(({icon,depth:home,side,across},i)=>{
   const y=marker+(home-depth)*step/100-H*u/2+Math.sin(t*.8+i*1.7)*u*1.2;
   if(y<-H*u-20||y>h)return;
   // Each side's pictures stay clear of the middle, where the prompt is, and of the depth ruler on the right.
   const room=Math.max(0,w*(w<=540?.42:.3)-width),x=side?w-(w<=540?46:64)-width-across*room*.8:8+w*.02+across*room;
   const {canvas,middle,bottom}=strip(icon),frame=Math.floor(t*icon[4]+i*5)%FRAMES;
   g.globalAlpha=.9;
   g.drawImage(canvas,frame*W,0,W,H,Math.round(x),Math.round(y),width,H*u);
   g.globalAlpha=.8;g.fillStyle='#8fb0c6';
   // The label is often wider than the picture, so near an edge it slides in to stay whole (about 6 px a letter).
   const half=icon[0].length*3;
   g.fillText(icon[0].toUpperCase(),Math.max(half+4,Math.min(w-half-(w<=540?46:64),x+middle*u)),y+bottom*u+13);
 });
 g.restore();
}
