// Ambient pixel art for the canvas scene: drifting sky, bobbing boat, and one small object from each
// of the 23 official Division C events. Four airborne or surface events live in the sky and on the
// water; the other nineteen hang at fixed depths and scroll past as the sub sinks. Everything here
// is a pure function of the time t (seconds), so the scene can be repainted every frame or once.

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
// A pixel disc centered on (cx,cy) with radius r cells; color(i,j) picks each cell's color or skips it.
function disc(g,cx,cy,r,u,color){
 for(let j=-Math.ceil(r);j<=r;j++)for(let i=-Math.ceil(r);i<=r;i++){
   if(i*i+j*j>r*r+r*.6)continue;
   const c=color(i,j);if(c)cell(g,cx+i*u,cy+j*u,u,c);
 }
}
const wave=(t,speed,phase=0)=>Math.sin(t*speed+phase);

// ---- Sprites ---------------------------------------------------------------------------------

const coral=['  p   p  p ','  pp p  pp ','   ppp pp  ',' p  ppp  p ',' pp  p  pp ','  pp p pp  ','   ppppp   ','    ppp    ','  ooooooo  '];
const sprout=['      ggg  ',' ggg gggGg ','gggGg gGgg ','ggGgg  G   ',' gg G G    ','    GG     ','     G     ','   nnnnn   ','   nnnnn   ','    nnn    '];
const boom=['d             ','dttttttttttttt','dt t t t t t t','d t t t t t tt','dttttttttttttt','d             '];
const car=['     cccc     ','    cbbcbbc   ',' cccccccccccc ','cccccccccccccc',' cccccccccccc '];
const flask=['   mmm   ','   m m   ','   m m   ','  m   m  ','  mcccm  ',' mcccccm ','mcccccccm','mmmmmmmmm'];
const circuit=['ssssstorbtssss ','s            s ','s           LLL','d           LLL','d            s ','y            s ','y            s ','sssssssssssssss'];
const magnifier=['  sss    ',' s   s   ','s  w  s  ','s     s  ','s     s  ',' s   s   ','  sssn   ','      nn ','       nn'];
const bottle=['    GGGGGGGGG    ','   GwwwwwwwwG    ','   GwdwdwdwwGGGnn','   GwwwwwwwwG    ','    GGGGGGGGG    '];
const lungs=['     ss     ','     ss     ','   p ss p   ','  ppps spp  ',' pppp  pppp ','ppppp  ppppp','ppppp  ppppp','ppppp  ppppp',' pppp  pppp ','  pp    pp  '];
const bacterium=[' gggggggg ','gGgggGgggg','gggGgggGgg',' gggggggg '];
const crystal=['    v      ','   vVv  v  ','   vVv vVv ',' v vVv vVv ','vVvvVvvvVv ','vVvvVvvVvv ','dddddddddd '];
const cave=['dddddddddddddd',' dddd ddd dddd','  dd   d   dd ','  d    d    d ','       d      '];
const plane=['t                    ','tt       kkkkkkk     ','tt      kwwwwwwwk    ','ttttttttttttttttttt  ','t  n n n n n n n n   '];
const satellite=['bbb  k  bbb','bbbsyyysbbb','bbb yyy bbb','     s     '];
const hovercraft=['      cccccc   dd','     cccccccc  dd','   kkkkkkkkkkkkkk','  kkkkkkkkkkkkkk ','   kkkkkkkkkkkk  '];

// Each deep object: its event, depth in meters, size in cells and a painter at top-left (x,y).
const deep=[
 ['Water Quality',(g,x,y,u,t)=>{
   sprite(g,coral,x,y+4*u,u);
   const sway=Math.round(wave(t,.9)*1.5);
   for(let j=0;j<6;j++)cell(g,x+(14+Math.round(sway*j/6))*u,y+j*u,u,palette.d);
   disc(g,x+(14+sway)*u,y+9*u,3,u,(i,j)=>(i<0)===(j<0)?'#34495d':palette.w);
 },18,13],
 ['Botany',(g,x,y,u,t)=>sprite(g,sprout,x,y,u,{shift:j=>j<5?Math.round(wave(t,1.1,j*.4)*.7):0}),11,10],
 ['Boomilever',(g,x,y,u,t)=>{
   sprite(g,boom,x,y,u);
   const sway=Math.round(wave(t,1.3)*1);
   for(let j=0;j<3;j++)cell(g,x+(12+sway*(j>1))*u,y+(6+j)*u,u,palette.s);
   sprite(g,['sssss','s   s',' sss '],x+(10+sway)*u,y+9*u,u);
 },14,12],
 ['Electric Vehicle',(g,x,y,u,t)=>{
   const drive=Math.round(wave(t,.45)*4);
   sprite(g,car,x+drive*u,y,u);
   const spin=Math.floor((t*6+drive)%4);
   for(const wx of [2,10]){
     sprite(g,['ddd','d d','ddd'],x+(wx+drive)*u,y+4*u,u);
     cell(g,x+(wx+drive+[0,1,2,1][spin])*u,y+(4+[1,0,1,2][spin])*u,u,palette.w);
   }
   cell(g,x+(13+drive)*u,y+3*u,u,palette.y);
 },18,7],
 ['Mission Possible',(g,x,y,u,t)=>{
   const gear=(cx,cy,R,teeth,rot,color)=>{
     for(let j=-R-2;j<=R+2;j++)for(let i=-R-2;i<=R+2;i++){
       const rr=Math.hypot(i,j),a=Math.atan2(j,i);
       if(rr<1.2)continue;
       if(rr<=R||(rr<=R+1.7&&Math.cos(teeth*(a-rot))>.25))cell(g,cx+i*u,cy+j*u,u,rr<2.3?palette.d:color);
     }
   };
   gear(x+6*u,y+6*u,4,8,t*.8,palette.o);
   gear(x+15*u,y+8*u,3,6,-t*.8*8/6+.3,palette.t);
 },20,14],
 ['Circuit Lab',(g,x,y,u,t)=>{
   const on=t%1.6<.8;
   sprite(g,circuit,x,y,u,{pal:{...palette,L:on?'#ff4d6d':'#5b2a3a'}});
   if(on){g.save();g.globalAlpha=.25;disc(g,x+13*u,y+2.5*u,3,u,()=>'#ff4d6d');g.restore()}
 },15,8],
 ['Chemistry Lab',(g,x,y,u,t)=>{
   sprite(g,flask,x+2*u,y+7*u,u);
   for(let i=0;i<3;i++){
     const phase=(t*.6+i/3)%1;
     g.save();g.globalAlpha=1-phase;
     cell(g,x+(6+Math.round(Math.sin(phase*9+i)*1))*u,y+(10-phase*10)*u,u,palette.C);
     g.restore();
   }
 },13,15],
 ['Forensics',(g,x,y,u,t)=>{
   for(let i=0;i<12;i++)cell(g,x+(i+1)*u,y+(9+Math.round(Math.sin(i*.9)*1))*u,u,palette.n);
   sprite(g,magnifier,x+(3+Math.cos(t*.7)*2)*u,y+(1+Math.sin(t*.7)*1.5)*u,u);
 },15,13],
 ['Experimental Design',(g,x,y,u,t)=>{
   for(let j=0;j<10;j++)cell(g,x,y+j*u,u,palette.d);
   for(let i=0;i<14;i++)cell(g,x+i*u,y+10*u,u,palette.d);
   const points=[[2,8],[4,7],[6,7],[8,5],[10,4],[12,2]],shown=Math.floor(t*1.4)%(points.length+4);
   if(shown>points.length){g.save();g.strokeStyle=palette.y;g.globalAlpha=.6;g.lineWidth=Math.max(1,u/2);g.beginPath();g.moveTo(x+1.5*u,y+9*u);g.lineTo(x+13*u,y+1.8*u);g.stroke();g.restore()}
   points.slice(0,shown).forEach(([i,j])=>cell(g,x+i*u,y+j*u,u,palette.p));
 },14,11],
 ['Engineering CAD',(g,x,y,u,t)=>{
   const a=t*.6,b=.55,size=4.2*u,cx=x+7*u,cy=y+7*u;
   const corners=[...Array(8)].map((_,i)=>[(i&1)*2-1,(i>>1&1)*2-1,(i>>2&1)*2-1]).map(([px,py,pz])=>{
     const x1=px*Math.cos(a)+pz*Math.sin(a),z1=-px*Math.sin(a)+pz*Math.cos(a);
     const y1=py*Math.cos(b)-z1*Math.sin(b);
     return [cx+x1*size,cy+y1*size];
   });
   g.save();g.strokeStyle=palette.c;g.lineWidth=Math.max(1,u/2);g.beginPath();
   for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit)){g.moveTo(...corners[i]);g.lineTo(...corners[i|bit])}
   g.stroke();g.restore();
 },14,14],
 ['Codebusters',(g,x,y,u,t)=>{
   const bob=Math.round(wave(t,1.2)*1);
   sprite(g,bottle,x,y+(5+bob)*u,u);
   // A Caesar shift of three decodes itself letter by letter, then scrambles again.
   const plain='THE DEEP',cipher='WKH GHHS',phase=t%9,solved=phase<3?0:phase<6?Math.floor((phase-3)*3):8;
   g.save();g.font=Math.max(14,u*5.5)+'px VT323,monospace';g.fillStyle=solved>=8?palette.g:'#9fbfd0';g.textAlign='left';
   g.fillText([...cipher].map((c,i)=>i<solved?plain[i]:c).join(''),x+u,y+3*u);g.restore();
 },17,10],
 ['Anatomy & Physiology',(g,x,y,u,t)=>{
   const breath=1+.06*wave(t,1.6),uu=u*breath;
   sprite(g,lungs,x+6*u-6*uu,y+5*u-5*uu,uu);
 },12,10],
 ['Disease Detectives',(g,x,y,u,t)=>{
   const swim=Math.round(wave(t,.4)*3);
   sprite(g,bacterium,x+(6+swim)*u,y+2*u,u);
   for(let i=1;i<=6;i++)cell(g,x+(6+swim-i)*u,y+(3+Math.round(Math.sin(i*.9-t*6)*1.2))*u,u,palette.G);
 },19,8],
 ['Protein Modeling',(g,x,y,u,t)=>{
   const cx=x+8*u,cy=y+8*u,rot=t*.25;
   disc(g,cx,cy,4.4,u,(i,j)=>(i*3+j*5)%7===0?palette.V:palette.v);
   for(let k=0;k<12;k++){
     const a=rot+k*Math.PI/6;
     for(const r of [5.6,6.6])cell(g,cx+Math.round(Math.cos(a)*r)*u,cy+Math.round(Math.sin(a)*r)*u,u,palette.s);
     cell(g,cx+Math.round(Math.cos(a)*7.7)*u,cy+Math.round(Math.sin(a)*7.7)*u,u,k%2?palette.p:palette.y);
   }
 },17,17],
 ['Designer Genes',(g,x,y,u,t)=>{
   const pairs=[[palette.y,palette.p],[palette.c,palette.v]];
   for(let j=0;j<16;j++){
     const phase=j*.5+t*1.4,a=Math.round(Math.cos(phase)*3.4),front=Math.sin(phase)>0;
     if(j%2===0)for(let i=Math.min(a,-a)+1;i<Math.max(a,-a);i++)cell(g,x+(4+i)*u,y+j*u,u,pairs[j/2%2][i<0?0:1]);
     cell(g,x+(4+a)*u,y+j*u,u,front?palette.c:'#2f7f8a');
     cell(g,x+(4-a)*u,y+j*u,u,front?'#6a5a9a':palette.v);
   }
 },9,16],
 ['Thermodynamics',(g,x,y,u,t)=>{
   for(let j=0;j<12;j++){cell(g,x+2*u,y+j*u,u,palette.m);cell(g,x+4*u,y+j*u,u,palette.m)}
   cell(g,x+3*u,y,u,palette.m);
   const level=Math.round(5+(wave(t,.7)+1)*3);
   for(let j=12-level;j<13;j++)cell(g,x+3*u,y+j*u,u,palette.r);
   disc(g,x+3*u,y+14*u,2,u,(i,j)=>i*i+j*j>3?palette.m:palette.r);
   for(let j=1;j<11;j+=2)cell(g,x+(5+(j%4===1))*u,y+j*u,u,palette.d);
 },8,17],
 ['Dynamic Planet',(g,x,y,u,t)=>{
   sprite(g,cave,x,y,u);
   const phase=t*.55%1;
   if(phase<.75)cell(g,x+7*u,y+(5+phase/.75*8)*u,u,palette.l);
   for(let i=2;i<12;i++)cell(g,x+i*u,y+14*u,u,palette.b);
   if(phase>=.75){const r=1+Math.round((phase-.75)*12);g.save();g.globalAlpha=1-(phase-.75)*4;cell(g,x+(7-r)*u,y+13*u,u,palette.l);cell(g,x+(7+r)*u,y+13*u,u,palette.l);g.restore()}
 },14,15],
 ['Rocks & Minerals',(g,x,y,u,t)=>{
   sprite(g,crystal,x,y+2*u,u);
   const spots=[[4,3],[8,4],[1,5],[5,6]],spot=spots[Math.floor(t*.9)%spots.length],glow=Math.sin((t*.9%1)*Math.PI);
   g.save();g.globalAlpha=glow;
   for(const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])cell(g,x+(spot[0]+i)*u,y+(spot[1]+j)*u,u,palette.w);
   g.restore();
 },11,9],
 ['Astronomy',(g,x,y,u,t)=>{
   const cx=x+12*u,cy=y+10*u,a=t*1.8,len=11*u;
   g.save();g.globalAlpha=.35;g.fillStyle=palette.v;
   for(const side of [0,Math.PI]){
     g.beginPath();g.moveTo(cx+u/2,cy+u/2);
     g.lineTo(cx+u/2+Math.cos(a+side-.18)*len,cy+u/2+Math.sin(a+side-.18)*len);
     g.lineTo(cx+u/2+Math.cos(a+side+.18)*len,cy+u/2+Math.sin(a+side+.18)*len);g.fill();
   }
   g.restore();
   disc(g,cx,cy,1.6,u,(i,j)=>i||j?palette.V:palette.w);
   [[2,3],[20,2],[4,17],[22,15],[16,19],[1,10]].forEach(([i,j],k)=>{g.save();g.globalAlpha=.4+.6*Math.abs(Math.sin(t*.8+k));cell(g,x+i*u,y+j*u,u,palette.y);g.restore()});
 },24,21],
];
const deepEvents=deep.map(([event])=>event);
const firstDepth=150,spacing=340;
// The depth in meters where an event's object hangs (null for the four sky and surface events).
export const deepDepth=event=>{const i=deepEvents.indexOf(event);return i<0?null:firstDepth+i*spacing};

// Draws the deep objects that fall on screen. y for a depth matches the depth ruler in draw().
export function drawDeepObjects(g,w,h,depth,marker,step,t){
 const u=w<=540?2:w<=900?3:4;
 g.save();g.font='14px VT323,monospace';g.textAlign='center';
 deep.forEach(([event,paint,cols,rows],i)=>{
   const y=marker+(firstDepth+i*spacing-depth)*step/100;
   if(y<-rows*u-20||y>h+20)return;
   const bob=Math.sin(t*.8+i*1.7)*u*1.2;
   const left=i%2===0,width=cols*u;
   const x=left?Math.max(8,w*(w<=540?.04:.07)+(i%4===0?0:w*.03)):Math.min(w-width-70,w*(w<=540?.96:.9)-width-(i%4===1?0:w*.03));
   g.globalAlpha=.85;
   paint(g,Math.round(x),Math.round(y+bob),u,t);
   g.globalAlpha=.75;g.fillStyle='#86a5ba';
   g.fillText(event.toUpperCase(),x+width/2,y+bob+rows*u+13);
 });
 g.restore();
}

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
export function drawKrill(g,cx,cy,t,count,spread,u=2){
 for(let i=0;i<count;i++){
   const a=t*(.35+i%3*.07)+i*2.4,x=cx+Math.cos(a)*spread*(.5+(i*37%10)/20),y=cy+Math.sin(a*1.3+i)*spread*.35;
   const facing=-Math.sin(a)>0;
   g.fillStyle='#ff8fb0';
   for(const [dx,dy] of [[0,0],[1,0],[2,0],[3,-1]])g.fillRect(Math.round(x+(facing?dx:-dx)*u),Math.round(y+dy*u),u,u);
   g.fillStyle='#ffd0de';g.fillRect(Math.round(x+(facing?-1:1)*u),Math.round(y+u),u,u);
 }
}
