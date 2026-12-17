/* ===== TM SESSION LAYER v0.3 =====
   Persistence, personal bests, streaks, 3-round rest-interval workout, and the
   app-integration result event. Additive: it wraps begin/finish/showSetup and
   injects a little DOM. If anything here throws, the core drills run unchanged.
   Source of truth lives in src/session-layer.js; build.mjs injects it. */
(()=>{
 const LOG_KEY='tm-padwork-log-v1',KEEP=300,CLEAN_ACC=80,CLEAN_MIN=6,ROUNDS=3,REST=30,ROUND_SEC=60,DAY=864e5;
 const DRILL_ID={pads:'pad_work',defense:'defense',combo:'boxing_combo'};
 const DIFF={Slowest:'easy',Slow:'easy',Normal:'normal',Fast:'hard'};

 /* ---------- pure helpers (exported for tests) ---------- */
 const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
 const readLog=()=>{try{const a=JSON.parse(localStorage.getItem(LOG_KEY));return Array.isArray(a)?a:[];}catch{return [];}};
 const writeLog=a=>{try{localStorage.setItem(LOG_KEY,JSON.stringify(a.slice(-KEEP)));return true;}catch{return false;}};
 const streakDays=(log,now=Date.now())=>{const days=new Set(log.map(r=>dayKey(r.t)));let n=0;const d=new Date(now);if(!days.has(dayKey(d)))d.setDate(d.getDate()-1);while(days.has(dayKey(d))){n++;d.setDate(d.getDate()-1);}return n;};
 const weekDays=(log,now=Date.now())=>new Set(log.filter(r=>r.t>now-7*DAY).map(r=>dayKey(r.t))).size;
 const metricOf=r=>r.d==='combo'?r.score:r.hit;
 const bestBefore=(log,r)=>log.filter(x=>x.d===r.d&&x.m===r.m&&!x.early).reduce((b,x)=>Math.max(b,metricOf(x)),-1);
 const sum=(a,k)=>a.reduce((n,r)=>n+(r[k]||0),0);
 const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
 const summarize=(o,ctx,early,now=Date.now())=>{
  const hit=o.hit||0,miss=o.miss||0,seen=hit+miss,acc=seen?Math.round(100*hit/seen):0;
  return {t:now,d:ctx.drill,m:ctx.mode,pace:ctx.pace,hit,miss,acc,best:o.best||0,score:o.score||0,
   xp:hit*5+(o.best||0)*2,sec:early?Math.max(0,ROUND_SEC-(o.left||0)):ROUND_SEC,early:!!early,
   clean:!early&&seen>=CLEAN_MIN&&acc>=CLEAN_ACC,cam:ctx.mode==='camera'};
 };
 /* Contract for the app (see ../README integration notes). XP is NOT sent as
    authoritative: the app recomputes it from activeSeconds/difficulty/outcome. */
 const payload=(rs,planned)=>{
  const hit=sum(rs,'hit'),seen=hit+sum(rs,'miss'),last=rs[rs.length-1];
  return {v:1,type:'padwork_result',feature:'practice_mode',mode:DRILL_ID[rs[0].d]||'pad_work',discipline:'Boxing',
   difficulty:DIFF[rs[0].pace]||'easy',roundsPlanned:planned,roundsCompleted:rs.filter(r=>!r.early).length,
   activeSeconds:sum(rs,'sec'),endedEarly:rs.some(r=>r.early),strikesCalled:seen,strikesLanded:hit,
   accuracy:seen?+(hit/seen).toFixed(3):0,cleanRounds:rs.filter(r=>r.clean).length,
   cameraVerified:rs.every(r=>r.cam),prototypeXp:sum(rs,'xp'),
   startedAt:new Date(rs[0].t-rs[0].sec*1000).toISOString(),endedAt:new Date(last.t).toISOString()};
 };
 const emit=p=>{
  try{window.dispatchEvent(new CustomEvent('tm-padwork-result',{detail:p}));}catch{}
  try{if(window.parent&&window.parent!==window)window.parent.postMessage(p,location.origin);}catch{}
 };
 try{window.TMSession={dayKey,streakDays,weekDays,metricOf,bestBefore,summarize,payload,mmss,CLEAN_ACC,CLEAN_MIN,ROUNDS,REST};}catch{}

 /* ---------- DOM + wrappers (all-or-nothing) ---------- */
 try{
  const css=document.createElement('style');
  css.textContent='#workoutOption{display:flex;min-height:44px;align-items:center;gap:8px;font-size:14px;margin-top:5px}#workoutOption input{accent-color:#fde047;width:20px;height:20px}'
   +'#pbBanner{margin:6px 0;padding:8px 10px;border:1px solid #fde047;border-radius:6px;background:#2b2108;color:#fde047;font:900 14px monospace;letter-spacing:.08em;text-align:center}'
   +'#restBox{margin:10px 0;padding:10px;border:1px solid #9af6dc;border-radius:7px;background:#10091d}#restText{margin:0 0 8px;font:800 14px monospace;color:#9af6dc;text-align:center}#restGo{width:100%;min-height:48px}';
  document.head.append(css);
  $('warmup').parentElement.insertAdjacentHTML('afterend','<label id="workoutOption"><input id="workoutMode" type="checkbox"> 3-round workout · 30 s rest between rounds</label>');
  $('metrics').insertAdjacentHTML('beforebegin','<div id="pbBanner" role="status" aria-live="polite" hidden></div>');
  $('metrics').insertAdjacentHTML('afterend','<div id="restBox" hidden><p id="restText" role="status" aria-live="polite"></p><button id="restGo" class="primary" type="button"></button></div>');

  const W={on:false,rounds:[],resuming:false,timer:0};
  const baseBegin=begin,baseFinish=finish,baseShow=showSetup;
  const row=(k,val)=>{const e=document.createElement('span'),b=document.createElement('b');b.textContent=val;e.append(k,b);return e;};
  const cancel=()=>{clearInterval(W.timer);W.on=false;W.rounds=[];W.resuming=false;$('restBox').hidden=true;$('pbBanner').hidden=true;};

  function launch(){
   clearInterval(W.timer);$('restBox').hidden=true;$('pbBanner').hidden=true;$('result').hidden=true;
   if(mode==='touch'){baseBegin('touch');return;}
   W.resuming=true; /* camera: re-run the consented camera flow; the OS permission persists */
   Promise.resolve($('accept').onclick()).catch(()=>{}).finally(()=>{W.resuming=false;if(state==='setup')cancel();});
  }
  function startRest(){
   const txt=$('restText'),go=$('restGo'),n=W.rounds.length+1;let left=REST;
   $('restBox').hidden=false;go.textContent='START ROUND '+n+' NOW';go.onclick=launch;
   const paint=()=>{txt.textContent='REST '+left+' S · NEXT: ROUND '+n+' OF '+ROUNDS+(mode==='camera'?' · GET BACK IN POSITION, THEN TAP START':'');};
   paint();clearInterval(W.timer);
   W.timer=setInterval(()=>{
    left--;
    if(left>0&&left<=3){try{tone(660,.08);}catch{}}
    if(left<=0){if(mode==='touch')launch();else{clearInterval(W.timer);txt.textContent='READY · TAP START ROUND '+n;}}
    else paint();
   },1000);
  }
  function afterRound(early){
   if(!out)return;
   const r=summarize(out,{drill,mode,pace:pace.label},early);
   const real=r.hit+r.miss>0;
   const log=readLog(),prev=bestBefore(log,r);
   let saved=true;
   if(real){log.push(r);saved=writeLog(log);if(W.on)W.rounds.push(r);}
   const more=W.on&&!early&&real&&W.rounds.length<ROUNDS;
   const workoutDone=W.on&&!more&&W.rounds.length>0;
   if(!more&&real)emit(payload(W.on&&W.rounds.length?W.rounds:[r],W.on?ROUNDS:1));

   /* personal-best banner */
   const b=$('pbBanner'),score=metricOf(r);
   if(!real||early){b.hidden=true;}
   else if(prev<0){b.hidden=false;b.textContent='FIRST RECORDED ROUND · THE BAR IS SET';}
   else if(score>prev){b.hidden=false;b.textContent='NEW PERSONAL BEST · +'+(score-prev);}
   else b.hidden=true;

   /* extra result rows */
   const m=$('metrics');
   if(workoutDone){
    const rs=W.rounds,h=sum(rs,'hit'),s=h+sum(rs,'miss');
    $('resultTitle').textContent=rs.length>=ROUNDS?'WORKOUT COMPLETE':'WORKOUT ENDED EARLY';
    m.replaceChildren(row('ROUNDS',rs.length+' / '+ROUNDS),row('TOTAL HITS',h),row('ACCURACY',(s?Math.round(100*h/s):0)+'%'),
     row('BEST STREAK',Math.max(...rs.map(x=>x.best))),row('CLEAN ROUNDS',rs.filter(x=>x.clean).length+' / '+rs.length),
     row('WORKOUT XP',sum(rs,'xp')),row('ACTIVE TIME',mmss(sum(rs,'sec'))));
   }else if(more){
    $('resultTitle').textContent='ROUND '+W.rounds.length+' OF '+ROUNDS+' COMPLETE';
   }
   if(real&&!early&&!workoutDone)m.append(row('CLEAN ROUND',r.clean?'✓':'—'));
   const life=sum(log,'hit'),st=streakDays(log);
   m.append(row('DAY STREAK',st),row('DAYS THIS WEEK',weekDays(log)+' / 7'),row('LIFETIME PUNCHES',life));
   status(saved?'SAVED ON THIS DEVICE ONLY. NOTHING IS UPLOADED.':'COULD NOT SAVE: BROWSER STORAGE IS BLOCKED.');

   if(more)startRest();else if(W.on)W.on=false;
  }

  begin=function(kind){if(!W.on&&$('workoutMode').checked){W.on=true;W.rounds=[];}baseBegin(kind);};
  finish=function(early=false){baseFinish(early);try{afterRound(!!early);}catch(e){if(typeof console!=='undefined')console.warn('session layer',e);}};
  showSetup=function(note){if(!W.resuming)cancel();baseShow(note);};
 }catch(e){if(typeof console!=='undefined')console.warn('session layer disabled',e);}
})();
/* ===== END TM SESSION LAYER ===== */
