#!/usr/bin/env python3
"""Backlog item 7 (page side): emit a `padwork_result` event when a scored round ends. COUNTS ONLY: no video, landmarks, images or identity.
  - window CustomEvent 'tm-padwork-result' (detail = payload) for any embedding code on the same page
  - window.parent.postMessage(payload, location.origin) when embedded in a same-origin iframe
XP is informational (`prototypeXp`); the app recomputes it (see app-integration/padwork-result.js). Warm-up rounds emit nothing.
Idempotent. Usage: python3 tools/result_event.py [dist-dir]"""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
MODULE = r"""/* TM-RESULT v1: counts-only round result for the app (contract: app-integration/README.md) */
(()=>{
 const MODE={pads:'pad_work',defense:'defense',combo:'boxing_combo',kickcheck:'kick_checks'},DIFF={Slowest:'easy',Slow:'easy',Normal:'normal',Fast:'hard'};
 const baseFinish=finish;let lastStamp=-1;
 finish=function(early=false){
  const wasWarm=!!(warming||warmStep),startedAtMs=Date.now();
  baseFinish(early);
  try{
   if(wasWarm||state!=='result'||!out||stamp===lastStamp)return;lastStamp=stamp;
   const hit=out.hit||0,miss=out.miss||0,seen=hit+miss,total=Math.round(RULE.round/1000),left=Math.max(0,Math.min(total,out.left||0)),sec=early?total-left:total;
   const p={v:1,type:'padwork_result',id:(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():String(startedAtMs)+'-'+Math.random().toString(36).slice(2)),
    feature:'practice_mode',mode:MODE[drill]||'pad_work',discipline:drill==='kickcheck'?'Kickboxing':'Boxing',difficulty:DIFF[pace.label]||'easy',
    input:mode==='camera'?'camera':'touch',roundsPlanned:1,roundsCompleted:early?0:1,activeSeconds:sec,endedEarly:!!early,
    strikesCalled:seen,strikesLanded:hit,accuracy:seen?+(hit/seen).toFixed(3):0,cleanRounds:!early&&seen>=6&&hit/seen>=.8?1:0,
    cameraVerified:mode==='camera',prototypeXp:hit*5+(out.best||0)*2,
    startedAt:new Date(startedAtMs-sec*1000).toISOString(),endedAt:new Date(startedAtMs).toISOString()};
   window.TMLastResult=p;
   try{window.dispatchEvent(new CustomEvent('tm-padwork-result',{detail:p}));}catch{}
   try{if(window.parent&&window.parent!==window)window.parent.postMessage(p,location.origin);}catch{}
  }catch{}
 };
})();
"""
ANCHOR = "\nrequestAnimationFrame(frame);\n"
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8')
    if 'TM-RESULT v1' in t: print('already', rel); continue
    assert t.count(ANCHOR) == 1, rel
    f.write_text(t.replace(ANCHOR, "\n" + MODULE + "requestAnimationFrame(frame);\n"), encoding='utf8'); print('result event', rel)
