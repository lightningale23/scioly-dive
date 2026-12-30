import {inject} from '@vercel/analytics';
import {selection} from './selection.js';
import {events,packs} from './client-catalog.js';
import {dailyOnly,modeAllowed,judgeUrl,partyOpen} from './features.js';
import {dailyDay,dailyStart,playDay} from './daily-clock.js';
import {drawOcean} from './ocean-layout.js';
import {drawSkyObjects,drawKrill} from './scene-art.js';
import {FLOOR,floorAt,drawFloor,drawSilt} from './sea-floor.js';
import {drawBoatTelescope,drawBuoy,drawKelp,drawCrystal,drawMolecules,drawSonar,drawSplash,splashWave,drawBubble,drawUnderLight,drawStreaks,drawVents} from './scene-fx.js';
import {tally,standing,curveMarkup} from './score-curve.js';
import {mountParty} from './party.js';
import {playSound,stepOf,wakeSound} from './sounds.js';
import {fxOn,setFx,burst,bubbles,floatText,flash,rain,shake,startAmbient,setWaterline} from './fx.js';

// Initialize Vercel Web Analytics
inject();

const app=document.querySelector('#app');
const dialog=document.querySelector('#panel');
dialog.remove();
const siteRoot=new URL('./',import.meta.url);
const sitePath=path=>new URL(path.slice(1),siteRoot).pathname;
const requestedRoute=('/'+location.pathname.slice(siteRoot.pathname.length)).replace(/\/$/,'')||'/';
// Buffer Party (party.js) needs the game server, so the static build leaves it out. /party was its preview's address.
const partyShown=partyOpen&&!document.documentElement.hasAttribute('data-static-game');
const partyRoute=partyShown&&['/buffer-party','/party'].includes(requestedRoute);
// Old Unlimited, Archive and Packs links open the Daily Dive while those modes are paused.
// The unlisted /dev page (dev-tools.js) is the real game with troubleshooting tools: it keeps its own
// saves, so the Daily can be replayed there without touching this browser's real results or streak.
const devMode=requestedRoute==='/dev';
const dev={frozen:null,skipCountdown:false,errors:[]};
if(devMode){
 addEventListener('error',e=>dev.errors.push(new Date().toISOString().slice(11,19)+' '+(e.message||'error')+(e.filename?' @ '+e.filename.split('/').pop()+':'+e.lineno:'')));
 addEventListener('unhandledrejection',e=>dev.errors.push(new Date().toISOString().slice(11,19)+' rejection: '+(e.reason?.message||String(e.reason))));
}
const route=partyRoute?'/buffer-party':dailyOnly||devMode?'/':requestedRoute;
const endless=route==='/unlimited/classic';
const day=dailyDay();
// Saves forwarded from the old addresses: GitHub Pages (pages-redirect/index.html) and scioly-dive.vercel.app
// (the script at the top of index.html). Only taken from those referrers, and only into a browser with nothing saved here yet, so a crafted link can't overwrite a save.
if(location.hash.startsWith('#carry=')){
 try{
  const fresh=!Object.keys(localStorage).some(key=>key.startsWith('scioly-'));
  if(fresh&&['https://lightningale23.github.io/','https://scioly-dive.vercel.app/'].some(site=>document.referrer.startsWith(site)))for(const [key,value] of Object.entries(JSON.parse(decodeURIComponent(location.hash.slice(7)))))if(key.startsWith('scioly-')&&typeof value==='string')localStorage.setItem(key,value);
 }catch{}
 history.replaceState(null,'',location.pathname+location.search);
}
// Settings are shared; everything else on /dev is saved under scioly-dev-.
const storeKey=key=>(devMode&&key!=='settings'?'scioly-dev-':'scioly-')+key;
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(storeKey(key)))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(storeKey(key),JSON.stringify(value))}catch{}};
if(devMode)dev.skipCountdown=read('options',{}).skipCountdown===true;
// A Daily in progress is saved after every step, with the current round's clock, so reloading the page
// resumes the same dive (and the same deadline) instead of starting a fresh one. Cleared when it finishes.
const progressKey=d=>storeKey('progress-'+d);
try{for(const key of Object.keys(localStorage))for(const kind of ['progress-','replay-'])if(key.startsWith(storeKey(kind))&&key!==storeKey(kind+day))localStorage.removeItem(key)}catch{}
function saveProgress(timing){
 if(mode!=='Daily')return;
 const stored=answers.map(({bank,...entry})=>document.documentElement.hasAttribute('data-static-game')?entry:{...entry,bank});
 save('progress-'+seed,{dive,score,round,receipts,answers:stored,...timing});
}
const preferences=read('settings',{scan:true,color:'#4de3ff'});
// Sound is on by default since 2026-12-30. Every visit used to save the old default (off), so a saved "off"
// from before then says nothing about what the player wants: it is turned on once, and later choices are kept.
if(!preferences.soundOn){preferences.sound=true;preferences.soundOn=true}
let seed, firstEvent, dive, receipts, profile, timer, round=0, score=0, answers=[], session=[], mode='', state='home', deadline=0;
const chip=(url,label)=>'<a class="chip" href="'+sitePath(url)+'">'+label+'</a>';
const button=(label,action,cls='small')=>'<button class="'+cls+'" data-action="'+action+'">'+label+'</button>';
const help='Each dive visits seven Division C events, with one prompt written from each event\u2019s 2027 rules. Find one accepted answer per event in 25 seconds. Retry missed guesses while the clock runs, and submit a suggested spelling again to confirm it. Answers earn 10, 30, 60, 85, or 100 points by rarity, and each point sinks you 10 meters. The answers an event specialist knows sink deepest. Skip anytime and review the full answer list after each event.';
// Dates shown to players are the dates a Daily is played on (playDay), not its day number.
const diveDate=d=>new Date(playDay(d)*86400000).toLocaleDateString(undefined,{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'});
// Daily dives roll over at midnight Pacific time. Every [data-countdown] element ticks down to the next one.
const untilNext=()=>{const ms=dailyStart(day+1)-Date.now();if(ms<=0)return '00:00:00';const t=Math.floor(ms/1000);return [t/3600,t/60%60,t%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')};
setInterval(()=>{for(const el of document.querySelectorAll('[data-countdown]'))el.textContent=untilNext()},1000);
const shownDate=iso=>/^\d{4}-\d\d-\d\d$/.test(iso)?new Date(playDay(Date.parse(iso+'T00:00:00Z')/86400000)*86400000).toISOString().slice(0,10):iso;
const countdown=()=>'<p class="nextDive">NEXT DIVE IN <b data-countdown>'+untilNext()+'</b></p>';
const escapeText=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

const tierNames={10:'Plankton',15:'Too Clever',30:'Schooler',60:'Rare',85:'Deep Cut',100:'One in a Krillion'};
// The page ships prompts only; each row names a JSON file with its scored answers, fetched once
// when a dive starts (or when old results are reviewed). Rows that already carry a bank are used as is.
const decodeBank=rows=>rows.map(([canonical,aliases,points,fact])=>({canonical,aliases,points,...(fact&&{fact})}));
function loadBank(item){
 if(!item||item.bank)return Promise.resolve(item?.bank);
 if(!item.file)return Promise.resolve();
 return item.loading??=fetch(new URL(item.file,import.meta.url)).then(response=>{
   if(!response.ok)throw new Error('Answer list unavailable');
   return response.json();
 }).then(rows=>item.bank=decodeBank(rows)).catch(error=>{item.loading=undefined;throw error});
}
async function api(body){
 // /dev judges other days' Dailies in the browser, since the server only takes today's.
 if(document.documentElement.hasAttribute('data-static-game')||devMode&&body?.action==='validate'&&body.seed!==day){
   const [{guestApi}]=await Promise.all([import('./guest-api.js'),loadBank(session?.[round])]);
   return guestApi(body,session?.[round]);
 }
 const response=await fetch('/api/dive',body?{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
   signal:AbortSignal.timeout(18000)
 }:{signal:AbortSignal.timeout(6000)});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error);
 return result;
}

const packScenes=['🌿','🪐','⚡','💧','💎'];
const partyHooks=()=>({app,draw,read,save,sound,escapeText,tierNames,tierColors,eventEmoji,chip,link:new URL('buffer-party',siteRoot).href});
function home(){
 state='home';
 document.body.classList.toggle('surface',route==='/'||endless);
 if(route==='/archive'){
   app.innerHTML='<section class="center archive"><div class="sigil" role="img" aria-label="Dive history">⟲</div><h1>THE DIVE ARCHIVE</h1><a class="action archiveAction" href="'+sitePath('/unlimited/classic')+'">OPEN UNLIMITED ∞</a><p>Practice across seven events in the ocean or revisit a past dive here on this device.</p><details><summary>Browse past dives</summary><ul>'+[1,2,3,4,5,6,7].map(i=>'<li>'+button(new Date(playDay(day-i)*86400000).toISOString().slice(0,10),'archive-'+i).replace('<button ', '<button aria-label="Start '+new Date(playDay(day-i)*86400000).toISOString().slice(0,10)+' dive" ')+'</li>').join('')+'</ul></details></section>';
 }else if(route==='/packs'){
   app.innerHTML='<div class="packs"><div class="packHeader"><h1 class="wordmark">SCIOKRILLION</h1><p class="eyebrow">THEMED PACKS · BEYOND THE DAILY DIVE</p></div><div class="cards">'+packs.map(([title,desc,icon,color],i)=>'<button class="card" data-action="pack-'+i+'" style="--accent:'+color+'">'+(i===0?'<span class="packBanner">OPEN PRACTICE <small>Start here with the field notebook</small></span>':'')+'<span class="art art-'+i+'" role="img" aria-label="'+title+' illustration">'+packScenes[i]+'</span><span class="cardText"><strong>'+title+'</strong><small>'+desc+'</small><em>START PRACTICE →</em></span></button>').join('')+'</div><section class="packLinks"><div><h2>Past dives</h2><p>Take another dive and review your answers.</p></div>'+chip('/archive','ARCHIVE ⟲')+'<div><h2>Unlimited practice</h2><p>Start another seven-event dive.</p></div>'+chip('/unlimited/classic','UNLIMITED ∞')+'</section><div class="packReturn">'+chip('/','← TODAY’S DIVE')+'</div></div>';
 }else if(partyRoute){
   mountParty(partyHooks());
 }else{
   const completed=!endless&&!devMode&&read('daily-'+day,null);
   app.innerHTML='<section class="hero"><h1 class="wordmark">SCIOKRILLION</h1><h2>'+(endless?'THE ENDLESS DIVE':'THE DAILY DIVE')+'</h2>'+(endless?'':'<p class="diveDate">'+escapeText(diveDate(day).toUpperCase())+'</p>')+'<p>7 events · 25 seconds each · rarer answers sink deeper</p></section><section class="launch"><div class="disclosure">'+(endless?button('OPEN THE DIVE LOG ∞','log','logToggle'):'<details class="inlineHelp"><summary>HOW TO PLAY</summary><div class="helpCard"><p>'+help+'</p><ol class="helpSteps"><li>Read the event prompt.</li><li>Type one answer or skip the round.</li><li>Review examples and continue your descent.</li></ol></div></details>')+'<span class="depthLabel">0m · SURFACE ZONE</span></div><div class="launchNote">'+oceanFacts[0]+'</div>'+(!endless&&partyShown?'<a class="partyLink" href="'+sitePath('/buffer-party')+'"><span aria-hidden="true">🧪</span> BUFFER PARTY <small class="beta">BETA</small> <small class="with"><span>PLAY </span>WITH FRIENDS</small></a>':'')+button(completed?'VIEW TODAY’S RESULTS':'<span class="hop">▼</span> BEGIN DESCENT <span class="hop">▼</span>',completed?'today-results':'start','action start')+(completed?countdown():'')+'<div class="foot"><span>'+(endless?'ENDLESS PRACTICE':'2027 RULES · DIVISION C · GRADES 9\u201312')+'</span>'+(dailyOnly?'':'<ul class="links" aria-label="Practice modes"><li>'+chip('/archive','ARCHIVE ⟲')+'</li>'+(endless?'<li>'+chip('/','TODAY’S DIVE')+'</li>':'<li>'+chip('/packs','THEMED PACKS')+'</li><li>'+chip('/unlimited/classic','UNLIMITED ∞')+'</li>')+'</ul>')+'</div></section>';
   // The note under the waterline cycles through ocean facts.
   const note=app.querySelector('.launchNote');let fact=0;
   clearInterval(factTimer);
   factTimer=setInterval(()=>{
     if(!note.isConnected){clearInterval(factTimer);return}
     note.classList.add('swap');
     setTimeout(()=>{fact=(fact+1)%oceanFacts.length;note.textContent=oceanFacts[fact];note.classList.remove('swap')},280);
   },4800);
 }
 draw();
}
let factTimer;
const oceanFacts=['Sperm whales hunt giant squid in deep water below the surface zone.','Krill glow: rows of light organs let them flash blue-green in the dark.','Sunlight fades out by about 200 m. Below 1,000 m lies the midnight zone.','Water pressure climbs about one atmosphere for every 10 m you sink.','Red light is absorbed first, so red deep-sea animals look black down there.','Challenger Deep, in the Mariana Trench, is nearly 11,000 m down.','An anglerfish’s lure is a fin spine tipped with glowing bacteria.','Octopuses have three hearts and blue, copper-based blood.'];

function begin(diveSeed,kind,first,resume){
 if(!modeAllowed(kind))return;
 clearInterval(timer);
 state='play'; mode=kind; score=0; round=0; answers=[]; receipts=[];
 seed=diveSeed; firstEvent=first; dive=crypto.randomUUID();
 session=Array.from({length:7},(_,i)=>{
   const [eventIndex,index]=selection(events,seed,i,first,kind);
   const [event,questions]=events[eventIndex];
   const item=questions[index];
   return typeof item==='string'?{event,prompt:item}:{event,...item};
 });
 // Start fetching all seven answer lists now, so judging an answer never waits on the network.
 // The server judges a normal Daily and sends each list with its verdict, so only the other cases need them.
 if(devMode||document.documentElement.hasAttribute('data-static-game'))for(const item of session)loadBank(item).catch(()=>{});
 document.body.classList.remove('surface');
 if(resume){
   ({dive,score,receipts}=resume);
   answers=resume.answers;
   motion.drift=Math.max(0,resume.round)*DRIFT;
   // Reloaded mid-round: the same prompt comes back with the clock it already had.
   if(resume.deadline&&resume.round===answers.length){round=resume.round;play(resume);return}
   // Reloaded between rounds: wait on a Descend button, as after a reveal.
   round=answers.length-1;state='reveal';
   app.innerHTML=`<section class="diveScreen" style="--rarity:${tierColors[30]}">${diveHud()}<div class="revealStage"><div class="revealCard" role="status"><p class="event">DIVE RESUMED</p><h1 class="resumeTitle">Event ${round+1} of 7 done</h1><p class="catchDistance">${score.toLocaleString()} m down</p></div></div>
     <div class="descendDock">${button(round===6?'SURFACE FOR RESULTS ↑':'DESCEND ▼','next','descend')}</div></section>`;
   app.querySelector('[data-action=next]').focus();
   draw();
   return;
 }
 play();
}
// Today's unfinished Daily, if any, in a form begin() can pick up.
function savedProgress(){
 if(endless||!modeAllowed('Daily')||!devMode&&read('daily-'+day,null))return null;
 const progress=read('progress-'+day,null);
 if(!progress||typeof progress.dive!=='string'||!Array.isArray(progress.answers)||!Array.isArray(progress.receipts))return null;
 if(!progress.deadline&&!progress.answers.length)return null;
 return progress;
}
// One line of color for each tier on the reveal card and the results key.
const tierLines={10:'The whole ocean thought of this one.',15:'A sideways answer that still counts.',30:'Swimming with the crowd.',60:'Few divers make it down this far.',85:'Barely any light reaches here.',100:'The answer hidden at the very bottom.'};
// Event types from the rules manual's Event Type Descriptions, shown as badges like the rules' symbols.
const eventTypes={'Anatomy & Physiology':'Core Knowledge',Astronomy:'Core Knowledge',Boomilever:'Build',Botany:'Core Knowledge','Chemistry Lab':'Lab','Circuit Lab':'Lab',Codebusters:'Core Knowledge','Designer Genes':'Core Knowledge','Disease Detectives':'Core Knowledge','Dynamic Planet':'Core Knowledge','Electric Vehicle':'Build','Engineering CAD':'Lab','Experimental Design':'Lab',Forensics:'Lab',Hovercraft:'Build','Mission Possible':'Build','Ping Pong Parachute':'Build','Protein Modeling':'Hybrid','Remote Sensing':'Core Knowledge','Rocks & Minerals':'Core Knowledge',Thermodynamics:'Hybrid','Water Quality':'Hybrid','Wright Stuff':'Build'};
const typeBadge=(event,short)=>{const type=eventTypes[event];if(!type)return '';const key=type.split(' ')[0].toLowerCase();return '<span class="typeBadge" data-type="'+key+'" title="'+type+' event">'+(short?key:type)+'</span>'};
// THE BEARING on the results screen: the lowest score of each band, its name and line, and the
// tournament-style award that goes with it. Set from real scores: about half of dives reach Rare.
const bearings=[
 [0,'Plankton','Still in the sunlit shallows.',['ribbon','Participation ribbon','🎗️']],
 [100,'Schooler','Cruising with the school.',['ribbon','Honorable mention','🎗️']],
 [175,'Rare','Into the twilight zone.',['bronze','Bronze medal','🥉']],
 [250,'Deep Cut','Down in the midnight zone.',['silver','Silver medal','🥈']],
 [350,'One in a Krillion','Scraping the abyssal floor.',['gold','Gold medal','🥇']],
];
const bearingFor=points=>bearings.filter(([lowest])=>points>=lowest).pop();
const medalFor=points=>bearingFor(points)[3];
// One emoji per event for the confetti when a round's answer lands and on the results medal.
const eventEmoji={'Anatomy & Physiology':'🫀',Astronomy:'🔭',Boomilever:'🏗️',Botany:'🌿','Chemistry Lab':'🧪','Circuit Lab':'💡',Codebusters:'🔐','Designer Genes':'🧬','Disease Detectives':'🦠','Dynamic Planet':'🌋','Electric Vehicle':'🔋','Engineering CAD':'📐','Experimental Design':'📊',Forensics:'🔍',Hovercraft:'💨','Mission Possible':'⚙️','Ping Pong Parachute':'🪂','Protein Modeling':'⛓️','Remote Sensing':'🛰️','Rocks & Minerals':'💎',Thermodynamics:'🌡️','Water Quality':'💧','Wright Stuff':'✈️'};
const tierColors={0:'#9aaac1',10:'#a8c3df',15:'#ffca77',30:'#57e3ee',60:'#ff709f',85:'#c1a2ff',100:'#ffe588'};

function diveHud(){
 const marks=session.map((_,i)=>{
   const color=i<answers.length?tierColors[answers[i].points/10]:null;
   return `<i class="${i===round?'current':''}" ${color?'style="background:'+color+'"':''}></i>`;
 }).join('');
 return `<div class="diveHud">
   <div class="gauge"><small>DEPTH</small><b>${score.toLocaleString()} m</b></div>
   <div class="roundTrack"><div aria-hidden="true">${marks}</div>EVENT ${round+1} OF 7</div>
   <div class="gauge"><small>SCORE</small><b>${score/10}</b></div>
 </div>`;
}

function play(resumed){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const readyAt=resumed?.readyAt??Date.now()+(reduced||dev.skipCountdown?0:3000);
 const arrival=Math.max(0,readyAt-Date.now());
 // Phones only open the keyboard when an input is focused during the tap itself, so on touch screens the
 // answer box takes focus right away (this runs inside the Begin or Descend tap) but the dock stays
 // invisible (.waiting) until the clock starts, with only the countdown line showing in its place.
 // Typing is blocked until then. Elsewhere the dock is simply hidden during the countdown.
 const touch=!matchMedia('(pointer:fine)').matches,early=Boolean(arrival&&touch);
 state=arrival?'descending':'play';
 deadline=resumed?.deadline??readyAt+25000;
 saveProgress({readyAt,deadline});
 const {event,prompt}=session[round];
 const [question,wordRule]=prompt.split('\n');
 app.innerHTML=`<section class="diveScreen playing">${diveHud()}
   <div class="promptStage"><article class="promptCard"><p class="event">EVENT ${round+1} OF 7 · ${event} ${typeBadge(event)}</p><h1>${question}</h1>
   ${wordRule?`<p class="wordRule">${wordRule}</p>`:''}<small>▼ rarer answers sink deeper ▼</small></article></div>
   <span class="srOnly timeWarning" aria-live="polite"></span>
   <div class="arrivalNotice" role="status" ${arrival&&!touch?'':'hidden'}></div>
   <form class="answerDock${early?' waiting':''}" ${arrival&&!touch?'hidden':''}><span class="dockCountdown" role="status"></span><output class="guessFeedback" aria-live="polite"></output><span id="clock" role="timer" aria-label="Seconds remaining">25</span>
     <div class="inputMeter"><input class="answer" maxlength="100" required aria-label="Your answer" placeholder="Type one answer…" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="go"><div id="fill"></div></div>
     <button class="diveSubmit" type="submit" ${early?'disabled':''}>DIVE</button><button class="dockSkip" type="button" data-action="skip">Skip</button>
   </form></section>`;
 app.querySelector('form').onsubmit=e=>{e.preventDefault(); const answer=e.currentTarget.querySelector('input').value.trim(); if(answer)submit(answer)};
 const clock=document.querySelector('#clock'),fill=document.querySelector('#fill');
 const screen=app.querySelector('.diveScreen'),notice=early?app.querySelector('.dockCountdown'):app.querySelector('.arrivalNotice');
 function tick(){
   const now=Date.now();
   if(state==='descending'){
     if(now<readyAt){
       const seconds=Math.ceil((readyAt-now)/1000);
       if(notice.dataset.seconds!==String(seconds)){notice.dataset.seconds=seconds;sound('count');notice.innerHTML='Descending · the clock starts in <b>'+seconds+'</b>'}
       return;
     }
     state='play';app.querySelector('form').hidden=false;
     sound('go');
     if(early){notice.textContent='';app.querySelector('form').classList.remove('waiting');app.querySelector('.diveSubmit').disabled=false}
     else{notice.hidden=true;app.querySelector('input').focus()}
     draw();
   }
   // The clock stands still while a new answer is being checked (submit() pushes the deadline back after).
   if(state==='checking'&&screen.classList.contains('clockPaused'))return;
   if(dev.frozen!=null)deadline=now+dev.frozen;
   const left=Math.max(0,deadline-now);
   if(left<=5000 && !screen.classList.contains('urgent')){
     screen.classList.add('urgent');
     screen.querySelector('.timeWarning').textContent='Five seconds left';
   }
   const seconds=String(Math.ceil(left/1000));
   if(clock.textContent!==seconds){
     clock.textContent=seconds;
     if(left&&left<=5000&&state==='play')sound('urgent',{left:Number(seconds)});
   }
   clock.style.setProperty('--remaining',left/250+'%');
   fill.style.width=left/250+'%';
   if(!left && state!=='skipping')submit('');
 }
 timer=setInterval(tick,75);
 if(touch||!arrival)app.querySelector('input').focus({preventScroll:true});
 // The first round plunges from the boat and later rounds swim down; both run the 3 s arrival and
 // are painted from motion's clock by the ambient loop at full frame rate (see draw()).
 if(arrival&&!resumed){
   const start=performance.now();
   // The sub hits the water 0.6 s in (p=.2 in draw()).
   if(round===0){motion.diveAt=start;sound('splash',{delay:.6})}
   else{motion.drift+=DRIFT;motion.transitAt=start;sound('swim')}
   motion.fastUntil=start+arrival+200;
   // Bubbles stream off the prompt card while it sinks into place.
   const card=app.querySelector('.promptCard'),thisDive=dive,thisRound=round;
   const trail=setInterval(()=>{
     if(state!=='descending'||dive!==thisDive||round!==thisRound||!card.isConnected){clearInterval(trail);return}
     const box=card.getBoundingClientRect();
     bubbles(box.left+Math.random()*box.width,box.top+4,2,4);
   },140);
 }
 const input=app.querySelector('input');
 input.addEventListener('beforeinput',e=>{if(state==='descending')e.preventDefault()});
 input.addEventListener('input',()=>{
   const box=input.getBoundingClientRect();
   bubbles(box.left+Math.min(box.width-12,14+input.value.length*9),box.top+box.height/2,2,3);
 });
 draw();
 tick();
}
async function submit(answer){
 if(state!=='play' && !(state==='checking' && !answer))return;
 if(Date.now()>=deadline)answer='';
 const question=session[round], activeDive=dive, activeRound=round;
 const form=app.querySelector('form'),input=form.querySelector('input'),feedback=form.querySelector('output');
 state=answer?'checking':'skipping';
 if(!answer)clearInterval(timer);
 // While an answer is checked (the AI judge can take a few seconds) the clock pauses and the answer box
 // stays locked, so the wait never costs time and nothing can be typed meanwhile. Only an answer's first
 // check this round pauses: sending the same answer again keeps the clock running, so spamming Enter
 // on a rejected answer can't stall the round.
 const key=answer.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
 const tried=question.tried??=new Set(), repeat=tried.has(key), paused=Boolean(answer)&&!repeat;
 if(answer)tried.add(key);
 const pausedAt=Date.now(),screen=app.querySelector('.diveScreen');
 if(paused)screen.classList.add('clockPaused');
 if(answer)sound('ping');
 input.readOnly=true;
 form.querySelector('[type=submit]').disabled=true;
 feedback.className='guessFeedback';
 feedback.textContent=!answer?'':repeat?'Checking again… · clock running':'Checking… · clock paused';
 let verdict;
 try{
   verdict=await api({action:'validate',seed,round,mode,first:firstEvent,dive,answer,prompt:question.prompt});
 }catch{
   verdict={status:answer?'unverified':'skipped',points:0,examples:[]};
 }
 if(dive!==activeDive || round!==activeRound || state!==(answer?'checking':'skipping'))return;
 if(paused){
   screen.classList.remove('clockPaused');
   if(dev.frozen==null){deadline+=Date.now()-pausedAt;saveProgress({readyAt:pausedAt,deadline})}
 }
 if(verdict.status==='catalog_changed'){
   clearInterval(timer);
   state='outdated';
   form.innerHTML='<p role="status">The questions have been updated. Reload to start this dive with the current set.</p><button class="diveSubmit" type="button">Reload dive</button>';
   form.querySelector('button').onclick=()=>location.reload();
   return;
 }
 if(answer && verdict.status!=='valid'){
   state='play';
   if(Date.now()>=deadline){submit('');return;}
   input.readOnly=false;
   form.querySelector('[type=submit]').disabled=false;
   sound(verdict.suggestion?'hint':'no');
   if(verdict.suggestion){
     feedback.innerHTML='<s>'+escapeText(answer)+'</s> → <strong>'+escapeText(verdict.suggestion)+'</strong><small>submit again to confirm · or edit</small>';
     input.value=verdict.suggestion;
   }else{
     feedback.textContent=verdict.status==='unverified'?'Could not verify that answer. Try another.':'No echo on the sonar. Try another answer.';
     (question.misses??=new Set()).add(answer);
     feedback.classList.add('miss');
     input.select();
   }
   input.focus();
   return;
 }
 clearInterval(timer);
 state='reveal';
 const meters=verdict.points*10;
 score+=meters;
 receipts.push(verdict.receipt);
 answers.push({bank:question.bank??verdict.bank,event:question.event,prompt:question.prompt,answer,points:meters,label:verdict.canonical||answer||undefined,judged:verdict.judged||undefined,status:verdict.status});
 saveProgress({});
 sound(meters?'plip':!answer&&Date.now()>=deadline?'timeup':'skip');
 const outcome=meters?tierNames[verdict.points]:verdict.status==='unverified'?'Could not verify':answer?'Not accepted':Date.now()>=deadline?'Time’s up':'Round skipped';
 const examples=verdict.examples.map(escapeText).join(' · ');
 // The sink takes longer the farther it goes (about 2 s for 100 m, 4.2 s for 1,000 m), so the event
 // objects passing by can be seen. --land and --fade time the sinking answer and the card to it.
 const DROP=260, SINK=1800+meters*2.4, HOLD=400;
 app.innerHTML=`<section class="diveScreen${score>=FLOOR?' onFloor':''}" style="--rarity:${tierColors[verdict.points]};--land:${(DROP+SINK)/1000}s;--fade:${(DROP+SINK+HOLD-250)/1000}s">${diveHud()}
   ${meters?`<div class="sinkingGuess" aria-hidden="true">${escapeText(answer)}</div>`:''}
   <div class="revealStage"><div class="revealCard" role="status">
     <div class="catchMark" aria-hidden="true"><span>${({10:'✧',15:'✶',30:'🐟',60:'🪸',85:'🐙',100:'🦐'})[verdict.points]||'◇'}</span><i></i><i></i><i></i></div>
     <p class="event">${question.event} ${typeBadge(question.event)}</p><h1>${outcome}</h1>
     ${answer?`<p class="catchAnswer">“${escapeText(answer)}”</p>`:''}
     ${meters&&verdict.judged?'<p class="aiNote">AI-checked</p>':''}
     <p class="catchDistance">+${verdict.points} PTS <span>·</span> sink ${meters.toLocaleString()} m</p>
     ${meters?`<p class="catchLine">${score>=FLOOR?'Touchdown! Seven Krillions, and there is no deeper to go.':tierLines[verdict.points]}</p>`:''}
     ${verdict.fact?`<p class="catchFact"><b>Fun fact</b>${escapeText(verdict.fact)}</p>`:''}
     ${examples?`<details class="catchExamples"><summary>Example answers</summary>${examples}</details>`:''}
     ${question.misses?.size?`<details class="missedGuess"><summary>Suggest a missing answer</summary><p>Open a GitHub draft to review and send.</p>${[...question.misses].map(guess=>{
       const query=new URLSearchParams({title:'Missing answer: '+guess,body:'Event: '+question.event+'\nPrompt: '+question.prompt+'\nAnswer to review: '+guess});
       return '<a class="chip" target="_blank" rel="noopener noreferrer" href="https://github.com/lightningale23/scioly-dive/issues/new?'+escapeText(query.toString())+'">'+escapeText(guess)+' ↗</a>';
     }).join(' ')}</details>`:''}
   </div></div>
   <div class="descendDock">${button(round===6?'SURFACE FOR RESULTS ↑':'DESCEND ▼','next','descend')}</div></section>`;
 app.querySelector('[data-action=next]').focus();
 // The answer drops onto the depth marker (see .sinkingGuess), then the sea scrolls past it. Each tier's
 // line is drawn at its depth below the starting point, so the line that comes to rest under the
 // answer is the tier it earned. Lines stay up briefly after the descent, until the answer fades.
 const began=performance.now(), previous=score-meters, completedRound=round;
 const guess=app.querySelector('.sinkingGuess'), canvas=document.querySelector('#scene');
 // Each tier line passed on the way down plays the next step of the scale; the landing plays the last.
 let passed=0;
 const lines=[100,300,600,850,1000].filter(line=>line<meters);
 const calm=()=>{motion.sinkSpeed=0;canvas.style.transform=''};
 function descendFrame(now){
   if(state!=='reveal'||dive!==activeDive||round!==completedRound){calm();return}
   const elapsed=now-began, progress=clamp01((elapsed-DROP)/SINK);
   const [eased,speed]=plummet(progress);
   const depth=Math.round(previous+meters*eased);
   app.querySelector('.gauge b').textContent=depth.toLocaleString()+' m';
   const crossed=lines.filter(line=>meters*eased>=line).length;
   if(crossed>passed){passed=crossed;if(progress<1)sound('line',{step:stepOf(lines[crossed-1]/10)})}
   flutter(guess,elapsed,progress,speed,meters);
   // Turbulence: the sea judders around the answer at full speed, and once more as it lands.
   motion.sinkSpeed=progress<1?speed:0;
   const landed=elapsed-DROP-SINK;
   const jolt=!fxOn()?0:progress<1?speed*speed*(1.5+meters/220):landed<300?(1.5+meters/300)*(1-landed/300):0;
   canvas.style.transform=jolt?`translate(${(Math.sin(now*.083)*jolt).toFixed(1)}px,${(Math.cos(now*.071)*jolt).toFixed(1)}px) scale(1.02)`:'';
   const showLines=elapsed<DROP+SINK+HOLD;
   draw(depth,showLines?previous:null);
   if(showLines)requestAnimationFrame(descendFrame);
   else calm();
 }
 if(meters&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   motion.fastUntil=performance.now()+DROP+SINK+HOLD;
   app.querySelector('.gauge').classList.add('rolling');
   requestAnimationFrame(descendFrame);
 }
 else{
   draw();
   // Without the sink (reduced motion), the whole climb plays at once.
   if(meters)sound('catch',{points:verdict.points,delay:.12});
 }
 // The catch lands: confetti in the tier's colors, more and wilder the rarer it is.
 const pts=verdict.points;
 setTimeout(()=>{
   if(state!=='reveal'||dive!==activeDive||round!==completedRound)return;
   app.querySelector('.gauge')?.classList.remove('rolling');
   if(meters&&!stillScene.matches)sound('land',{points:verdict.points});
   if(score>=FLOOR&&fxOn()){motion.siltAt=performance.now();motion.fastUntil=motion.siltAt+3200}
   const mark=app.querySelector('.catchMark')?.getBoundingClientRect();
   if(!mark)return;
   const x=mark.left+mark.width/2,y=mark.top+mark.height/2,color=tierColors[pts]||tierColors[0];
   if(!meters){bubbles(x,y,8,24);return}
   burst(x,y,{colors:[color,'#ffffff',color],count:{10:10,15:12,30:16,60:26,85:40,100:70}[pts],power:pts>=85?1.4:1,emoji:[eventEmoji[question.event]||'🧪',...({60:['⚗️'],85:['🔬'],100:['⚛️','🦐']}[pts]||[])]});
   floatText('+'+pts,x,y-20,color);
   if(pts>=85)shake(pts===100?3:1);
   if(pts===100){flash('#ffe588');rain(['⚛️','🦐','🏅'],24)}
 },meters?DROP+SINK:150);
}
function renderCatch(rounds){
 const list=app.querySelector('#catches');
 for(const [index,roundResult] of rounds.entries()){
   const {prompt,event,answer,label,status,points,judged}=roundResult;
   const item=document.createElement('details');
   item.name='catch-round';
   const scored=points/10;
   // Older saved results kept no text for AI-accepted answers (listed answers always have a label).
   const shown=answer||label||(status==='valid'?'AI-checked answer':status==='unverified'?'Unverified':'Skipped');
   item.innerHTML=`<summary style="--ink:${tierColors[scored]||tierColors[0]}"><span>${index+1}</span><span><small>${escapeText(event)} · ${escapeText(prompt)}</small><b>${escapeText(shown)}${judged?'<i class="aiTag"> · AI-checked</i>':''}</b></span><strong>${scored} pts</strong></summary>`;
   list.append(item);
   item.addEventListener('toggle',async()=>{
     if(!item.open||item.querySelector('.catchPanel'))return;
     const panel=document.createElement('div');panel.className='catchPanel';item.append(panel);
     const catalog=events.find(([name])=>name===event)?.[1];
     const row=catalog?.find(entry=>entry.prompt===prompt);
     let bank=roundResult.bank;
     if(!bank){panel.textContent='Loading answers…';bank=await loadBank(row).catch(()=>undefined)}
     if(!bank){panel.textContent='The answer list for this saved version is unavailable.';return}
     const rows=[...bank];
     if(status==='valid'&&answer&&!label&&!rows.some(row=>row.canonical===answer)){
       rows.push({canonical:answer,aliases:[],points:scored});
     }
     const order=new Intl.Collator('en',{numeric:true});
     rows.sort((a,b)=>b.points-a.points||order.compare(a.canonical,b.canonical));
     const tiers=[...new Set(rows.map(row=>row.points))].sort((a,b)=>b-a);
     const krill=rows.find(row=>row.points===100);
     panel.innerHTML=`${krill?`<p class="catchFact"><b>One in a Krillion: ${escapeText(krill.canonical)}</b>${krill.fact?escapeText(krill.fact):''}</p>`:''}<div class="catchTabs" role="group" aria-label="Filter by rarity"><button type="button" data-tier="all" aria-pressed="true">All ${rows.length}</button>${tiers.map(n=>`<button type="button" data-tier="${n}" aria-pressed="false" style="--ink:${tierColors[n]}">${tierNames[n]} ${rows.filter(row=>row.points===n).length}</button>`).join('')}</div>
       <input type="search" aria-label="Search answers for prompt ${index+1}" placeholder="Search all answers…">
       <ul class="catchList" tabindex="0" aria-label="Accepted answers"></ul><small role="status"></small>`;
     const input=panel.querySelector('input'),results=panel.querySelector('ul'),count=panel.lastElementChild;
     let tier='all';
     const fold=text=>text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim();
     let matches=[],shown=0;
     function appendPage(){
       const page=matches.slice(shown,shown+100);
       results.insertAdjacentHTML('beforeend',page.map(row=>`<li style="--ink:${tierColors[row.points]}"><span>${escapeText(row.canonical)}${row.canonical===(label||answer)?'<em>Your catch</em>':''}</span><b>+${row.points}</b></li>`).join(''));
       shown+=page.length;
       count.textContent=matches.length?shown+' of '+matches.length+' matches'+(shown<matches.length?' · Scroll for more':''):'No matching answers';
     }
     function filter(){
       const find=fold(input.value);
       matches=rows.filter(row=>(tier==='all'||row.points===Number(tier))&&[row.canonical,...row.aliases].some(name=>fold(name).includes(find)));
       shown=0;results.replaceChildren();results.scrollTop=0;appendPage();
     }
     results.onscroll=()=>{if(shown<matches.length&&results.scrollTop+results.clientHeight>=results.scrollHeight-24)appendPage()};
     panel.querySelector('.catchTabs').onclick=e=>{
       const button=e.target.closest('button');if(!button)return;
       tier=button.dataset.tier;
       for(const tab of panel.querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab===button));
       filter();
     };
     input.oninput=filter;filter();
   });
 }
}

// A tiny form at the bottom of today's Daily results: a reset code from the owner (checked by the
// server's reset-code action) removes today's finished game, here (result and dive log) and on the
// server (score curve and synced dives), and starts the Daily again. The replay then counts as usual,
// so each player still has one score in today's curve.
const resetForm=result=>result.mode==='Daily'&&!devMode&&result.date&&Date.parse(result.date+'T00:00:00Z')/86400000===day
 ?'<form class="resetCode"><input name="code" aria-label="Reset code" placeholder="reset code" maxlength="64" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="submit" class="small">↺</button><span role="status"></span></form>':'';
function wireReset(result){
 const form=app.querySelector('.resetCode');
 if(!form)return;
 form.onsubmit=async event=>{
   event.preventDefault();
   const status=form.querySelector('[role=status]'),submit=form.querySelector('button');
   const code=form.code.value.trim();
   if(!code)return;
   submit.disabled=true;status.textContent='…';
   try{
     const today=entry=>entry.mode==='Daily'&&entry.date===result.date;
     // Games saved before 2026-12-26's update have no dive ID; the oldest one is the one that was counted.
     const counted=result.dive?result:read('log',[]).filter(today).at(-1)??result;
     const reply=await api({action:'reset-code',code,dive:counted.dive,score:counted.score});
     if(reply.day!==day){status.textContent='A new Daily has started. Reload the page.';submit.disabled=false;return}
     try{localStorage.removeItem(storeKey('daily-'+day));localStorage.removeItem(progressKey(day))}catch{}
     save('log',read('log',[]).filter(entry=>!today(entry)));
     begin(day,'Daily');
   }catch(error){status.textContent=error.message||'That code doesn’t work.';submit.disabled=false}
 };
}
// Draws the score curve: everyone's scores for that Daily, or, when those can't be had (offline, a server
// without durable storage, other modes), this device's recent dives. `sent` is this dive's own score on its
// way to the server, whose reply already counts it.
async function showCurve(result,sent){
 const plot=app.querySelector('.scoreCurve'),caption=app.querySelector('#percentile'),points=result.score/10;
 let crowd=null;
 if(result.mode==='Daily'&&result.date){
   crowd=await sent?.catch(()=>null);
   if(!crowd?.spread)crowd=await api({action:'spread',day:Date.parse(result.date+'T00:00:00Z')/86400000}).catch(()=>result);
 }
 if(!plot.isConnected)return;
 const everyone=crowd?.global&&crowd.spread&&standing(crowd.spread,points).count>0;
 const spread=everyone?crowd.spread:tally(read('log',[]).map(entry=>entry.score/10));
 const {count,percentile}=standing(spread,points);
 plot.innerHTML=curveMarkup(spread,points);
 plot.setAttribute('aria-label',`Curve of ${everyone?'everyone’s scores for this Daily':'your recent scores on this device'}, from 0 to 700 points. This dive scored ${points}.`);
 caption.textContent=!everyone?'Your recent dives on this device':count>1?`Deeper than ${percentile}% of today’s ${count.toLocaleString()} divers`:'First diver of the day! The curve fills in as others finish.';
}
function results(result,sent){
 const dailyLabel=result.mode==='Daily'&&result.date?'Daily · '+diveDate(Date.parse(result.date+'T00:00:00Z')/86400000):result.mode;
 state='results'; score=result.score; document.body.classList.remove('surface');
 const points=result.score/10;
 const marks=result.answers.map((entry,i)=>{
   const pts=entry.points/10;
   return `<div class="logCast" title="${escapeText(entry.event)} · ${pts} points" style="--drop:${pts}%;--ink:${tierColors[pts]||tierColors[0]};--n:${i}"><i></i><small>${i+1}</small><span class="srOnly">Prompt ${i+1}: ${pts} points</span></div>`;
 }).join('');
 app.innerHTML=`<section class="diveResults report"><div class="reportHead"><b>SCIOKRILLION</b><span>${escapeText(dailyLabel)} · DIVE COMPLETE</span></div>
   <div class="scoreLine"><h1>${points} <small>−${result.score.toLocaleString()} m</small></h1><div class="medal" data-medal="${medalFor(points)[0]}" role="img" aria-label="${medalFor(points)[1]}"><i aria-hidden="true"></i><span>${medalFor(points)[1].toUpperCase()}</span></div></div>
   <p>${result.answers.filter(a=>a.points).length} of 7 scored${result.streak?' · '+result.streak+'-day streak':''}</p>
   <div class="scoreCurve" role="img" aria-label="Score curve loading"><div class="curvePlot"></div><div class="curveAxis"></div></div>
   <p id="percentile" role="status">Counting today’s divers…</p>
   <h2>DIVE LOG <small>DEEPER = RARER</small></h2><div class="logChart"><div class="chartTicks" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>${marks}</div>
   <h2>THE BEARING</h2><ul class="bearings">${bearings.map(([lowest,name,line,[metal,award]],i)=>`<li class="${bearingFor(points)===bearings[i]?'earned':''}"><small>${bearings[i+1]?lowest+'–'+(bearings[i+1][0]-1):lowest+'+'}</small><span>${name}. <i>${line}</i></span><em class="bandMedal" data-medal="${metal}">${award}</em></li>`).join('')}</ul>
   <div class="row reportActions">${button('COPY RESULT','copy','diveSubmit')}${button('SHARE…','share')}</div>
   <p id="shareStatus" role="status"></p>${result.mode==='Daily'?countdown():''}
   <section class="catchBook"><h2>THE CATCH <small>Tap a prompt for every answer</small></h2><div id="catches"></div></section>
   <div class="row reportActions">${dailyOnly?'':chip('/unlimited/classic','KEEP DIVING →')+chip('/archive','ARCHIVE ⟲')}${chip('/','DAILY DIVE')}</div>${resetForm(result)}</section>
   <div class="ascentGauge" aria-hidden="true"></div>`;
 renderCatch(result.answers);
 wireReset(result);
 showCurve(result,sent);
 // The sub climbs back up behind the report and breaks the surface near the boat (see draw()).
 startAscent(result.score);
 setTimeout(()=>{if(state==='results'&&app.querySelector('.medal'))sound('medal',{metal:medalFor(points)[0]})},fxOn()?1500:200);
 if(fxOn()){
   // The score counts up, then the medal throws confetti.
   const number=app.querySelector('.scoreLine h1').firstChild,began=performance.now();
   const count=now=>{const k=Math.min(1,(now-began)/1400);number.nodeValue=Math.round(points*(1-(1-k)**3))+' ';if(k<1&&number.isConnected)requestAnimationFrame(count)};
   requestAnimationFrame(count);
   setTimeout(()=>{
     const medal=app.querySelector('.medal i')?.getBoundingClientRect();
     if(!medal||state!=='results')return;
     const metal=medalFor(points)[0];
     const metals={gold:['#ffe27a','#c79a1c','#fff6c8'],silver:['#f2f6fa','#8e9aa8','#cfe3ff'],bronze:['#f0b27a','#9a5a26','#e89455']};
     burst(medal.left+medal.width/2,medal.top+medal.height/2,{count:metal==='gold'?70:metal==='ribbon'?24:44,power:metal==='gold'?1.4:1.1,colors:metals[metal],emoji:[metal==='ribbon'?'🎗️':'🏅',...new Set(result.answers.map(entry=>eventEmoji[entry.event]).filter(Boolean))]});
     if(metal==='gold')rain(['🥇','🏅','⚛️'],22);
   },1500);
 }
 // One square per round, colored by rarity tier, so a shared result shows how deep each catch was.
 // It matches the site's tier colors. Emoji has no gray square, so Plankton uses the light one.
 const tierSquares={0:'⬛',10:'⬜',15:'🟧',30:'🟦',60:'🟥',85:'🟪',100:'🟨'};
 // A Daily is shared by its number, counting the first Daily (Nov 27, 2026) as #1.
 const dailyNumber=result.mode==='Daily'&&result.date?Date.parse(result.date+'T00:00:00Z')/86400000-20783:0;
 const summary='ScioKrillion '+(dailyNumber>0?'#'+dailyNumber+' 🦐 · ':'· ')+dailyLabel.replace(' · ',' Dive · ')+'\n'+medalFor(points)[2]+' '+points+' pts · '+result.score.toLocaleString()+' m deep\n'+result.answers.map(a=>tierSquares[a.points/10]??'⬛').join('')+'\n'+siteRoot.href;
 const status=document.querySelector('#shareStatus');
 const copy=async()=>{try{await navigator.clipboard.writeText(summary);status.textContent='Result copied.'}catch{status.textContent=summary}};
 app.querySelector('[data-action=copy]').onclick=copy;
 app.querySelector('[data-action=share]').onclick=async()=>{
   if(!navigator.share){await copy();return}
   try{await navigator.share({text:summary})}catch(error){if(error.name!=='AbortError')await copy()}
 };
 draw();
}
// Plays one of the sounds in sounds.js, unless sound is off.
function sound(name,options){if(preferences.sound)playSound(name,options)}
wakeSound(()=>preferences.sound);

function panel(name){
 document.querySelectorAll('header [aria-expanded]').forEach(control=>control.setAttribute('aria-expanded',String(control.dataset.panel===name)));
 const allMenu=[['↓','DAILY DIVE','/'],['∞','UNLIMITED','/unlimited/classic'],['≈','BUFFER PARTY','/buffer-party'],['⟲','ARCHIVE','/archive'],['▦','THEMED PACKS','/packs'],['♟','WARDROBE','wardrobe'],['⚙','SETTINGS','settings'],['?','HOW TO PLAY','help'],['≋','DIVE LOG','log']];
 const menu=allMenu.filter(([,,target])=>target==='/buffer-party'?partyShown:!dailyOnly||!target.startsWith('/')||target==='/');
 dialog.dataset.view=name;
 let content='';
 if(name==='menu')content='<div class="eyebrow">DIVE IN ─────────────</div><nav class="grid" aria-label="Main menu">'+menu.map(([icon,label,target])=>target.startsWith('/')?'<a class="tile '+(route===target?'active':'')+'" href="'+sitePath(target)+'"><span>'+icon+'</span>'+label+'</a>':'<button class="tile" data-panel="'+target+'"><span>'+icon+'</span>'+label+'</button>').join('')+'</nav>';
 if(name==='settings')content='<div class="options"><label><input type="checkbox" data-pref="sound" '+(preferences.sound?'checked':'')+'> Sound effects</label><label><input type="checkbox" data-pref="scan" '+(preferences.scan?'checked':'')+'> Scanlines</label><label><input type="checkbox" data-pref="fx" '+(preferences.fx!==false?'checked':'')+'> Party effects</label></div>';
 if(name==='wardrobe')content='<p>Choose a color for your research vessel.</p><div class="grid">'+[['#4de3ff','Cyan'],['#ff5d8f','Pink'],['#ffe08a','Gold'],['#bfa7ff','Violet']].map(([color,label])=>'<button class="tile '+(preferences.color===color?'active':'')+'" data-color="'+color+'"><span style="color:'+color+'">◆</span>'+label+'</button>').join('')+'</div>';
 if(name==='help')content='<p>'+help+'</p><ol class="helpSteps"><li>Read the event prompt.</li><li>Type one answer or skip the round.</li><li>Review examples and continue your descent.</li></ol>';
 if(name==='log'){const log=read('log',[]);content=log.length?'<ol>'+log.map(item=>'<li>'+shownDate(item.date)+' · '+item.mode+' · '+item.score+'m</li>').join('')+'</ol>':'<p>Finished dives will appear here on this device.</p>'}
 if(name==='account')content='<div id="accountStatus" role="status">Loading account?</div>';
 dialog.innerHTML='<form method="dialog"><button class="small close" aria-label="Close dialog">×</button></form><div class="eyebrow">SCIOKRILLION</div><h2 id="panelTitle">'+({'help':'HOW TO PLAY','log':'DIVE LOG'}[name]||(name==='menu'?'Menu':name.toUpperCase()))+'</h2>'+content;
 dialog.setAttribute('aria-labelledby','panelTitle');
 if(!dialog.isConnected)document.body.append(dialog);
 if(!dialog.open)dialog.showModal();
 if(name==='account')showAccount();
}
async function showAccount(){
 const target=dialog.querySelector('#accountStatus');
 try{profile=await api()}catch{target.textContent='Account service unavailable.';return}
 if(!target.isConnected)return;
 if(profile.signedIn){
   target.innerHTML='<p>Signed in</p>'+button('SIGN OUT','signout')+'<h3>Synced dives</h3><ul>'+profile.history.map(item=>'<li>'+escapeText(shownDate(item.date))+' ? '+escapeText(item.mode)+' ? '+item.score+'m</li>').join('')+'</ul>'+(profile.packs.length?'<p>Unlocked packs: '+profile.packs.map(escapeText).join(', ')+'</p>':'');
 }else if(profile.available){
   target.innerHTML='<form id="accountForm"><label>Username <input name="username" autocomplete="username" required></label><label>Password <input name="password" type="password" minlength="12" maxlength="128" required></label><div class="row"><button class="small" value="signin">SIGN IN</button><button class="small" value="register">CREATE ACCOUNT</button></div></form><p id="accountError" role="status"></p>';
   const form=target.querySelector('form');
   form.onsubmit=async event=>{
     event.preventDefault();
     const {username,password}=Object.fromEntries(new FormData(form));
     const action=event.submitter?.value||'signin';
     for(const button of form.querySelectorAll('button'))button.disabled=true;
     try{await api({action,username,password});showAccount()}
     catch(error){
       target.querySelector('#accountError').textContent=error.message;
       for(const button of form.querySelectorAll('button'))button.disabled=false;
     }
   };
 }else target.textContent='Guest play is available. Accounts are unavailable on this server.';
}
async function finish(){
 const completedSeed=seed;
 const result={score,answers,mode,dive,date:new Date((mode==='Daily'?seed:day)*86400000).toISOString().slice(0,10)};
 const saved={...result,answers:answers.map(({answer,bank,...entry})=>document.documentElement.hasAttribute('data-static-game')?entry:{...entry,bank})};
 if(mode==='Daily'){
   const previous=read('streak',null);
   result.streak=saved.streak=previous?.day===seed?previous.count:previous?.day===seed-1?previous.count+1:1;
   save('streak',{day:seed,count:result.streak});
   save('daily-'+seed,saved);
   try{localStorage.removeItem(progressKey(seed))}catch{}
 }
 const logEntry={...saved,answers:saved.answers.map(({bank,...entry})=>entry)};
 save('log',[logEntry,...read('log',[])].slice(0,25));
 // Dev replays never count toward the global stats.
 const sent=devMode||!receipts.every(Boolean)?null:api({action:'complete',receipts});
 results(result,sent);
 try{
   const stats=await sent;
   if(stats&&result.mode==='Daily'){
     Object.assign(saved,stats);
     save('daily-'+completedSeed,saved);
   }
 }catch{}
}
function updatePrefs(){
 save('settings',preferences);
 document.querySelector('.scan').hidden=!preferences.scan;
 document.querySelector('#sound').textContent=preferences.sound?'◀))':'◀×';
 document.querySelector('#sound').setAttribute('aria-pressed',preferences.sound);
 setFx(preferences.fx!==false);
 draw();
}
document.addEventListener('click',e=>{
 const control=e.target.closest('button');
 if(!control)return;
 if(control.dataset.panel)panel(control.dataset.panel);
 if(control.dataset.color){preferences.color=control.dataset.color;updatePrefs();panel('wardrobe')}
 if(control.id==='sound'){preferences.sound=!preferences.sound;updatePrefs();sound('on')}
 else if(!control.matches('[data-action=start],[data-action=next],[data-action=skip],[data-dev^=sound],[type=submit]'))sound('tap');
 const action=control.dataset.action;
 if(!action)return;
 if(action==='log')panel('log');
 if(action==='start')begin(endless?Math.floor(Math.random()*100001):day,endless?'Unlimited':'Daily');
 if(action==='today-results'){const result=read('daily-'+day,null);if(result)results(result)}
 if(action==='skip')submit('');
 if(action==='signout'){
   control.disabled=true;
   api({action:'signout'}).then(showAccount).catch(()=>{control.disabled=false});
 }
 if(action.startsWith('archive-'))begin(day-Number(action.slice(8)),'Archive');
 if(action.startsWith('pack-')){const i=Number(action.slice(5));begin(day+i,packs[i][0],packs[i][4])}
 if(action==='next'&&state==='reveal'){
   round++;
   if(round<7){play();return}
   finish();
 }
});
dialog.addEventListener('close',()=>{
 dialog.remove();
 document.querySelectorAll('header [aria-expanded]').forEach(control=>control.setAttribute('aria-expanded','false'));
});
dialog.addEventListener('change',e=>{if(e.target.dataset.pref){preferences[e.target.dataset.pref]=e.target.checked;updatePrefs();sound(e.target.dataset.pref==='sound'?'on':'tap')}});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});

// The sun and the pixel clouds are painted once per viewport size into offscreen layers instead of
// thousands of fillRect calls on every animation frame. The cloud layer tiles horizontally (each
// cloud is also painted one screen width to either side), so it can drift and wrap without a seam.
// Each layer is only as big as what is painted on it: blending mostly empty screen-sized layers was
// the most expensive part of the home page.
const offscreen=(w,h,opaque)=>{const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(w));canvas.height=Math.max(1,Math.ceil(h));return [canvas,canvas.getContext('2d',{alpha:!opaque})]};
let skyCache=null;
function skyLayer(w,h){
 if(skyCache?.w===w&&skyCache?.h===h)return skyCache;
 const rect=(g,x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
 const pixel=w<=540?4:w<=768?7:10;
 const sunX=w*.84,sunY=w<=540?h*.426:w<=768?h*.26:0;
 const sunLeft=Math.round(sunX-7*pixel)-1,sunTop=Math.max(0,Math.round(sunY-7*pixel)-1);
 const [sun,s]=offscreen(16*pixel+2,sunY+8*pixel+2-sunTop);
 s.translate(-sunLeft,-sunTop);
 for(let y=-7;y<=7;y++){const side=Math.floor(Math.sqrt(57-y*y));rect(s,sunX-side*pixel,sunY+y*pixel,(side*2+1)*pixel,pixel,'#f5db8f')}
 const cloud=['       ###          ','     #######        ','   ###########      ','  ##############    ',' #################  ','####################','  #######   ######  '];
 const positions=w<=540?[[.11,.26],[.72,.28],[.10,.41],[.53,.415],[.37,.46],[-.12,.46],[.84,.46]]:w<=768?[[.11,-.03],[.71,-.02],[.10,.23],[.40,.33],[-.09,.32],[.84,.32]]:[[.10,-.013],[.53,-.04],[.37,.105],[-.09,.105],[.85,.105]];
 const [clouds,c]=offscreen(w,h*Math.max(...positions.map(([,y])=>y))+7*pixel+2);
 for(const shift of [-w,0,w])positions.forEach(([x,y],i)=>cloud.forEach((row,j)=>[...row].forEach((cell,k)=>{if(cell==='#')rect(c,shift+w*x+k*pixel*(i%3===0?1.65:1.25),h*y+j*pixel,pixel*(i%3===0?1.65:1.25),pixel,j<4?'#f4f8f5':'#dde9e9')})));
 skyCache={w,h,sun,sunLeft,sunTop,clouds};
 return skyCache;
}
// The parts of a view that hold still are kept as pictures too, painted once the same key has been asked for
// twice in a row, so views that change every frame (a sink, a plunge) never pay for a picture they use once.
const stills={};
function still(name,key,paint){
 const kept=stills[name]??={};
 if(kept.key===key)return kept.made??=paint();
 kept.key=key;kept.made=null;
 return null;
}

// The scene keeps moving while the page sits idle: waves roll, clouds drift, the boat bobs and each
// event's object animates. Whatever last called draw() set the scene; this loop repaints it with the
// same arguments about 30 times a second, and every frame while a dive, descent or ascent is running
// (motion.fastUntil). Reduced-motion users get one still frame instead, with every move finished.
// Idling slows to about 15 a second while another window has the focus, and on a device that keeps missing
// its turn (a slow phone or Chromebook) to 20, so typing and the clock stay smooth there.
const stillScene=matchMedia('(prefers-reduced-motion: reduce)');
let sceneArgs=[],drawnAt=0,focused=document.hasFocus(),lastFrame=0,lag=0;
addEventListener('focus',()=>{focused=true});addEventListener('blur',()=>{focused=false});
const sceneTime=()=>stillScene.matches?12:performance.now()/1000;
function ambient(now){
 requestAnimationFrame(ambient);
 // A running average of the time between frames: about 17 ms on a device that keeps up.
 const gap=now-lastFrame;lastFrame=now;
 if(gap<250)lag+=(gap-lag)*.02;
 const pace=now<motion.fastUntil?10:!focused?65:lag>28?48:32;
 if(stillScene.matches||document.hidden||now-drawnAt<pace)return;
 draw(...sceneArgs);
}
requestAnimationFrame(ambient);

// The canvas's big moves are timelines read from the clock, so the ambient loop can paint them:
// diveAt, the first round's plunge from the boat (3 s, the arrival countdown); transitAt, the swim
// down between later rounds (3 s); ascent, the climb back to the surface behind the results.
// drift accumulates the marine snow's travel so each swim down keeps it streaming without a jump.
const motion={diveAt:0,transitAt:-1e9,drift:0,ascent:null,fastUntil:0,sinkSpeed:0,siltAt:-1e9};
const DRIFT=320;
const clamp01=v=>Math.min(1,Math.max(0,v));
const easeInOut=v=>v<.5?4*v*v*v:1-(-2*v+2)**3/2;
const easeOut=v=>1-(1-v)**3;
const easeIn=v=>v*v*v;
const lerp=(a,b,k)=>a+(b-a)*k;
// The answer's sink: it starts slow, accelerates hard to top speed 42% of the way down, then brakes into
// the landing. Returns [distance covered, speed from 0 to 1] for progress u from 0 to 1.
const PEAK=.42;
const plummet=u=>u<PEAK?[PEAK*(u/PEAK)**3,(u/PEAK)**2]:[1-(1-PEAK)*((1-u)/(1-PEAK))**3,((1-u)/(1-PEAK))**2];
// The sinking answer moves like a flat object in water: it swings side to side like a falling leaf,
// tipping toward the way it glides and lifting a little at each end of a swing, wider at speed, and
// settles level on the depth marker as it lands. Shallow catches sway gently; only the deepest (1,000 m)
// swing at full strength.
function flutter(el,elapsed,u,speed,meters){
 if(!el)return;
 const settle=(.3+.7*clamp01(meters/1000))*clamp01((elapsed-120)/450)*(1-easeInOut(clamp01((u-.65)/.35)));
 const phase=elapsed/1150*Math.PI*2, amp=Math.min(46,innerWidth*.09)*settle*(.65+.35*speed);
 const x=amp*Math.sin(phase), lift=-amp*.22*Math.sin(phase)**2, tilt=settle*(10+6*speed)*Math.cos(phase);
 el.style.transform=settle?`translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${lift.toFixed(1)}px)) rotate(${tilt.toFixed(2)}deg)`:'';
}
// Pixels per 100 m on the canvas: the depth ruler, tier lines, event objects and marine snow all use it.
const depthStep=h=>Math.max(80,h*.22);
// The sea's color by depth: sunlit turquoise just under the surface, blue through the shallows, navy
// in the twilight zone, nearly black in the abyss. Every dive view paints its water from this one
// scale (a few meters per pixel), so the sea darkens steadily as the sub goes down instead of
// switching colors at a zone boundary, and the surface and underwater views meet without a seam.
const seaStops=[[0,'#4590b0'],[40,'#3a7fa1'],[110,'#2b6688'],[220,'#1e4c6b'],[400,'#163750'],[700,'#112a41'],[1200,'#0c1d31'],[2500,'#091527'],[5000,'#060e1c'],[9000,'#040811']].map(([m,hex])=>[m,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))]);
function seaColor(m){
 let i=1;while(i<seaStops.length-1&&seaStops[i][0]<m)i++;
 const [m0,a]=seaStops[i-1],[m1,b]=seaStops[i],k=clamp01((m-m0)/(m1-m0));
 return 'rgb('+a.map((v,j)=>Math.round(v+(b[j]-v)*k)).join(',')+')';
}
// A vertical gradient from screen row top to bottom whose rows show the sea from depth `from` down to `to` meters.
function seaGradient(g,top,bottom,from,to){
 const grad=g.createLinearGradient(0,top,0,bottom);
 for(let i=0;i<=16;i++)grad.addColorStop(i/16,seaColor(Math.max(0,from+(to-from)*i/16)));
 return grad;
}
function startAscent(from){
 const rise=2.6+Math.min(6,from/1200);
 motion.ascent={at:performance.now(),from,rise,splashed:false,gauge:app.querySelector('.ascentGauge'),shown:null};
 motion.fastUntil=performance.now()+(rise+3)*1000;
}
// The sub breaks the surface off the boat's bow, left of the report: a splash of confetti, and the depth readout says so.
function surfaced(x,y){
 sound('surface');
 bubbles(x,y,14,30);
}

function draw(displayDepth=score,descentStart=null){
 sceneArgs=[...arguments];drawnAt=performance.now();
 const t=sceneTime(),now=stillScene.matches?Infinity:performance.now();
 const canvas=document.querySelector('#scene');
 const w=innerWidth,h=innerHeight;
 if(canvas.width!==w)canvas.width=w;
 if(canvas.height!==h)canvas.height=h;
 const g=canvas.getContext('2d',{alpha:false});
 const homeSurface=document.body.classList.contains('surface');
 const level=h*(w<=540?.576:w<=768?.553:.545),s=w<=540?2:w<=768?4:7,boatX=w*.25;
 const rect=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.ceil(a),Math.ceil(b))};
 const gradient=(top,bottom,stops)=>{const grad=g.createLinearGradient(0,top,0,bottom);for(const [point,color] of stops)grad.addColorStop(point,color);return grad};
 // Timelines: p is the plunge (0 on the boat, 1 settled below), transit the swim down between rounds,
 // breach the last part of the ascent, when the camera lifts out and the sub pops up near the boat.
 const plunging=state==='descending'&&round===0;
 const p=plunging?clamp01((now-motion.diveAt)/3000):1;
 const transit=state==='descending'&&round>0?clamp01((now-motion.transitAt)/3000):1;
 let camLift=plunging?1-easeInOut(clamp01((p-.18)/.7)):0,breach=null,rising=0;
 if(state==='results'&&motion.ascent){
   const A=motion.ascent,e=(now-A.at)/1000;
   if(e<A.rise){displayDepth=A.from*(1-easeInOut(e/A.rise));rising=Math.sin(Math.PI*clamp01(e/A.rise))}
   else{displayDepth=0;breach=clamp01((e-A.rise)/2.6);camLift=easeInOut(clamp01(breach/.5))}
   const shown=breach>=.62?'up':Math.round(displayDepth);
   if(A.gauge&&A.shown!==shown){
     A.shown=shown;
     A.gauge.classList.toggle('done',shown==='up');
     A.gauge.innerHTML=shown==='up'?'<small>SURFACED!</small><b>0 m</b>':'<small>ASCENDING</small><b>'+shown.toLocaleString()+' m</b>';
   }
 }
 const inDive=state!=='home';
 const atBoat=inDive&&displayDepth<80;
 const surface=homeSurface||atBoat||camLift>0;
 let water=homeSurface?level:level*(Math.max(0,1-displayDepth/80)*.36+camLift*.64);
 if(plunging)water+=Math.sin(t*2.3)*5*Math.sin(Math.PI*clamp01((p-.18)/.7));
 setWaterline(surface?water:0);
 const bob=Math.round(Math.sin(t*1.4)*s*.45);
 // Where the sub rests: below the hull line at the surface, lower on the screen the deeper it is.
 const restX=Math.max(26,w*.14),restY=Math.max(h*(.15+Math.min(displayDepth,7000)/9800),water+h*.14);
 let sub=inDive?{x:restX,y:restY,tilt:0}:null;
 // The screen row of the ocean floor, and the sub settled on it once it has risen that far.
 const floorY=inDive?h*.42+(FLOOR-displayDepth)*depthStep(h)/100:Infinity;
 const aground=sub&&floorAt(restX+14,floorY,w)-9<=sub.y;
 if(aground)sub.y=floorAt(restX+14,floorY,w)-9;
 const splashes=[];
 // The plunge: hoisted off the stern, dropped, a splash, then a sink and glide to its station while
 // the camera follows it under. Positions below the waterline are kept relative to it (wy).
 const hitX=boatX+22*s,deckWy=-5*s+5-9;
 const plungePose=q=>{
   if(q<.1){const k=easeInOut(q/.1);return {x:lerp(boatX+15*s,hitX-14,k),wy:deckWy-Math.sin(Math.PI*k)*16,tilt:0}}
   if(q<.2){const k=(q-.1)/.1;return {x:hitX-14,wy:lerp(deckWy,-4,k*k),tilt:k*.55}}
   const k=(q-.2)/.8;
   return {x:lerp(hitX-14,restX,easeInOut(k)),wy:lerp(-4,h*.14,easeOut(k)),tilt:.55*(1-easeOut(Math.min(1,k*1.6)))};
 };
 if(plunging&&p<1){
   const pose=plungePose(p);sub={x:pose.x,y:water+pose.wy+(p<.2?bob:0),tilt:pose.tilt};
   if(p>=.2)splashes.push({x:hitX,age:(p-.2)*3,size:1.1});
 }
 if(breach!==null){
   const b=breach,x=restX+w*.03*easeInOut(clamp01(b/.45));
   let wy,tilt;
   if(b<.45){wy=lerp(h*.14,-2,easeIn(b/.45));tilt=-.45*Math.min(1,b*6)}
   else if(b<.62){const k=(b-.45)/.17;wy=-2-Math.sin(Math.PI*k)*(26+s*5);tilt=lerp(-.5,.35,k)}
   else{const k=b-.62;wy=-5+12*Math.exp(-k*9)*Math.sin(k*30)+(b>=1?Math.sin(t*1.3)*2:0);tilt=Math.sin(t*1.1)*.06+.35*Math.exp(-k*10)}
   sub={x,y:water+wy,tilt};
   if(b>=.45)splashes.push({x:x+14,age:(b-.45)*2.6,size:.55});
   if(b>=.62){
     splashes.push({x:x+14,age:(b-.62)*2.6,size:1.25});
     if(!motion.ascent.splashed){motion.ascent.splashed=true;if(!stillScene.matches)surfaced(x+14,water)}
   }
 }else if(rising&&sub)sub.tilt=-.3*rising;
 if(inDive&&sub&&transit<1){const k=Math.sin(Math.PI*transit);sub.y+=k*h*.05;sub.tilt=.32*k}
 const swell=surface&&splashes.length;
 if(surface){
   const sky=skyLayer(w,h),drift=t*7%w;
   const paintSky=g=>{g.fillStyle=gradient(0,water,[[0,w>768?'#93b9cf':'#54a5ce'],[.55,'#9ecfe0'],[1,'#e7f1ef']]);g.fillRect(0,0,w,water+8);g.drawImage(sky.sun,sky.sunLeft,sky.sunTop)};
   // Below the boat in a dive, the water takes the sunlit shallows' colors (the same as the underwater
   // view at depth), blended in as the camera goes under so neither switch jumps.
   // The rows below the waterline are painted by depth on the same scale as the underwater view, so
   // when the waterline leaves the top of the screen at 80 m the two views match.
   const under=homeSurface?0:1-camLift;
   const seaPaints=[];
   if(under<1)seaPaints.push([1,gradient(water-5,h,[[0,'#2e6d94'],[endless?.1:.05,'#1f4a6e'],[endless?.24:.14,'#12233d'],[endless?.4:.27,'#091423'],[1,'#09111c']])]);
   if(under>0)seaPaints.push([under,seaGradient(g,water,h,0,(h-water)*100/depthStep(h))]);
   // While the waterline stays put, the sky and all but the top of the sea are one picture.
   const view=still('surface',[w,h,water,under].join(),()=>{
     const [layer,l]=offscreen(w,h,true);paintSky(l);
     for(const [alpha,paint] of seaPaints){l.globalAlpha=alpha;l.fillStyle=paint;l.fillRect(0,Math.round(water)+8,w,h)}
     return layer;
   });
   if(view)g.drawImage(view,0,0);else paintSky(g);
   // Only the rows of cloud above the waterline.
   const cloudy=Math.min(sky.clouds.height,Math.ceil(water)+8);
   if(cloudy>0){g.drawImage(sky.clouds,0,0,w,cloudy,drift,0,w,cloudy);g.drawImage(sky.clouds,0,0,w,cloudy,drift-w,0,w,cloudy)}
   drawSkyObjects(g,w,water,t,s,water<h*.3);
   const rock=splashes.reduce((sum,{age,size})=>sum+(age<2?Math.exp(-age*2)*Math.sin(age*9)*size:0),0);
   const x=boatX,y=water-16*s/2+5+bob+rock*s*.6;
   const flag=Math.floor(t*2.2)%2?['          P         ','       fffP         ','      ffffP         ','        ffP         ']:['          P         ','        ffP         ','      ffffP         ','       fffP         '];
   const boat=[...flag,'          P         ','          P         ','          P         ','       PPPPPPPP     ','        P b bP      ','        P b bP  PPPP',' PP     PPPPPPPPPPP ','PPPPPPPPPPPPPPPPPPP ',' PPPPPPPPPPPPPPPPP  '];
   boat.forEach((line,j)=>[...line].forEach((c,k)=>{if(c!==' ')rect(x+k*s,y+(j-6)*s,s,s,c==='P'?'#101e2a':c==='f'?'#ff5d8f':'#7dabb9')}));
   drawBoatTelescope(g,x,y,s,t);
   // A crane arm swings the sub out over the stern at the start of the plunge.
   if(plunging&&p<.2){g.strokeStyle='#101e2a';g.lineWidth=Math.max(2,s*.5);g.beginPath();g.moveTo(x+17*s,y+3*s);g.lineTo(sub.x+14,y-4*s);g.lineTo(sub.x+14,sub.y-5);g.stroke()}
   // The boat and its labels reach a little under the waterline, so the sea is painted that far over them.
   const seaEnd=view?Math.min(h,Math.round(water)+40):h;
   g.beginPath();g.moveTo(0,water);for(let a=0;a<=w+5;a+=5)g.lineTo(a,water+Math.sin(a/53+t*1.1)*2+Math.cos(a/93-t*.7)*3-(swell?splashWave(a,splashes):0));g.lineTo(w,seaEnd);g.lineTo(0,seaEnd);
   for(const [alpha,paint] of seaPaints){g.save();g.globalAlpha=alpha;g.fillStyle=paint;g.fill();g.restore()}
   drawUnderLight(g,w,water,h,t,Math.min(1,(h-water)/(h*.4)));
   drawMolecules(g,w,water+20,h,t,w<=540?4:6,w<=540?1.2:1.8);
   drawBuoy(g,w*(w<=540?.87:.9),water,t,Math.max(2,Math.round(s*.45)),water>h*.3);
   g.strokeStyle='#7d93b84d';g.beginPath();const ruler=w-Math.max(14,(w-1052)/2+6);g.moveTo(ruler,water);g.lineTo(ruler,h*.9);for(let y=water;y<h*.9;y+=20){g.moveTo(ruler-6,y);g.lineTo(ruler,y)}g.stroke();
   g.font='15px VT323,monospace';g.fillStyle='#7d93b8';g.fillText('0m',ruler-30,water+2);
   // Sun glints flicker on the swell.
   for(let i=0;i<9;i++){const flick=Math.sin(t*2.3+i*1.9);if(flick>.35){const gx=w*(.4+((i*.137)%.5)),gy=water+4+(i%3)*4;rect(gx,gy,(2+i%3)*s*.6,1,'#dff4ff'+(flick>.75?'90':'45'))}}
   for(const {x:sx,age,size} of splashes)drawSplash(g,sx,water,age,size,Math.max(2,s*.4));
 }else{
   const depth=inDive?displayDepth:0;
   // In a dive the screen's top row shows the sea 80 m above the sub's depth (the surface view's
   // waterline reaches the top of the screen at 80 m), so the colors carry on from it.
   const viewTop=depth-80,viewSpan=h*100/depthStep(h);
   g.fillStyle=inDive?seaGradient(g,0,h,viewTop,viewTop+viewSpan):gradient(0,h,[[0,'#102b41'],[.55,'#0b1827'],[1,'#050b16']]);g.fillRect(0,0,w,h);
   // Just under 80 m the underside of the surface is still in view above, shimmering, and scrolls away.
   // The krill swarm under the boat scrolls away with it.
   if(inDive&&viewTop<250){const surfY=-viewTop*depthStep(h)/100;drawUnderLight(g,w,surfY,h,t,1-clamp01(viewTop/250));drawKrill(g,w*.18,surfY+h*.2,t,7,w<=540?40:70,w<=540?2:3)}
   if(!inDive){
     // Archive, packs and party pages: open water with drifting molecules.
     drawUnderLight(g,w,0,h,t,.6);
     drawMolecules(g,w,0,h,t,7,w<=540?1.2:1.8);
   }
   if(inDive){
     // Overlapping polygonal shelves darken as the sub moves below the shelf.
     // Below 80 m they rise in from the bottom of the screen as the seafloor comes into view.
     const height=h*(depth<200?.54*easeOut(clamp01((depth-80)/120)):Math.min(1,.5+depth/4900));
     const count=9, pitch=height/count,span=Math.min(w*.18,210);
     const shelf=(side,j)=>[h-height+j*pitch,span*(.12+.55*j/count+.35*(.5+.5*Math.sin(side*4+j*2.4)))];
     // One side's bare rock, against the left edge of g (dir 1) or running left from x=edge (dir -1).
     const paintRock=(g,side,edge,dir)=>{
       for(let j=0;j<count;j++){
         const [y,reach]=shelf(side,j);
         const facet=(vertices,color)=>{
           g.beginPath();vertices.forEach(([x,v],i)=>g[i?'lineTo':'moveTo'](edge+dir*x,y+v*pitch));
           g.closePath();g.fillStyle=color;g.fill();
         };
         facet([[0,-.4],[reach*.6,-.25],[reach,.06],[reach*.86,.72],[reach*.37,1.08],[0,1.2]],j%2?'#101c2c':'#122031');
         facet([[0,-.4],[reach*.6,-.25],[reach,.06],[reach*.54,-.06],[0,-.19]],'#1a2938');
         facet([[reach,.06],[reach*.86,.72],[reach*.37,1.08],[reach*.64,.53]],'#0a1320');
       }
     };
     const wide=Math.ceil(span)+1;
     const rock=still('rock',[w,h,height].join(),()=>[0,1].map(side=>{const [layer,l]=offscreen(wide,h);paintRock(l,side,side?wide:0,side?-1:1);return layer}));
     for(const side of [0,1]){
       const edge=side?w:0, dir=side?-1:1;
       if(rock)g.drawImage(rock[side],side?w-wide:0,0);else paintRock(g,side,edge,dir);
       for(let j=0;j<count;j++){
         const [y,reach]=shelf(side,j);
         // Each zone's own seafloor: Botany kelp in the sunlit shallows, Rocks & Minerals
         // crystals in the abyss.
         const tu=w<=540?2:3;
         if(depth<700&&j%3===side)drawKelp(g,edge+dir*reach*.5,y-pitch*.27,t,tu,10+j%5);
         if(depth>=4400&&j%2===side)drawCrystal(g,edge+dir*reach*.35-tu*1.5,y-pitch*.33-tu*3,t,tu,j+side*3);
         if(depth>=2400 && j%3===side){
           rect(edge+dir*reach*.42,y+pitch*.35,4,4,j%2?'#377783':'#6b3957');
         }
       }
     }
     if(depth>=4400)drawVents(g,w,h,t,Math.min(h,floorY));
     if(depth>=200&&floorY>h*.62+20){
       g.font='15px VT323,monospace';g.fillStyle='#608495';
       g.fillText(depth>=4000?'ABYSSAL ZONE':depth>=1000?'MIDNIGHT ZONE':'TWILIGHT ZONE',Math.min(w*.08,54),h*.62);
     }
     const step=depthStep(h), marker=h*.42;
     // Sunbeams fade out through the twilight zone; below it, bioluminescent sparks pulse.
     if(depth<700){
       g.save();g.globalAlpha=.05*(1-depth/700);g.fillStyle='#bfe8ff';
       for(let i=0;i<4;i++){const x=w*(.15+i*.24)+Math.sin(t*.25+i*2)*w*.04;g.beginPath();g.moveTo(x,0);g.lineTo(x+w*.05,0);g.lineTo(x+w*.17,h);g.lineTo(x+w*.09,h);g.fill()}
       g.restore();
     }
     if(depth>=1000)for(let i=0;i<14;i++){const glow=Math.sin(t*(.6+i%4*.2)+i*2.1);if(glow>.55)rect(((i*3301+57)%991)/991*w,((i*1871+(depth*step/100|0))%997)/997*h,2,2,i%3?'#6af0d4':'#9fb6ff')}
     drawMolecules(g,w,0,h,t,depth<1000?5:3,w<=540?1.2:1.8);
     drawOcean(g,w,h,depth,marker,step,t,dive);
     drawFloor(g,w,h,floorY,t);
     const silt=(performance.now()-motion.siltAt)/1000;
     drawSilt(g,w/2,floorY,silt,w);
     const zero=Math.floor(depth/100)*100;
     g.font='15px VT323,monospace';g.textAlign='right';
     for(let i=-5;i<7;i++){
       const value=zero+100*i,y=marker+(value-depth)*step/100;
       if(value<0||value>FLOOR||y<65||y>h-60)continue;
       rect(w-12,y,12,1,'#647e94');g.fillStyle='#93a8be';g.fillText(value+' m',w-17,y+3);
     }
     if(descentStart!==null){
       g.save();
       for(const [points,label] of Object.entries(tierNames).filter(([points])=>points!=='15')){
         const y=marker+(descentStart+Number(points)*10-depth)*step/100;
         if(y<70||y>h-75)continue;
         g.strokeStyle=tierColors[points];g.globalAlpha=.55;g.setLineDash([3,5]);
         g.beginPath();g.moveTo(w*.17,y);g.lineTo(w*.83,y);g.stroke();
         g.fillStyle=tierColors[points];g.fillText(label.toUpperCase()+' · '+points,w*.83,y-5);
       }
       g.restore();
     }
     rect(w-14,marker,14,2,'#ff709f');
     g.textAlign='left';
   }
 }
 if(surface||inDive){
   // Marine snow drifts slowly and streams upward past the sub as it sinks.
   const swim=motion.drift-(1-easeInOut(transit))*DRIFT;
   const top=surface?water:0,span=surface?h-water:h,rise=inDive&&!surface?displayDepth*depthStep(h)/100+swim:0;
   if(span>2)for(let i=0;i<115;i++){const x=((i*2333+92)%997)/997*w+Math.sin(t*.3+i)*4,y=top+((((i*2657+59)%991)/991*span-rise*(.4+i%3*.2)-t*(2+i%4))%span+span)%span;if(y<floorY)rect(x,y,i%5===0?2:1,i%5===0?2:1,i%7===0?'#78bce852':'#468bb52b')}
   if(inDive&&transit<1)drawStreaks(g,w,h,t,Math.sin(Math.PI*transit),1);
   if(inDive&&motion.sinkSpeed>0)drawStreaks(g,w,h,t,motion.sinkSpeed,1);
   if(rising)drawStreaks(g,w,h,t,rising,-1);
   if(surface){
     // Bubbles from the boat's hull, and a little krill swarm under the swell.
     for(let i=0;i<5;i++){const phase=(t*.35+i/5)%1,bx=boatX+s*(9+Math.sin(phase*10+i)*2);rect(bx,water+12+(1-phase)*h*.12,i%2?2:3,i%2?2:3,'#9fd3ea'+(phase<.5?'33':'66'))}
     drawKrill(g,w*.18,water+h*.2,t,7,w<=540?40:70,w<=540?2:3);
     const x=w*.66,y=water+h*.11+Math.sin(t*.9)*4;rect(x,y,11,5,'#5d1938');rect(x+7,y+5,9,7,'#47152f');rect(x+6,y+12,8,4,'#421d38');rect(x,y+15,8,3,'#45142c');
   }
   // The plunge leaves a cloud of bubbles that wobble up and pop at the surface.
   if(plunging&&p>.2&&p<1)for(let i=0;i<34;i++){
     const born=.2+i*.016;if(p<born)continue;
     const from=plungePose(born),age=(p-born)*3,wy=from.wy+4-(50+(i*37%70))*age-24*age*age;
     if(wy<0)continue;
     drawBubble(g,from.x+14+Math.sin(age*6+i)*5+(i%5-2)*4,water+wy,1+i%4+age*1.5,.75);
   }
   if(sub){
     // Propeller bubbles, thicker while the sub is moving.
     const busy=(plunging&&p<1)||transit<1||rising>0||(breach!==null&&breach<.62);
     for(let i=0;i<(busy?10:4);i++){const phase=(t*(busy?1.6:.8)+i/(busy?10:4))%1;const bx=sub.x-8-phase*10,by=sub.y+3-phase*(busy?40:16)+Math.sin(phase*8+i)*2;if(!surface||by>water+2)rect(bx,by,2,2,'#a9dcf0'+(phase<.5?'88':'40'))}
     const y=sub.y+(aground?0:Math.sin(t*1.6)*2);
     if(!surface||sub.y>water+12)drawSonar(g,sub.x+30,y+4,t);
     g.save();g.translate(sub.x+14,y+4);g.rotate(sub.tilt);
     rect(-14,-4,28,9,preferences.color);rect(-8,-9,10,5,preferences.color);rect(-19,-2,5,5,preferences.color);rect(3,-2,4,4,'#101d33');
     if(Math.floor(t*10)%2)rect(-21,-3,2,7,'#c9d3dd');
     // A headlight cone in the dark.
     if(!surface&&displayDepth>=700){g.globalAlpha=.08;g.fillStyle='#fff7c2';g.beginPath();g.moveTo(14,0);g.lineTo(150,-34);g.lineTo(150,34);g.fill()}
     g.restore();
   }
 }
}
// A phone keyboard shrinks only the visual viewport (iOS Safari, and Android Chrome by default), so the
// dive screen would stay full height and the browser would scroll the HUD and prompt away to show the
// answer box. While a keyboard is up, the screen is sized to the part above it (--visible) and kept
// scrolled to the top, so the clock, the prompt and the answer box all stay in view.
const viewport=window.visualViewport;
if(viewport){
 const fit=()=>{
   const keyboard=document.documentElement.clientHeight-viewport.height>100&&viewport.scale<1.05&&document.activeElement?.matches?.('input');
   document.documentElement.style.setProperty('--visible',viewport.height+'px');
   document.body.classList.toggle('keyboard',Boolean(keyboard));
   document.body.classList.toggle('tight',Boolean(keyboard)&&viewport.height<300);
   if(keyboard&&document.querySelector('.diveScreen,.partyGame')&&(scrollY||viewport.offsetTop))scrollTo(0,0);
 };
 viewport.addEventListener('resize',fit);viewport.addEventListener('scroll',fit);
 document.addEventListener('focusout',()=>setTimeout(fit,50));
}
// Coalesce resize bursts into one repaint per frame.
let resizeQueued=false;
window.addEventListener('resize',()=>{if(resizeQueued)return;resizeQueued=true;requestAnimationFrame(()=>{resizeQueued=false;draw()})});
startAmbient();
// A reload during today's Daily goes straight back into it.
function start(){
 const unfinished=partyRoute?null:savedProgress();
 if(unfinished)begin(day,'Daily',undefined,unfinished);
 else home();
}
// /dev asks for a password, which only the server checks (api/dive.js). Once it is accepted, an HttpOnly
// cookie lets the server send the tools' code (dev-tools.js), which is not in this bundle.
const devPost=body=>fetch('/api/dive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',signal:AbortSignal.timeout(15000)});
async function unlockDev(){
 let response;
 try{response=await devPost({action:'dev-tools'})}catch{return devGate('The server did not answer. Try again.')}
 if(response.status===401)return devGate();
 if(!response.ok)return devGate('The dev tools are unavailable right now ('+response.status+').');
 const url=URL.createObjectURL(new Blob([(await response.json()).source],{type:'text/javascript'}));
 let tools;
 try{tools=await import(url)}catch(error){return devGate('The dev tools failed to load: '+error.message)}
 finally{URL.revokeObjectURL(url)}
 start();
 mountDevTools(tools.mountDevTools);
}
function devGate(message=''){
 state='locked';
 app.innerHTML='<section class="center devGate"><h1>DEV ACCESS</h1><form><label for="devPassword">Password</label><input id="devPassword" type="password" autocomplete="current-password" maxlength="128" required><button class="diveSubmit">UNLOCK</button><p role="status">'+escapeText(message)+'</p></form></section>';
 const form=app.querySelector('form'),input=form.querySelector('input'),button=form.querySelector('button'),status=form.querySelector('p');
 input.focus();
 form.onsubmit=async e=>{
   e.preventDefault();
   button.disabled=true;status.textContent='Checking…';
   try{
     const response=await devPost({action:'dev-login',password:input.value});
     if(response.ok){input.value='';status.textContent='Unlocked. Loading the tools…';unlockDev();return}
     status.textContent=(await response.json().catch(()=>({}))).error||'Wrong password.';
   }catch{status.textContent='The server did not answer. Try again.'}
   button.disabled=false;input.select();
 };
 draw();
}
if(devMode)unlockDev();
else start();
// A one-player Buffer Party against bots for /dev, in place of whatever was on the page. Nothing leaves the browser.
let soloGame=null;
function closeSolo(){soloGame?.close();soloGame?.stop();soloGame=null}
async function startSolo(options){
 const {soloParty}=await import('./party-solo.js');
 closeSolo();
 clearInterval(timer);state='home';motion.ascent=null;
 document.body.classList.remove('surface');
 const game=soloGame=soloParty({day,...options});
 game.quit=()=>{closeSolo();home()};
 game.close=mountParty({...partyHooks(),solo:game});
}
function mountDevTools(mount){mount({
 day,dev,loadBank,tierNames,tierColors,selection,events,dailyStart,playDay,judgeUrl,curveMarkup,bearings,
 guestApi:()=>import('./guest-api.js').then(module=>module.guestApi),
 build:typeof __BUILD__==='string'?__BUILD__:'unbundled',
 lock:()=>devPost({action:'dev-logout'}).finally(()=>location.reload()),
 view:()=>({state,seed,round,deadline,mode,score,answers:answers.length}),
 party:{start:startSolo,control:(name,value)=>soloGame?.control(name,value)??false,status:()=>soloGame?.status()??null},
 play:diveSeed=>{closeSolo();try{localStorage.removeItem(progressKey(diveSeed))}catch{}begin(diveSeed,'Daily')},
 // The last catch of a perfect dive: six Krillions down already, then the seventh prompt’s Krillion is submitted.
 floor:async diveSeed=>{
   closeSolo();
   begin(diveSeed,'Daily',undefined,{dive:crypto.randomUUID(),score:6000,receipts:[],round:6,readyAt:Date.now(),deadline:Date.now()+25000,answers:Array.from({length:6},(_,i)=>{const [event]=events[selection(events,diveSeed,i,undefined,'Daily')[0]];return {event,prompt:'(skipped)',answer:'',points:1000,status:'valid'}})});
   const mine=dive,krill=(await loadBank(session[6]))?.find(entry=>entry.points===100);
   if(krill&&dive===mine&&state==='play')submit(krill.canonical);
 },
 showResult:d=>{const result=read('daily-'+d,null);if(result){closeSolo();results(result)}return Boolean(result)},
 expire:()=>{if(state==='play'||state==='descending'){dev.frozen=null;deadline=Date.now()}},
 server:()=>api(),
 sound:(name,options)=>playSound(name,options),
 resetCode:()=>devPost({action:'dev-reset-code'}).then(response=>response.ok?response.json():Promise.reject(new Error('HTTP '+response.status))),
 scores:day=>devPost({action:'spread',day}).then(response=>response.ok?response.json():Promise.reject(new Error('HTTP '+response.status))),
 partyBans:lift=>devPost({action:'dev-bans',lift}).then(response=>response.ok?response.json():Promise.reject(new Error('HTTP '+response.status))),
 removedScores:()=>devPost({action:'dev-removed'}).then(response=>response.ok?response.json():Promise.reject(new Error('HTTP '+response.status))),
 aiUsage:()=>devPost({action:'dev-ai'}).then(response=>response.ok?response.json():Promise.reject(new Error('HTTP '+response.status))),
})}
updatePrefs();
// Canvas text uses the pixel font; repaint once it has loaded (matters for reduced-motion still frames).
document.fonts?.load('15px VT323').then(()=>draw(...sceneArgs)).catch(()=>{});



