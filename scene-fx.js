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

// Bubble columns rising from hydrothermal vents along the seafloor shelves (abyssal depths).
export function drawVents(g,w,h,t){
 for(let v=0;v<4;v++){
   const x=v%2?w-w*(.06+.05*v):w*(.06+.05*v);
   for(let i=0;i<9;i++){
     const phase=frac(t*.25+i/9+v*.13),y=h-phase*h*.85;
     drawBubble(g,x+Math.sin(phase*14+i)*5,y,1+(i%3)+phase*3,.5*(1-phase));
   }
 }
}
