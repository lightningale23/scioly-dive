// The pictures that scroll past as the sub sinks: three or four for each of the 23 official events.
// Each is [event, level, name, painter, frames per second]. Level 0 is something anyone would link to the event,
// 1 something from its rules a new competitor knows, 2 a rarer concept saved for deep water; ocean-layout.js
// deals them out in a new order every dive. Names are for tests and the preview only: on screen a picture shows
// just its event, since a name could hand a player an answer.
//
// A painter gets d, a small grid of pixels, and k, how far through its loop it is (0 to 1). ocean-layout.js runs
// each painter once per frame of its loop and keeps the pictures, so a painter can be as detailed as it likes.

const palette={
 w:'#f1f8f6',m:'#c9d3dd',s:'#93a5bd',d:'#5a7085',D:'#34495d',k:'#13202c',
 c:'#57e3ee',C:'#b5f7fb',b:'#4f9fe0',B:'#2c62a8',
 p:'#ff709f',P:'#c23f74',q:'#ffb3cb',r:'#ef5a5a',R:'#a83244',
 o:'#ffa04d',O:'#c96a26',y:'#ffe588',Y:'#e0b23c',
 g:'#7fdc8b',G:'#3f9a5a',h:'#256b42',v:'#b48cff',V:'#e6dbff',u:'#7550c8',
 n:'#8a5a3a',N:'#5f3b27',t:'#e0ba80',T:'#b98d55',
};
const TAU=Math.PI*2,sin=Math.sin,cos=Math.cos,R=Math.round;
// A tiny 3x5 pixel alphabet, for the few pictures that need writing.
const font={A:'257/55',B:'656/56',C:'344/43',D:'655/56',E:'746/47',F:'746/44',G:'345/53',H:'557/55',I:'722/27',J:'111/52',K:'556/55',L:'444/47',M:'577/55',N:'655/55',O:'755/57',P:'757/44',Q:'755/71',R:'756/55',S:'342/16',T:'722/22',U:'555/57',V:'555/52',W:'557/75',X:'552/55',Y:'557/22',Z:'712/47',
 0:'755/57',1:'262/27',2:'717/47',3:'717/17',4:'557/11',5:'747/17',6:'747/57',7:'711/11',8:'757/57',9:'757/17'};

export const GRID=[34,30];
export function makeGrid(){
 const [W,H]=GRID,cells=Array(W*H).fill(null);
 const d={
   cells,
   p(x,y,c){x=R(x);y=R(y);if(x>=0&&y>=0&&x<W&&y<H)cells[y*W+x]=c===null?null:palette[c]??c},
   r(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)d.p(x+i,y+j,c)},
   l(x0,y0,x1,y1,c,thick=1){
     const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))));
     for(let i=0;i<=n;i++)d.r(R(x0+(x1-x0)*i/n),R(y0+(y1-y0)*i/n),thick,thick,c);
   },
   path(points,c,thick){for(let i=1;i<points.length;i++)d.l(...points[i-1],...points[i],c,thick)},
   // A filled ellipse; c may be a function of the position across it, both from -1 to 1.
   e(cx,cy,rx,ry,c){for(let y=Math.floor(cy-ry);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx);x<=cx+rx+1;x++){const a=(x-cx)/(rx+.35),b=(y-cy)/(ry+.35);if(a*a+b*b<=1){const v=typeof c==='function'?c(a,b,x,y):c;if(v!==undefined)d.p(x,y,v)}}},
   o(cx,cy,r,c){d.e(cx,cy,r,r,c)},
   ring(cx,cy,rx,ry,c){const n=Math.ceil((rx+ry)*5);for(let i=0;i<n;i++)d.p(cx+cos(i/n*TAU)*rx,cy+sin(i/n*TAU)*ry,c)},
   poly(points,c){
     const ys=points.map(q=>q[1]);
     for(let y=Math.floor(Math.min(...ys));y<=Math.max(...ys);y++){
       const xs=[];points.forEach(([x0,y0],i)=>{const [x1,y1]=points[(i+1)%points.length];if((y0<=y+.01)!==(y1<=y+.01))xs.push(x0+(y+.01-y0)/(y1-y0)*(x1-x0))});
       xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)for(let x=R(xs[i]);x<=R(xs[i+1]);x++)d.p(x,y,c);
     }
   },
   s(rows,x,y,pal={}){rows.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!==' ')d.p(x+i,y+j,pal[c]??c)}))},
   t(text,x,y,c){[...text].forEach((ch,n)=>[...(font[ch]??'').replace('/','')].forEach((bits,j)=>{for(let i=0;i<3;i++)if(bits>>(2-i)&1)d.p(x+n*4+i,y+j,c)}))},
 };
 return d;
}
// A gear with its teeth at angle a.
const gear=(d,cx,cy,r,teeth,a,c,dark)=>{for(let y=-r-2;y<=r+2;y++)for(let x=-r-2;x<=r+2;x++){const q=Math.hypot(x,y);if(q<1.6)continue;if(q<=r||q<=r+2&&cos(teeth*(Math.atan2(y,x)-a))>.1)d.p(cx+x,cy+y,q<3?dark:c)}};
const flame=(d,cx,base,h,k,outer='o',inner='y')=>{for(let j=0;j<h;j++){const f=j/h,half=(f<.3?.55+f*1.5:1-(f-.3)*1.35)*h*.3,sway=sin(k*TAU*2-j*.5)*f*1.4;for(let i=-Math.floor(half);i<=half;i++)d.p(cx+i+sway,base-j,Math.abs(i)<half*.5&&f<.62?inner:outer)}};

export const icons=[
 // ---- Life & Health ----
 ['Anatomy & Physiology',0,'lungs',(d,k)=>{
   const b=(1+sin(k*TAU))*.6;
   d.r(16,1,3,9,'m');for(let j=2;j<9;j+=2)d.r(16,j,3,1,'s');
   for(const m of [-1,1]){
     const X=x=>17+m*x;
     d.poly([[X(4),8-b],[X(8+b),9-b],[X(12+b),16],[X(13+b),25+b],[X(8),25+b],[X(3),22],[X(3),12]],'p');
     d.poly([[X(9+b),12],[X(12+b),17],[X(12+b),24+b],[X(10),24]],'q');
     d.path([[X(1),9],[X(5),13],[X(7),19]],'R');d.path([[X(5),13],[X(9),15]],'R');d.path([[X(6),17],[X(4),20]],'R');
   }
 },5],
 ['Anatomy & Physiology',1,'stomach',(d,k)=>{
   const b=sin(k*TAU);
   d.r(11,1,3,8,'P');
   d.e(18,11,8+b*.4,6,'p');d.e(20,16,6,7+b*.4,'p');d.e(14,21,7,4,'p');d.r(5,18,5,4,'p');d.r(4,18,3,9,'P');
   d.e(13,14,3,3.4,null);d.r(9,12,3,5,null);d.r(11,8,3,3,'p');
   d.path([[21,8],[24,12],[24,17],[20,22]],'q');d.path([[18,10],[21,14],[20,18],[15,21]],'P');d.path([[15,9],[18,14],[17,17]],'P');
 },4],
 ['Anatomy & Physiology',1,'red blood cells',(d,k)=>{
   [[8,8,0],[22,10,.33],[13,21,.66]].forEach(([x,y,o])=>{const f=.35+.65*Math.abs(cos((k+o)*Math.PI));d.e(x,y,6.5*f+.5,6.5,(a,b)=>a*a+b*b>.78?'R':a*a+b*b<.2?'R':a+b<-.7?'q':'r')});
 },6],
 ['Anatomy & Physiology',2,'antibody',(d,k)=>{
   const w=sin(k*TAU)*1.2;
   d.l(15,14,15,28,'v',2);d.l(18,14,18,28,'v',2);
   for(const m of [-1,1]){const X=x=>16.5+m*x-(m<0?1:0)*0;d.l(X(2),14,X(11+w),4,'v',2);d.l(X(5),16,X(13+w),7,'c',2);d.o(X(13+w),2.5,1.6,'y')}
   d.r(16,19,2,1,'y');d.r(16,22,2,1,'y');
 },5],
 ['Botany',0,'sunflower',(d,k)=>{
   const x=17+sin(k*TAU)*1.2;
   d.path([[17,29],[17,20],[x,10]],'G',2);d.poly([[18,24],[25,18],[28,20],[22,25]],'g');d.poly([[16,27],[9,21],[6,23],[12,28]],'g');
   for(let i=0;i<12;i++){const a=i/12*TAU;d.o(x+cos(a)*6.5,9+sin(a)*6.5,1.7,i%2?'y':'Y')}
   d.o(x,9,4.5,(a,b,X,Y)=>(R(X)+R(Y))%2?'n':'N');
 },5],
 ['Botany',0,'cactus',(d,k)=>{
   d.r(13,5,8,18,'g');d.r(14,4,6,1,'g');d.r(5,11,4,6,'g');d.r(5,15,9,4,'g');d.r(25,8,4,6,'g');d.r(20,12,9,4,'g');
   for(const x of [15,18])for(let y=6;y<23;y+=1)d.p(x,y,'G');for(let y=7;y<22;y+=3){d.p(13,y,'w');d.p(20,y,'w');d.p(16,y+1,'w')}
   d.p(6,12,'w');d.p(27,10,'w');
   d.r(16,2,2,2,'p');d.p(15,2,'p');d.p(18,2,'p');d.p(16,2,'y');const bx=25+R(sin(k*TAU)*3),by=2+R(cos(k*TAU*2));d.r(bx,by,3,2,'y');d.r(bx+1,by,1,2,'k');d.r(bx+1,by-1,2,1,'C');
   d.poly([[10,23],[23,23],[21,29],[12,29]],'O');d.r(9,22,16,2,'o');
 },3],
 ['Botany',1,'Venus flytrap',(d,k)=>{
   const open=k<.7?7:k<.76?3:1.5,fly=k<.7;
   d.l(16,29,16,19,'G',2);d.poly([[15,28],[6,25],[3,28]],'g');d.poly([[18,28],[27,25],[30,28]],'g');
   for(const m of [-1,1]){
     const X=x=>16.5+m*x;
     d.poly([[X(0),21],[X(open*.6+1),19],[X(open+4),11],[X(open+2),7],[X(open*.4+1),12]],'g');
     d.poly([[X(0),19],[X(open*.5+1),17],[X(open+2),11],[X(open+1),9],[X(open*.4),13]],'p');
     for(let i=0;i<4;i++)d.l(X(open+2-i*.9),8+i*1.5,X(open-1-i),5+i*1.6,'C');
   }
   if(fly){const x=16+sin(k/.7*TAU*2)*2,y=3+k/.7*8;d.r(x,y,2,2,'d');d.p(x-1,y-1,'w');d.p(x+2,y-1,'w')}
 },8],
 ['Botany',2,'fern fiddlehead',(d,k)=>{
   const w=sin(k*TAU)*.7,at=q=>{if(q<.45)return [12+q*6,29-q*36];const a=(q-.45)/.55,r=8*(1-a*.85),z=Math.PI+a*TAU*1.6;return [22.5+w+cos(z)*r,12.8+sin(z)*r]};
   for(let q=0;q<=1;q+=.012){const [x,y]=at(q);d.r(x-.5,y-.5,2,2,'g')}
   for(let q=.05;q<.8;q+=.055){const [x,y]=at(q),[x2,y2]=at(q+.01),L=Math.hypot(x2-x,y2-y);const nx=(y2-y)/L,ny=-(x2-x)/L;d.p(x-nx*2.2+.5*(nx<0),y-ny*2.2,'t');d.p(x-nx*3+.5*(nx<0),y-ny*3,'T')}
   d.poly([[9,29],[4,21],[3,17],[7,21],[11,28]],'G');
 },4],
 ['Designer Genes',0,'DNA double helix',(d,k)=>{
   for(let j=0;j<29;j++){
     const a=j*.36+k*TAU,x=cos(a)*7,front=sin(a)>0;
     if(j%3===1&&Math.abs(x)>2){const lo=R(17-Math.abs(x)),hi=R(17+Math.abs(x)),pair=[['r','g'],['y','b']][(j/3|0)%2];for(let i=lo;i<=hi;i++)d.p(i,j,pair[(i<17)===(x<0)?0:1])}
     const strand=(X,c)=>d.r(X-1,j,3,1,c);
     if(front){strand(17-x,'u');strand(17+x,'c')}else{strand(17+x,'B');strand(17-x,'v')}
   }
 },10],
 ['Designer Genes',1,'chromosome',(d,k)=>{
   const w=sin(k*TAU);
   for(const [x,y,c] of [[8+w*.5,2,'p'],[26-w*.5,2,'c'],[7,28,'p'],[27,28,'c']])for(let q=0;q<=1;q+=.04){const X=x+(17+(c==='p'?-1.6:1.6)-x)*Math.sin(q*Math.PI/2),Y=y+(13-y)*q;d.r(X-2,Y-1,4,3,(R(Y)%6===0)?(c==='p'?'P':'B'):c)}
   d.o(17,13,2.4,'y');
 },4],
 ['Designer Genes',1,'Punnett square',(d,k)=>{
   d.r(9,8,21,21,'D');for(const v of [9,19,29]){d.r(v,8,1,21,'s');d.r(9,v-1,21,1,'s')}
   d.t('B',13,1,'y');d.r(23,1,1,5,'c');d.p(24,3,'c');d.p(25,4,'c');d.p(24,5,'c');
   d.t('B',3,11,'y');d.r(3,21,1,5,'c');d.p(4,23,'c');d.p(5,24,'c');d.p(4,25,'c');
   const n=Math.floor(k*6);
   [[14.5,13.5,'v'],[24.5,13.5,'v'],[14.5,23.5,'v'],[24.5,23.5,'w']].forEach(([x,y,c],i)=>{if(n>i){for(let q=0;q<5;q++)d.o(x+cos(q/5*TAU-1.57)*2.4,y+sin(q/5*TAU-1.57)*2.4,1,c);d.p(x,y,'y')}});
 },2],
 ['Designer Genes',2,'plasmid being cut',(d,k)=>{
   const cut=k>.45&&k<.9?2:0,y=cut?10:7,o=cut?0:2;
   for(let i=0;i<150;i++){const a=i/150*TAU-1.57;if(cut&&(i<7||i>143))continue;const c=i>25&&i<58?'g':i>80&&i<104?'p':'c';for(const r of [8.4,9.6])d.p(16+cos(a)*r,19+sin(a)*r,r>9?c:c==='c'?'B':c==='g'?'G':'P')}
   for(const m of [-1,1]){d.l(16+m*o,y,16-m*3,y-5,'m');d.ring(16-m*4,y-6,1.5,1.5,'r')}d.p(16,y-1,'d');
   d.t('AMP',11,13,'g');d.t('ORI',11,20,'p');
 },5],
 ['Disease Detectives',0,'virus',(d,k)=>{
   for(let i=0;i<12;i++){const a=i/12*TAU+k*TAU/12*2;d.l(17+cos(a)*8,15+sin(a)*8,17+cos(a)*11,15+sin(a)*11,'r');d.o(17+cos(a)*12.2,15+sin(a)*12.2,1.1,'r')}
   d.o(17,15,8.6,(a,b)=>a+b>.75?'G':a+b<-.7?'#b9f0bd':'g');
   for(const [x,y] of [[14,12],[20,13],[16,18],[21,18],[12,16],[17,9]])d.r(x,y,2,2,'h');
 },6],
 ['Disease Detectives',1,'mosquito',(d,k)=>{
   const up=Math.floor(k*8)%2;
   d.poly(up?[[17,12],[22,2],[27,3],[21,13]]:[[17,12],[25,8],[29,11],[21,14]],'C');d.poly(up?[[15,12],[14,1],[19,1],[18,12]]:[[15,12],[19,5],[24,5],[19,13]],'m');
   d.o(14,14,3.2,'T');d.o(9.5,15,2,'n');d.p(9,14,'r');d.l(8,16,2,23,'m');d.l(8,13,4,10,'T');
   for(let i=0;i<11;i++)d.r(17+i,14+i*.45,1,4-(i>8),i%3?'R':'r');
   for(const [a,b,c] of [[13,10,24],[15,16,26],[17,22,27]]){d.l(a,17,b-1,20,'T');d.l(b-1,20,b-3,c,'T')}
 },8],
 ['Disease Detectives',2,'Broad Street pump',(d,k)=>{
   const h=sin(k*TAU)*2.5;
   d.r(12,7,7,20,'d');d.r(13,7,2,20,'s');d.r(10,26,11,3,'D');d.r(11,5,9,2,'s');d.o(15.5,3.5,2,'s');d.r(11,14,9,1,'D');d.r(11,21,9,1,'D');
   d.l(19,8,27,11+h,'m',2);d.l(27,11+h,27,18+h,'m',2);
   d.r(6,11,6,3,'s');d.r(5,12,3,4,'s');
   for(let i=0;i<4;i++){const q=(k*2+i/4)%1;if(h>-1.5)d.r(6,16+q*7,1,2,'c')}
   d.poly([[2,23],[10,23],[9,29],[3,29]],'T');d.r(2,23,9,1,'t');d.r(3,24,7,1,'b');
 },6],
 ['Disease Detectives',2,'epidemic curve',(d,k)=>{
   d.r(3,2,1,25,'m');d.r(3,26,29,1,'m');
   const bars=[1,2,4,9,15,21,17,11,8,4,2,1],n=Math.floor(k*17);
   bars.forEach((h,i)=>{if(i<n)for(let y=0;y<h;y++)if(y%3!==2)d.r(6+i*2,25-y,1,1,i===5?'y':'r'),d.p(5+i*2,25-y,'R')});
 },4],
 ['Protein Modeling',0,'alpha helix',(d,k)=>{
   for(const back of [true,false])for(let q=0;q<1;q+=.004){const a=q*TAU*3+k*TAU,z=cos(a);if((z<0)!==back)continue;const x=17+sin(a)*9,y=1+q*24;if(back)d.r(x-1,y+1,2,2,'u');else{d.r(x-1,y,3,4,z>.8?'V':'v');d.r(x-1,y+4,3,1,'u')}}
 },9],
 ['Protein Modeling',1,'beta sheet',(d,k)=>{
   const w=i=>sin(k*TAU+i*.25)*1.1;
   [[5,'y',1],[14,'o',-1],[23,'y',1]].forEach(([x,c,dir],n)=>{
     for(let j=6;j<28;j++){const y=dir>0?33-j:j-4+0,X=x+w(y);d.r(X,y,6,1,(j+1)%5?c:c==='y'?'Y':'O')}
     const tip=dir>0?1:28,X=x+w(tip);for(let i=0;i<6;i++)d.r(X+3-i*.9,tip+dir*i,i*1.8+1,1,c);
     if(n<2)for(let j=9;j<24;j+=5)d.r(x+6+w(j),j,3,1,'C');
   });
 },5],
 ['Protein Modeling',2,'hemagglutinin trimer',(d,k)=>{
   const s=sin(k*TAU);
   d.r(1,26,32,1,'y');d.r(1,29,32,1,'y');for(let x=2;x<33;x+=2)d.r(x,27,1,2,'Y');
   for(const [x,c,e] of [[12,'b','B'],[21,'p','P'],[16.5,'g','G']]){d.l(16.5+(x-16.5)*.35,26,x,13,e,3);d.l(17+(x-16.5)*.35,24,x+1,13,c,1);d.e(x,8+(c==='g'?1:0),4.5,5.5,(a,b)=>a+b>.7?e:c)}
   for(const x of [12,21])d.r(x-1,2+R(s*.6)-1,3,2,'y');d.r(16,2+R(s*.6),2,2,'w');
 },4],
 // ---- Earth & Space ----
 ['Astronomy',0,'spiral galaxy',(d,k)=>{
   for(let i=0;i<230;i++){const q=i/230,r=1.5+q*13.5;for(const o of [0,Math.PI]){const a=q*5.2-k*Math.PI+o,jit=((i*37)%7-3)*.28*q*1.6;d.p(17+cos(a)*(r+jit),15+sin(a)*(r+jit)*.72,q<.3?'V':(i%11===0?'p':i%5===0?'w':q<.7?'v':'u'))}}
   d.e(17,15,3.4,2.6,'y');d.e(17,15,1.6,1.2,'w');
 },8],
 ['Astronomy',0,'telescope',(d,k)=>{
   d.poly([[5,14],[24,3],[27,8],[8,19]],'b');d.poly([[23,2],[26,1],[30,8],[27,10]],'m');d.poly([[2,17],[5,15],[7,18],[4,20]],'s');d.l(7,14,24,5,'C');
   d.r(15,14,4,4,'d');d.l(16,17,9,28,'t',2);d.l(17,17,24,28,'t',2);d.l(17,17,17,28,'T',1);
   [[4,4],[12,2],[31,17]].forEach(([x,y],i)=>{const on=sin((k+i/3)*TAU)>0;d.p(x,y,'y');if(on)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])d.p(x+a,y+b,'y')});
 },3],
 ['Astronomy',1,'supernova remnant',(d,k)=>{
   const r=3+k*10;
   for(let i=0;i<90;i++){const a=i*2.399,j=((i*53)%17)/17;d.p(17+cos(a)*(r+j*3-1),15+sin(a)*(r+j*3-1),k>.75&&i%2?null:['r','o','y','p'][i%4])}
   for(let i=0;i<8;i++){const a=i/8*TAU;d.l(17+cos(a)*2,15+sin(a)*2,17+cos(a)*Math.min(r,(i%2?6:9)),15+sin(a)*Math.min(r,(i%2?6:9)),i%2?'o':'y')}
   d.o(17,15,2.4,'w');
 },9],
 ['Astronomy',2,'black hole',(d,k)=>{
   d.ring(17,15,8,8,'o');d.ring(17,15,7.3,7.3,'y');d.o(17,15,6,'#000000');
   for(let x=1;x<33;x++)for(let j=-3;j<=3;j++){const a=(x-17)/16,b=j/3.2;const q=a*a+b*b;if(q<=1&&(j>=0||Math.abs(x-17)>7))d.p(x,16+j,(x*3+j*5+R(k*24))%8<2?'w':q<.35?'y':q<.7?'o':'O')}
   d.r(12,13,11,2,'#000000');
 },8],
 ['Astronomy',2,'pulsar',(d,k)=>{
   const a=k*TAU,on=.16;
   for(let q=3;q<15;q++)for(const m of [-1,1])for(let z=-on;z<=on;z+=.04)d.p(17+cos(a+z)*q*m,15+sin(a+z)*q*m*.95,q<8?'C':'b');
   for(const s of [-1,1]){d.ring(17+s*5,15,4,8,'u')}
   d.o(17,15,3,(x,y)=>x+y<-.4?'w':'V');
 },10],
 ['Dynamic Planet',0,'rain cloud and river',(d,k)=>{
   d.e(11,8,6,4.5,'w');d.e(18,6,6,5,'w');d.e(24,9,5,3.6,'w');d.r(8,9,18,4,'w');d.r(9,12,17,1,'m');
   for(let i=0;i<7;i++){const q=(k+i*.37)%1;d.r(9+i*2.6-q*2,14+q*9,1,3,'c')}
   for(let x=3;x<32;x++){const y=25+R(sin(x*.6+k*TAU));d.r(x,y,1,1,'C');d.r(x,y+1,1,29-y-1,'b')}
 },7],
 ['Dynamic Planet',1,'meandering river with an oxbow lake',(d,k)=>{
   d.r(3,1,29,28,'G');for(let i=0;i<30;i++)d.p(4+(i*11)%27,2+(i*17)%26,'g');
   const at=y=>12+sin(y*.33-.4)*6;
   for(let y=1;y<29;y+=.2)d.r(at(y)-1,y,6,1,'t');for(let y=1;y<29;y+=.2)d.r(at(y),y,4,1,(R(y)-R(k*7)+35)%7<1?'C':'b');
   for(const [w,c] of [[1,'t'],[0,'b']])for(let i=0;i<=40;i++){const a=-2+i/40*4;d.r(23+cos(a)*5-w,14+sin(a)*5-w,2+w*2,2+w*2,c)}
 },6],
 ['Dynamic Planet',2,'karst cave',(d,k)=>{
   for(const [x,h] of [[4,9],[8,5],[12,13],[17,7],[21,11],[25,5],[29,10]])for(let j=0;j<h;j++){const z=(1-j/h)*2.6;d.r(x-z,3+j,z*2+1,1,j%3===2?'T':'t')}
   d.r(1,1,32,3,'n');
   for(const [x,h] of [[12,6],[21,8],[5,4],[28,4]])for(let j=0;j<h;j++){const z=(1-j/h)*3;d.r(x-z,26-j,z*2+1,1,j%3===2?'T':'t')}
   d.r(1,26,32,3,'b');const q=k*1.35;if(q<1)d.r(12,16+q*3,1,1,'C');else{const r=(q-1)*14;d.r(17-r,27,2,1,'C');d.r(17+r,27,2,1,'C')}
   for(let x=2;x<32;x+=5)d.p(x+R(k*4),28,'c');
 },6],
 ['Remote Sensing',0,'satellite',(d,k)=>{
   for(const x of [1,23]){d.r(x,8,10,9,'B');for(let i=0;i<3;i++)for(let j=0;j<2;j++)d.r(x+1+i*3,9+j*4,2,3,'b')}
   d.r(11,12,12,1,'m');d.r(13,7,8,11,'y');d.r(13,7,2,11,'w');d.r(18,7,3,11,'Y');d.l(17,6,17,2,'m');d.p(17,1,k<.5?'r':'R');
   d.e(17,20,4,1.6,'m');d.r(16,18,2,1,'d');
   for(let i=0;i<3;i++){const q=(k+i/3)%1,h=2+q*5;for(let a=-1;a<=1;a+=.1)d.p(17+a*h,22+q*7-a*a*1.5,'c')}
 },6],
 ['Remote Sensing',1,'hurricane from orbit',(d,k)=>{
   d.o(17,15,13.5,'B');
   for(let i=0;i<300;i++){const q=i/300,r=3+q*10;for(let n=0;n<3;n++){const a=-q*3.6-k*TAU/3+n*TAU/3;for(const z of [0,.8,1.6])if(r+z<13.6)d.p(17+cos(a)*(r+z),15+sin(a)*(r+z),z>1?'m':'w')}}
   d.o(17,15,4.5,'w');d.o(17,15,1.4,'k');
 },8],
 ['Remote Sensing',1,'radar dish',(d,k)=>{
   d.poly([[9,29],[17,29],[14,18],[11,18]],'s');d.r(6,28,14,2,'d');
   for(let i=-9;i<=9;i++)for(let q=0;q<=(81-i*i)/14;q++){const x=11+i*.75-q*.75,y=14+i*.75+q*.75;d.r(x,y,2,1,q<1?'w':'m')}
   d.l(10,15,17,8,'d');d.o(17,8,1.2,'r');
   for(let i=0;i<3;i++){const r=4+((k+i/3)%1)*8;for(let a=-1.3;a<=-.27;a+=.06)d.p(17+cos(a)*r*1.15,9+sin(a)*r*.75,'c')}
 },6],
 ['Remote Sensing',2,'twin gravity satellites over Earth',(d,k)=>{
   d.e(17,36,20,17,(a,b,x,y)=>b<-.93?'C':sin(x*.45+2)+cos(y*.6+x*.2)>.6?'g':'b');
   for(let x=13;x<22;x++)d.r(x,19-(x>15&&x<19),1,2+(x%3>0),'w');
   const pull=sin(k*TAU)*1.5;
   for(const x of [2-pull*.5,22+pull*.5]){d.poly([[x,9],[x+2,4],[x+8,4],[x+10,9]],'B');d.l(x+3,5,x+2,8,'b');d.l(x+5,5,x+5,8,'b');d.l(x+7,5,x+8,8,'b');d.r(x,9,11,2,'y');d.r(x+4,11,3,1,'s')}
   for(let x=14;x<21;x++)if((x+R(k*8))%2)d.p(x,8,'r');
 },5],
 ['Rocks & Minerals',0,'amethyst cluster',(d,k)=>{
   const tall=(x,base,w,h,l)=>{const X=x+l;d.poly([[x,base],[X,base-h],[X+w/2,base-h-w*.7],[X+w,base-h],[x+w,base]],'v');d.poly([[x+w*.6,base],[X+w*.6,base-h],[X+w/2,base-h-w*.7],[X+w,base-h],[x+w,base]],'u');d.l(x+1,base-1,X+1,base-h,'V')};
   tall(5,25,6,8,-3);tall(24,25,6,9,3);tall(9,25,7,14,-1);tall(19,25,7,13,1);tall(13,26,8,18,0);
   d.poly([[2,24],[32,24],[28,29],[6,29]],'d');d.r(4,24,27,1,'s');
   const [x,y]=[[15,9],[27,13],[8,14]][Math.floor(k*3)%3];if((k*3)%1<.55){d.r(x-2,y,5,1,'w');d.r(x,y-2,1,5,'w')}
 },5],
 ['Rocks & Minerals',0,'diamond',(d,k)=>{
   d.poly([[8,5],[26,5],[32,12],[2,12]],'C');d.poly([[2,12],[32,12],[17,28]],'c');d.poly([[11,12],[23,12],[17,28]],'C');d.poly([[23,12],[32,12],[17,28]],'b');
   d.poly([[8,5],[11,12],[2,12]],'c');d.poly([[26,5],[32,12],[23,12]],'c');d.poly([[13,5],[21,5],[23,11],[11,11]],'w');
   d.l(11,12,17,27,'b');d.l(23,12,17,27,'B');d.r(3,12,28,1,'b');
   const x=[8,24,17][Math.floor(k*3)%3],y=[6,8,16][Math.floor(k*3)%3];if((k*3)%1<.5){d.r(x-3,y,7,1,'w');d.r(x,y-3,1,7,'w')}
 },5],
 ['Rocks & Minerals',1,'pyrite cubes',(d,k)=>{
   const cube=(x,y,s)=>{d.poly([[x,y],[x+s*.4,y-s*.4],[x+s*1.4,y-s*.4],[x+s,y]],'y');d.r(x,y,s,s,'Y');d.poly([[x+s,y],[x+s*1.4,y-s*.4],[x+s*1.4,y+s*.6],[x+s,y+s]],'#8f6c22');for(let i=2;i<s;i+=3)d.r(x+1,y+i,s-2,1,'#c4962c');d.l(x,y,x+s,y,'w')};
   cube(12,5,8);cube(3,15,10);cube(16,14,12);
   const [x,y]=[[4,15],[27,10],[13,5]][Math.floor(k*3)%3];if((k*3)%1<.5){d.r(x-2,y,5,1,'w');d.r(x,y-2,1,5,'w')}
 },5],
 ['Rocks & Minerals',2,'watermelon tourmaline slice',(d,k)=>{
   const hexa=(r,c)=>d.poly([...Array(9)].map((_,i)=>{const a=i/9*TAU-1.57,q=r*(i%3?1:1.08);return [17+cos(a)*q,15+sin(a)*q]}),c);
   hexa(13,'h');hexa(12,'g');hexa(9.4,'w');hexa(8.6,'q');hexa(6.6,'p');hexa(3,'P');
   const x=R(k*30);for(let y=4;y<26;y++){const X=x+(26-y)*.5-4;if(Math.hypot(X-17,y-15)<11)d.r(X,y,2,1,'w')}
 },7],
 ['Water Quality',0,'coral reef',(d,k)=>{
   const w=sin(k*TAU)*.6,branch=(x,y,a,L,c,n)=>{const X=x+cos(a)*L,Y=y+sin(a)*L;d.l(x,y,X,Y,c,2);if(n){branch(X,Y,a-.55,L*.72,c,n-1);branch(X,Y,a+.5,L*.72,c,n-1)}else d.r(X,Y,2,2,'q')};
   branch(11,26,-1.7,7.5,'p',3);branch(25,26,-1.4,6,'o',2);
   d.r(3,27,29,2,'T');d.r(5,26,25,1,'t');
   const x=30-k*26;d.s([' oowo  o','okowowoo','ooowowo ',' oowo  o'],x-2,1+R(w));
 },8],
 ['Water Quality',1,'sea urchin',(d,k)=>{
   for(let i=0;i<26;i++){const a=i/26*TAU+sin(k*TAU+i)*.07,L=i%2?14:11;d.l(17+cos(a)*5,16+sin(a)*5,17+cos(a)*L,16+sin(a)*L,i%2?'v':'u')}
   d.o(17,16,5.5,(a,b,x,y)=>(R(x)+R(y))%3===0?'v':'#43307a');d.r(15,13,2,1,'V');
 },5],
 ['Water Quality',1,'Secchi disk',(d,k)=>{
   const y=20+R(sin(k*TAU)*1.6);
   for(let j=0;j<y;j++)d.p(17,j,j%5===4?'r':'t');
   d.e(17,y+1,13,5,'d');d.e(17,y,13,5,(a,b)=>(a<0)===(b<0)?'k':'w');d.ring(17,y,13,5,'m');d.r(16,y-1,3,2,'Y');
 },4],
 ['Water Quality',2,'giant clam',(d,k)=>{
   const o=1.5+(1+sin(k*TAU))*1.2;
   for(let x=1;x<33;x++){const a=(x-17)/16,arc=Math.sqrt(Math.max(0,1-a*a)),z=(Math.abs(((x+41)%8)-4)-2)*1.3*arc,top=14-o*arc+z,bot=15+o*arc+z;
     for(let y=top-arc*8;y<top;y++)d.p(x,y,(x+5)%8===0?'d':(x+5)%8>4?'s':'m');
     for(let y=top;y<bot;y++)d.p(x,y,y<top+1.4||y>=bot-1.4?((x>>1)%2?'c':'b'):(x*3)%7?'u':'v');
     for(let y=bot;y<bot+arc*10;y++)d.p(x,y,(x+5)%8===0?'s':(x+5)%8>4?'m':'w')}
 },5],
 // ---- Chemistry & Physics ----
 ['Chemistry Lab',0,'bubbling flask',(d,k)=>{
   d.r(13,2,9,2,'m');d.r(14,4,1,8,'m');d.r(20,4,1,8,'m');
   d.poly([[14,12],[20,12],[29,26],[27,29],[7,29],[5,26]],'m');d.poly([[15,12],[19,12],[27,26],[26,28],[8,28],[7,26]],null);
   for(let y=18;y<28;y++){const z=(y-12)*.63+2.2;for(let x=17-z;x<=17+z;x++)d.p(x,y,y===18?'q':y>24?'P':'p')}
   for(let i=0;i<6;i++){const q=(k+i/6)%1,x=17+sin(i*2.6)*(6-q*4);d.o(x,27-q*21,i%2?.8:.3,q>.42?'q':'w')}
   d.l(9,24,13,17,'w');
 },7],
 ['Chemistry Lab',1,'Bunsen burner',(d,k)=>{
   d.poly([[9,29],[25,29],[21,25],[13,25]],'s');d.r(14,15,6,11,'m');d.r(15,15,1,10,'w');d.r(13,21,8,3,'d');d.r(16,22,2,1,'k');d.path([[21,26],[27,26],[30,23],[33,23]],'O',2);
   flame(d,17,14,14,k,'b','C');
 },9],
 ['Chemistry Lab',1,'titration',(d,k)=>{
   d.r(5,1,2,27,'s');d.r(3,27,25,2,'d');d.r(6,5,10,1,'s');
   d.r(16,0,1,16,'m');d.r(20,0,1,16,'m');const top=2+R(k*7);d.r(17,top,3,16-top,'c');for(let y=2;y<15;y+=2)d.p(19,y,'w');
   d.r(15,16,7,2,'d');d.r(18,18,1,2,'m');const q=(k*4)%1;d.r(18,20+q*4,1,1,'c');
   d.poly([[16,21],[21,21],[26,27],[11,27]],k>.75?'p':'C');d.r(17,21,3,3,null);d.p(16,21,'m');d.p(21,21,'m');d.l(16,21,11,26,'m');d.l(21,21,26,26,'m');
 },6],
 ['Chemistry Lab',2,'activation energy diagram',(d,k)=>{
   d.r(3,1,1,27,'m');d.r(3,27,29,1,'m');
   const hill=(q,a)=>q<.2?17:q<.5?17-a*(1-cos((q-.2)/.3*Math.PI))/2:q<.8?17-a+(a+6)*(1-cos((q-.5)/.3*Math.PI))/2:23;
   for(let q=0;q<1;q+=.012){d.r(5+q*26,hill(q,14),1,2,'p');if(R(q*80)%3&&q>.2&&q<.8)d.p(5+q*26,hill(q,7),'g')}
   const q=Math.min(.97,k*1.2);d.o(5+q*26,hill(q,14)-2,1.5,'y');
 },8],
 ['Circuit Lab',0,'light bulb',(d,k)=>{
   const on=k<.6;
   if(on)for(let i=0;i<9;i++){const a=Math.PI+i/8*Math.PI;d.l(17+cos(a)*11.5,12+sin(a)*10,17+cos(a)*14,12+sin(a)*12,'y')}
   d.o(17,12,8.5,on?(a,b)=>a*a+b*b<.35?'w':'y':(a,b)=>a+b<-.8?'m':'d');d.poly([[12,18],[22,18],[20,22],[14,22]],on?'y':'d');
   d.path([[15,21],[14,13],[16,11],[17,14],[18,11],[20,13],[19,21]],on?'o':'k');
   d.r(14,22,7,1,'m');d.r(14,23,7,1,'s');d.r(14,24,7,1,'m');d.r(14,25,7,1,'s');d.r(15,26,5,2,'d');
 },4],
 ['Circuit Lab',0,'battery and wire loop',(d,k)=>{
   const loop=[[6,24],[6,5],[28,5],[28,24]];d.path([...loop,[6,24]],'s',2);
   d.r(9,20,16,9,'d');d.r(9,20,11,9,'k');d.r(10,21,10,2,'D');d.r(20,20,5,9,'O');d.r(21,21,4,2,'o');d.r(25,22,2,5,'m');d.r(12,24,4,1,'w');d.r(22,23,1,3,'w');d.r(21,24,3,1,'w');
   d.o(17,5,4,k%.5<.3?'y':'Y');d.path([[14,8],[17,4],[20,8]],'O');
   for(let i=0;i<4;i++){const q=(k/4+i/4)%1*60,[x,y]=q<19?[28,24-q]:q<41?[28-(q-19),5]:[6,5+(q-41)];d.r(x,y,2,2,'c')}
 },8],
 ['Circuit Lab',1,'resistor and LED',(d,k)=>{
   d.r(0,8,34,1,'m');d.r(7,5,20,7,'t');d.r(5,4,4,9,'t');d.r(25,4,4,9,'t');d.r(6,5,22,1,'w');for(const [x,c] of [[11,'r'],[15,'v'],[19,'n'],[23,'Y']])d.r(x,5,2,7,c);
   const on=k<.55;d.r(14,20,7,6,on?'r':'R');d.e(17,20,3,3,on?'q':'R');d.r(13,25,9,2,on?'r':'R');d.r(15,27,1,3,'m');d.r(19,27,1,2,'m');
   if(on)for(const [a,b,x,y] of [[10,18,7,16],[24,18,27,16],[10,22,6,22],[24,22,28,22]])d.l(a,b,x,y,'y');
 },4],
 ['Circuit Lab',2,'NAND gate',(d,k)=>{
   const n=Math.floor(k*4),a=n>>1,b=n&1,out=!(a&&b);
   d.r(1,9,8,2,a?'g':'d');d.r(1,19,8,2,b?'g':'d');d.r(29,14,5,2,out?'g':'d');
   d.r(8,4,9,22,'c');d.e(16,14.5,8,10.6,(x,y)=>x>=0?'c':undefined);d.r(10,6,6,18,'D');d.e(15,14.5,6.6,8.6,(x,y)=>x>=0?'D':undefined);
   d.o(27,14.5,2.2,'c');d.r(26,14,2,2,'k');d.t(a?'1':'0',11,8,a?'g':'s');d.t(b?'1':'0',11,18,b?'g':'s');d.t(out?'1':'0',18,12,out?'g':'s');
 },1.2],
 ['Forensics',0,'fingerprint',(d,k)=>{
   for(let y=0;y<30;y++)for(let x=4;x<30;x++){const a=(x-17)/11,b=(y-14.5)/14.5;if(a*a+b*b>1)continue;const q=y<17?Math.hypot((x-17),(y-17)*.85):Math.abs(x-17)+(y-17)*.12;if(R(q)%3<2&&!((x*7+y*13)%23===0))d.p(x,y,Math.abs(y-k*36+3)<2?'c':'t')}
 },8],
 ['Forensics',0,'magnifying glass on a footprint',(d,k)=>{
   d.e(12,8,4,6,'T');d.e(12,18.5,3,3.5,'T');for(let y=3;y<22;y+=3)d.r(8,y,9,1,null);
   const x=13+cos(k*TAU)*3,y=11+sin(k*TAU)*3;
   d.l(x+6,y+6,x+13,y+14,'O',3);d.o(x,y,8,'m');d.o(x,y,6.4,'#1d4a63');
   for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)if(i*i+j*j<32&&(j+R(y)+9)%4<2&&Math.abs(i+x-12)<5)d.p(x+i,y+j,'t');
   d.l(x-4,y-2,x-1,y-5,'w');
 },7],
 ['Forensics',1,'chromatography strip',(d,k)=>{
   d.r(5,12,1,17,'m');d.r(28,12,1,17,'m');d.r(5,28,24,1,'m');d.r(6,24,22,4,'b');d.r(3,2,28,2,'T');
   d.r(12,3,10,23,'w');const q=Math.min(1,k*1.4),front=24-q*18;d.r(12,front,10,26-front,'#d5e8f2');d.r(13,23,8,1,'s');
   for(const [f,c] of [[.92,'y'],[.7,'o'],[.45,'p'],[.22,'b']])d.e(17,22-f*q*17,2.4,1,c);
 },4],
 ['Forensics',2,'blowfly',(d,k)=>{
   const rub=Math.floor(k*4)%2;
   for(const m of [-1,1]){const X=x=>17+m*x;for(const [y,a,b] of [[11,10,7+rub],[15,12,15],[18,10,24]]){d.l(X(4),y,X(a-3),(y+b)/2,'d');d.l(X(a-3),(y+b)/2,X(a),b,'d')}
     d.poly([[X(2),11],[X(9+rub),21],[X(9),26],[X(6),27],[X(2),18]],'C')}
   d.e(17,20,4.2,6.4,(a,b)=>R(b*5)%2?'h':'g');d.e(17,11.5,4.6,4,(a,b)=>a+b<-.4?'c':'G');d.e(17,5.6,4,2.6,'D');d.o(13.6,5.2,1.8,'r');d.o(20.4,5.2,1.8,'r');d.p(13,4,'q');d.p(20,4,'q');
 },5],
 ['Hovercraft',0,'hovercraft',(d,k)=>{
   const y=R(sin(k*TAU));
   d.r(4,9+y,1,9,'s');d.r(3,7+y,3,11,(R(k*8)%2)?'m':'d');d.r(6,9+y,3,9,'O');
   d.poly([[12,11+y],[24,11+y],[28,17+y],[10,17+y]],'w');d.poly([[14,12+y],[18,12+y],[18,15+y],[13,15+y]],'b');d.poly([[20,12+y],[23,12+y],[25,15+y],[20,15+y]],'b');
   d.r(3,17+y,28,3,'o');d.r(2,20+y,30,4,'D');d.r(3,24+y,28,1,'d');for(let x=5;x<31;x+=4)d.r(x,20+y,1,4,'d');
   for(let i=0;i<8;i++){const q=(k+i*.3)%1,m=i%2?1:-1;d.p(17+m*(13+q*4),27+(i%3)-q*3,'C')}d.r(4,27,26,1,'c');
 },7],
 ['Hovercraft',1,'spinning fan',(d,k)=>{
   d.ring(17,14,13,13,'s');d.ring(17,14,12.2,12.2,'d');
   for(let i=0;i<4;i++){const a=(i+k)*TAU/4;for(let q=3;q<11;q+=.4)for(let z=0;z<.62;z+=.07)d.p(17+cos(a+z+q*.03)*q,14+sin(a+z+q*.03)*q,z<.2?'C':'c')}
   d.o(17,14,2.6,'y');d.r(9,28,17,2,'d');d.r(14,27,7,1,'s');
 },12],
 ['Hovercraft',1,'nickels',(d,k)=>{
   for(let i=0;i<4;i++){const y=25-i*3;d.e(12,y+1.5,10,3,'d');d.e(12,y,10,3,'m')}d.ring(12,16,8,2,'s');
   const f=Math.abs(cos(k*Math.PI)),W=Math.max(1,7*f);d.e(24,8,W,7,(a,b)=>a*a+b*b>.72?'s':'m');if(f>.7){d.t('5',22,6,'d')}
 },8],
 ['Hovercraft',2,'air cushion cutaway',(d,k)=>{
   d.r(3,10,28,2,'T');d.r(3,12,28,1,'n');d.r(13,3,1,7,'s');d.r(21,3,1,7,'s');d.r(14,5,7,1,'d');const f=[7,3,1,3][Math.floor(k*8)%4];d.r(17-(f>>1),6,f,1,'w');
   for(const m of [-1,1]){const X=x=>17+m*x;d.path([[X(13),12],[X(15),16],[X(14),21],[X(11),22]],'o',2)}
   d.r(1,26,32,2,'d');
   const run=(pts,o)=>{const q=(k+o)%1*(pts.length-1),i=Math.floor(q),z=q-i,[a,b]=pts[i],[x,y]=pts[i+1];d.r(a+(x-a)*z,b+(y-b)*z,1,2,'c')};
   for(let i=0;i<5;i++)for(const m of [-1,1])run([[17+m,0],[17+m*2,13],[17+m*7,17],[17+m*10,24],[17+m*17,24]],i/5+(m>0?.1:0));
 },9],
 ['Thermodynamics',0,'thermometer',(d,k)=>{
   d.r(13,1,7,21,'w');d.o(16,24,5,'w');d.r(15,3,3,20,'k');const h=5+(1+sin(k*TAU))*6;d.r(15,22-h,3,h+1,'r');d.o(16,24,3.4,'r');d.r(14,22,1,2,'q');
   for(let y=3;y<20;y+=2)d.r(21,y,y%4===3?4:2,1,'s');
 },6],
 ['Thermodynamics',0,'melting ice and flame',(d,k)=>{
   d.poly([[3,12],[7,8],[17,8],[13,12]],'w');d.r(3,12,11,11,'C');d.poly([[14,12],[17,8],[17,19],[14,22]],'b');d.r(5,14,2,5,'w');d.r(9,19,3,1,'w');d.e(9,24,9,1.4,'c');
   const q=k*1.5%1;d.r(14,17+q*6,1,2,'C');flame(d,26,25,17,k);
 },8],
 ['Thermodynamics',1,'piston engine',(d,k)=>{
   const a=k*TAU,cx=27,cy=15,px=cx+cos(a)*4,py=cy+sin(a)*4,x=9+cos(a)*4;
   d.r(1,8,1,14,'m');d.r(1,8,17,1,'m');d.r(1,21,17,1,'m');for(let i=2;i<x;i++)for(let j=9;j<21;j++)d.p(i,j,x<9?'r':(i+j)%2?'r':'R');
   d.r(x,9,3,12,'s');d.l(x+3,15,px,py,'w',2);d.ring(cx,cy,6,6,'o');d.ring(cx,cy,5.3,5.3,'O');d.o(cx,cy,1.2,'y');d.r(px,py,2,2,'y');flame(d,4,29,6,k);flame(d,10,29,6,k+.3);
 },9],
 ['Thermodynamics',2,'Carnot cycle',(d,k)=>{
   d.r(5,1,1,27,'m');d.r(5,27,28,1,'m');d.t('P',1,1,'s');d.t('V',30,21,'s');
   const A=[9,3],B=[20,10],C=[28,20],D=[15,17],curve=(p,q,s)=>[...Array(13)].map((_,i)=>{const z=i/12;return [p[0]+(q[0]-p[0])*z-s*sin(z*Math.PI),p[1]+(q[1]-p[1])*z+s*sin(z*Math.PI)]});
   const sides=[[A,B,1.4,'r'],[B,C,.8,'v'],[C,D,1.2,'c'],[D,A,1.4,'g']];
   for(const [p,q,s,c] of sides)d.path(curve(p,q,s),c,2);
   const n=Math.floor(k*4),pt=curve(...sides[n].slice(0,3))[Math.floor((k*4%1)*12)];d.o(pt[0]+.5,pt[1]+.5,2,'y');
 },8],
 // ---- Engineering ----
 ['Boomilever',0,'boomilever with a bucket',(d,k)=>{
   d.r(0,1,3,26,'d');for(let y=2;y<26;y+=4)d.r(0,y,3,1,'D');
   const s=R(sin(k*TAU));
   d.l(3,4,29,9,'t',2);d.l(3,20,29,10,'t',2);for(const [a,b,x,y] of [[3,19,9,6],[9,6,11,17],[11,17,16,7],[16,7,18,14],[18,14,22,8]])d.l(a,b,x,y,'T');
   d.l(28,11,28+s,19,'m');d.poly([[23+s,20],[33+s,20],[31+s,28],[25+s,28]],'b');d.r(23+s,20,11,1,'C');d.r(24+s,21,9,2,'t');
 },4],
 ['Boomilever',1,'glue bottle on a joint',(d,k)=>{
   d.l(2,28,31,28,'t',2);d.l(3,26,20,15,'T',2);
   d.poly([[18,2],[25,0],[29,11],[22,14]],'w');d.poly([[20,6],[26,4],[28,8],[21,11]],'b');d.poly([[21,13],[28,11],[25,16],[23,17]],'o');
   const q=k;d.r(22,17+q*8,2,2,q<.95?'w':null);d.e(22,27,3+q*2,1.2,'w');
 },6],
 ['Boomilever',1,'balsa truss',(d,k)=>{
   d.r(1,6,32,2,'t');d.r(5,22,24,2,'t');const n=Math.floor(k*6);
   [[2,7,6,22],[6,22,12,7],[12,7,17,22],[17,22,22,7],[22,7,28,22],[28,22,31,7]].forEach(([a,b,x,y],i)=>d.l(a,b,x,y,i===n?(i%2?'r':'c'):'T',2));
   for(const [x,y] of [[2,6],[12,6],[22,6],[31,6],[6,22],[17,22],[28,22]])d.r(x-1,y-1,3,3,'o');
   d.r(17,25,1,4,'m');d.r(15,27,5,1,'m');d.r(16,28,3,1,'m');
 },3],
 ['Boomilever',2,'buckling column',(d,k)=>{
   const b=k<.8?k/.8*7:7,snap=k>=.8,top=5+b*.5;
   d.r(8,27,18,2,'d');d.r(9,top-3,16,2,'s');for(let y=R(top)-1;y<27;y++){const q=(y-top)/(27-top),x=17+sin(q*Math.PI)*b;if(snap&&Math.abs(q-.5)<.07)continue;d.r(x-1,y,3,1,(y%4)?'t':'T')}
   d.r(16,0,2,top-4,'r');d.r(15,top-6,4,1,'r');d.r(14,top-7,6,1,'r');
   if(snap)for(const [x,y] of [[27,13],[28,17],[26,10],[20,15]])d.r(x,y,2,1,'y');for(let y=top;y<27;y+=3)d.p(12,y,'D');
 },7],
 ['Electric Vehicle',0,'electric car',(d,k)=>{
   d.poly([[9,8],[21,8],[26,14],[6,14]],'c');d.poly([[10,9],[14,9],[14,13],[8,13]],'k');d.poly([[16,9],[20,9],[24,13],[16,13]],'k');d.r(2,14,30,7,'c');d.r(2,14,30,1,'C');d.r(2,19,30,2,'B');d.r(30,15,2,3,'y');d.r(2,15,2,3,'r');
   d.poly([[17,14],[13,18],[16,18],[15,21],[20,17],[17,17],[19,14]],'y');
   for(const x of [8,25]){d.o(x,22,4,'D');d.ring(x,22,4,4,'d');d.o(x,22,1.6,'m');const a=k*TAU;for(const m of [0,Math.PI])d.p(x+cos(a+m)*3,22+sin(a+m)*3,'w')}
   for(let i=0;i<4;i++)d.r(33-((k*32+i*9)%34),28,5,1,'d');
 },9],
 ['Electric Vehicle',1,'AA batteries',(d,k)=>{
   for(const [x,up] of [[4,1],[13,0],[22,1]]){const y=up?4:3;d.r(x,4,8,23,'D');d.r(x,4,8,up?7:23,up?'o':'D');if(!up)d.r(x,20,8,7,'o');d.r(x+1,4,1,23,up?'t':'d');d.r(x+2,up?2:27,4,2,'m');const p=up?7:23;d.r(x+3,p,3,1,'w');d.r(x+4,p-1,1,3,'w');d.r(x+3,up?22:8,3,1,'w')}
   const n=Math.floor(k*4);for(let i=0;i<3;i++)if(i<=n-1)d.poly([[7+i*9,12],[5+i*9,16],[7+i*9,16],[6+i*9,20],[10+i*9,15],[8+i*9,15],[9+i*9,12]],'y');
 },3],
 ['Electric Vehicle',1,'stopwatch and target',(d,k)=>{
   d.r(15,1,5,3,'s');d.l(26,5,28,7,'s',2);d.o(17,17,12,'m');d.o(17,17,10,'w');for(let i=0;i<12;i++){const a=i/12*TAU;d.p(17+cos(a)*8.6,17+sin(a)*8.6,'d')}
   for(let q=1;q<8.4;q+=.4)for(let a=0;a<k*TAU;a+=.09)d.p(17+sin(a)*q,17-cos(a)*q,'C');
   const a=k*TAU;d.l(17,17,17+sin(a)*8,17-cos(a)*8,'r');d.r(16,16,2,2,'k');
 },8],
 ['Electric Vehicle',2,'DC motor cutaway',(d,k)=>{
   d.ring(17,14,13,13,'s');d.ring(17,14,12.2,12.2,'m');
   for(let y=3;y<26;y++)for(let x=5;x<30;x++){const r=Math.hypot(x-17,y-14);if(r<11.6&&r>7.8&&Math.abs(y-14)<8)d.p(x,y,x<17?'r':'b')}
   d.t('N',6,12,'w');d.t('S',26,12,'w');
   for(let i=0;i<3;i++){const z=(k+i)*TAU/3;for(let q=-.62;q<=.62;q+=.08)for(const r of [5.4,6.3])d.p(17+cos(z+q)*r,14+sin(z+q)*r,'m');for(let q=1;q<5;q+=.5)for(const w of [-1,0,1])d.p(17+cos(z)*q-sin(z)*w,14+sin(z)*q+cos(z)*w,'o')}
   d.o(17,14,1.6,'y');d.r(10,27,15,2,'d');
 },9],
 ['Engineering CAD',0,'wireframe cube',(d,k)=>{
   const a=k*TAU/4+.3,b=.55,pts=[...Array(8)].map((_,i)=>{const x=(i&1)*2-1,y=(i>>1&1)*2-1,z=(i>>2&1)*2-1,X=x*cos(a)+z*sin(a),Z=-x*sin(a)+z*cos(a);return [17+X*8.6,14+(y*cos(b)-Z*sin(b))*8.6]});
   for(let i=0;i<8;i++)for(const q of [1,2,4])if(!(i&q))d.l(...pts[i],...pts[i|q],'c');for(const [x,y] of pts)d.r(x-1,y-1,3,3,'y');
 },8],
 ['Engineering CAD',1,'hex bolt',(d,k)=>{
   d.poly([[8,3],[12,1],[22,1],[26,3],[26,9],[8,9]],'m');d.r(8,3,5,7,'s');d.r(21,3,6,7,'d');d.r(13,3,8,7,'m');d.r(7,10,20,1,'s');
   for(let y=11;y<28;y++){const o=(y+R(k*4))%4;d.r(12+(o===0),y,10-(o===0?2:0),1,o===0?'d':o===1?'w':o===2?'m':'s')}d.r(13,28,8,1,'d');
 },6],
 ['Engineering CAD',1,'dimensioned bracket',(d,k)=>{
   d.poly([[7,3],[13,3],[13,18],[27,18],[27,24],[7,24]],'b');d.poly([[13,3],[16,1],[16,15],[13,18]],'B');d.poly([[13,18],[16,15],[30,15],[27,18]],'C');d.poly([[27,18],[30,15],[30,21],[27,24]],'B');d.poly([[7,3],[10,1],[16,1],[13,3]],'C');
   d.o(10,8,1.8,'k');d.o(21,21,1.6,'k');const q=k<.5;
   d.r(3,3,1,22,q?'y':'d');d.r(2,3,3,1,q?'y':'d');d.r(2,24,3,1,q?'y':'d');d.r(7,28,21,1,q?'d':'y');d.r(7,27,1,3,q?'d':'y');d.r(27,27,1,3,q?'d':'y');
 },2],
 ['Engineering CAD',2,'section view of a flange',(d,k)=>{
   const x0=17;d.ring(9,14,8,12,'m');d.ring(9,14,3,4.5,'m');for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;d.ring(9+cos(a)*5.6,14+sin(a)*8.6,1,1.4,'c')}
   const hatch=(x,y,w,h)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)d.p(x+i,y+j,i===0||j===0||i===w-1||j===h-1?'m':(i+j+R(k*4))%4?'D':'o')};
   hatch(21,2,5,8);hatch(21,19,5,8);hatch(25,6,8,4);hatch(25,19,8,4);for(let x=19;x<34;x+=1)if(x%5<3)d.p(x,14,'r');
 },4],
 ['Mission Possible',0,'meshing gears',(d,k)=>{gear(d,11,17,7,8,k*TAU/8,'o','n');gear(d,25,8,4.6,6,-k*TAU/6+.45,'y','O')},6],
 ['Mission Possible',0,'falling dominoes',(d,k)=>{
   const n=k*9;for(let i=0;i<6;i++){const q=Math.max(0,Math.min(1,n-i)),a=q*(i===5?1.4:.95),x=3+i*5,h=17;for(let j=0;j<h;j++)for(let z=0;z<3;z+=.5)d.p(x+z*cos(a)+sin(a)*j,26+z*sin(a)*.4-cos(a)*j,z<.5?'s':j===8?'d':(j===4||j===12)&&z===1.5?'k':'w')}
   d.r(1,27,33,2,'T');
 },7],
 ['Mission Possible',1,'baking soda balloon',(d,k)=>{
   const q=Math.min(1,k*1.35),r=3+q*5.5;d.e(17,13-r,r,r,(a,b)=>a+b<-.75?'q':'r');d.r(15,12,5,3,'R');
   d.r(15,15,5,2,'m');d.poly([[14,17],[20,17],[23,20],[23,29],[11,29],[11,20]],'m');d.r(12,21,11,7,'k');d.r(12,22,11,6,'t');for(let i=0;i<8;i++){const z=(k*2+i*.31)%1;d.p(13+(i*7)%9,27-z*9,'w')}d.r(12,21,11,1,'w');
 },6],
 ['Mission Possible',1,'lever launching a ball',(d,k)=>{
   const go=k>.35,a=go?.32:-.32,q=go?(k-.35)/.65:0;
   d.poly([[17,20],[22,28],[12,28]],'o');for(let x=-14;x<=14;x++)d.r(17+x,19-x*Math.tan(a)*1,1,2,'t');
   const h=go?sin(q*Math.PI)*12:0;d.o(28,(go?12:21)-h+(go?0:0),2.2,'w');d.r(2,go?20:3+k/.35*6,5,5,'d');d.r(3,go?21:4+k/.35*6,2,1,'s');
 },8],
 ['Mission Possible',2,'infrared beam',(d,k)=>{
   d.r(1,10,7,8,'v');d.e(8,13.5,3,4,'V');d.r(0,8,2,12,'u');d.r(3,18,1,9,'m');d.r(6,18,1,9,'m');
   d.r(27,9,6,10,'D');d.r(26,10,2,8,'d');d.r(26,12,2,4,'c');d.r(29,19,1,8,'m');d.r(31,19,1,8,'m');d.r(0,27,34,2,'G');
   const block=k>.6;for(let x=12;x<26;x++)if((x-R(k*20)+40)%4<2&&!(block&&x>17))d.r(x,13,1,2,'r');if(block)d.r(17,8,4,12,'y');else d.r(17,-6+k*14-6,4,8,'y');
   d.r(29,6,2,2,block?'g':'R');
 },8],
 ['Ping Pong Parachute',0,'ball on a parachute',(d,k)=>{
   const s=sin(k*TAU)*1.5;
   for(let y=0;y<11;y++){const w=Math.sqrt(1-((11-y)/11.5)**2)*14;for(let x=-w;x<=w;x++)d.p(17+x,1+y,['p','w','p','w','p'][Math.min(4,Math.floor((x/w+1)*2.5))])}
   for(const x of [3,10,17,24,31])d.l(x,12,17+s,23,'s');d.o(17+s,25,3,(a,b)=>a+b<-.5?'w':a+b>.8?'O':'o');
 },5],
 ['Ping Pong Parachute',1,'bottle rocket',(d,k)=>{
   const y=R(sin(k*TAU*2)*.7);
   d.poly([[17,0+y],[21,6+y],[13,6+y]],'r');d.r(12,6+y,10,13,'C');d.r(13,7+y,2,11,'w');d.r(12,10+y,10,4,'b');d.poly([[12,19+y],[22,19+y],[19,22+y],[15,22+y]],'c');d.r(15,22+y,4,1,'w');
   d.poly([[11,14+y],[11,21+y],[6,24+y],[6,20+y]],'o');d.poly([[22,14+y],[22,21+y],[27,24+y],[27,20+y]],'o');
   for(let i=0;i<9;i++){const q=(k*2+i/9)%1;d.o(17+sin(i*2.4)*(1+q*5),23+y+q*6,q>.5?1:.4,'w')}
 },8],
 ['Ping Pong Parachute',2,'launcher and pressure gauge',(d,k)=>{
   const v=k<.8?k/.8:0;d.o(12,14,11.5,'s');d.o(12,14,10,'w');for(let i=0;i<=8;i++){const a=2.5+i/8*4.4;d.r(12+cos(a)*8.4,14+sin(a)*8.4,1,1,i>6?'r':'k')}
   const a=2.5+v*4.1;d.l(12,14,12+cos(a)*7,14+sin(a)*7,'r');d.r(11,13,2,2,'k');d.t('PSI',7,18,'d');
   d.path([[12,26],[12,28],[29,28],[29,24]],'k');d.r(11,25,3,4,'Y');d.r(12,27,19,2,'d');d.r(27,17,5,10,'Y');d.r(28,14,3,3,'y');for(let y=18;y<26;y+=2)d.r(27,y,5,1,'O');
   if(k>=.8)for(let i=0;i<5;i++)d.o(29.5+sin(i*2)*2,12-i*2,.8,'w');
 },7],
 ['Wright Stuff',0,'rubber-powered plane',(d,k)=>{
   const y=R(sin(k*TAU)*.6)+15,p=[7,5,2,5][Math.floor(k*16)%4];
   d.l(1,y,30,y,'t',2);d.r(5,y+2,22,1,'r');
   d.poly([[2,y-6],[7,y-5],[7,y+6],[2,y+7]],'p');d.r(4,y-5,1,12,'P');d.r(1,y,7,2,'t');
   d.poly([[13,y-14],[19,y-13],[22,y-6],[22,y+7],[19,y+14],[13,y+15]],'w');d.poly([[13,y-14],[19,y-13],[21,y-9],[13,y-9]],'C');d.poly([[13,y+10],[21,y+10],[19,y+14],[13,y+15]],'C');
   for(const q of [-9,-4,5,10])d.r(13,y+q,9,1,'s');d.r(12,y,12,2,'t');
   d.r(31,y-p,2,p*2+2,'O');d.r(30,y,3,2,'y');
 },10],
 ['Wright Stuff',1,'propeller',(d,k)=>{
   const a=k*Math.PI;for(const m of [0,Math.PI])for(let q=1;q<14;q+=.4){const w=sin(q/14*Math.PI)*2.8+.4;for(let z=-w;z<=w;z+=.5)d.p(17+cos(a+m)*q-sin(a+m)*z,14.5+sin(a+m)*q+cos(a+m)*z,z>w*.2?'T':'t')}
   d.o(17,14.5,2.2,'r');d.p(16,14,'q');
 },10],
 ['Wright Stuff',2,'airfoil in the wind',(d,k)=>{
   const top=x=>{const q=(x-6)/23;return q<0||q>1?0:7*Math.sqrt(q)*(1-q)*2.1},bot=x=>{const q=(x-6)/23;return q<0||q>1?0:2.4*sin(q*Math.PI)};
   for(let x=6;x<30;x++)for(let y=R(17-top(x)+(x-17)*.12);y<=18-bot(x)*.3+(x-17)*.12;y++)d.p(x,y,y<17-top(x)+(x-17)*.12+1.5?'w':'t');
   [[3,1],[7,.8],[22,-.35],[26,-.15]].forEach(([y,f],i)=>{for(let x=0;x<34;x++)if((x-R(k*8)+i*3+32)%8<5)d.p(x,y+(f>0?5-(top(x)*.75+(x<6||x>29?0:0))*f:0),i<2?'c':'b')});
   d.r(15,2,2,7,'g');d.r(13,3,6,1,'g');d.r(14,2,4,1,'g');d.r(15,1,2,1,'g');
 },8],
 ['Wright Stuff',2,'wound rubber motor',(d,k)=>{
   d.r(1,5,32,2,'t');d.r(1,7,2,9,'t');d.r(31,7,2,9,'t');d.ring(4,16,2,2,'m');d.ring(30,16,2,2,'m');
   for(let x=6;x<28;x+=.25){const a=x*.62-k*TAU,z=cos(a)>0,one=()=>d.r(x,15+sin(a)*3,2,2,'o'),two=()=>d.r(x,15-sin(a)*3,2,2,'r');if(z){two();one()}else{one();two()}}
   for(let q=0;q<4.4;q+=.1)d.p(17+cos(q+k*TAU)*7,25+sin(q+k*TAU)*2.4,'c');
 },8],
 // ---- Inquiry ----
 ['Codebusters',0,'padlock with a changing code',(d,k)=>{
   const open=k>.72;d.ring(17+(open?0:0),(open?6:9),6,7,'m');d.ring(17,(open?6:9),5,6,'s');d.r(10,13,15,2,null);if(open)d.r(21,9,4,5,null);
   d.r(6,14,23,15,'y');d.r(6,14,23,1,'w');d.r(6,27,23,2,'Y');d.r(8,17,19,9,'k');
   const goal='KEY',n=Math.floor(k*14);[0,1,2].forEach(i=>d.t(k>.24*(i+1)?goal[i]:'QXZJWVBM'[(n+i*3)%8],10+i*6,19,k>.24*(i+1)?'g':'r'));
 },7],
 ['Codebusters',0,'message decoding itself',(d,k)=>{
   d.poly([[3,2],[31,2],[31,28],[3,28]],'t');d.r(1,1,32,3,'T');d.r(1,26,32,3,'T');
   const a='VLQN',b='SINK',n=Math.floor(k*8)-1;[...a].forEach((c,i)=>{d.t(c,8+i*5,7,'n');if(i<n)d.t(b[i],8+i*5,18,'h');else d.r(8+i*5,22,3,1,'T');d.p(9+i*5,14,'R');d.p(9+i*5,15,'R')});
 },3],
 ['Codebusters',1,'telegraph key tapping SOS',(d,k)=>{
   const code='1010100111011101110010101000000',on=code[Math.floor(k*code.length)]==='1',y=on?2:0;
   d.r(3,25,28,4,'n');d.r(3,25,28,1,'T');d.r(12,18,3,7,'Y');d.r(19,18,3,7,'Y');d.l(4,18-y*.3,29,18+y,'y',2);d.o(28,15+y,3,'k');d.e(28,14+y,3.4,1.2,'d');d.r(27,17+y,2,2,'d');d.r(25,23,5,2,'m');d.r(4,20,2,5,'m');
   if(on){d.r(26,22,2,1,'c');for(const r of [4,7])for(let a=-2.5;a<=-.6;a+=.1)d.p(16+cos(a)*r,11+sin(a)*r,'c')}
   d.s(['w w w www www www w w w'],5,1);
 },9],
 ['Codebusters',1,'cipher wheel',(d,k)=>{
   d.o(17,15,14,'Y');d.o(17,15,12.6,'y');d.o(17,15,7.6,'O');d.o(17,15,7,'t');const step=Math.floor(k*8)/8*TAU;
   [...'ABCDEFGH'].forEach((c,i)=>{const a=i/8*TAU-1.57;d.t(c,17+cos(a)*10.2-1,15+sin(a)*10.2-2,'N')});for(let i=0;i<8;i++){const a=i/8*TAU-1.57+step;d.r(17+cos(a)*5,15+sin(a)*5,2,2,i?'n':'r')}d.o(17,15,1.4,'k');
 },1.5],
 ['Codebusters',2,'checkerboard cipher square',(d,k)=>{
   const n=Math.floor(k*6);d.r(7,5,26,25,'D');
   const L='KRILABCDEFGHMNOPQSTUVWXYZ';const pick=[2,8,14,15,21,5][n],pr=pick/5|0,pc=pick%5;
   for(let r=0;r<5;r++)for(let c=0;c<5;c++){const hot=r===pr||c===pc,at=r===pr&&c===pc;d.r(8+c*5,6+r*5-0,4,4,at?'g':hot?'d':(r+c)%2?'#22394c':'#2b475c')}
   for(let i=0;i<5;i++){d.t(String(i+1),8+i*5,0,i===pc?'y':'d');d.r(2,7+i*5,3,2,i===pr?'y':'d')}
 },1.5],
 ['Experimental Design',0,'clipboard checklist',(d,k)=>{
   d.r(6,3,23,26,'n');d.r(8,5,19,22,'w');d.r(13,1,9,5,'m');d.r(15,2,5,2,'d');const n=Math.floor(k*6);
   for(let i=0;i<4;i++){const y=9+i*5;d.r(10,y,3,3,'m');d.r(15,y+1,i%2?8:10,1,'s');if(i<n){d.l(10,y+1,11,y+2,'G');d.l(11,y+2,14,y-1,'G')}}
 },2.5],
 ['Experimental Design',0,'scatter plot with a trend line',(d,k)=>{
   d.r(4,1,1,26,'m');d.r(4,26,28,1,'m');for(let y=2;y<26;y+=4)d.r(3,y,1,1,'m');const pts=[[7,23],[10,19],[13,20],[16,15],[19,14],[22,10],[25,11],[28,5]],n=Math.floor(k*13);
   if(n>8)d.l(6,24,30,5,'y');pts.forEach(([x,y],i)=>{if(i<n)d.o(x,y,1,'p')});
 },4],
 ['Experimental Design',1,'ruler and goggles',(d,k)=>{
   d.path([[1,8],[5,5],[29,5],[33,8]],'d',2);for(const x of [10,24]){d.e(x,10,6.6,5.6,'o');d.e(x,10,5,4,'C');}d.r(15,9,4,2,'o');const q=k*2%1*8;for(const x of [10,24])d.l(x-4+q,12,x-1+q>x+4?x+4:x-1+q,8,'w');
   d.r(1,20,32,8,'y');d.r(1,27,32,1,'Y');for(let x=3;x<32;x+=2)d.r(x,20,1,x%6===3?4:2,'n');
 },4],
 ['Experimental Design',2,'normal curve',(d,k)=>{
   d.r(1,26,32,1,'m');const f=x=>23*Math.exp(-(((x-17)/6)**2)/2),n=Math.floor(k*4);
   for(let x=2;x<33;x++){const z=Math.abs(x-17)/6;if(n>=1&&z<=1||n>=2&&z<=2||n>=3)for(let y=25;y>25-f(x);y--)d.p(x,y,z<=1?'b':z<=2?'B':'D');d.r(x,25-f(x),1,2,'y')}
   for(let y=3;y<26;y+=2)d.p(17,y,'r');for(const x of [5,11,17,23,29])d.r(x,27,1,2,'s');
 },1.5],
];
