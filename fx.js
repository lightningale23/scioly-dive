// Screen-space party effects layered over the game: confetti bursts, floating score text, screen shake,
// flashes, emoji rain, a field of rising bubbles, a cursor bubble trail and a scrolling marquee.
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
const party=['#ff5d8f','#4de3ff','#ffe588','#c1a2ff','#7ee8a2','#ff9f1c'];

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
export function bubbles(x,y,count=3,spread=10){
 if(!fxOn())return;
 for(let i=0;i<count;i++)spawn('fxTrail',x+rand(-spread,spread),y+rand(-4,4),{s:rand(4,11)+'px',dx:rand(-16,16)+'px',rise:rand(40,110)+'px'},null,1300);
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

const marquee='🦐 RARER ANSWERS SINK DEEPER ✦ 🐙 SEVEN EVENTS · TWENTY-FIVE SECONDS EACH ✦ 🪸 HUNT FOR THE ONE IN A KRILLION ✦ 🐡 DEEP CUTS GLOW IN THE DARK ✦ 🐠 STUDY THE RULES, SINK THE DEEPEST ✦ 🪼 NEW DIVE EVERY MIDNIGHT PACIFIC ✦ 🐋 ';
// The always-on layers: rising bubbles behind the page, the marquee strip, and the cursor trail.
export function startAmbient(){
 const field=document.createElement('div');
 field.className='bubbleField';field.setAttribute('aria-hidden','true');
 field.innerHTML=Array.from({length:30},(_,i)=>`<i style="--x:${rand(0,100).toFixed(1)}%;--s:${rand(4,18).toFixed(0)}px;--d:${rand(7,17).toFixed(1)}s;--delay:${(-rand(0,17)).toFixed(1)}s;--sway:${rand(8,30).toFixed(0)}px;--w:${rand(1.6,3.4).toFixed(1)}s"></i>`).join('');
 document.querySelector('#scene').after(field);
 const strip=document.createElement('div');
 strip.className='marquee';strip.setAttribute('aria-hidden','true');
 strip.innerHTML='<span>'+marquee.repeat(3)+'</span><span>'+marquee.repeat(3)+'</span>';
 document.body.append(strip);
 let last=0;
 addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse'||!fxOn())return;
   const now=performance.now();if(now-last<40)return;last=now;
   spawn('fxTrail',e.clientX,e.clientY,{s:rand(4,10)+'px',dx:rand(-14,14)+'px',rise:rand(30,70)+'px'},null,1300);
 },{passive:true});
 addEventListener('pointerdown',e=>{
   if(!fxOn())return;
   for(let i=0;i<8;i++){const a=i/8*Math.PI*2;spawn('fxBit fxSpark',e.clientX,e.clientY,{dx:Math.cos(a)*38+'px',dy:Math.sin(a)*38+'px',fall:'6px',spin:'0deg',c:party[i%party.length],dur:'.55s',size:'4px'},null,700)}
 },{passive:true});
}
