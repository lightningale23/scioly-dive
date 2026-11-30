import {deepDepth} from './scene-art.js';
// Extra life for the canvas scene: drifting molecules, sonar pings, hydrothermal vent bubbles, and the
// splash, bubble, light and speed effects used when the sub dives in, descends and surfaces.
// Like scene-art.js, everything is a pure function of the time t (seconds) and its arguments.

const px=(g,x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
const frac=v=>v-Math.floor(v);
const hash=n=>frac(Math.sin(n*127.1+311.7)*43758.5453);

// Ball-and-stick molecules (water, carbon dioxide, oxygen, ammonia) drifting up and turning slowly,
// like the dissolved gases and nutrients Water Quality measures.
const atoms={O:['#ff709f',4],H:['#e8f1ff',2.6],C:['#8a9bb3',3.6],N:['#6fd3ff',3.8]};
const molecules=[
 [['O',0,0],['H',-6,5],['H',6,5]],
 [['C',0,0],['O',-9,0],['O',9,0]],
 [['O',-4,0],['O',4,0]],
 [['N',0,0],['H',-6,4],['H',6,4],['H',0,-7]],
];
export function drawMolecules(g,w,top,bottom,t,count=6,scale=1){
 if(bottom-top<40)return;
 g.save();
 for(let i=0;i<count;i++){
   const span=bottom-top+60,y=bottom+30-frac(t*(5+hash(i)*6)/span+hash(i+4))*span;
   const x=w*(.05+.9*hash(i+11))+Math.sin(t*.35+i)*14,turn=t*(.2+hash(i+2)*.3)*(i%2?1:-1);
   const shape=molecules[i%molecules.length],c=Math.cos(turn),sn=Math.sin(turn);
   const at=([,dx,dy])=>[x+(dx*c-dy*sn)*scale,y+(dx*sn+dy*c)*scale];
   g.globalAlpha=.6*Math.min(1,(bottom-y)/60,(y-top)/60);
   if(g.globalAlpha<=0)continue;
   g.strokeStyle='#cfe3f2';g.lineWidth=1.5*scale;
   const [cx,cy]=at(shape[0]);
   for(const atom of shape.slice(1)){const [ax,ay]=at(atom);g.beginPath();g.moveTo(cx,cy);g.lineTo(ax,ay);g.stroke()}
   for(const atom of shape){const [ax,ay]=at(atom),[color,r]=atoms[atom[0]];g.fillStyle=color;g.beginPath();g.arc(ax,ay,r*scale,0,Math.PI*2);g.fill()}
 }
 g.restore();
}

// Sonar pings: arcs that spread ahead of the sub and fade, every few seconds.
export function drawSonar(g,x,y,t,color='#4de3ff'){
 g.save();g.strokeStyle=color;g.lineWidth=1.5;
 for(let k=0;k<2;k++){
   const phase=frac(t/3.2-k*.18),r=12+phase*170;
   g.globalAlpha=.35*(1-phase);
   g.beginPath();g.arc(x,y,r,-.55,.55);g.stroke();
 }
 g.restore();
}

// Droplets thrown up where something hits the water, and rings spreading on the surface.
// age in seconds since impact; size scales the throw.
export function drawSplash(g,x,water,age,size=1,u=2){
 if(age<0||age>1.6)return;
 g.save();
 for(let i=0;i<26;i++){
   const vx=(hash(i)-.5)*260*size,vy=(140+hash(i+30)*220)*size,y=water-(vy*age-480*age*age);
   if(y>water+2)continue;
   g.globalAlpha=Math.max(0,1-age/1.4);
   const d=(i%3+1)*u*.8;
   px(g,x+vx*age,y,d,d,i%4?'#e9f8ff':'#9fdcf2');
 }
 g.globalAlpha=Math.max(0,.7-age*.5);g.strokeStyle='#e9f8ff';g.lineWidth=2;
 for(const r of [age*150*size,age*95*size])if(r>2){g.beginPath();g.ellipse(x,water+2,r,r*.18,0,0,Math.PI*2);g.stroke()}
 if(age<.5){g.globalAlpha=1-age*2;for(let i=-3;i<=3;i++)px(g,x+i*u*2.2,water-(1-Math.abs(i)/4)*(1-age*2)*30*size,u*1.5,u*3,'#f4fbff')}
 g.restore();
}

// How far a splash lifts or drops the waterline at x (used while drawing the surface).
export function splashWave(x,splashes){
 let d=0;
 for(const {x:sx,age,size=1} of splashes){
   if(age<0||age>2.2)continue;
   const dist=Math.abs(x-sx),front=age*230;
   if(dist>front+30)continue;
   d+=Math.sin((dist-front)/10)*7*size*(1-age/2.2)*Math.exp(-dist/220);
 }
 return d;
}

// A pixel bubble: a ring with a bright corner, or a dot when small.
export function drawBubble(g,x,y,r,alpha=.7){
 g.save();g.globalAlpha=alpha;
 if(r<3){px(g,x,y,r+1,r+1,'#bfe8ff')}
 else{
   g.strokeStyle='#bfe8ff';g.lineWidth=1.5;g.beginPath();g.arc(Math.round(x),Math.round(y),r,0,Math.PI*2);g.stroke();
   px(g,x-r*.5,y-r*.55,2,2,'#ffffff');
 }
 g.restore();
}

// Light under the surface: a bright band where the underside of the swell reflects, wavy caustic
// lines, and slanted sunbeams that sway. strength fades it all with depth.
export function drawUnderLight(g,w,top,bottom,t,strength=1){
 if(strength<=0||bottom<=top)return;
 g.save();
 const band=g.createLinearGradient(0,top,0,top+34);band.addColorStop(0,'#bfe8ff55');band.addColorStop(1,'#bfe8ff00');
 g.globalAlpha=strength;g.fillStyle=band;g.fillRect(0,top,w,34);
 g.strokeStyle='#cdefff';g.lineWidth=1.5;
 for(let k=0;k<6;k++){
   const y0=top+14+k*(bottom-top)*.07;
   g.globalAlpha=.11*strength*(1-k/6);g.beginPath();
   for(let x=0;x<=w+12;x+=12){const y=y0+Math.sin(x/37+t*1.3+k)*5+Math.sin(x/17-t*2.1+k*2)*3;x?g.lineTo(x,y):g.moveTo(x,y)}
   g.stroke();
 }
 g.fillStyle='#d6f2ff';
 for(let i=0;i<5;i++){
   const x=w*(.08+i*.22)+Math.sin(t*.3+i*2)*w*.05,spread=w*(.04+.02*(i%2));
   g.globalAlpha=.06*strength*(.6+.4*Math.sin(t*.7+i));
   g.beginPath();g.moveTo(x,top);g.lineTo(x+spread,top);g.lineTo(x+spread*3.2,bottom);g.lineTo(x+spread*1.6,bottom);g.fill();
 }
 g.restore();
}

// Speed lines while the sub travels: dir 1 streams them upward (sinking), -1 downward (rising).
export function drawStreaks(g,w,h,t,strength,dir=1){
 if(strength<=.02)return;
 g.save();
 for(let i=0;i<26;i++){
   const x=w*hash(i+70),len=30+hash(i+90)*90,speed=500+hash(i+110)*700;
   const y=dir>0?h-frac(t*speed/(h+len)+hash(i))*(h+len):frac(t*speed/(h+len)+hash(i))*(h+len)-len;
   g.globalAlpha=strength*(.12+.18*hash(i+130));
   px(g,x,y,1,len,i%3?'#9fd8ff':'#ffffff');
 }
 g.restore();
}

// Bubble columns rising from hydrothermal vents along the shelves, in the abyss around the Dynamic
// Planet, Thermodynamics and Rocks & Minerals objects.
export function drawVents(g,w,h,t){
 for(let v=0;v<4;v++){
   const x=v%2?w-w*(.06+.05*v):w*(.06+.05*v);
   for(let i=0;i<9;i++){
     const phase=frac(t*.25+i/9+v*.13),y=h-phase*h*.85;
     drawBubble(g,x+Math.sin(phase*14+i)*5,y,1+(i%3)+phase*3,.5*(1-phase));
   }
 }
}

// ---- A second object for some events, in that event's territory ----------------------------
// scene-art.js hangs one object per event at its own depth. Six events also get a companion that
// swims slowly around the water just below their object, so each stretch of the dive belongs to
// one event instead of the same things drifting past at every depth: a Codebusters cipher that
// decodes itself, a Designer Genes chromosome, a Disease Detectives bacteriophage, Anatomy &
// Physiology red blood cells, a Circuit Lab LED circuit and a Forensics fingerprint.
const ink={p:'#ff709f',y:'#ffe588',w:'#e7f1ef',v:'#c1a2ff',V:'#e6dbff',s:'#9aaac1',t:'#d9b27a',b:'#4f8fbf',r:'#ef5a5a',k:'#13202c',g:'#7fd38b',G:'#3f8f5a'};
function pixels(g,rows,x,y,u,pal=ink){rows.forEach((row,j)=>[...row].forEach((c,k)=>{if(c!==' ')px(g,x+k*u,y+j*u,u,u,pal[c])}))}
const chromosome=['pp     pp',' pp   pp ',' yp   py ','  pp pp  ','   pwp   ','  pp pp  ',' py   yp ',' pp   pp ','pp     pp','p       p'];
const phage=['   vvv   ','  vVVVv  ',' vVVVVVv ',' vVVVVVv ','  vVVVv  ','   vvv   ','    s    ','    s    ','    s    ','   sss   '];
const ciphers=[['GLYH GHHSHU','DIVE DEEPER'],['VLQN GHHSHU','SINK DEEPER'],['UDUHU DQVZHUV','RARER ANSWERS']];
const drifters=[
 ['Codebusters',(g,x,y,u,t)=>{
   // Shift-3 Caesar ciphers: each cycle the letters decode one by one, hold, then scramble again.
   const cycle=Math.floor(t/7),phase=frac(t/7)*7,[code,plain]=ciphers[cycle%ciphers.length];
   const solved=phase<2?0:phase<4.5?Math.floor((phase-2)/2.5*(plain.length+1)):phase<6.2?plain.length:0;
   g.font=Math.round(u*7)+'px VT323,monospace';g.textAlign='left';
   [...code].forEach((c,i)=>{g.fillStyle=i<solved?'#7fd38b':'#ffe588';g.fillText(i<solved?plain[i]:c,x+i*u*4,y+u*6)});
   return code.length*4;
 },10],
 ['Designer Genes',(g,x,y,u,t)=>{const tilt=Math.round(Math.sin(t*.7));pixels(g,chromosome,x+tilt*u,y,u);return 9},10],
 ['Disease Detectives',(g,x,y,u,t)=>{
   pixels(g,phage,x,y,u);
   const kick=Math.sin(t*3)>0?1:0;
   for(const d of [-1,1])for(let k=1;k<=3;k++)px(g,x+(4+d*k)*u,y+(10+Math.min(k,2)+(k===3?kick:0))*u,u,u,ink.s);
   return 9;
 },13],
 ['Anatomy & Physiology',(g,x,y,u,t)=>{
   // Red blood cells tumble: each biconcave disc narrows as it turns edge-on.
   for(let n=0;n<3;n++){
     const f=Math.abs(Math.cos(t*.8+n*1.3)),cx=x+(4+n*7)*u,cy=y+(4+(n%2)*3)*u;
     for(let j=-3;j<=3;j++){
       const half=Math.max(0,Math.round(Math.sqrt(12-j*j)*Math.max(.25,f)));
       for(let i=-half;i<=half;i++)px(g,cx+i*u,cy+j*u,u,u,f>.45&&Math.abs(i)<=Math.round(f)&&Math.abs(j)<=1?'#b33a4a':ink.r);
     }
   }
   return 22;
 },11],
 ['Circuit Lab',(g,x,y,u,t)=>{
   // A battery, a banded resistor and an LED in a loop; the LED blinks.
   const on=t%1.4<.9;
   for(let k=0;k<20;k++){px(g,x+k*u,y,u,u,ink.s);px(g,x+k*u,y+8*u,u,u,ink.s)}
   for(let j=0;j<9;j++){px(g,x,y+j*u,u,u,ink.s);px(g,x+19*u,y+j*u,u,u,ink.s)}
   pixels(g,['  tttttt  ','sstbtrtytss','  tttttt  '],x+5*u,y-u,u);
   px(g,x-u,y+3*u,3*u,u,ink.w);px(g,x-2*u,y+5*u,5*u,u,ink.w);
   g.save();if(on){g.shadowColor='#ffe588';g.shadowBlur=14}
   pixels(g,[' LL ','LLLL','LLLL'],x+17*u,y+6*u,u,{L:on?'#ffe588':'#6b5a2a'});
   g.restore();
   return 20;
 },10],
 ['Forensics',(g,x,y,u,t)=>{
   // A fingerprint: concentric ridges in an oval, with a whorl break.
   for(let j=-6;j<=6;j++)for(let i=-5;i<=5;i++){
     const d=Math.sqrt(i*i+(j/1.3)**2);
     if(d<=5.2&&Math.round(d)%2===0&&!(i===1&&j<0&&j>-4))px(g,x+(5+i)*u,y+(6+j)*u,u,u,'#c9d3dd');
   }
   return 11;
 },13],
];
// Each companion hangs halfway between its event's object and the next one down (deepDepth + 170 m)
// and wanders side to side across the middle of the screen. y follows the depth ruler in draw().
export function drawDrifters(g,w,h,depth,marker,step,t,u=2){
 g.save();
 drifters.forEach(([event,paint,rows],i)=>{
   const home=deepDepth(event);if(home===null)return;
   const y=marker+(home+170-depth)*step/100+Math.sin(t*.6+i)*6;
   if(y<-rows*u-30||y>h+30)return;
   const x=w*.5+Math.sin(t*.07+i*2.1)*w*.24-10*u;
   g.globalAlpha=.75;
   const cols=paint(g,x,y,u,t);
   g.globalAlpha=.6;g.font='14px VT323,monospace';g.textAlign='center';g.fillStyle='#86a5ba';
   g.fillText(event.toUpperCase(),x+cols*u/2,y+rows*u+14);
 });
 g.restore();
}

// Surface props: an Astronomy telescope on the boat's bow (x,y: the boat sprite's origin, s: its
// cell size) and a Water Quality monitoring buoy with a blinking light and a sensor line.
export function drawBoatTelescope(g,x,y,s,t){
 const baseX=x+2.5*s,baseY=y+4*s,apexY=y+2.2*s;
 g.strokeStyle='#101e2a';g.lineWidth=Math.max(1,s*.3);g.beginPath();
 g.moveTo(baseX-s,baseY);g.lineTo(baseX,apexY);g.lineTo(baseX+s,baseY);g.stroke();
 g.save();g.translate(baseX,apexY);g.rotate(-2.2+Math.sin(t*.2)*.25);
 g.fillStyle='#101e2a';g.fillRect(-s*.6,-s*.45,s*3.6,s*.9);g.fillRect(s*2.6,-s*.65,s*1,s*1.3);
 g.fillStyle='#ffe588';g.fillRect(s*3.4,-s*.4,s*.25,s*.8);
 g.restore();
}
export function drawBuoy(g,x,water,t,u,label=true){
 const y=water-7*u+Math.sin(t*1.7)*u*.8;
 g.save();
 g.strokeStyle='#cfe3f2';g.globalAlpha=.35;g.lineWidth=1;g.beginPath();g.moveTo(x+3*u,water);g.lineTo(x+3*u+Math.sin(t*.5)*6,water+70);g.stroke();
 g.globalAlpha=1;
 pixels(g,['   b   ','   b   ','  yyy  ',' yyyyy ',' ykkky ','yyyyyyy',' ppppp '],x,y,u,{b:'#13202c',y:'#ffd166',k:'#13202c',p:'#ff709f'});
 px(g,x+2.5*u,water+70,u*1.5,u*3,'#9aaac1');
 if(t%2<.35){g.shadowColor='#ff709f';g.shadowBlur=12;px(g,x+3*u,y-u,u,u,'#ff709f')}
 g.restore();
 if(label){g.save();g.globalAlpha=.7;g.font='14px VT323,monospace';g.textAlign='center';g.fillStyle='#9bc4d8';g.fillText('WATER QUALITY',x+3.5*u,water+16);g.restore()}
}

// Seafloor details on the shelves, drawn by draw() only in their own zone: Botany kelp in the sunlit
// shallows, Rocks & Minerals crystals (pyrite, amethyst, quartz) in the abyss. (x,y): a shelf point.
export function drawKelp(g,x,y,t,u,height){
 for(let j=0;j<height;j++){
   const sway=Math.sin(t*1.1+x*.01-j*.35)*j*.35;
   px(g,x+sway*u,y-j*u,u,u,j%3===2?ink.g:ink.G);
   if(j%3===1&&j>1)px(g,x+(sway+(j%2?1:-1))*u,y-j*u,u,u,ink.g);
 }
}
export function drawCrystal(g,x,y,t,u,i){
 const color=['#ffd166','#c1a2ff','#e7f1ef'][i%3];
 pixels(g,[' c ','ccc','ccc'],x,y,u,{c:color});
 const glint=Math.sin(t*1.7+i*2.3);
 if(glint>.8){g.save();g.globalAlpha=(glint-.8)*5;px(g,x+u,y-2*u,u,u*5,'#ffffff');px(g,x-u,y,u*5,u,'#ffffff');g.restore()}
}
