// The results chart: one continuous curve of everyone's scores for that Daily, with the player marked on it.
// `spread` counts divers by score in points ({"275": 3}), as the server's `spread` sends it.
export const MAX_POINTS=700;
const STEP=5;

export function tally(scores){
  const spread={};
  for(const points of scores)if(Number.isFinite(points)&&points>=0&&points<=MAX_POINTS)spread[points]=(spread[points]??0)+1;
  return spread;
}
// How many divers there are, and the share of them (0–100) this score beat.
export function standing(spread,points){
  let count=0,below=0;
  for(const [score,n] of Object.entries(spread)){count+=n;if(Number(score)<points)below+=n}
  return {count,percentile:count?Math.round(100*below/count):0};
}
// A Gaussian kernel density of the scores, scaled so the peak is 1. The kernel narrows as more divers
// finish, so a handful of scores makes a gentle swell and a crowd shows its real shape.
export function density(spread){
  const rows=Object.entries(spread).map(([score,n])=>[Number(score),n]);
  const count=rows.reduce((sum,[,n])=>sum+n,0);
  if(!count)return ()=>0;
  const mean=rows.reduce((sum,[score,n])=>sum+score*n,0)/count;
  const deviation=Math.sqrt(rows.reduce((sum,[score,n])=>sum+n*(score-mean)**2,0)/count);
  const width=count<4?65:Math.min(75,Math.max(28,1.06*deviation*count**-.2));
  const at=x=>rows.reduce((sum,[score,n])=>sum+n*Math.exp(-(((x-score)/width)**2)/2),0);
  let peak=0;
  for(let x=0;x<=MAX_POINTS;x+=STEP)peak=Math.max(peak,at(x));
  return x=>at(x)/peak;
}
// The chart's HTML; without `points` it marks no player (the /dev page). The SVG stretches to fit, so the marker and labels are HTML on top of it.
export function curveMarkup(spread,points){
  const marked=points!=null,split=marked?points:MAX_POINTS;
  const height=density(spread),y=x=>(100-height(x)*94).toFixed(2);
  const line=(from,to)=>{
    const spots=[];
    for(let x=from;x<to;x+=STEP)spots.push(x+' '+y(x));
    return [...spots,to+' '+y(to)].join('L');
  };
  const area=(from,to)=>from<to?`M${from} 100L${line(from,to)}L${to} 100Z`:'';
  const place=x=>(x/MAX_POINTS*100).toFixed(2)+'%';
  const ticks=Array.from({length:8},(_,i)=>i*100);
  return `<div class="curvePlot" aria-hidden="true"><svg viewBox="0 0 ${MAX_POINTS} 100" preserveAspectRatio="none">
      <defs><linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4de3ff" stop-opacity=".62"/><stop offset="1" stop-color="#4de3ff" stop-opacity=".06"/></linearGradient></defs>
      <path class="curveBelow" d="${area(0,split)}"/><path class="curveAbove" d="${area(split,MAX_POINTS)}"/><path class="curveLine" d="M${line(0,MAX_POINTS)}"/></svg>
      ${marked?`<b class="curveYou" style="left:${place(points)};height:${(height(points)*94).toFixed(2)}%"></b>`:''}</div>
    <div class="curveAxis" aria-hidden="true">${ticks.map(tick=>`<i style="left:${place(tick)}"></i>`+(marked&&Math.abs(tick-points)<50?'':`<span style="left:${place(tick)}">${tick}</span>`)).join('')}${marked?`<strong style="left:${place(points)}">YOU</strong>`:''}</div>`;
}
