// Screen-space party effects layered over the game: confetti bursts, floating score text, screen shake,
// flashes, emoji rain, a field of rising bubbles (some labeled with ions and gases) and a cursor bubble trail.
// All of it is decoration (aria-hidden, no pointer events). It is skipped under reduced motion, and
// when the player turns Party effects off in Settings (body.calm also stills the CSS extras).
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let enabled=true;
export const fxOn=()=>enabled&&!reduced.matches;
export function setFx(on){enabled=on;document.body.classList.toggle('calm',!fxOn())}
reduced.addEventListener?.('change',()=>setFx(enabled));

const rand=(a,b)=>a+Math.random()*(b-a);
let layer;
function host(){
 if(!layer?.isConnected){layer=document.createElement('div');layer.className='fxLayer';layer.setAttribute('aria-hidden','true');document.body.append(layer)}
 return layer;
}
// One short-lived particle. CSS animates it from the custom properties; it removes itself after life ms.
function spawn(cls,x,y,vars,text,life=1800){
 const parent=host();
 if(parent.childElementCount>260)return;
 const el=document.createElement('i');
 el.className=cls;el.style.left=x+'px';el.style.top=y+'px';
 for(const [key,value] of Object.entries(vars))el.style.setProperty('--'+key,value);
 if(text)el.textContent=text;
 parent.append(el);
 setTimeout(()=>el.remove(),life);
}
const party=['#ff5d8f','#4de3ff','#ffe588','#c1a2ff'];

// Confetti (and optional emoji) thrown out from (x,y). power scales distance; count the number of bits.
export function burst(x,y,{colors=party,count=30,power=1,emoji=null}={}){
 if(!fxOn())return;
 for(let i=0;i<count;i++){
   const angle=rand(0,Math.PI*2),speed=rand(50,230)*power,glyph=emoji&&i%3===0?emoji[i%emoji.length]:null;
   spawn(glyph?'fxBit fxGlyph':'fxBit'+(i%4===0?' fxRound':''),x,y,{
     dx:Math.cos(angle)*speed+'px',dy:Math.sin(angle)*speed*.8-70*power+'px',fall:rand(90,220)*power+'px',
     spin:rand(-900,900)+'deg',c:colors[i%colors.length],dur:rand(.9,1.7)+'s',size:rand(5,11)+'px',
   },glyph,1800);
 }
}
// A few bubbles that wobble up from (x,y).
// The canvas reports where the sea surface is on screen (0 when the view is all underwater), so
// bubbles never rise into the sky: the bubble field is clipped there and new bubbles stop at it.
let waterline=0,field=null;
export function setWaterline(y){
 y=Math.max(0,Math.round(y));
 if(y===waterline)return;
 waterline=y;
 if(field)field.style.top=y+'px';
}
// One bubble that wobbles up from (x,y) and pops at the surface rather than above it.
function bubble(x,y,size,drift,rise){
 const room=y-waterline-size;
 if(room<8)return;
 spawn('fxTrail',x,y,{s:size+'px',dx:drift+'px',rise:Math.min(rise,room)+'px'},null,1300);
}
// A few bubbles that wobble up from (x,y).
export function bubbles(x,y,count=3,spread=10){
 if(!fxOn())return;
 for(let i=0;i<count;i++)bubble(x+rand(-spread,spread),y+rand(-4,4),rand(4,11),rand(-16,16),rand(40,110));
}
export function floatText(text,x,y,color){if(fxOn())spawn('fxText',x,y,{c:color},text,1900)}
export function flash(color='#ffffff'){if(fxOn())spawn('fxFlash',0,0,{c:color},null,800)}
// Emoji fall across the screen from the top.
export function rain(glyphs,count=30){
 if(!fxOn())return;
 for(let i=0;i<count;i++)spawn('fxRain',rand(0,innerWidth),-40,{dur:rand(1.8,3.4)+'s',delay:rand(0,1.2)+'s',spin:rand(-360,360)+'deg',drift:rand(-60,60)+'px'},glyphs[i%glyphs.length],4800);
}
export function shake(level=1){
 if(!fxOn())return;
 const root=document.body;
 root.style.setProperty('--shake',level*3+'px');
 root.classList.remove('shaking');void root.offsetWidth;root.classList.add('shaking');
 setTimeout(()=>root.classList.remove('shaking'),650);
}

// Dissolved species a Water Quality or Chemistry Lab competitor would know, written on some bubbles.
// Written as markup: the pixel font has no Unicode subscripts or superscripts. [formula, sub, charge]
const species=[['O','2',''],['CO','2',''],['H','2','O'],['NO','3','−'],['PO','4','3−'],['Na','','+'],['Cl','','−'],['Ca','','2+'],['HCO','3','−'],['NH','4','+'],['Mg','','2+'],['SO','4','2−']]
 .map(([base,sub,tail])=>base+(sub?'<sub>'+sub+'</sub>':'')+(tail==='O'?'O':tail?'<sup>'+tail+'</sup>':''));
// The always-on layers: rising bubbles behind the page (some carrying a formula) and the cursor trail.
export function startAmbient(){
 field=document.createElement('div');
 field.className='bubbleField';field.setAttribute('aria-hidden','true');
 field.innerHTML=Array.from({length:18},(_,i)=>{
   const label=i%3===0?species[i/3%species.length]:'';
   return `<i class="${label?'ion':''}" style="--x:${rand(2,95).toFixed(1)}%;--s:${label?'auto':rand(4,14).toFixed(0)+'px'};--d:${rand(12,22).toFixed(1)}s;--delay:${(-rand(0,22)).toFixed(1)}s;--sway:${rand(6,20).toFixed(0)}px;--w:${rand(2,3.6).toFixed(1)}s">${label?'<span>'+label+'</span>':''}</i>`;
 }).join('');
 field.style.top=waterline+'px';
 document.querySelector('#scene').after(field);
 let last=0;
 addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||!fxOn())return;
   const now=performance.now();if(now-last<40)return;last=now;
   bubble(e.clientX,e.clientY,rand(4,10),rand(-14,14),rand(30,70));
 },{passive:true});
 addEventListener('pointerdown',e=>{
   if(!fxOn())return;
   for(let i=0;i<8;i++){const a=i/8*Math.PI*2;spawn('fxBit fxSpark',e.clientX,e.clientY,{dx:Math.cos(a)*38+'px',dy:Math.sin(a)*38+'px',fall:'6px',spin:'0deg',c:party[i%party.length],dur:'.55s',size:'4px'},null,700)}
 },{passive:true});
}
