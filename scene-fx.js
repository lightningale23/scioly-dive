// Extra life for the canvas scene: fish that swim across every view, schools hung at depths so they
// scroll past during a dive, jellyfish, a passing whale, seagulls, a leaping fish, vent bubbles, and
// the splash, bubble, light and speed effects used when the sub dives in, descends and surfaces.
// Like scene-art.js, everything is a pure function of the time t (seconds) and its arguments.

const px=(g,x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
const frac=v=>v-Math.floor(v);
const hash=n=>frac(Math.sin(n*127.1+311.7)*43758.5453);

// A pixel fish facing right (or left when flipped). Its tail flicks as it swims.
const fishRows=['    bbb   ','t  bbbbbb ','ttbbbbbbeb','t  ddddddd','    ddd   '];
export function drawFish(g,x,y,u,body,belly,right,t,seed=0){
 const flick=Math.sin(t*11+seed*3)>0?1:0;
 fishRows.forEach((row,j)=>[...row].forEach((c,k)=>{
   if(c===' ')return;
   const cx=right?x+k*u:x+(9-k)*u,cy=y+(j+(c==='t'?flick*(j<2?1:-1)*.5:0))*u;
   px(g,cx,cy,u,u,c==='e'?'#0b1526':c==='d'?belly:c==='t'?belly:body);
 }));
}
const reef=[['#ffd166','#ff9f1c'],['#4de3ff','#1d9fc4'],['#ff709f','#e2477a'],['#c1a2ff','#8b6be0'],['#7ee8a2','#2fb56b'],['#ff8a5c','#ffd0a8']];

// Free swimmers that cross the band between top and bottom at their own speeds, in both directions.
export function drawSwimmers(g,w,top,bottom,t,count=10,u=2){
 if(bottom-top<20)return;
 for(let i=0;i<count;i++){
   const right=i%2===0,speed=26+hash(i)*70,span=w+160;
   const run=frac((t*speed)/span+hash(i+9));
   const x=right?run*span-80:w+80-run*span;
   const y=top+(bottom-top)*(.08+.84*hash(i+3))+Math.sin(t*1.3+i)*6;
   const [body,belly]=reef[i%reef.length];
   drawFish(g,x,y,u*(i%4===0?1.5:1),body,belly,right,t,i);
 }
}

// Schools hung at fixed depths (like the event objects) so they stream past as the sub sinks.
export function drawSchools(g,w,h,depth,marker,step,t){
 const u=w<=540?2:3;
 for(let k=0;k<18;k++){
   const at=90+k*390,y0=marker+(at-depth)*step/100;
   if(y0<-90||y0>h+90)continue;
   const right=k%2===1,speed=34+hash(k)*50,span=w+320;
   const head=frac(t*speed/span+hash(k+40))*span-160,cx=right?head:w-head;
   const [body,belly]=reef[k%reef.length],size=9+k%6;
   g.save();g.globalAlpha=depth>1000?.55:.8;
   for(let i=0;i<size;i++){
     const dx=(hash(i+k*13)-.5)*120,dy=(hash(i+k*7+50)-.5)*54+Math.sin(t*2+i)*3;
     drawFish(g,cx+dx,y0+dy,u,body,belly,right,t,i+k);
   }
   g.restore();
 }
}

// Jellyfish drift upward, their bells pulsing. In the midnight zone and below they glow.
export function drawJellies(g,w,h,t,glow,count=6){
 const u=w<=540?2:3;
 for(let i=0;i<count;i++){
   const cycle=h+160,y=h+80-frac(t*(10+hash(i)*10)/cycle+hash(i+5))*cycle;
   const x=w*(.06+.88*hash(i+21))+Math.sin(t*.5+i)*20;
   const pulse=Math.sin(t*2.6+i*1.7),bell=5+Math.round(pulse*1.2);
   const color=glow?(i%2?'#ff8fd8':'#6af0d4'):(i%2?'#c9b8ff':'#9fd8ff');
   g.save();g.globalAlpha=glow?.45+.35*Math.max(0,pulse):.4;
   if(glow){g.shadowColor=color;g.shadowBlur=12}
   for(let j=0;j<4;j++){const half=Math.round(Math.sqrt(Math.max(0,bell*bell-(4-j)*(4-j)*1.6)));px(g,x-half*u,y+j*u,(half*2+1)*u,u,color)}
   g.shadowBlur=0;
   for(let k=-2;k<=2;k++)for(let j=0;j<7;j++)if((j+k)%2===0||j<3)px(g,x+k*u*1.5+Math.sin(t*3+j*.8+k)*u,y+(4+j)*u+pulse*u*.5,u*.6,u,color);
   g.restore();
 }
}

// A whale silhouette crosses slowly every minute or so, its fluke beating.
const whale=['                  bbbbbb      ','t            bbbbbbbbbbbbbb   ','tt      bbbbbbbbbbbbbbbbbbbb  ',' ttbbbbbbbbbbbbbbbbbbbbbbbbbb ',' ttbbbbbbbbbbbbbbbbbbbbbbbebbb','tt      bbbbbbbbbbbbbbbbbbbbbb','t         llllllllllllllllll  ','              ff     llll     '];
export function drawWhale(g,w,y,t,color='#0d243a'){
 const u=w<=540?4:7,period=64,phase=frac(t/period),width=30*u;
 if(phase>.7)return;
 const x=-width+phase/.7*(w+width*2)-width*.5,flap=Math.round(Math.sin(t*1.6)*1.5);
 g.save();g.globalAlpha=.75;
 whale.forEach((row,j)=>[...row].forEach((c,k)=>{if(c!==' ')px(g,x+k*u,y+(j+(c==='t'?flap:0))*u+Math.sin(t*.6)*u,u,u,c==='e'?'#4d7f9c':c==='l'?'#163550':color)}));
 g.restore();
}

// Seagulls wheel over the water, flapping.
export function drawGulls(g,w,water,t,u){
 for(let i=0;i<5;i++){
   const cx=w*(.12+.17*i)+Math.cos(t*.25+i*1.3)*w*.07,cy=water*(.22+.09*(i%3))+Math.sin(t*.4+i*2)*water*.05;
   const up=Math.sin(t*7+i*1.9)>0;
   const shape=up?['w     w',' w   w ','  wbw  ']:['  wbw  ',' w   w ','w     w'];
   shape.forEach((row,j)=>[...row].forEach((c,k)=>{if(c!==' ')px(g,cx+k*u,cy+j*u,u,u,c==='b'?'#203348':'#3a5166')}));
 }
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

// A fish leaps out of the water every few seconds somewhere along the surface.
export function drawLeaper(g,w,water,t,u){
 const period=5.5,cycle=Math.floor(t/period),phase=frac(t/period)/.32;
 const x0=w*(.38+.5*hash(cycle)),dir=hash(cycle+1)>.5?1:-1,run=w*.09;
 if(phase<1){
   const x=x0+phase*run*dir,y=water-Math.sin(Math.PI*phase)*Math.min(110,water*.28);
   g.save();g.translate(x,y);g.rotate((phase-.5)*2.2*dir);
   const [body,belly]=reef[cycle%reef.length];
   drawFish(g,-5*u,-2.5*u,u,body,belly,dir>0,t,cycle);
   g.restore();
 }
 drawSplash(g,x0,water,phase*period*.32,.35,u*.6);
 drawSplash(g,x0+run*dir,water,(phase-1)*period*.32,.4,u*.6);
}

// Bubble columns rising from vents along the seafloor shelves (abyssal depths).
export function drawVents(g,w,h,t){
 for(let v=0;v<4;v++){
   const x=v%2?w-w*(.06+.05*v):w*(.06+.05*v);
   for(let i=0;i<9;i++){
     const phase=frac(t*.25+i/9+v*.13),y=h-phase*h*.85;
     drawBubble(g,x+Math.sin(phase*14+i)*5,y,1+(i%3)+phase*3,.5*(1-phase));
   }
 }
}
