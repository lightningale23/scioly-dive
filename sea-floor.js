// The ocean floor, at the deepest a dive can go: seven Krillions, 700 points, 7,000 m. It is drawn as a cut
// through the seabed, as deep-sea drilling finds it that far down: red clay (too deep for shells, which dissolve)
// with manganese nodules on top and shark teeth buried in it, over pillow basalt, with black smokers, tube worms,
// a sea cucumber, a brittle star and glass sponges. Seven golden krill circle over it, one for each Krillion.
// Nothing is named on screen, since a name could give away an answer.
import {drawKrill} from './scene-art.js';

export const FLOOR=7000;
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const cell=w=>w<=540?2:w<=900?3:4;
// Rows kept above the clay for whatever stands on it.
const HEAD=30;
// How many cells the clay rises above its level at column c: flat in the middle, where the answer lands, and
// banked up toward both walls.
function rise(c,cols){
 const side=Math.max(0,Math.abs(c/cols-.5)*2-.45)/.55;
 return Math.round(side*side*7+side*(1.5*Math.sin(c*.21)+Math.sin(c*.083+2)));
}
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const CLAY=[rgb('#6a4540'),rgb('#38262e')],ROCK=[rgb('#22313f'),rgb('#101a26')];
const smokers=[[.065,13],[.8,11],[.885,19]];
const smokerAt=(at,cols)=>Math.round(at*cols);

// The still part, one pixel per cell, painted once for each screen size.
function paint(cols,rows){
 const canvas=document.createElement('canvas');canvas.width=cols;canvas.height=rows;
 const g=canvas.getContext('2d'),image=g.createImageData(cols,rows);
 const dot=(x,y,color)=>{if(x>=0&&x<cols&&y>=0&&y<rows)image.data.set([...(typeof color==='string'?rgb(color):color),255],(y*cols+x)*4)};
 const top=c=>HEAD-rise(c,cols);
 for(let c=0;c<cols;c++){
   const clay=15+Math.round(2*Math.sin(c*.05)+1.5*Math.sin(c*.13+1));
   for(let y=top(c);y<rows;y++){
     const d=y-top(c);
     let color;
     if(d<clay){
       color=mix(...CLAY,d/clay);
       if(!d)color=rgb('#b07a66');else if(d===1)color=rgb('#875a50');
       // Thin layers settled at different times, and grains.
       else if((d+Math.round(Math.sin(c*.06)))%5===0)color=mix(color,rgb('#9a6a5a'),.3);
       else if(hash(c*31+y*17)>.93)color=mix(color,rgb('#c89a80'),.35);
     }else{
       // Pillow basalt: lava that froze into rounded lobes, each with a dark glassy rim.
       const v=y+Math.round(2.5*Math.sin(c*.045)+1.2*Math.sin(c*.11+2)),row=Math.floor(v/8),x=c+(row%2)*7+Math.round(hash(row)*5),col=Math.floor(x/14),jitter=hash(row*13+col*7)-.5;
       const dx=(x-col*14-7-jitter*3)/(7.2+jitter*1.4),dy=(v-row*8-4-jitter)/(4.4+jitter*.8),far=Math.hypot(dx,dy);
       color=far>.93?rgb('#070d15'):mix(ROCK[0],ROCK[1],clamp(far*.5+dy*.3+.2));
       if(far>.6&&far<.8&&dx+dy*1.3<-.75)color=rgb('#3d5262');
     }
     // Darker with depth into the rock.
     dot(c,y,mix(color,[5,9,16],Math.min(.75,Math.max(0,d-clay)/130)));
   }
 }
 // Buried shark teeth, far from land the biggest things in the clay.
 for(let i=0;i<Math.ceil(cols/45);i++){
   const x=Math.round((i+.2+hash(i+5)*.6)*45),y=top(x)+6+Math.floor(hash(i+9)*5);
   ['#8c8a86','#d8d2c4','#d8d2c4'].forEach((color,j)=>{for(let k=j;k<5-j;k++)dot(x+k,y+j,color)});
 }
 // Manganese nodules, scattered like potatoes.
 for(let i=0;i<cols/6;i++){
   const x=Math.round(hash(i+40)*cols),big=hash(i+80)>.6?1:0,y=top(x);
   for(let k=0;k<2+big;k++){dot(x+k,y-1-big,'#4b4550');dot(x+k,y-1,k?'#1d1a22':'#332e38');dot(x+k,y,'#15121a')}
 }
 // Black smokers: crooked chimneys of sulfide over a glowing crack.
 for(const [at,tall] of smokers){
   const x=smokerAt(at,cols),base=top(x);
   for(let j=-2;j<tall;j++){
     const half=Math.round(1+(1-j/tall)*2.6+(hash(j+tall)>.7?.6:0)),lean=Math.round(Math.sin(j*.5+tall)*.7);
     for(let k=-half;k<=half;k++)dot(x+k+lean,base-j,k===-half?'#77768a':k===half?'#17161f':hash(j*7.3+k*3.1+at*90)>.93?'#c48a3a':'#34323e');
   }
   for(let j=1;j<rows-base;j++){
     const wide=j<9?1:0,lean=Math.round(Math.sin(j*.4+tall)*1.4+Math.sin(j*.13)*2),fade=Math.max(0,.85-j/70);
     if(fade<=0)break;
     for(let k=0;k<=wide;k++){const i=((base+j)*cols+x+k+lean)*4;dot(x+k+lean,base+j,mix([...image.data.slice(i,i+3)],rgb(k?'#ff7a3c':'#ffb04d'),fade))}
   }
 }
 g.putImageData(image,0,0);
 return canvas;
}
const clamp=v=>Math.min(1,Math.max(0,v));

// The clay's screen row at x, when its level is at y.
export const floorAt=(x,y,w)=>y-rise(Math.floor(x/cell(w)),Math.ceil(w/cell(w)))*cell(w);

let kept=null;
// y: the screen row of 7,000 m.
export function drawFloor(g,w,h,y,t){
 const u=cell(w);
 if(y>h+HEAD*u)return;
 const cols=Math.ceil(w/u),rows=HEAD+Math.ceil(h*.6/u)+2,key=cols+'x'+rows;
 if(kept?.key!==key)kept={key,canvas:paint(cols,rows)};
 const px=(x,v,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(v),a,b)};
 const at=c=>y-rise(c,cols)*u;
 g.save();
 g.imageSmoothingEnabled=false;
 g.drawImage(kept.canvas,0,Math.round(y)-HEAD*u,cols*u,rows*u);
 // Smoke billows from each chimney, black with minerals.
 for(const [n,[place,tall]] of smokers.entries()){
   const c=smokerAt(place,cols),mouth=at(c)-tall*u;
   g.fillStyle='#ff9a4d';g.globalAlpha=.6+.3*Math.sin(t*3+n);g.fillRect((c-1)*u,Math.round(mouth),u*3,u);
   for(let i=0;i<16;i++){
     const phase=(t*.16+i/16+n*.3)%1,size=u*(2+Math.floor(phase*6));
     g.globalAlpha=.7*(1-phase);
     px(c*u+Math.sin(phase*7+i*1.3+t*.4)*phase*u*7-size/2,mouth-phase*u*46-size/2,size,size,i%3?'#343947':'#535a6b');
   }
   g.globalAlpha=1;
   // Tube worms at its foot: white tubes whose red plumes sway, and duck in now and then.
   for(let i=0;i<7;i++){
     const x=c+[-7,-6,-5,5,6,7,8][i],high=4+Math.floor(hash(i+n*10)*5),hide=Math.sin(t*.5+i*2.3+n)>.93,lean=Math.round(Math.sin(t*.9+i)*.6);
     px(x*u,at(x)-high*u,u,high*u,i%2?'#e9e2d4':'#c9c0b4');
     if(!hide){px((x+lean)*u,at(x)-(high+2)*u,u,u*2,'#e8414f');px((x+lean-(i%2?1:-1))*u,at(x)-(high+2)*u,u,u,'#ff7a80')}
   }
 }
 // Glass sponges on stalks.
 for(const place of [.225,.7]){
   const c=Math.round(place*cols),foot=at(c);
   px(c*u,foot-7*u,u,7*u,'#9fb9c4');
   ['  w w  ',' wbwbw ',' bwbwb ',' wbwbw ','  bwb  '].forEach((line,j)=>[...line].forEach((k,i)=>{if(k!==' ')px((c-3+i)*u,foot-(12-j)*u,u,u,k==='w'?'#e4f3f6':'#86a7b5')}));
 }
 // A sea cucumber plods across the clay on tube feet, and a brittle star waves its arms.
 const crawl=.3+.035*Math.sin(t*.05),cx=Math.round(crawl*cols),ahead=Math.cos(t*.05)>=0?1:-1,hump=Math.sin(t*1.6)>0?1:0;
 px((cx-4)*u,at(cx)-3*u,9*u,2*u,'#b65f92');px((cx-3+hump)*u,at(cx)-4*u,5*u,u,'#d98ab6');
 for(let i=0;i<4;i++)px((cx-3+i*2+(i+hump)%2)*u,at(cx)-u,u,u,'#e7b1cf');
 px((cx+(ahead>0?5:-5))*u,at(cx)-2*u,u,u,'#f3cfe1');
 const star=Math.round(.62*cols),foot=at(star);
 for(const side of [-1,1])for(let i=1;i<7;i++)px((star+side*i)*u,foot-u*(1+Math.max(0,Math.round(Math.sin(t*1.2+i*.8+side)*1.2*(i/6)))),u,u,i%2?'#f2a65a':'#d97b3c');
 px((star-1)*u,foot-2*u,3*u,2*u,'#ffc987');
 g.restore();
 drawKrill(g,w*.5,y-h*.17,t*.8,7,w*(w<=540?.36:.24),u,['#ffd75e','#fff3c4']);
}

// Silt thrown up where something lands: it billows out to both sides, hangs, and settles. age in seconds.
export function drawSilt(g,x,y,age,w){
 if(age<0||age>3.2)return;
 const u=cell(w),out=1-Math.exp(-age*2.2);
 g.save();
 for(let i=0;i<70;i++){
   const side=i%2?1:-1,far=(.15+hash(i))*Math.min(460,w*.5)*out,up=hash(i+50)*u*13*out*(1-age/4.2);
   g.globalAlpha=.65*(1-age/3.2);g.fillStyle=i%3?'#a87866':'#d0a58c';
   const size=u*(1+Math.floor(hash(i+90)*3));
   g.fillRect(Math.round(x+side*far),Math.round(y-up-size),size,size);
 }
 g.restore();
}
