// Troubleshooting tools for the unlisted /dev page. The page runs the real game with its own saves
// (scioly-dev-), so any Daily can be played again and again. Today's answers are judged by the real
// server, other days' in the browser; dev dives never count toward global stats.
// This file is not part of the game bundle: api/dive.js sends it only after the dev password is
// accepted (action dev-tools), and game.js runs it, so it imports nothing and gets all it needs in hooks.
const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

const FIRST_DAY=20784; // The first Daily (Nov 27, 2026).

// The buttons under Sounds: label, name in sounds.js, options.
const tiers=[['PLANKTON',10],['SCHOOLER',30],['RARE',60],['DEEP CUT',85],['KRILLION',100]];
export const soundBoard=[
 ['Dive',[['3, 2, 1','count'],['GO','go'],['SPLASH','splash'],['NEXT EVENT','swim'],['LAST SECONDS','urgent',{left:3}],['TIME’S UP','timeup'],['SKIP','skip'],['ANSWER DROPS','plip'],['SURFACE','surface']]],
 ['Dive: the landing',tiers.map(([label,points])=>[label,'land',{points}])],
 ['Results',['ribbon','bronze','silver','gold'].map(metal=>[metal.toUpperCase(),'medal',{metal}])],
 ['Both',[['CHECKING','ping'],['NOT ACCEPTED','no'],['DID YOU MEAN','hint'],['BUTTON','tap'],['SOUND ON','on']]],
 ['Party: an answer',tiers.map(([label,points])=>[label,'catch',{points}])],
 ['Party',[['YOUR TURN','turn'],['PROMPT SETTLES','settle'],['FLASK MOVES','pass'],['ACID, CALM','acid',{heat:0}],['ACID, HOT','acid',{heat:.65}],['ACID, CRITICAL','acid',{heat:.9,critical:true}],['NEW FLASK','refill'],['POP (THEM)','pop',{volume:.6}],['POP (YOU)','pop',{loss:'heart'}],['POP (OUT)','pop',{loss:'out'}],['HEART','heart'],['WIN','win'],['GAME OVER','end'],['CHAT','chat'],['JOINS','join'],['LEAVES','leave']]],
];
export function mountDevTools(hooks){
  const {day,dev,loadBank,tierNames,tierColors,selection,events,dailyStart,playDay,judgeUrl,curveMarkup,bearings,guestApi,build}=hooks;
  const dateOf=d=>new Date(playDay(d)*86400000).toISOString().slice(0,10);
  const lineup=d=>Array.from({length:7},(_,i)=>{
    const [eventIndex,index]=selection(events,d,i,undefined,'Daily');
    const [event,rows]=events[eventIndex];
    const row=rows[index];
    return typeof row==='string'?{event,prompt:row}:{event,...row};
  });
  let bots=4,skill='normal',chosen=day,scoresDay=day,open=false,timer;
  document.title='ScioKrillion · dev';
  const tab=document.createElement('button');
  tab.className='devTab';tab.type='button';tab.textContent='DEV';tab.setAttribute('aria-expanded','false');
  const panel=document.createElement('aside');
  panel.className='devTools';panel.hidden=true;panel.setAttribute('aria-label','Developer tools');
  document.body.append(tab,panel);
  tab.onclick=()=>{open=!open;panel.hidden=!open;tab.setAttribute('aria-expanded',String(open));if(open)render()};

  function status(){
    const v=hooks.view(),now=Date.now();
    const left=v.state==='play'||v.state==='descending'?Math.max(0,Math.round((v.deadline-now)/100)/10)+' s':'—';
    const rollover=Math.max(0,Math.floor((dailyStart(day+1)-now)/1000));
    return `<dl class="devStats">
      <dt>Build</dt><dd>${esc(build)}</dd>
      <dt>Today</dt><dd>day ${day} · played ${dateOf(day)}</dd>
      <dt>Next Daily</dt><dd>${[rollover/3600,rollover/60%60,rollover%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':')}</dd>
      <dt>Dive</dt><dd>${v.mode?esc(v.mode)+' day '+v.seed+' · '+esc(v.state)+' · event '+(v.round+1)+' · '+v.answers+' answered · '+v.score+' m':'not started'}</dd>
      <dt>Clock</dt><dd>${left}${dev.frozen!=null?' (frozen)':''}</dd>
      <dt>Judge</dt><dd>${v.seed===day||v.seed==null?'server (/api/dive)':'in browser'} · AI ${judgeUrl?'on':'off'}</dd>
    </dl>`;
  }

  // What the solo party is doing, with the flask's hidden timer that real rooms never show.
  function partyStatus(){
    const s=hooks.party.status();
    if(!s)return 'Not running.';
    if(s.phase!=='play')return s.phase==='over'?'Game over.':'In the lobby.';
    return `Round ${s.round} · ${s.left} left · `+(s.popsIn==null?'popped':`flask with ${esc(s.holder)} · pops in <b>${(s.popsIn/1000).toFixed(1)} s</b>${s.frozen?' (frozen)':''}`)+(s.promptIn==null?'':` · prompt time left ${Math.ceil(s.promptIn/1000)} s`);
  }
  function storage(){
    const rows=[];
    try{for(const key of Object.keys(localStorage).sort())if(key.startsWith('scioly-'))rows.push([key,localStorage.getItem(key).length])}catch{}
    return rows.map(([key,size])=>`<li><span>${esc(key)}</span><b>${size>1024?(size/1024).toFixed(1)+' KB':size+' B'}</b></li>`).join('')||'<li>Nothing saved.</li>';
  }

  function render(){
    const items=lineup(chosen);
    panel.innerHTML=`<div class="devHead"><h2>DEV TOOLS</h2><button type="button" data-dev="close" aria-label="Close developer tools">✕</button></div>
      <div data-dev-status>${status()}</div>
      <section><h3>Play a Daily</h3>
        <div class="devRow"><button type="button" data-dev="prev">◀</button><input type="number" data-dev="day" value="${chosen}" aria-label="Day number"><button type="button" data-dev="next">▶</button><button type="button" data-dev="today">TODAY</button></div>
        <p>Day ${chosen} · played ${dateOf(chosen)}${chosen===day?' (today)':chosen>day?' (upcoming)':' (past)'}</p>
        <div class="devRow"><button type="button" class="devGo" data-dev="play">PLAY FROM THE START</button><button type="button" data-dev="result">LAST DEV RESULT</button><button type="button" data-dev="random">RANDOM DIVE</button><button type="button" data-dev="floor">LAND ON THE OCEAN FLOOR</button></div>
      </section>
      <section><h3>Buffer Party, solo</h3>
        <p>The real game against bots, played in this browser. It uses no storage or AI checks, so answers that aren’t listed don’t count here.</p>
        <div class="devRow"><select data-dev="bots" aria-label="Number of bots">${[1,2,3,4,5,6,7,8,9].map(n=>`<option value="${n}" ${n===bots?'selected':''}>${n} bot${n>1?'s':''}</option>`).join('')}</select>
          <select data-dev="skill" aria-label="How good the bots are">${[['sharp','Never miss'],['normal','Miss sometimes'],['shaky','Miss half the time'],['silent','Never answer']].map(([value,label])=>`<option value="${value}" ${value===skill?'selected':''}>${label}</option>`).join('')}</select>
          <button type="button" class="devGo" data-dev="party">START</button></div>
        <p data-dev-party>${partyStatus()}</p>
        <label><input type="checkbox" data-dev="party-freeze" ${hooks.party.status()?.frozen?'checked':''}> Freeze the flask</label>
        <div class="devRow">${[['mine','GIVE ME THE FLASK'],['unstable','MAKE UNSTABLE'],['critical','MAKE CRITICAL'],['pop','POP NOW'],['heart','+1 HEART'],['win','WIN NOW']].map(([name,label])=>`<button type="button" data-dev="party-${name}">${label}</button>`).join('')}</div>
      </section>
      <section><h3>Sounds</h3>
        <p>Every sound in the game. These play here even while sound is off in Settings.</p>
        ${soundBoard.map(([group,list])=>`<p>${group}</p><div class="devRow">${list.map(([label,name,options])=>`<button type="button" data-dev="sound" data-sound="${esc(JSON.stringify([name,options??{}]))}">${label}</button>`).join('')}</div>`).join('')}
      </section>
      <section><h3>Clock</h3>
        <label><input type="checkbox" data-dev="freeze" ${dev.frozen!=null?'checked':''}> Freeze the round clock</label>
        <label><input type="checkbox" data-dev="skip" ${dev.skipCountdown?'checked':''}> Skip the 3 s countdown</label>
        <div class="devRow"><button type="button" data-dev="expire">RUN OUT THE CLOCK NOW</button></div>
      </section>
      <section><h3>Lineup for day ${chosen}</h3>
        <details><summary>Show prompts and Krillions (spoilers)</summary><ol class="devLineup">${items.map((item,i)=>`<li data-round="${i}"><small>${esc(item.event)}</small>${esc(item.prompt.split('\n').join(' · '))}<em>Loading answers…</em></li>`).join('')}</ol></details>
      </section>
      <section><h3>Test an answer</h3>
        <form class="devRow" data-dev="test"><select aria-label="Prompt to test">${items.map((item,i)=>`<option value="${i}">${i+1}. ${esc(item.event)}</option>`).join('')}</select><input data-dev="answer" placeholder="Answer…" autocomplete="off" aria-label="Answer to test"><button>CHECK</button></form>
        <output data-dev="verdict"></output>
      </section>
      <section><h3>Reset code</h3><div data-dev-reset>Loading…</div></section>
      <section><h3>Daily scores</h3>
        <div class="devRow"><button type="button" data-dev="scores-prev" aria-label="Day before">◀</button><input type="date" data-dev="scores-date" aria-label="Date to show scores for" min="${dateOf(FIRST_DAY)}" max="${dateOf(day)}"><button type="button" data-dev="scores-next" aria-label="Day after">▶</button><button type="button" data-dev="scores-today">TODAY</button></div>
        <div data-dev-scores aria-live="polite">Loading…</div></section>
      <section><h3>Buffer Party use and bans</h3><div data-dev-bans>Loading…</div></section>
      <section><h3>Removed scores</h3><div data-dev-removed>Loading…</div></section>
      <section><h3>AI judge usage</h3><div data-dev-ai>Loading…</div><div class="devRow"><button type="button" data-dev="ai">REFRESH</button></div></section>
      <section><h3>Server</h3><div class="devRow"><button type="button" data-dev="ping">PING /api/dive</button></div><output data-dev="ping"></output></section>
      <section><h3>Saved in this browser</h3>
        <ul class="devStore">${storage()}</ul>
        <div class="devRow"><button type="button" data-dev="clear-dev">CLEAR DEV SAVES</button><button type="button" data-dev="reset-real">RESET TODAY ON THE REAL SITE</button></div>
      </section>
      <section><h3>Errors (${dev.errors.length})</h3><pre class="devErrors">${esc(dev.errors.slice(-30).join('\n')||'None since this page loaded.')}</pre>
        <div class="devRow"><button type="button" data-dev="copy">COPY DEBUG INFO</button><button type="button" data-dev="lock">LOCK THIS DEVICE</button></div></section>`;
    const details=panel.querySelector('.devLineup');
    items.forEach((item,i)=>Promise.resolve(loadBank(item)).then(bank=>{
      const slot=details.children[i].querySelector('em');
      if(!bank){slot.textContent='Answer list unavailable';return}
      const krill=bank.find(entry=>entry.points===100);
      const counts=Object.keys(tierNames).map(Number).filter(n=>bank.some(entry=>entry.points===n)).map(n=>`<span style="color:${tierColors[n]}">${tierNames[n]} ${bank.filter(entry=>entry.points===n).length}</span>`).join(' · ');
      slot.innerHTML=`${bank.length} answers · ${counts}<br>Krillion: <b>${krill?esc(krill.canonical):'none'}</b>${krill?.fact?' — '+esc(krill.fact):krill?' (no fact)':''}`;
    }).catch(()=>{details.children[i].querySelector('em').textContent='Answer list unavailable'}));
    loadAi();
    loadResetCode();
    loadScores();
    loadBans();
    loadRemoved();
    clearInterval(timer);
    timer=setInterval(()=>{
      if(panel.hidden||!panel.isConnected){clearInterval(timer);return}
      panel.querySelector('[data-dev-status]').innerHTML=status();
      panel.querySelector('[data-dev-party]').innerHTML=partyStatus();
    },500);
  }

  // Today's reset code (api/dive.js resetCode): a player types it under today's results to play the
  // Daily again. Each Daily has its own; tomorrow's is shown so it can be handed out ahead of time.
  async function loadResetCode(){
    const box=panel.querySelector('[data-dev-reset]');
    if(!box)return;
    let r;
    try{r=await hooks.resetCode()}catch(error){box.textContent='Could not load the code: '+error.message;return}
    if(!box.isConnected)return;
    box.innerHTML=`<dl class="devStats">
        <dt>Today</dt><dd><b class="devCode">${esc(r.today)}</b> · day ${r.day}, played ${dateOf(r.day)}</dd>
        <dt>Tomorrow</dt><dd>${esc(r.tomorrow)} · works from midnight Pacific</dd>
      </dl>
      <div class="devRow"><button type="button" data-dev="copy-code">COPY TODAY’S CODE</button></div>
      <p>Players type it in the small box at the bottom of today’s results. It removes their finished game for today, from their browser and from the score curve, and starts the Daily again; the replay counts instead.${r.durable?'':' Storage isn’t durable here, so codes change when the server restarts.'}</p>`;
    box.querySelector('[data-dev=copy-code]').onclick=async e=>{try{await navigator.clipboard.writeText(r.today);e.target.textContent='COPIED'}catch{e.target.textContent=r.today}};
  }

  // Every score that counts for one Daily, best first: the same anonymous counts that draw the results
  // curve (api/dive.js spread, up to 15 seconds old). The server knows no names, only scores.
  async function loadScores(){
    const box=panel.querySelector('[data-dev-scores]');
    if(!box)return;
    const wanted=scoresDay,find=name=>panel.querySelector(`[data-dev=scores-${name}]`);
    find('date').value=dateOf(wanted);
    find('prev').disabled=wanted<=FIRST_DAY;
    find('next').disabled=wanted>=day;
    box.textContent='Loading…';
    let r;
    try{r=await hooks.scores(wanted)}catch(error){if(box.isConnected&&wanted===scoresDay)box.textContent='Could not load the scores: '+error.message;return}
    if(!box.isConnected||wanted!==scoresDay)return;
    const rows=Object.entries(r.spread).map(([points,n])=>[Number(points),n]).sort((a,b)=>b[0]-a[0]);
    const all=rows.flatMap(([points,n])=>Array(n).fill(points)),count=all.length;
    const label=`Day ${wanted} · played ${dateOf(wanted)}${wanted===day?' (today, so far)':''}`;
    const note=r.global?'':'<p>Storage isn’t durable here, so scores are lost when the server restarts.</p>';
    if(!count){box.innerHTML=`<p>${label}</p><p>No scores for this day.</p>${note}`;return}
    const average=Math.round(all.reduce((sum,points)=>sum+points,0)/count);
    const median=Math.round((all[Math.floor((count-1)/2)]+all[Math.ceil((count-1)/2)])/2);
    const medals=bearings.map(([lowest,,,[,award]],i)=>{
      const next=bearings[i+1]?.[0]??Infinity;
      return [award,next===Infinity?lowest+'+':lowest+'–'+(next-1),all.filter(points=>points>=lowest&&points<next).length];
    }).reverse();
    const most=Math.max(...rows.map(row=>row[1]));
    box.innerHTML=`<p>${label}</p>
      <dl class="devStats">
        <dt>Players</dt><dd>${count}</dd>
        <dt>Average</dt><dd>${average} pts · median ${median}</dd>
        <dt>Range</dt><dd>${all[count-1]} to ${all[0]} pts</dd>
      </dl>
      <h4>Distribution</h4>
      <div role="img" aria-label="Curve of the day’s scores, from 0 to 700 points">${curveMarkup(r.spread)}</div>
      <table class="devScores"><thead><tr><th scope="col">Medal</th><th scope="col" colspan="2">Players</th></tr></thead>
        <tbody>${medals.map(([name,range,n])=>`<tr><td>${esc(name)} <small>${range}</small></td><td>${n} (${Math.round(n/count*100)}%)</td><td><i style="width:${n/count*100}%"></i></td></tr>`).join('')}</tbody></table>
      <h4>Every score</h4>
      <div class="devScroll" tabindex="0" role="group" aria-label="Every score"><table class="devScores"><thead><tr><th scope="col">Points</th><th scope="col" colspan="2">Players</th></tr></thead>
        <tbody>${rows.map(([points,n])=>`<tr><td>${points}</td><td>${n}</td><td><i style="width:${n/most*100}%"></i></td></tr>`).join('')}</tbody></table></div>${note}`;
  }

  // Networks banned for a slur (party-slurs.js), with what was said, so a mistake can be undone.
  async function loadBans(lift){
    const box=panel.querySelector('[data-dev-bans]');
    if(!box)return;
    let r;
    try{r=await hooks.partyBans(lift)}catch(error){box.textContent='Could not load the bans: '+error.message;return}
    if(!box.isConnected)return;
    const share=kind=>`${r.used[kind].toLocaleString()} of ${r.used.soft[kind].toLocaleString()} (${Math.round(r.used[kind]/r.used.soft[kind]*100)}%)`;
    box.innerHTML=`<p>Used today: ${share('commands')} database commands, ${share('calls')} server calls. At 100% of either, no new game starts until midnight Pacific. This can be a minute behind. ${r.cloudflare?'The Cloudflare server is up; its use is on Cloudflare’s dashboard.':'The Cloudflare server did not answer.'}</p><ul class="devStore">${r.bans.map(ban=>`<li><span>${esc(ban.where)}${ban.name?' by '+esc(ban.name):''}: “${esc(ban.text)}” <small>until ${esc(new Date(ban.until).toLocaleString())}</small></span><button type="button" data-dev-lift="${esc(ban.id)}">LIFT</button></li>`).join('')||'<li>Nobody is banned right now.</li>'}</ul>
      <p>A slur in the chat, an answer or a name bans that network from Buffer Party for 24 hours. That can be a whole school’s Wi-Fi. The Daily isn’t affected.</p>`;
    for(const button of box.querySelectorAll('[data-dev-lift]'))button.onclick=()=>{button.disabled=true;loadBans(button.dataset.devLift)};
  }

  // Abnormal scores kept off the curves (abnormal-scores.js), newest Daily first.
  async function loadRemoved(){
    const box=panel.querySelector('[data-dev-removed]');
    if(!box)return;
    let r;
    try{r=await hooks.removedScores()}catch(error){box.textContent='Could not load the list: '+error.message;return}
    if(!box.isConnected)return;
    box.innerHTML=`<ul class="devStore">${r.removed.slice(0,100).map(item=>`<li><span>day ${item.day} · played ${dateOf(item.day)}</span><b>${item.points} pts</b></li>`).join('')||'<li>None so far.</li>'}</ul>
      <p>${r.removed.length} in all. Scores of 600 or more, or with four or more Krillions, are kept off the curve. A daily check catches any that slipped in.</p>`;
  }

  // The site's own count of AI judge calls (judge.js recordUsage). Google doesn't report remaining quota
  // through the API, so the limits themselves are linked, not shown.
  async function loadAi(){
    const box=panel.querySelector('[data-dev-ai]');
    if(!box)return;
    box.textContent='Loading…';
    let u;
    try{u=await hooks.aiUsage()}catch(error){box.textContent='Could not load usage: '+error.message;return}
    if(!box.isConnected)return;
    const n=value=>Number(value).toLocaleString('en-US');
    const ago=at=>{const m=Math.round((Date.now()-at)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
    const rest=r=>{const m=Math.ceil((r.until-Date.now())/60000);return (m<=1?'under a minute':m<120?m+' min':Math.round(m/60)+' h')+(r.reason?' · '+r.reason:'')};
    const [t]=u.days;
    box.innerHTML=`<dl class="devStats">
        <dt>Model</dt><dd>${u.configured?esc(u.provider+' · '+(u.model||'?')):'No AI key set (judging is off)'}</dd>
        <dt>Today</dt><dd>${n(t.requests)} requests · ${n(t.judged)} answers judged · ${n(t.tokens)} tokens</dd>
        <dt>Refused</dt><dd>${t.limited?`<b style="color:#ff7a7a">${n(t.limited)} rate-limited (429)</b>`:'0 rate-limited'} · ${n(t.errors)} failed</dd>
        <dt>Models</dt><dd>${(u.models||[]).map((m,i)=>`${i?' → ':''}${esc(m.model)} <b style="color:${m.rest?'#ff7a7a':'inherit'}">(${n(m.judged)} today${m.rest?', resting '+esc(rest(m.rest)):''})</b>`).join('')||'—'}</dd>
        <dt>Per minute</dt><dd>${n(u.minute.now)} this minute · ${n(u.minute.previous)} last minute</dd>
        <dt>Last error</dt><dd>${u.lastError?esc(ago(u.lastError.at)+': '+u.lastError.message):'none'}</dd>
      </dl>
      <ul class="devStore">${u.days.map(d=>`<li><span>day ${d.day}${d.day===day?' (today)':''}</span><b>${n(d.requests)} req · ${n(d.judged)} judged${d.limited?' · '+n(d.limited)+' × 429':''}</b></li>`).join('')}</ul>
      <p>These are this site’s own counts (answers already judged are reused and cost nothing). Days reset at midnight Pacific, like Google’s daily quota. Each model has its own free quota: when one is rate-limited, it rests (until midnight Pacific for a daily limit) and the next in line judges instead. ${u.durable?'':'Storage isn’t durable here, so counts reset when the server restarts. '}Your actual limits and Google’s usage graphs: <a href="https://aistudio.google.com/" target="_blank" rel="noopener">Google AI Studio</a> (usage and rate limits) · <a href="https://ai.google.dev/gemini-api/docs/rate-limits" target="_blank" rel="noopener">limits by tier</a>.</p>`;
  }

  panel.addEventListener('click',async e=>{
    const action=e.target.closest('button')?.dataset.dev;
    if(!action)return;
    if(action==='close'){tab.click();return}
    if(action==='lock'){if(confirm('Sign this browser out of the dev tools? The password will be needed again.'))hooks.lock();return}
    if(action==='prev'||action==='next'||action==='today'){chosen=action==='today'?day:chosen+(action==='next'?1:-1);render();return}
    if(action.startsWith('scores-')){
      scoresDay=action==='scores-today'?day:Math.min(day,Math.max(FIRST_DAY,scoresDay+(action==='scores-next'?1:-1)));
      loadScores();return;
    }
    if(action==='sound'){hooks.sound(...JSON.parse(e.target.closest('button').dataset.sound));return}
    if(action==='party'){
      await hooks.party.start({bots,skill});
      // A wide window shows the game beside the tools; on a phone they would cover it.
      if(innerWidth<1000)tab.click();else render();
      return;
    }
    if(action.startsWith('party-')){
      if(!hooks.party.control(action.slice(6)))panel.querySelector('[data-dev-party]').textContent='That needs a flask in play. Start a game, or wait for the next flask.';
      else if(innerWidth<1000)tab.click();
      return;
    }
    if(action==='play'){tab.click();hooks.play(chosen);return}
    if(action==='floor'){tab.click();hooks.floor(chosen);return}
    if(action==='random'){tab.click();hooks.play(Math.floor(Math.random()*90000)+1000);return}
    if(action==='result'){if(hooks.showResult(chosen))tab.click();else e.target.textContent='NO DEV RESULT FOR THIS DAY';return}
    if(action==='expire'){hooks.expire();tab.click();return}
    if(action==='ai'){loadAi();return}
    if(action==='ping'){
      const out=panel.querySelector('output[data-dev=ping]'),start=performance.now();
      out.textContent='Pinging…';
      try{const reply=await hooks.server();out.textContent=Math.round(performance.now()-start)+' ms · '+JSON.stringify(reply)}
      catch(error){out.textContent='Failed after '+Math.round(performance.now()-start)+' ms: '+error.message}
      return;
    }
    if(action==='clear-dev'){
      if(!confirm('Clear every dev save (results, streak, log, progress)?'))return;
      for(const key of Object.keys(localStorage))if(key.startsWith('scioly-dev-'))localStorage.removeItem(key);
      render();return;
    }
    if(action==='reset-real'){
      if(!confirm('Remove today’s saved result and in-progress dive from the real site in this browser, so today’s Daily can be played there again? The streak is left as it is.'))return;
      localStorage.removeItem('scioly-daily-'+day);localStorage.removeItem('scioly-progress-'+day);
      render();return;
    }
    if(action==='copy'){
      const info={build,day,date:dateOf(day),chosen,view:hooks.view(),dev:{frozen:dev.frozen,skipCountdown:dev.skipCountdown},viewport:[innerWidth,innerHeight,devicePixelRatio],agent:navigator.userAgent,errors:dev.errors};
      try{await navigator.clipboard.writeText(JSON.stringify(info,null,1));e.target.textContent='COPIED'}catch{e.target.textContent='COPY FAILED'}
    }
  });
  panel.addEventListener('change',e=>{
    const what=e.target.dataset.dev;
    if(what==='day'){const value=Number(e.target.value);if(Number.isInteger(value)&&value>0&&value<100000){chosen=value;render()}}
    if(what==='bots')bots=Number(e.target.value);
    if(what==='skill'){skill=e.target.value;hooks.party.control('skill',skill)}
    if(what==='party-freeze'&&!hooks.party.control('freeze',e.target.checked))e.target.checked=false;
    if(what==='scores-date'){
      for(let d=day;d>=FIRST_DAY;d--)if(dateOf(d)===e.target.value){scoresDay=d;break}
      loadScores();
    }
    if(what==='freeze'){const v=hooks.view();dev.frozen=e.target.checked?(v.state==='play'?Math.max(0,v.deadline-Date.now()):25000):null}
    if(what==='skip'){dev.skipCountdown=e.target.checked;try{localStorage.setItem('scioly-dev-options',JSON.stringify({skipCountdown:dev.skipCountdown}))}catch{}}
  });
  panel.addEventListener('submit',async e=>{
    e.preventDefault();
    const form=e.target,out=panel.querySelector('output[data-dev=verdict]');
    const item=lineup(chosen)[Number(form.querySelector('select').value)];
    const answer=form.querySelector('input').value.trim();
    if(!answer)return;
    out.textContent='Checking…';
    try{
      const [judge]=await Promise.all([guestApi(),loadBank(item)]);
      const verdict=await judge({action:'validate',answer,prompt:item.prompt},item);
      out.innerHTML=verdict.status==='valid'
        ?`<b style="color:${tierColors[verdict.points]}">${esc(tierNames[verdict.points]||verdict.points)} (+${verdict.points})</b> · ${esc(verdict.canonical||answer)}${verdict.judged?' · AI-checked':''}`
        :verdict.status==='suggestion'?'Did you mean <b>'+esc(verdict.suggestion)+'</b>?'
        :esc(verdict.status==='unverified'?'Not on the list, and the AI judge gave no verdict (it only judges today’s prompts).':'Not accepted.');
    }catch(error){out.textContent='Check failed: '+error.message}
  });
}
