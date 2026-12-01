// Troubleshooting tools for the unlisted /dev page. The page runs the real game with its own saves
// (scioly-dev-), so any Daily can be played again and again. Today's answers are judged by the real
// server, other days' in the browser; dev dives never count toward global stats.
// This file is not part of the game bundle: api/dive.js sends it only after the dev password is
// accepted (action dev-tools), and game.js runs it, so it imports nothing and gets all it needs in hooks.
const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function mountDevTools(hooks){
  const {day,dev,loadBank,tierNames,tierColors,selection,events,dailyStart,playDay,judgeUrl,guestApi,build}=hooks;
  const dateOf=d=>new Date(playDay(d)*86400000).toISOString().slice(0,10);
  const lineup=d=>Array.from({length:7},(_,i)=>{
    const [eventIndex,index]=selection(events,d,i,undefined,'Daily');
    const [event,rows]=events[eventIndex];
    const row=rows[index];
    return typeof row==='string'?{event,prompt:row}:{event,...row};
  });
  let chosen=day,open=false,timer;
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
        <div class="devRow"><button type="button" class="devGo" data-dev="play">PLAY FROM THE START</button><button type="button" data-dev="result">LAST DEV RESULT</button><button type="button" data-dev="random">RANDOM DIVE</button></div>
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
    clearInterval(timer);
    timer=setInterval(()=>{
      if(panel.hidden||!panel.isConnected){clearInterval(timer);return}
      panel.querySelector('[data-dev-status]').innerHTML=status();
    },500);
  }

  panel.addEventListener('click',async e=>{
    const action=e.target.closest('button')?.dataset.dev;
    if(!action)return;
    if(action==='close'){tab.click();return}
    if(action==='lock'){if(confirm('Sign this browser out of the dev tools? The password will be needed again.'))hooks.lock();return}
    if(action==='prev'||action==='next'||action==='today'){chosen=action==='today'?day:chosen+(action==='next'?1:-1);render();return}
    if(action==='play'){tab.click();hooks.play(chosen);return}
    if(action==='random'){tab.click();hooks.play(Math.floor(Math.random()*90000)+1000);return}
    if(action==='result'){if(hooks.showResult(chosen))tab.click();else e.target.textContent='NO DEV RESULT FOR THIS DAY';return}
    if(action==='expire'){hooks.expire();tab.click();return}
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
