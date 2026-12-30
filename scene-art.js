// Ambient pixel art for the canvas scene's sky and surface: a Wright Stuff plane, a Ping Pong Parachute, a
// Remote Sensing satellite and a Hovercraft, and the krill. The pictures that hang under water are in
// ocean-icons.js. Everything here is a pure function of the time t (seconds), so the scene can be repainted
// every frame or once.

const palette={
 w:'#e7f1ef',k:'#13202c',c:'#57e3ee',C:'#a9f4f8',p:'#ff709f',y:'#ffe588',v:'#c1a2ff',V:'#e6dbff',
 g:'#7fd38b',G:'#3f8f5a',o:'#ffb36b',b:'#4f8fbf',s:'#9aaac1',d:'#5a7085',r:'#ef5a5a',n:'#8a5a3a',
 t:'#d9b27a',m:'#c9d3dd',l:'#7fb0c8',
};

function sprite(g,rows,x,y,u,{pal=palette,flip=false,shift}={}){
 rows.forEach((row,j)=>{
   const dx=shift?shift(j):0;
   for(let k=0;k<row.length;k++){
     const c=row[k];
     if(c===' ')continue;
     g.fillStyle=pal[c]??palette[c];
     g.fillRect(Math.round(x+((flip?row.length-1-k:k)+dx)*u),Math.round(y+j*u),Math.ceil(u),Math.ceil(u));
   }
 });
}
const cell=(g,x,y,u,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(u),Math.ceil(u))};

// ---- Sprites ---------------------------------------------------------------------------------

const plane=['t                    ','tt       kkkkkkk     ','tt      kwwwwwwwk    ','ttttttttttttttttttt  ','t  n n n n n n n n   '];
const satellite=['bbb  k  bbb','bbbsyyysbbb','bbb yyy bbb','     s     '];
const hovercraft=['      cccccc   dd','     cccccccc  dd','   kkkkkkkkkkkkkk','  kkkkkkkkkkkkkk ','   kkkkkkkkkkkk  '];

// Sky and surface objects: a Wright Stuff plane, a Ping Pong Parachute, a Remote Sensing satellite
// and a Hovercraft, plus small labels so players can tell which event each comes from.
// compact: during a dive at the surface the sky is a thin strip under the HUD, so only the hovercraft shows.
export function drawSkyObjects(g,w,water,t,s,compact=false){
 const u=Math.max(2,Math.round(s*.5));
 const label=(text,x,y,color)=>{g.save();g.globalAlpha=.7;g.font='14px VT323,monospace';g.textAlign='center';g.fillStyle=color;g.fillText(text,x,y);g.restore()};
 if(!compact){
 // Remote Sensing: a satellite crossing high overhead, its swath faintly scanning the sea.
 {
   const period=70,phase=t%period/period,x=-40+phase*(w+80),y=Math.max(18,water*.07);
   g.save();g.globalAlpha=.12;g.fillStyle='#ffffff';g.beginPath();g.moveTo(x+5.5*u,y+4*u);g.lineTo(x+5.5*u-water*.06,water);g.lineTo(x+5.5*u+water*.06,water);g.fill();g.restore();
   sprite(g,satellite,x,y,u,{pal:{...palette,k:t%1.2<.6?'#ff5d8f':'#13202c'}});
   label('REMOTE SENSING',x+5.5*u,y+6*u+11,'#2c5a77');
 }
 // Wright Stuff: a rubber-powered plane drifting across, propeller flickering.
 {
   const period=34,phase=t%period/period,x=-25*u+phase*(w+50*u),y=water*.83+Math.sin(t*.5)*water*.025;
   if(phase<.97){
     sprite(g,plane,x,y,u,{pal:{...palette,w:'#f4f8f5'}});
     const prop=Math.floor(t*14)%2;
     for(let j=-1-prop;j<=1+prop;j++)cell(g,x+20*u,y+(3+j)*u,u,'#13202c');
     label('WRIGHT STUFF',x+10*u,y+5*u+12,'#2c5a77');
   }
 }
 // Ping Pong Parachute: the ball floats down under its canopy, then the next launch begins.
 {
   const period=26,phase=t%period/period,x=w*(w<=540?.6:.74)+Math.sin(t*.9)*w*.02,y=-20*u+phase*(water+12*u);
   if(y<water-6*u){
     const canopy=['  ppwwpp  ',' ppwwppww ','pwwppwwppw','s        s',' s      s ','  s    s  ','   s  s   ','    oo    ','    oo    '];
     sprite(g,canopy,x,y,u,{pal:{...palette,o:'#fff7ea',s:'#557085'},shift:j=>j<3?Math.round(Math.sin(t*2)*.4):0});
     label('PING PONG PARACHUTE',x+5*u,y-5,'#2c5a77');
   }
 }
 }
 // Hovercraft: skims back and forth on the water, kicking up spray.
 {
   const hu=Math.max(2,Math.round(s*.45)),span=w*.22,mid=w*.62;
   const run=Math.sin(t*.22),x=mid+run*span,goingRight=Math.cos(t*.22)>0;
   const y=water-5*hu+Math.sin(t*2.2)*hu*.5;
   sprite(g,hovercraft,x,y,hu,{flip:!goingRight});
   for(let i=0;i<4;i++){
     const phase=(t*1.5+i/4)%1;
     g.save();g.globalAlpha=(1-phase)*.8;
     cell(g,x+(goingRight?-phase*8*hu:17*hu+phase*8*hu),y+(4-phase*3+Math.sin(i))*hu,hu,'#e7f1ef');
     g.restore();
   }
   if(!compact)label('HOVERCRAFT',x+8.5*hu,y+5*hu+13,'#9bc4d8');
 }
}

// Tiny pink krill that swim in a loose swarm around (cx,cy).
export function drawKrill(g,cx,cy,t,count,spread,u=2,[body,legs]=['#ff8fb0','#ffd0de']){
 for(let i=0;i<count;i++){
   const a=t*(.35+i%3*.07)+i*2.4,x=cx+Math.cos(a)*spread*(.5+(i*37%10)/20),y=cy+Math.sin(a*1.3+i)*spread*.35;
   const facing=-Math.sin(a)>0;
   g.fillStyle=body;
   for(const [dx,dy] of [[0,0],[1,0],[2,0],[3,-1]])g.fillRect(Math.round(x+(facing?dx:-dx)*u),Math.round(y+dy*u),u,u);
   g.fillStyle=legs;g.fillRect(Math.round(x+(facing?-1:1)*u),Math.round(y+u),u,u);
 }
}
