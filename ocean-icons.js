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

export const GRID=[17,15];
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
// Which of n equal steps the loop is in.
const at=(k,n)=>Math.floor(k*n)%n;
// A white glint that hops between spots.
const glint=(d,k,spots)=>{const [x,y]=spots[at(k,spots.length)];if(k*spots.length%1<.5){d.r(x-1,y,3,1,'w');d.r(x,y-1,1,3,'w')}};

export const icons=[
 // ---- Life & Health ----
 ['Anatomy & Physiology',0,'lungs',(d,k)=>{
   const out=sin(k*TAU)>0;
   d.s(['       mm       ','       ss       ','   pp  mm  pp   ','  pppp ss pppp  ','  ppppRmmRpppp  ',' pqppRp  pRppqp ',' qpppRp  pRpppq ',' qppRpp  ppRppq ',' qpppRp  pRpppq ',' qppppp  pppppq ',' qpppp    ppppq ',' ppp        ppp '],0,1);
   if(out){d.r(0,7,1,5,'p');d.r(15,7,1,5,'p');d.r(1,13,3,1,'p');d.r(12,13,3,1,'p')}
 },5],
 ['Anatomy & Physiology',1,'stomach',(d,k)=>{
   d.s(['    PP         ','    PP  pppp   ','    Pp pqqppp  ','    ppppppqpp  ','     pppPppqpp ','      ppPpppqp ','       pPpppqp ','       pPpPpqp ','      ppPpPpqp ','  pppppPppPpp  ',' ppppppppPppp  ',' PPpppppppp    ',' PP pppppp     ',' PP            '],1,0);
   const n=at(k,4);d.r([10,11,10,7][n],[4,7,10,11][n],2,1,'y');
 },3],
 ['Anatomy & Physiology',1,'red blood cells',(d,k)=>{
   const cell=(x,y,o)=>{const f=Math.abs(cos((k+o)*Math.PI));f>.6?d.s([' rrrr ','rqrrrr','rrRRrr','rrRRrr','rrrrrr',' rrrr '],x,y):f>.25?d.s(['  rr  ',' qrrr ',' rRRr ',' rRRr ',' rrrr ','  rr  '],x,y):d.s(['  rr  ','  qr  ','  rr  ','  rr  ','  rr  ','  rr  '],x,y)};
   cell(0,1,0);cell(10,0,.35);cell(5,8,.7);
 },6],
 ['Anatomy & Physiology',2,'antibody',(d,k)=>{
   d.s([' yy         yy ',' vvc       cvv ',' cvvc     cvvc ','  cvvc   cvvc  ','   cvvc cvvc   ','    cvv vvc    ','     vv vv     ','     vv vv     ','     vvyvv     ','     vv vv     ','     vvyvv     ','     vv vv     ','     vv vv     '],1,2);
   const y=at(k,4);if(y<3)for(const x of [1,13])d.s([' r','rr'],x,y-2);
 },4],
 ['Botany',0,'sunflower',(d,k)=>{
   const x=5+(sin(k*TAU)>0);
   d.r(8,7,1,8,'G');d.s(['gg   ','ggg  ',' gggG'],3,11);d.s(['   gg','  ggg','Gggg '],9,10);
   d.s(['  yYy  ',' yyyyy ','yynNnyy','YyNnNyY','yynNnyy',' yyyyy ','  yYy  '],x,1);
 },3],
 ['Botany',0,'cactus',(d,k)=>{
   d.s(['      p      ','     ggg     ','    ggGwg gg ',' gg gwGgg gg ',' gg ggGwg gg ',' gg gwGgggggg',' gggggGwg gg ','  gggwGgg    ','    ggGwg    ','    gwGgg    ','   oooooooo  ','    OooooO   ','    OooooO   ','     OOOO    '],2,1);
   const x=[12,11,10,11][at(k,4)],y=[1,2,1,0][at(k,4)];d.r(x,y,2,1,'y');d.p(x+at(k,2),y-1,'C');d.p(x+at(k,2),y+1,'k');
 },4],
 ['Botany',1,'Venus flytrap',(d,k)=>{
   if(k<.7){d.s(['C C       C C','gC C     C Cg','gpC       Cpg','gppg     gppg',' gppg   gppg ','  gppg gppg  ','   ggpgpgg   ','     ggg     ','      G      ','      G      ',' ggg  G  ggg ','ggggggGgggggg'],2,3);const n=at(k*1.4,7);d.r(7+[0,1,2,1,0,1,1][n],n,2,1,'s');d.p(7+[0,1,2,1,0,1,1][n]+n%2,n-1,'w')}
   else d.s(['     C C     ','    CgCgC    ','    gpgpg    ','   ggpgpgg   ','   gppgppg   ','   ggpgpgg   ','    ggggg    ','     ggg     ','      G      ','      G      ',' ggg  G  ggg ','ggggggGgggggg'],2,3);
 },6],
 ['Botany',2,'fern fiddlehead',(d,k)=>{
   d.s(['      gggggg  ','     gG    gg ','    gG  ggg gg','    gG gG gG g','    gG g  gG g','    gG gg    g','    gG  ggggg ','    gG        ','G   gG        ','GG  gG        ',' GG gG        ','  GGgG        ','   GgG        ','    gG        '],1+(k>.5),1);
   d.r(5+(k>.5),14,2,1,'g');
 },1.5],
 ['Designer Genes',0,'DNA double helix',(d,k)=>{
   for(let j=0;j<15;j++){
     const a=j*.62+k*TAU,x=R(cos(a)*4),front=sin(a)>0,pair=[['r','g'],['y','b']][(j>>1)%2];
     if(j%2===0)for(let i=-Math.abs(x)+1;i<Math.abs(x);i++)d.p(8+i,j,pair[(i<0)===(x<0)?0:1]);
     const one=()=>d.r(8+x-(x>0?1:0),j,2,1,front?'c':'B'),two=()=>d.r(8-x-(x>0?0:1),j,2,1,front?'u':'v');
     if(front){two();one()}else{one();two()}
   }
 },9],
 ['Designer Genes',1,'chromosome',(d,k)=>{
   const w=k>.5?1:0;
   d.s(['pp','PP','pp'],2+w,0);d.s(['cc','BB','cc'],13-w,0);
   d.s(['ppp    ccc',' ppp  ccc ',' PPP  BBB ','  pppccc  ','   pyyc   ','   pyyc   ','  pppccc  ',' PPP  BBB ',' ppp  ccc ','ppp    ccc','PP      BB','pp      cc'],4,3);
 },2],
 ['Designer Genes',1,'Punnett square',(d,k)=>{
   d.s(['sssssssssss','sDDDDsDDDDs','sDDDDsDDDDs','sDDDDsDDDDs','sDDDDsDDDDs','sssssssssss','sDDDDsDDDDs','sDDDDsDDDDs','sDDDDsDDDDs','sDDDDsDDDDs','sssssssssss'],5,4);
   d.s(['yy','yy'],7,1);d.p(13,2,'c');d.s(['yy','yy'],2,6);d.p(3,12,'c');
   const n=at(k,6);[[6,5,'v'],[11,5,'v'],[6,10,'v'],[11,10,'w']].forEach(([x,y,c],i)=>{if(n>i)d.s([' ** ','*yy*','*yy*',' ** '],x,y,{'*':palette[c]})});
 },2],
 ['Designer Genes',2,'plasmid being cut',(d,k)=>{
   const cut=k>.45&&k<.9;
   d.s(['   cccc   ','  cBBBBc  ',' cB    Bg ','cB      Gg','cB      Gg','cB      Gg','cB      Gg',' cP    Pp ','  pPPPPp  ','   pppp   '],3,5);
   if(cut){d.r(7,5,2,2,null);d.s(['rr  rr','rr  rr','  mm  ','  mm  ','  mm  '],5,0)}else d.s(['rr  rr','rr  rr',' m  m ','  mm  ',' m  m '],5,-1);
 },4],
 ['Disease Detectives',0,'virus',(d,k)=>{
   d.s(k<.5?['       r       ','  r    r    r  ','   r ggggg r   ','    gVggggg    ','   gVgghhggG   ','   ggggggggG   ','rrrghhggghgGrrr','   ghhggggGG   ','   ggggghgGG   ','    gghgGGG    ','   r GGGGG r   ','  r    r    r  ','       r       ']:
     ['    r     r    ','    r     r    ','     ggggg     ','rr  gVggggg  rr','  rgVgghhggGr  ','   ggggggggG   ','   ghhggghgG   ','   ghhggggGG   ','  rggggghgGGr  ','rr  gghgGGG  rr','     GGGGG     ','    r     r    ','    r     r    '],1,1,{V:'#c4f3c8'});
 },3],
 ['Disease Detectives',1,'mosquito',(d,k)=>{
   d.s(at(k*8%1,2)?['       CC      ','      CCm      ','      CCm      ','     CCmm      ']:['               ','         CCCC  ','       CCCCmm  ','     CCmmmm    '],1,0);
   d.s([' nn TTT        ','nrnTTTTrr      ','mnnTTTTrrRR    ','m  n n nrrrRR  ','m n  n  n RRrr ',' n   n   n  RRr',' n  n    n     ','n   n     n    ','n   n     n    '],1,4);
 },8],
 ['Disease Detectives',2,'Broad Street pump',(d,k)=>{
   const up=k<.5;
   d.s(['      ss      ','     ssss     ','     dssd     ',' sssssssd     ',' s   dssd     ',' s   dssd     ','     dDDd     ','     dssd     ','     dssd     ','     dssd     ','tttt dssd     ','tbbt dssd     ','tTTt dssd     ',' TT DDDDDD    '],1,1);
   d.path(up?[[9,3],[13,1],[14,1]]:[[9,3],[13,5],[13,9]],'m');
   if(!up)for(let y=7;y<11;y++)if((y+at(k,8))%2)d.p(2,y,'c');
 },4],
 ['Disease Detectives',2,'epidemic curve',(d,k)=>{
   d.r(1,1,1,14,'m');d.r(1,14,16,1,'m');const n=at(k,10);
   [2,5,9,12,8,4,2].forEach((h,i)=>{if(i<n)d.r(3+i*2,14-h,1,h,i===3?'y':'r'),d.r(2+i*2+2,14-h+1,1,h-1,'R')});
 },4],
 ['Protein Modeling',0,'alpha helix',(d,k)=>{
   // Ribbon bands wrap around the front, and the thin turns behind join them.
   const s=R(k*5)%5;for(let y=-5+s;y<16;y+=5){d.s(['       vvv','   VVvvvvv','VVVVVvvu  ','vVVvu     ','vv        ','  uu      ','     uu   ','       uu '],3,y)}
 },4],
 ['Protein Modeling',1,'beta sheet',(d,k)=>{
   // Three strands side by side, each an arrow; neighbors run opposite ways.
   for(const [x,c,e,up] of [[3,'y','Y',1],[8,'o','O',0],[13,'y','Y',1]])for(let j=0;j<15;j++){
     const q=up?j:14-j,X=x+(sin(k*TAU+j*.45)>.3?1:0)-(x>12?1:0);
     if(q<3)d.r(X-q,j,q*2+1,1,c);else d.r(X-1,j,3,1,q%4===0?e:c);
   }
 },4],
 ['Protein Modeling',2,'hemagglutinin trimer',(d,k)=>{
   d.s(['  bbb     ppp  ',' bCbbb   pqppp ',' bbbbb g ppppp ',' bbbbBgggPpppp ','  bbBgVgggPpp  ','   BBgggggPP   ','    BgggggP    ','     BgggP     ','     BBgPP     ','      BgP      ','      BgP      ','      BgP      ','      BgP      '],1,0,{V:'#c4f3c8'});
   for(let x=0;x<17;x++){d.p(x,13,'y');if((x+at(k,2))%2)d.p(x,14,'Y')}
 },2],
 // ---- Earth & Space ----
 ['Astronomy',0,'spiral galaxy',(d,k)=>{
   for(let i=0;i<70;i++){const q=i/70,r=1.5+q*6.3;for(const o of [0,Math.PI]){const a=q*4.4-k*Math.PI+o;d.p(8+cos(a)*r*1.05,7+sin(a)*r*.85,q<.35?'V':i%9===0?'p':q<.75?'v':'u')}}
   d.s([' yy ','ywwy',' yy '],6,6);
 },6],
 ['Astronomy',0,'telescope',(d,k)=>{
   d.s(['            mm ','          bbmmm','        bbCbbmm','      bbCbbb mm','   sbbCbbb     ','  ssbCbbb      ','  s sbb        ','     dtd       ','     t t       ','    tt tt      ','    t   t      ','   tt   tt     ','   t     t     '],0,1);
   d.p(2,2,k<.5?'y':'w');if(k<.5)for(const [x,y] of [[1,2],[3,2],[2,1],[2,3]])d.p(x,y,'y');d.p(14,10,k<.5?'Y':'y');
 },2],
 ['Astronomy',1,'supernova remnant',(d,k)=>{
   const r=[2,3.4,4.8,6,7][at(k,5)];
   for(let i=0;i<48;i++){const a=i/48*TAU,z=r+(i%3===0?.8:0)-(i%5===0?.9:0);d.p(8+cos(a)*z,7+sin(a)*z,['r','o','r','p'][i%4]);if(i%2)d.p(8+cos(a)*(z-1.2),7+sin(a)*(z-1.2),i%4===1?'o':'y')}
   d.s([' w ','www',' w '],7,6);
 },5],
 ['Astronomy',2,'black hole',(d,k)=>{
   d.s(['     oooooo      ','   ooyyyyyyoo    ','  ooy######yoo   ','  oy########yo   ','  oy########yo   ','  oy########yo   ','OooyyyyyyyyyyyooO',' OOoyyyyyyyyyoOO ','   oy######yo    ','    ooyyyyoo     ','      oooo       '],0,2,{'#':'#000000'});
   const x=at(k,8)*2;for(const q of [0,6,11]){const X=(x+q)%16;d.p(X,q===6?9:8,'w')}
 },7],
 ['Astronomy',2,'pulsar',(d,k)=>{
   const n=at(k,4),[x,y]=[[0,1],[.75,.75],[1,0],[.75,-.75]][n];
   d.ring(4,7,2.4,4,'u');d.ring(12,7,2.4,4,'u');
   for(const m of [-1,1])for(let q=2;q<8;q++){d.p(8+x*q*m,7+y*q*m,'C');if(q>4){d.p(8+x*q*m+(y?1:0),7+y*q*m+(y?0:1),'b');if(n%2===0)d.p(8+x*q*m-(y?1:0),7+y*q*m-(y?0:1),'b')}}
   d.s([' w ','wwV',' V '],7,6);
 },6],
 ['Dynamic Planet',0,'rain cloud and river',(d,k)=>{
   d.s(['     www     ','   wwwwwww   ',' wwwwwwwwwww ','wwwwwwwwwwwww',' mmmmmmmmmmm '],2,1);
   const n=at(k,3);for(let i=0;i<5;i++)d.r(4+i*2,6+(n*2+i*3)%6,1,2,'c');
   for(let x=0;x<17;x++)d.p(x,12+((x+at(k,4))%4<2),'C');for(let x=0;x<17;x++)d.r(x,13+((x+at(k,4))%4<2),1,2,'b');
 },6],
 ['Dynamic Planet',1,'meandering river with an oxbow lake',(d,k)=>{
   d.s(['GGGtbbtGGGGGGGG','GgGGtbbtGGGgGGG','GGGGGtbbtGGGGGG','GGGGGtbbtGttGGG','GGGGtbbtGtbbtGG','GGtbbbtGGGtbbtG','GtbbtGGgGGGtbbt','GtbbtGGGGGGtbbt','GGtbbbtGGGtbbtG','GGGGtbbtGtbbtGG','GGGGGtbbtGttGGG','GGGGGtbbtGGGGGg','GgGGtbbtGGGGGGG','GGGtbbtGGGgGGGG'],1,0);
   const n=at(k,7),p=[[5,0],[7,2],[6,4],[3,6],[4,8],[7,10],[6,12]][n];d.r(p[0],p[1],1,2,'C');
 },4],
 ['Dynamic Planet',2,'karst cave',(d,k)=>{
   d.s(['nnnnnnnnnnnnnnnnn','ttttttttttttttttt',' tT tT ttT tT ttT',' t  tT  tT  t  tT','     t  tT     t ','        T        '],0,0);
   d.s(['  t     t      ',' tT    ttT   t ','ttTT  tttTT tTT'],1,10);d.r(0,13,17,2,'b');
   const n=at(k,6);if(n<4)d.p(8,6+n,'C');else d.r(8-(n-3)*2,13,(n-3)*4+1,1,'c');
 },4],
 ['Remote Sensing',0,'satellite',(d,k)=>{
   d.s(['        m        ','        m        ','BBBBB  wyY  BBBBB','BbBbB  wyY  BbBbB','BBBBBmmwyYmmBBBBB','BbBbB  wyY  BbBbB','BBBBB  wyY  BBBBB','       mmm       ','        d        '],0,1);
   d.p(8,0,k<.5?'r':'R');const n=at(k,3);d.s(['c c',' c '],7,10);if(n>0)d.s(['c   c',' ccc '],6,11);if(n>1)d.s(['c     c',' ccccc '],5,13);
 },4],
 ['Remote Sensing',1,'hurricane from orbit',(d,k)=>{
   d.o(8,7,7,'B');for(let i=0;i<60;i++){const q=i/60,r=2+q*5;for(const o of [0,Math.PI]){const a=-q*4-k*Math.PI+o;d.p(8+cos(a)*r,7+sin(a)*r,'w');if(q>.1&&q<.8)d.p(8+cos(a-.35)*r,7+sin(a-.35)*r,'m')}}
   d.o(8,7,2,'w');d.p(8,7,'k');
 },6],
 ['Remote Sensing',1,'radar dish',(d,k)=>{
   d.s([' w         ',' mw        ',' mmw   r   ',' mmmw d    ',' mmmmw     ','  mmmmw    ','  mmmmmw   ','    mmmmw  ','    ss     ','   ssss    ','   ssss    ','  dddddd   '],1,3);
   const n=at(k,4);if(n>0)d.s(['c ',' c'],10,3);if(n>1)d.s(['cc ','  c','  c'],11,1);if(n>2)d.s(['ccc ','   c','   c','   c'],12,-1);
 },4],
 ['Remote Sensing',2,'twin gravity satellites over Earth',(d,k)=>{
   const s=k<.5?0:1;for(const x of [s,12-s])d.s([' BBB ','BbBbB','yyyyy'],x,1);for(let x=6;x<11;x++)if((x+at(k,8))%2)d.p(x,3,'r');
   d.s(['     CwwwC     ','   bbbbwgggb   ','  bggbbbbgggb  ',' bggggbbbbggbb ','bbgggbbbbbbbbbb','bbbggbbbbbgbbbb'],1,9);
 },4],
 ['Rocks & Minerals',0,'amethyst cluster',(d,k)=>{
   d.s(['       v       ','      vVu      ','      vVu  v   ','   v  vVu vVu  ','  vVu vVu vVu  ','  vVu vVu vVu  ','v vVuvVVuuvVu v','Vu Vu VVu vVuVu','vVuVuvVVuuvVvVu','vVuVuvVVuuvVvVu',' vVVuvVVuuvVVu ','sssssssssssssss',' ddddddddddddd '],1,1);glint(d,k,[[8,3],[13,6],[4,6]]);
 },4],
 ['Rocks & Minerals',0,'diamond',(d,k)=>{
   d.s(['   CwwwwwwwC   ','  CCCwwwwwCCC  ',' ccCCCwwwCCCbb ','bbbbbbbbbbbbbbb',' ccCCwwwwCCbbB ','  ccCCwwCCbbB  ','   ccCCCCbbB   ','    ccCCbbB    ','     cCCbB     ','      cCb      ','       c       '],1,2);glint(d,k,[[4,3],[12,4],[8,8]]);
 },4],
 ['Rocks & Minerals',1,'pyrite cubes',(d,k)=>{
   d.s(['      yyyyy    ','     yyyyy#    ','     YYYY##    ','     YYYY##    ','     YYYY#yyyyy','  yyyyyyyyyyyy#','  yyyyyYYYYYY##',' yyyyy#YYYYYY##','YYYYY##YYYYYY##','YYYYY##YYYYYY##','YYYYY##YYYYYY# ','YYYYY# YYYYYY  ','YYYYY          '],1,1,{'#':'#8f6c22'});glint(d,k,[[7,2],[13,6],[2,9]]);
 },4],
 ['Rocks & Minerals',2,'watermelon tourmaline slice',(d,k)=>{
   d.s(['      hh      ','    hhgghh    ','   hggggggh   ','  hggwwwwggh  ',' hggwqqqqwggh ',' hgwqqppqqwgh ','hggwqppppqwggh','hggwqpPPpqwggh',' hgwqppppqwgh ',' hggwqqqqwggh ','  hggwwwwggh  ','   hggggggh   ','    hhhhhh    '],1,1);const n=at(k,6);d.path([[3+n*2,4],[1+n*2,7]],n<5?'w':'g');
 },4],
 ['Water Quality',0,'coral reef',(d,k)=>{
   d.s([' q   q         ',' p q p q     q ',' pp  p p  q  o ','  p pp p  o oo ','  ppp pp  ooo  ','   pppp q  o o ','    pp  o  ooo ','    pp  oooo   ','    pp    o    ','  ttttttttttt  ',' TTTTTTTTTTTTT '],1,4);
   const x=14-at(k,16);d.s([' owo o','okowoo',' owo o'],x-1,0);
 },5],
 ['Water Quality',1,'sea urchin',(d,k)=>{
   const a=k<.5;d.s(a?['v      v      v',' v  v  v  v  v ','  v  v v v  v  ','   v uuuuu v   ','vv  uuVuuuu  vv','  vuuVuuuuuuv  ','   uuuuuvuuu   ','vvvuuvuuuuuuvvv','   uuuuuuvuu   ','  vuuuvuuuuuv  ','vv  uuuuuuu  vv','   v uuuuu v   ','  v  v v v  v  ',' v  v  v  v  v ']:['   v   v   v   ','v  v   v   v  v',' v  v  v  v  v ','  v  uuuuu  v  ','   vuuVuuuuv   ','vv uuVuuuuuu vv','  vuuuuuvuuuv  ','   uuvuuuuuu   ','vvvuuuuuuvuuvvv','   uuuvuuuuu   ','  v uuuuuuu v  ','vv  vuuuuuv  vv','   v   v   v   ','  v v  v  v v  '],1,0,{u:'#5a3fa8',v:'#c9a6ff'});
 },2],
 ['Water Quality',1,'Secchi disk',(d,k)=>{
   const y=k<.5?8:9;for(let j=0;j<y+1;j++)d.p(8,j,j%4===3?'r':'t');
   d.s(['    mmmmmmm    ','  mmkkkkwwwwmm ',' mkkkkkkwwwwwwm',' mwwwwwwkkkkkkm','  mmwwwwkkkkmm ','    mmmmmmm    '],0,y);d.p(8,y+2,'Y');
 },1.5],
 ['Water Quality',2,'giant clam',(d,k)=>{
   d.s(k<.5?['   mm  mm  mm   ','  mmmsmmmsmmmm  ',' mmmsmmmsmmmsmm ','mmmsmmmsmmmsmmmm','cbmmcbbmmcbbmmcb','ucbbcuucbbuucbbc','uuuuuuuvuuuuuuuu','bccbuubccbuubccb','wwwbccbwwbccbwww',' wwwbbwwwwbbwww ',' wwswwwswwwswww ','  wswwwswwwsww  ','   ww  ww  ww   ']:['   mm  mm  mm   ','  mmmsmmmsmmmm  ',' mmmsmmmsmmmsmm ','cbmmcbbmmcbbmmcb','ucbbcuucbbuucbbc','uuuuuuuuuuuuuuuu','uuvuuuuvuuuuvuuu','uuuuuuuuuuuuuuuu','bccbuubccbuubccb','wwwbccbwwbccbwww',' wwwbbwwwwbbwww ','  wswwwswwwsww  ','   ww  ww  ww   '],0,1);
 },1.5],
 // ---- Chemistry & Physics ----
 ['Chemistry Lab',0,'bubbling flask',(d,k)=>{
   d.s(['   mmmmm   ','    m m    ','    m m    ','    m m    ','    m m    ','   m   m   ','  m     m  ','  mqqqqqm  ',' mpppppppm ',' mpwppppPm ','mpwpppppPPm','mppppppPPPm','mmmmmmmmmmm'],3,2);
   const n=at(k,6);d.p(8,[13,11,9,6,3,0][n],n>2?'q':'w');d.p([6,7,8,8,8,7][n],[12,10,8,5,2,1][(n+3)%6],(n+3)%6>2?'q':'w');d.p(10,[12,10,11,12,10,11][n],'w');
 },5],
 ['Chemistry Lab',1,'Bunsen burner',(d,k)=>{
   d.s(at(k*4%1,2)?['    b    ','   bb    ','   bCb   ','  bCCb   ','  bCwCb  ','  bCwCb  ','   bCb   ']:['     b   ','    bb   ','   bCb   ','   bCCb  ','  bCwCb  ','  bCwCb  ','   bCb   '],3,0);
   d.s(['  mwm      ','  mwm      ','  mwm      ','  dkd      ','  mwm  OOOO','  mwm OO   ',' sssssO    ','sssssss    '],4,7);
 },7],
 ['Chemistry Lab',1,'titration',(d,k)=>{
   d.s(['s    m m     ','s    m m     ','s    m m     ','sssssm m     ','s    m m     ','s    m m     ','s    ddd     ','s     m      ','s            ','s    mmm     ','s    m m     ','s   m   m    ','s  mCCCCCm   ','ddddddddddddd'],2,1);
   const top=1+at(k,5);d.r(8,top,1,7-top,'c');const n=at(k*4%1,2);d.p(8,9+n,'c');if(k>.8)d.r(6,13,5,1,'p');
 },5],
 ['Chemistry Lab',2,'activation energy diagram',(d,k)=>{
   d.r(1,0,1,15,'m');d.r(1,14,16,1,'m');
   const top=[9,9,9,7,4,2,1,2,4,7,10,11,11,11],low=[0,0,0,8,7,6,5,6,7,8];
   for(let i=3;i<10;i++)if(i%2)d.p(2+i,low[i],'g');
   for(let i=0;i<14;i++){const a=top[i],b=top[i+1]??a;d.r(2+i,Math.min(a,b),1,Math.max(1,Math.abs(a-b)),'p')}
   const n=at(k,14);d.r(1+n,top[n]-2,2,2,'y');
 },5],
 ['Circuit Lab',0,'light bulb',(d,k)=>{
   const on=k<.6;d.s(['    ###    ','  #######  ',' ###www### ',' ##wwwww## ',' ##wo ow## ',' ###o o### ','  ##ooo##  ','   #####   ','    mmm    ','    sss    ','    mmm    ','     d     '],3,2,on?{'#':palette.y}:{'#':palette.d,w:palette.d,o:palette.k});
   if(on)for(const [x,y] of [[8,0],[2,1],[1,0],[14,1],[15,0],[1,6],[0,6],[15,6],[16,6]])d.p(x,y,'y');
 },3],
 ['Circuit Lab',0,'battery and wire loop',(d,k)=>{
   d.s(['      yyy      ','     yywyy     ','sssssywwwysssss','s    yywyy    s','s     yyy     s','s     mmm     s','s             s','s             s','s  dddddooo   s','ssmdwwddowomsss','   dddddooo    '],1,2,k*4%1<.2?{y:palette.Y,w:palette.y}:{});
   const n=at(k,8),p=[[15,10],[15,7],[15,4],[12,4],[4,4],[1,4],[1,7],[1,10]];d.p(...p[n],'c');d.p(...p[(n+4)%8],'c');
 },6],
 ['Circuit Lab',1,'resistor and LED',(d,k)=>{
   d.s(['   tttttttttt    ','  wwrwvwnwYwwt   ','mmttrtvtntYtttmmm','  ttrtvtntYttt   ','   tttttttttt    '],0,0);
   const on=k<.55;d.s(['  aaa  ',' aqaaa ',' aqaaa ',' aaaaa ','aaaaaaa','  m m  ','  m m  ','  m    '],5,7,on?{a:palette.r}:{a:palette.R,q:palette.R});if(on)for(const [x,y] of [[3,7],[2,6],[13,7],[14,6],[2,10],[1,10],[14,10],[15,10]])d.p(x,y,'y');
 },3],
 ['Circuit Lab',2,'NAND gate',(d,k)=>{
   const n=at(k,4),a=n>>1,b=n&1,out=!(a&&b),v=q=>palette[q?'g':'d'];
   d.s(['    cccccc       ','    cDDDDcc      ','    cDDDDDcc     ','AAAAcDDDDDDc     ','    cDDDDDDDc    ','    cDDDDDDDccc  ','    cDDDDDDDc cOO','    cDDDDDDDccc  ','    cDDDDDDDc    ','BBBBcDDDDDDc     ','    cDDDDDcc     ','    cDDDDcc      ','    cccccc       '],0,1,{A:v(a),B:v(b),O:v(out)});
 },1.2],
 ['Forensics',0,'fingerprint',(d,k)=>{
   d.s(['   ttttt   ','  t     t  ',' t ttttt t ','t t     t t','t t ttt t t','t t t t t t','t t t t t t','t t t t t t','t t t t t t','t t t t t  ','  t t t t t','t t t t t t','t   t   t  ','  t   t    '],3,0);
   const y=at(k,16);for(let x=0;x<17;x++)if(y<15&&d.cells[y*GRID[0]+x])d.p(x,y,'c');
 },7],
 ['Forensics',0,'magnifying glass over ridges',(d,k)=>{
   const q=at(k,4);
   for(let y=0;y<9;y++)for(let x=0;x<9;x++){const r=Math.hypot(x-4,y-4);if(r<4.6)d.p(x+1,y+1,r>3.5?'m':(Math.round(Math.hypot(x-4,y-8))+q)%2&&q<9?'t':'#1d4a63')}
   d.r(3,3,2,1,'w');d.p(3,4,'w');for(let i=0;i<6;i++)d.r(9+i,9+i,2,1,i?'O':'s'),i&&d.p(8+i,9+i,'o');
 },4],
 ['Forensics',1,'chromatography strip',(d,k)=>{
   d.s(['TTTTTTTTTTTTT','    wwwww    ','    wwwww    ','m   wwwww   m','m   wwwww   m','m   wwwww   m','m   wwwww   m','m   wwwww   m','m   wwwww   m','m   wwwww   m','m   wwwww   m','mbbbwwwwwbbbm','mbbbbbbbbbbbm','mmmmmmmmmmmmm'],2,1);
   const q=Math.min(1,k*1.4);for(const [f,c] of [[8,'Y'],[6,'o'],[4,'p'],[1.5,'b']])d.r(7,11-f*q,3,1,c);
 },4],
 ['Forensics',2,'blowfly',(d,k)=>{
   d.s(k<.5?['     DDD     ','    rrDrr    ','    rrDrr    ',' d   GGG   d ','  d cGGGG d  ','   dcGGGGd   ','  CC GGG CC  ',' CCCgggggCCC ',' CCChhhhhCCC ','CCC ggggg CCC','CCC hhhhh CCC','CC   ggg   CC','  d   h   d  ',' d         d ']:['     DDD     ','    rrDrr    ','    rrDrr    ','  d  GGG  d  ','   dcGGGGd   ','  ddcGGGGdd  ','  CC GGG CC  ',' CCCgggggCCC ',' CCChhhhhCCC ',' CC ggggg CC ',' CC hhhhh CC ',' C   ggg   C ','  d   h   d  ','  d       d  '],2,0);
 },4],
 ['Hovercraft',0,'hovercraft',(d,k)=>{
   const y=k<.5?0:1;d.s(['   O             ','m  O    wwwww    ','m  O   wwbwbbw   ','mddO  wwbbwbbbw  ','m  O  wwwwwwwww  ',' ooooooooooooooo ','DDDDDDDDDDDDDDDDD','DdDdDdDdDdDdDdDdD',' ddddddddddddddd '],0,3+y,{m:at(k,8)%2?palette.m:palette.d});
   for(let i=0;i<9;i++)d.p((i*2+at(k,4))%17,13+(i%2),'C');
 },6],
 ['Hovercraft',1,'spinning fan',(d,k)=>{
   d.s(['     sssss     ','   ss     ss   ','  s         s  ',' s           s ',' s           s ','s             s','s             s','s             s','s             s','s             s',' s           s ',' s           s ','  s         s  ','   ss     ss   ','    ddddddd    '],1,0);
   const n=at(k*2%1,2);d.s(n?['   CC      ','   CCc     ','    cc   CC','    cc cccC','     ycccc ','    yyy    ',' ccccy     ','Cccc cc    ','CC   cc    ','     cCC   ','      CC   ']:['     CC    ','    CCcc   ','    Ccc    ','CC   c     ','CCcc y   c ',' ccccyyccc ',' c   y ccCC','     c   CC','    ccC    ','   ccCC    ','    CC     '],3,2);d.p(8,7,'y');
 },8],
 ['Hovercraft',1,'nickels',(d,k)=>{
   d.s([' mmmmmmm ','mwwwwwwwm',' mmmmmmm ','ddddddddd','mmmmmmmmm','ddddddddd','mmmmmmmmm','ddddddddd','mmmmmmmmm',' ddddddd '],0,5);
   const f=Math.abs(cos(k*Math.PI));f>.7?d.s(['  mmm  ',' mdddm ','mmdmmmm','mmddmmm','mmmmdmm',' mddmm ','  mmm  '],10,0):f>.3?d.s([' mm ','mssm','mssm','mssm','mssm','mssm',' mm '],11,0):d.r(13,0,1,7,'s');
 },7],
 ['Hovercraft',2,'air cushion cutaway',(d,k)=>{
   d.s(['     s   s     ','     s   s     ','ttttts   sttttt','nnnnn     nnnnn','oo           oo',' oo         oo ','  o         o  ','  o         o  ',' oo         oo ',' o           o ','               ','ddddddddddddddd'],1,2);
   d.r(7+(at(k,2)),1,1,1,'w');d.r(6,2,5,1,'d');const n=at(k,3);
   for(const m of [-1,1])[[1,3],[1,5],[3,7],[4,9],[5,11],[7,12]].forEach(([x,y],i)=>{if(i%3===n){d.p(8+m*x,y,'c');d.p(8+m*x,y+1,'c')}});
 },6],
 ['Thermodynamics',0,'thermometer',(d,k)=>{
   d.s(['  www   ',' wkkkw  ',' wkkkwss',' wkkkw  ',' wkkkws ',' wkkkw  ',' wkkkwss',' wkkkw  ',' wkkkws ',' wkrkw  ','wrrrrrw ','wrqrrrw ','wrrrrrw ',' wrrrw  ','  www   '],5,0);
   const h=2+R((1+sin(k*TAU))*3);d.r(8,10-h,1,h,'r');
 },5],
 ['Thermodynamics',0,'melting ice and flame',(d,k)=>{
   d.s(['  wwwww ',' wwwww# ','CCCCC## ','CwCCC## ','CwCCC## ','CCCCC#  ','CCCCC   ','ccccccc '],0,5,{'#':palette.b});d.p(6,9+at(k*2%1,4),'C');
   d.s(at(k*4%1,2)?['   o   ','   oo  ','  ooo  ','  ooo  ',' ooyoo ',' oyyyo ',' oyyyo ','  yyy  ']:['  o    ','  oo   ','  ooo  ',' oooo  ',' ooyoo ',' oyyyo ',' oyyyo ','  yyy  '],9,5);
 },6],
 ['Thermodynamics',1,'piston engine',(d,k)=>{
   const n=at(k,4),x=[5,4,2,4][n],[a,b]=[[2,0],[0,2],[-2,0],[0,-2]][n];
   d.r(0,2,8,1,'m');d.r(0,2,1,8,'m');d.r(0,9,8,1,'m');d.r(1,3,x,6,x<4?'r':'R');d.r(1+x,3,2,6,'s');
   d.s(['  ooo  ',' o   o ','o     o','o  y  o','o     o',' o   o ','  ooo  '],10,3);d.l(3+x,6,13+a,6+b,'w');d.p(13+a,6+b,'y');
   d.s(at(k*2%1,2)?[' o  o','oy yo','yy yy']:['o  o ','oy oy','yy yy'],1,11);
 },6],
 ['Thermodynamics',2,'Carnot cycle',(d,k)=>{
   d.r(1,0,1,15,'m');d.r(1,14,16,1,'m');
   const loop=[[3,1,'r'],[4,2,'r'],[5,3,'r'],[6,3,'r'],[7,4,'r'],[8,4,'r'],[9,5,'v'],[10,6,'v'],[11,7,'v'],[12,9,'v'],[13,10,'v'],[14,11,'c'],[13,11,'c'],[12,11,'c'],[11,11,'c'],[10,11,'c'],[9,10,'c'],[8,10,'c'],[7,9,'g'],[6,8,'g'],[5,7,'g'],[4,5,'g'],[4,4,'g'],[3,3,'g'],[3,2,'g']];
   d.p(12,8,'v');d.p(4,6,'g');for(const p of loop)d.p(...p);const [x,y]=loop[at(k,16)*25/16|0];d.r(x,y,2,2,'y');
 },6],
 // ---- Engineering ----
 ['Boomilever',0,'boomilever with a bucket',(d,k)=>{
   d.s(['dd               ','ddtttttt         ','dd T  Tttttttt   ','dd  T T   TT tttt','dd   TT  T  T tt ','dd   T TT  tttt  ','dd  TtttTttt     ','ddttttt          ','ddt              '],0,0);
   const s=[0,1,0,-1][at(k,4)];d.r(14,5,1,3,'m');d.s(['CCCCC','btttb','bbbbb',' bbb '],12+(s>0?0:s<0?-1:0),9);d.p(14,8,'m');
 },3],
 ['Boomilever',1,'glue bottle on a joint',(d,k)=>{
   d.s(['         www  ','        wwwww ','        wbbbw ','        wbbbw ','        wbbbw ','        wwwww ','         ooo  ','          o   ','              ','   TT         ','  TTT         ',' TTT          '],0,0);
   d.path([[1,13],[9,8]],'T');d.path([[1,12],[8,8]],'T');d.r(0,13,17,2,'t');const n=at(k,5);if(n<4)d.p(11,8+n,'w');d.r(10-(n>3),12,3+(n>3)*2,1,'w');
 },3],
 ['Boomilever',1,'balsa truss',(d,k)=>{
   const n=at(k,6);d.r(0,2,17,1,'t');d.r(3,10,11,1,'t');
   [[0,3,3,9],[3,9,6,3],[6,3,8,9],[8,9,10,3],[10,3,13,9],[13,9,16,3]].forEach(([a,b,x,y],i)=>d.l(a,b,x,y,i===n?(i%2?'r':'c'):'T'));
   for(const [x,y] of [[0,2],[5,2],[10,2],[15,2],[2,10],[7,10],[12,10]])d.r(x,y,2,1,'o');d.r(8,11,1,2,'m');d.r(7,13,3,2,'d');
 },3],
 ['Boomilever',2,'buckling column',(d,k)=>{
   const n=at(k,5),b=[0,1,2,3,3][n],top=3+(n>1)+(n>3);
   d.r(8,0,1,top-1,'r');d.r(7,top-2,3,1,'r');d.r(4,top,9,1,'s');for(let y=top+1;y<13;y++){if(n===4&&y===8)continue;d.r(7+R(sin((y-top)/(13-top)*Math.PI)*b),y,2,1,y%3?'t':'T')}
   d.r(4,13,9,2,'d');if(n===4)for(const [x,y] of [[13,7],[14,9],[12,5]])d.p(x,y,'y');
 },3],
 ['Electric Vehicle',0,'electric car',(d,k)=>{
   d.s(['     cccccc     ','    ckkckkkc    ','   cckkckkkkc   ','  cckkkckkkkcc  ','cccccccyycccccc ','rccccyyyccccccyy','cccccccyycccccyy','BBBBBByyBBBBBBBB'],0,3);
   for(const x of [2,10]){d.s([' ** ','*mm*','*mm*',' ** '],x,9,{'*':'#6b8299'});d.p(x+1+at(k*2%1,2),10+(at(k*4%1,2)),'w')}
   for(let x=0;x<17;x++)if((x+at(k,16))%8<4)d.p(x,14,'d');
 },8],
 ['Electric Vehicle',1,'AA batteries',(d,k)=>{
   d.s(['  mm        mm  ','oooooo    oooooo','ooowoo    ooowoo','oowwwo DD oowwwo','ooowoo DD ooowoo','DDDDDD DD DDDDDD','DDDDDD    DDDDDD','DDDDDD    DDDDDD','DDDDDD    DDDDDD','DDDDDD    DDDDDD','DDDDDD    DDDDDD','DDwwwD    DDwwwD','DDDDDD    DDDDDD','DDDDDD    DDDDDD'],0,0,{D:'#40566c'});
   d.r(7,3,2,3,null);d.r(1,5,1,9,'d');d.r(11,5,1,9,'d');if(k<.7)d.s(['  y',' yy','yyy',' y ','y  '],7,6);
 },3],
 ['Electric Vehicle',1,'stopwatch and target',(d,k)=>{
   d.s(['      sss      ','       s     s ','     mmmmm  s  ','   mmwwwwwmm   ','  mwwwwdwwwwm  ','  mwwwwwwwwwm  ',' mwwwwwwwwwwwm ',' mwwwwwwwwwwwm ',' mwdwwwkwwwdwm ',' mwwwwwwwwwwwm ',' mwwwwwwwwwwwm ','  mwwwwwwwwwm  ','  mwwwwdwwwwm  ','   mmwwwwwmm   ','     mmmmm     '],1,0);
   const a=at(k,8)/8*TAU;d.l(8,8,8+sin(a)*4,8-cos(a)*4,'r');d.p(8,8,'k');
 },4],
 ['Electric Vehicle',2,'DC motor cutaway',(d,k)=>{
   d.s(['     mmmmm     ','   mm     mm   ','  m         m  ',' mrr       bbm ',' rrr       bbb ','mrrr       bbbm','mrr         bbm','mrr         bbm','mrr         bbm','mrrr       bbbm',' rrr       bbb ',' mrr       bbm ','  m         m  ','   mm     mm   ','    ddddddd    '],1,0);
   d.s(at(k,2)?['  sss  ','   o   ','   o   ','   y   ','  o o  ','so   os',' ss ss ']:[' ss ss ','so   os','  o o  ','   y   ','   o   ','   o   ','  sss  '],5,4);
 },4],
 ['Engineering CAD',0,'wireframe cube',(d,k)=>{
   const a=at(k,8)/8*TAU/4+.2,b=.5,pts=[...Array(8)].map((_,i)=>{const x=(i&1)*2-1,y=(i>>1&1)*2-1,z=(i>>2&1)*2-1,X=x*cos(a)+z*sin(a),Z=-x*sin(a)+z*cos(a);return [8+X*4.9,7+(y*cos(b)-Z*sin(b))*4.6]});
   for(let i=0;i<8;i++)for(const q of [1,2,4])if(!(i&q))d.l(...pts[i],...pts[i|q],pts[i][1]>9||pts[i|q][1]>9?'c':'b');for(const [x,y] of pts)d.p(x,y,'y');
 },5],
 ['Engineering CAD',1,'hex bolt',(d,k)=>{
   d.s(['   wmmmmms  ','  swmmmmmsd ','  swmmmmmsd ','  swmmmmmsd ','  sssssssdd '],2,0);
   for(let y=5;y<15;y++){const o=(y+at(k*2%1,2))%2;d.r(6+(o?0:1),y,o?6:4,1,o?'m':'d');if(o)d.p(7,y,'w')}
 },3],
 ['Engineering CAD',1,'dimensioned bracket',(d,k)=>{
   const [a,b]=k<.5?['y','d']:['d','y'];
   d.s(['    CCCC       ','   CCCCB       ','   bbbbB       ','   bkbbB       ','   bbbbB       ','   bbbbB       ','   bbbbB       ','   bbbbBCCCCCC ','   bbbbCCCCCCB ','   bbbbbbbbbBB ','   bbbbbbkbbBB ','   bbbbbbbbbB  '],1,0);
   d.r(1,2,1,10,a);d.r(0,2,3,1,a);d.r(0,11,3,1,a);d.r(4,14,9,1,b);d.p(4,13,b);d.p(12,13,b);
 },1.5],
 ['Engineering CAD',2,'section view of a flange',(d,k)=>{
   d.s(['   mmm     mmmm  ','  m c m    mom   ',' m     m   mommmm',' mc   cm   mDoDom','m  mmm  m  mmmmmm','m m   m m        ','m m   m m        ','m m   m m        ','m  mmm  m  mmmmmm',' mc   cm   mDoDom',' m     m   mommmm','  m c m    mom   ','   mmm     mmmm  '],0,1);
   for(let x=10;x<17;x++)if((x+at(k,4))%4<2)d.p(x,7,'r');
 },3],
 ['Mission Possible',0,'meshing gears',(d,k)=>{
   const n=at(k*2%1,2);d.s(n?['   o  o   ',' oooooooo ',' oooooooo ','oooonnooo ',' oon  nooo',' oon  noo ','oooonnooo ',' oooooooo ',' oooooooo ','   o  o   ']:['  o   oo  ',' oooooooo ','oooooooooo',' ooonnooo ',' oon  noo ',' oon  noo ',' ooonnooo ','oooooooooo',' oooooooo ','  oo   o  '],0,5);
   d.s(n?['  y y  ',' yyyyy ','yyO Oyy',' y   y ','yyO Oyy',' yyyyy ','  y y  ']:[' y   y ','yyyyyyy',' yO Oy ',' y   y ',' yO Oy ','yyyyyyy',' y   y '],10,0);
 },5],
 ['Mission Possible',0,'falling dominoes',(d,k)=>{
   const n=at(k,7),up=['ww','wd','ww','ww','dd','ww','dw','ww'],lean=['   ww','   wd','  ww ','  dd ',' ww  ',' dw  ','ww   '],flat=['    www','  wdwd ','wwdw   '];
   for(let i=0;i<4;i++){const x=1+i*4;if(n<=i)d.s(up,x,5);else if(n===i+1)d.s(lean,x,6);else d.s(i===3?['     ','wwwdw','dwwwd'].map(r=>r.slice(0,4)):flat,x,10)}
   d.r(0,13,17,2,'T');
 },4],
 ['Mission Possible',1,'baking soda balloon',(d,k)=>{
   const n=at(k,4);
   if(n===0)d.s(['  rr  ',' rrrr ','  rr  '],5,5);else if(n===1)d.s([' rrrr ','rqrrrr','rrrrrr',' rrrr ','  rr  '],5,3);else d.s([' rrrrrr ','rrqrrrrr','rqrrrrrr','rrrrrrrr','rrrrrrrr',' rrrrrr ','  rrrr  ','   rr   '],4,0);
   d.s(['  mm  ',' mmmm ','m    m','mwwwwm','mttttm','mttttm','mmmmmm'],5,8);d.p(6+n,12,'w');d.p(9-n+(n>2),13,'w');if(n)d.p(7+n%2,10,'w');
 },3],
 ['Mission Possible',1,'lever launching a ball',(d,k)=>{
   const n=at(k,8);d.s(['  o  ',' ooo ',' ooo ','ooooo'],6,11);
   if(n<3){d.l(1,8,15,12,'t');d.l(1,9,15,13,'t');d.s(['ddd','dsd','ddd'],1,n*2);d.s([' w ','www',' w '],13,8)}
   else{d.l(1,12,15,8,'t');d.l(1,13,15,9,'t');d.s(['ddd','dsd','ddd'],1,9);d.s([' w ','www',' w '],13,[4,1,0,2,5][n-3])}
 },5],
 ['Mission Possible',2,'infrared beam',(d,k)=>{
   const block=k>.6;d.s(['uvvv          DDD','uvvVV        cDDD','uvvVV        cDDD','uvvv          DDD',' m m          m m',' m m          m m',' m m          m m','GGGGGGGGGGGGGGGGG','GGGGGGGGGGGGGGGGG'],0,6);
   for(let x=5;x<13;x++)if((x-at(k,8)+8)%3<2&&!(block&&x>8))d.r(x,7,1,2,'r');d.r(8,block?5:[0,1,1,2][at(k*1.6%1,4)]-1,3,block?6:3,'y');d.p(15,4,block?'g':'R');d.p(15,5,'D');
 },5],
 ['Ping Pong Parachute',0,'ball on a parachute',(d,k)=>{
   d.s(['     pwwwp     ','   ppwwwwwpp   ','  pppwwwwwppp  ',' ppppwwwwwpppp ',' ppppwwwwwpppp ',' p  ww   ww  p ',' s   s   s   s ','  s  s   s  s  ','   s  s s  s   ','    s s s s    '],1,0);
   const x=[6,7,8,7][at(k,4)];d.s([' oo ','owoo','oooo',' oo '],x,10);
 },3],
 ['Ping Pong Parachute',1,'bottle rocket',(d,k)=>{
   d.s(['     r     ','    rrr    ','   rrrrr   ','   CwCCC   ','   CwCCC   ','   bbbbb   ','   bbbbb   ','  oCwCCCo  ',' ooCwCCCoo ',' ooCCCCCoo ',' o  CCC  o '],3,0);
   const n=at(k*2%1,2);d.s(n?['  w w  ','w w  w ',' w  w w','  w  w ']:['  www  ',' w w w ','w  w  w',' w   w '],5,11);
 },5],
 ['Ping Pong Parachute',2,'launcher and pressure gauge',(d,k)=>{
   d.s(['   sssss     ','  swwkwws    ',' swkwwwkws   ','swwwwwwwwws  ','swkwwwwwrws y','swwwwwwwwws y','swwwwwwwwwsYYY','swkwwkwwrwsyyy','swwwwwwwwwsYYY',' swwwwwwws yyy','  swwwwws YYY','   sssss  yyy','     Y    YYY','     ddddddd '],1,0);
   const n=at(k,5),[x,y]=[[-2,2],[-3,0],[-1,-3],[2,-2],[3,0]][n];d.l(6,7,6+x,7+y,'r');d.p(6,7,'k');
   if(n===4)for(const [a,b] of [[13,2],[12,0],[15,1]])d.p(a,b,'w');
 },3],
 ['Wright Stuff',0,'rubber-powered plane',(d,k)=>{
   d.s(['      CCC       ','      www       ','      wwws      ','      wwws      ',' pp   wwws      ',' pPp  wwws      ',' pPp  wwws      ','ttttttttttttttty',' pPp  wwws      ',' pPp  wwws      ',' pp   wwws      ','      wwws      ','      wwws      ','      www       ','      CCC       '],0,0);
   const n=[5,3,1,3][at(k*4%1,4)];d.r(16,7-n,1,n*2+1,'O');d.p(16,7,'y');d.r(4,8,2,1,'r');d.r(10,8,4,1,'r');
 },6],
 ['Wright Stuff',1,'propeller',(d,k)=>{
   const n=at(k,4);
   if(n===0)d.s(['  tttt           ',' ttttttt    TTT  ','tttttttrrrTTTTTTT','TTTTTTTrqrttttttt','  TTT  rrrttttttt','          ttttt  '],0,4);
   else if(n===2)d.s([' tTT  ','ttTTT ','ttTTT ','ttTTT ','ttTTT ',' tTT  ',' rrr  ',' rqr  ',' rrr  ',' Ttt  ','TTttt ','TTttt ','TTttt ','TTttt ',' Ttt  '],6,0);
   else{const a=['tt           ','tttt         ','ttttt        ',' ttttt       ','  ttttt      ','   TTTrrr    ','     TrqrT   ','      rrrttt ','       Tttttt','        ttttt','         tttt','          TTt'];d.s(n===1?a:a.map(r=>[...r].reverse().join('')),2,1)}
 },6],
 ['Wright Stuff',2,'airfoil in the wind',(d,k)=>{
   d.s(['  wwwwww        ',' wtttttwwww     ','wtttttttttwwww  ',' tttttttttttttww','   tttt     tttt'],0,6);
   for(let x=0;x<17;x++){const s=(x-at(k,8)+16);if(s%8<5){d.p(x,x<2?5:x<9?4:x<13?5:6,'c');d.p(x,12,'b')}if((s+3)%8<5)d.p(x,14,'b')}
   d.s(['  g  ',' ggg ','g g g','  g  '],3,0);d.r(5,4,1,2,'g');
 },6],
 ['Wright Stuff',2,'wound rubber motor',(d,k)=>{
   d.r(0,2,17,1,'t');d.r(0,3,1,4,'t');d.r(16,3,1,4,'t');d.s(['mm','mm'],0,7);d.s(['mm','mm'],15,7);
   for(let x=2;x<15;x++){const p=(x+at(k,4))%4;d.p(x,[6,7,8,9][p],'o');d.p(x,[9,8,7,6][p],'r');if(p===1)d.p(x,8,'o');if(p===2)d.p(x,7,'o')}
   const n=at(k,4);d.s([[' ccc ','c   c','    c'],['ccc  ','c   c','c    '],['c   c','c    ',' ccc '],['    c','c   c','  ccc']][n],6,12);
 },6],
 // ---- Inquiry ----
 ['Codebusters',0,'padlock with a changing code',(d,k)=>{
   const open=k>.72;d.s(open?['   mmmm   ','  ms  sm  ','  ms  ss  ','  ms      ','  ms      ']:['          ','   mmmm   ','  ms  sm  ','  ms  sm  ','  ms  sm  '],3,0);
   d.s(['wwwwwwwwwwwww','yyyyyyyyyyyyy','ykkkykkkykkky','ykkkykkkykkky','ykkkykkkykkky','ykkkykkkykkky','ykkkykkkykkky','yyyyyyyyyyyyy','YYYYYYYYYYYYY'],2,5);
   const n=at(k,14);[0,1,2].forEach(i=>{const set=k>.24*(i+1);d.t(set?'KEY'[i]:'QXZJWVBM'[(n+i*3)%8],3+i*4,7,set?'g':'r')});
 },6],
 ['Codebusters',0,'message decoding itself',(d,k)=>{
   d.s(['TTTTTTTTTTTTTTTTT',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ',' ttttttttttttttt ','TTTTTTTTTTTTTTTTT'],0,0);
   const n=at(k,6);['V','L','Q'].forEach((c,i)=>{d.t(c,3+i*4,2,'n');if(i<n)d.t('SIN'[i],3+i*4,8,'h');else d.r(3+i*4,12,3,1,'T')});
 },2],
 ['Codebusters',1,'telegraph key tapping SOS',(d,k)=>{
   const code='1010100111011101110010101000000',on=code[Math.floor(k*code.length)]==='1',y=on?1:0;
   d.s(['  Y  Y          ','  Y  Y          ',' mY  Y     mm   ','nnnnnnnnnnnnnnnn','NNNNNNNNNNNNNNNN'],0,10);d.r(1,9,14,1,'y');if(on)d.r(8,9,7,1,null),d.r(8,10,7,1,'y');d.s([' kkk ','ddddd','  d  '],11,6+y);d.r(12,6+y,3,1,'s');
   if(on){d.s(['  ccc  ',' c   c ','   c   '],1,3)}for(const [x,w] of [[0,1],[2,1],[4,1],[6,2],[9,2],[12,1],[14,1],[16,1]])d.r(x,0,w,1,'w');
 },8],
 ['Codebusters',1,'cipher wheel',(d,k)=>{
   d.s(['     YYYYY     ','   YYyyyyyYY   ','  YyynyyynyyY  ',' YyyyyyyyyyyyY ',' YynyyOOOyynyY ','YyyyyOtttOyyyyY','YyyyOtttttOyyyY','YynyOttkttOynyY','YyyyOtttttOyyyY','YyyyyOtttOyyyyY',' YynyyOOOyynyY ',' YyyyyyyyyyyyY ','  YyynyyynyyY  ','   YYyyyyyYY   ','     YYYYY     '],1,0,{n:palette.N});
   const n=at(k,8),[x,y]=[[0,-2],[1.4,-1.4],[2,0],[1.4,1.4],[0,2],[-1.4,1.4],[-2,0],[-1.4,-1.4]][n];d.p(8+x,7+y,'r');d.p(8+x*1.9,7+y*1.9,'r');d.p(8+x*3,7+y*3,'R');
 },2],
 ['Codebusters',2,'checkerboard cipher square',(d,k)=>{
   const [pr,pc]=[[0,2],[1,3],[2,4],[3,0],[4,1],[1,0]][at(k,6)];
   for(let r=0;r<5;r++){d.r(0,3+r*2.4,2,2,r===pr?'y':'D');d.r(4+r*2.6,0,2,2,r===pc?'y':'D');for(let c=0;c<5;c++){d.r(4+c*2.6,3+r*2.4,2,2,r===pr&&c===pc?'g':r===pr||c===pc?'s':(r+c)%2?'B':'b')}}
 },1.5],
 ['Experimental Design',0,'clipboard checklist',(d,k)=>{
   d.s(['    mmmm    ','nnnnmddmnnnn','nwwwwwwwwwwn','nwwwwwwwwwwn','nwmmwwsssswn','nwmmwwwwwwwn','nwwwwwwwwwwn','nwmmwwssswwn','nwmmwwwwwwwn','nwwwwwwwwwwn','nwmmwwsssswn','nwmmwwwwwwwn','nwwwwwwwwwwn','nnnnnnnnnnnn'],2,0);
   for(let i=0;i<3;i++)if(at(k,5)>i)d.s(['  G','GG '],4,4+i*3);
 },2],
 ['Experimental Design',0,'scatter plot with a trend line',(d,k)=>{
   d.r(1,0,1,15,'m');d.r(1,14,16,1,'m');const n=at(k,9);if(n>6)d.l(3,12,15,2,'y');[[3,10],[5,11],[7,7],[9,9],[11,5],[13,2]].forEach(([x,y],i)=>{if(i<n)d.r(x,y,2,2,'p')});
 },3],
 ['Experimental Design',1,'ruler and goggles',(d,k)=>{
   d.s([' ooooooo ooooooo ','doCCCCCoooCCCCCod','doCCCCCo oCCCCCod',' oCCCCCo oCCCCCo ',' ooCCCoo ooCCCoo ','  ooooo   ooooo  '],0,1);
   const n=at(k,4);for(const x of [2,10])if(n<3){d.p(x+n+1,2,'w');d.p(x+n,3,'w')}
   d.r(0,9,17,5,'y');d.r(0,13,17,1,'Y');for(let x=1;x<17;x+=2)d.r(x,9,1,x%4===1?3:1,'n');
 },3],
 ['Experimental Design',2,'normal curve',(d,k)=>{
   const h=[0,1,1,2,4,7,10,12,12,12,10,7,4,2,1,1,0],n=at(k,4);
   h.forEach((v,x)=>{const z=Math.abs(x-8);if(n>=1&&z<=2||n>=2&&z<=5||n>=3)d.r(x,14-v,1,v,z<=2?'b':z<=5?'B':'D');const w=h[x+1]??v,a=Math.max(1,Math.abs(v-w));d.r(x,13-Math.max(v,x<8?w:v),1,x<8?a:Math.max(1,(h[x-1]??v)-v),'y')});
   d.r(0,14,17,1,'m');for(let y=2;y<14;y+=2)d.p(8,y,'r');
 },1.5],
];
