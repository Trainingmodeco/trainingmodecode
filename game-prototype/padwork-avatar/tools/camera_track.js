/* TM-TRACK v2 core: strike and defence recognition from MediaPipe pose landmarks, for every discipline (CAMERA-TRACKING.md).
   Pure code, no DOM: the page feeds it each pose result, the harness (harness/evaluate.mjs) feeds it recorded landmarks.
   Units: image landmarks are put in a square space (x times the frame's aspect ratio) and divided by the user's own torso
   length (shoulder centre to hip centre), so distance from the camera does not move a threshold. Anatomical left/right
   come from the model (never mirrored); lead/rear follow the stance. A One Euro filter takes jitter out of a still pose
   and lets a fast strike through with little lag. Every limb keeps a slow 'rest' position (its guard); a strike is an
   excursion away from rest and back. It is reported at its peak with the shape it had there, and a cue accepts a
   strike by limb, side and shape. Everything here is a heuristic tuned on a small set of clips (CAMERA-TRACKING.md). */
var TMTrackCore=(()=>{
'use strict';
const P={ /* tuned with the harness; see CAMERA-TRACKING.md */
 minCutoff:1.2,beta:.35,dCutoff:1.0,  /* One Euro filter (frequency in Hz, beta per unit of speed in torso lengths/s) */
 vis:.5,                              /* a landmark under this visibility is not trusted */
 armOn:.42,armPeak:.55,armSpeed:2.2,  /* arm excursion: start, minimum peak (torso lengths), minimum peak speed (torso/s) */
 legOn:.30,legPeak:.42,legSpeed:1.6,
 restRate:.9,                         /* rest follows a still limb at this rate (1/s) */
 maxGap:180                           /* ms without the limb ends an excursion without an event */
};
const SIDE={L:{s:11,e:13,w:15,h:23,k:25,a:27,heel:29,toe:31,idx:19,pinky:17},R:{s:12,e:14,w:16,h:24,k:26,a:28,heel:30,toe:32,idx:20,pinky:18}};
const other=s=>s==='L'?'R':'L';
function oneEuro(){let x=null,dx=0,t=0;const a=(c,dt)=>{const r=2*Math.PI*c*dt;return r/(r+1);};
 return {f(v,ts,scale){if(x===null||!(ts>t)){x=v;dx=0;t=ts;return v;}const dt=Math.min(.2,(ts-t)/1000);t=ts;
  const d=(v-x)/dt,ad=a(P.dCutoff,dt);dx=dx+ad*(d-dx);const cut=P.minCutoff+P.beta*Math.abs(dx)/Math.max(1e-6,scale);
  x=x+a(cut,dt)*(v-x);return x;},reset(){x=null;}};}
const hyp=Math.hypot;
function ang(a,b,c){const u=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],v=[c[0]-b[0],c[1]-b[1],c[2]-b[2]],d=hyp(...u)*hyp(...v);
 return d>1e-6?Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/d)))*180/Math.PI:NaN;}
function median(a){if(!a.length)return NaN;const b=[...a].sort((x,y)=>x-y);return b[b.length>>1];}

/* One tracker per camera session. push() takes one frame: {t (ms), lm: 33 x [x,y,z,visibility] in 0..1 image units,
   wl: 33 x [x,y,z] world metres (optional), aspect: width/height}. It returns the strikes that peaked on this frame. */
function create(){
 const filt=[],wfilt=[];let scaleHist=[],scale=NaN,wscale=NaN,last=null,lastT=-1,level=NaN;const limbs={};
 for(let i=0;i<33;i++){filt.push([oneEuro(),oneEuro()]);wfilt.push([oneEuro(),oneEuro(),oneEuro()]);}
 const state={frames:0,scale:NaN,ok:[],pts:null,world:null,events:[]};
 function reset(){for(const f of filt)f.forEach(g=>g.reset());for(const f of wfilt)f.forEach(g=>g.reset());scaleHist=[];scale=wscale=NaN;last=null;lastT=-1;level=NaN;for(const k in limbs)delete limbs[k];}
 function limb(key){return limbs[key]??={rest:null,ex:null,lastSeen:-1,prev:null,speed:0};}
 function push(fr){
  const t=fr.t,lm=fr.lm,asp=fr.aspect||1;
  if(!lm){state.ok=[];state.pts=null;return [];}
  if(lastT>=0&&t-lastT>400)reset();
  /* 1) filter in square image units */
  const ok=lm.map(p=>p&&(p[3]??1)>=P.vis&&p[0]>-.05&&p[0]<1.05&&p[1]>-.05&&p[1]<1.05);
  const rawScale=hyp((lm[11][0]+lm[12][0]-lm[23][0]-lm[24][0])*asp/2,(lm[11][1]+lm[12][1]-lm[23][1]-lm[24][1])/2);
  if(ok[11]&&ok[12]&&ok[23]&&ok[24]&&rawScale>.03){scaleHist.push(rawScale);if(scaleHist.length>45)scaleHist.shift();scale=median(scaleHist);}
  else if(!(scale>0)&&ok[11]&&ok[12]){scale=hyp((lm[11][0]-lm[12][0])*asp,lm[11][1]-lm[12][1])*1.25;}
  if(!(scale>0)){state.ok=ok;state.pts=null;return [];}
  const pts=lm.map((p,i)=>[filt[i][0].f(p[0]*asp,t,scale),filt[i][1].f(p[1],t,scale),p[2]]);
  let world=null;
  if(fr.wl){world=fr.wl.map((p,i)=>[wfilt[i][0].f(p[0],t,1),wfilt[i][1].f(p[1],t,1),wfilt[i][2].f(p[2],t,1)]);
   const ws=hyp((world[11][0]+world[12][0]-world[23][0]-world[24][0])/2,(world[11][1]+world[12][1]-world[23][1]-world[24][1])/2,(world[11][2]+world[12][2]-world[23][2]-world[24][2])/2);
   if(ws>.15)wscale=Number.isFinite(wscale)?wscale*.95+ws*.05:ws;}
  state.frames++;state.scale=scale;state.ok=ok;state.pts=pts;state.world=world;state.t=t;
  const dt=lastT>=0?Math.max(1,t-lastT)/1000:1/30;lastT=t;
  const sh=[(pts[11][0]+pts[12][0])/2,(pts[11][1]+pts[12][1])/2],hip=[(pts[23][0]+pts[24][0])/2,(pts[23][1]+pts[24][1])/2];
  if(!(level>0))level=sh[1];level+=(sh[1]-level)*Math.min(1,.6*dt);const levelDrop=(sh[1]-level)/scale;
  const evs=[];
  /* 2) each limb: relative position, rest, excursion */
  for(const side of ['L','R']){
   const I=SIDE[side];
   /* arm: the wrist (or the fist front) relative to the shoulder centre */
   if(ok[I.w]&&ok[I.e]&&ok[I.s]){
    const w=pts[I.w],e=pts[I.e],s=pts[I.s];
    const rel=[(w[0]-sh[0])/scale,(w[1]-sh[1])/scale],erel=[(e[0]-sh[0])/scale,(e[1]-sh[1])/scale];
    const wd=world?[(world[I.w][2]-(world[11][2]+world[12][2])/2)/(wscale||.5)]:[0];
    const f={rel,erel,depth:wd[0],elbow:world?ang(world[I.s],world[I.e],world[I.w]):ang([s[0],s[1],0],[e[0],e[1],0],[w[0],w[1],0]),
     elbow2d:ang([s[0],s[1],0],[e[0],e[1],0],[w[0],w[1],0]),reach:hyp(w[0]-s[0],w[1]-s[1])/scale,
     wristH:(w[1]-sh[1])/scale,wristToHip:(w[1]-hip[1])/scale,levelDrop,inward:(side==='L'?-1:1)*0 /* set below */};
    /* inward = toward the other shoulder, in image x (sign independent of mirroring) */
    const os=pts[SIDE[other(side)].s];f.inward=((w[0]-s[0])*Math.sign(os[0]-s[0]))/scale;f.einward=((e[0]-s[0])*Math.sign(os[0]-s[0]))/scale;
    f.nose=ok[0]?[(w[0]-pts[0][0])/scale,(w[1]-pts[0][1])/scale]:null;
    step('arm'+side,'arm',side,[rel[0],rel[1],wd[0]*.8],[erel[0],erel[1]],f,t,dt,evs);
   }else gap('arm'+side,t);
   /* leg: knee and ankle relative to the hip centre */
   if(ok[I.k]&&ok[I.h]){
    const k=pts[I.k],a=ok[I.a]?pts[I.a]:null,h=pts[I.h];
    const krel=[(k[0]-hip[0])/scale,(k[1]-hip[1])/scale],arel=a?[(a[0]-hip[0])/scale,(a[1]-hip[1])/scale]:null;
    const f={krel,arel,knee:world&&a?ang(world[I.h],world[I.k],world[I.a]):a?ang([h[0],h[1],0],[k[0],k[1],0],[a[0],a[1],0]):NaN,
     knee2d:a?ang([h[0],h[1],0],[k[0],k[1],0],[a[0],a[1],0]):NaN,
     ankleDepth:world&&a?(world[I.a][2]-(world[23][2]+world[24][2])/2)/(wscale||.5):0,
     kneeDepth:world?(world[I.k][2]-(world[23][2]+world[24][2])/2)/(wscale||.5):0,
     shinMid:a?(((k[1]+a[1])/2)-hip[1])/scale:NaN,ankleH:a?(a[1]-hip[1])/scale:NaN,kneeH:(k[1]-hip[1])/scale,
     shoulderLine:(sh[1]-hip[1])/scale,otherAnkle:ok[SIDE[other(side)].a]?(pts[SIDE[other(side)].a][1]-hip[1])/scale:NaN,
     shoulderW:hyp(pts[11][0]-pts[12][0],pts[11][1]-pts[12][1])/scale};
    const vec=arel?[krel[0]*.6,krel[1]*.6,arel[0],arel[1]]:[krel[0],krel[1]];
    step('leg'+side,'leg',side,vec,null,f,t,dt,evs,!arel);
   }else gap('leg'+side,t);
  }
  last={t,pts};
  for(const e of evs)state.events.push(e);
  if(state.events.length>40)state.events.splice(0,state.events.length-40);
  return evs;
 }
 function gap(key,t){const L=limb(key);if(L.ex&&t-L.lastSeen>P.maxGap)L.ex=null;L.prev=null;}
 function step(key,kind,side,vec,evec,f,t,dt,evs,partial){
  const L=limb(key);L.lastSeen=t;
  if(L.partial!==!!partial){L.rest=null;L.ex=null;L.prev=null;L.partial=!!partial;}
  if(!L.rest||L.rest.length!==vec.length){L.rest=vec.slice();L.prev=vec;return;}
  const speed=L.prev?hyp(...vec.map((v,i)=>v-L.prev[i]))/dt:0;L.prev=vec;L.speed=speed;
  let d=hyp(...vec.map((v,i)=>v-L.rest[i]));
  if(kind==='arm'&&evec&&L.erest){const de=hyp(evec[0]-L.erest[0],evec[1]-L.erest[1]);if(de>d){d=de;}}
  const on=kind==='arm'?P.armOn:P.legOn,peak=kind==='arm'?P.armPeak:P.legPeak,vmin=kind==='arm'?P.armSpeed:P.legSpeed;
  if(!L.ex){
   /* rest follows a still limb; a moving one leaves it */
   if(d<on){const k=Math.min(1,P.restRate*dt*(speed<1?1:.15));L.rest=L.rest.map((r,i)=>r+(vec[i]-r)*k);if(evec)L.erest=L.erest?L.erest.map((r,i)=>r+(evec[i]-r)*k):evec.slice();}
   else L.ex={start:t,peakD:d,peakT:t,peakF:f,vmax:speed,restF:L.restF||null,startVec:vec,
    /* hands that were down (below the chest) coming up to guard are not a strike */
    mute:kind==='arm'&&!!L.restF&&L.restF.wristH>.45};
   if(d<on*.6)L.restF=f;
   return;
  }
  const ex=L.ex;ex.vmax=Math.max(ex.vmax,speed);
  if(d>ex.peakD){ex.peakD=d;ex.peakT=t;ex.peakF=f;ex.fired=false;return;}
  /* past the peak: report once when it has dropped back a little (or the limb is held out for 220 ms) */
  if(!ex.fired&&!ex.mute&&ex.peakD>=peak&&ex.vmax>=vmin&&(d<ex.peakD*.9||(speed<ex.vmax*.3&&d>=ex.peakD*.9)||t-ex.peakT>=160)){
   ex.fired=true;const e={t,peakT:ex.peakT,start:ex.start,kind,side,d:ex.peakD,v:ex.vmax,f:ex.peakF,rest:ex.restF};
   e.type=kind==='arm'?armType(e):legType(e);evs.push(e);
  }
  if(d<on*.8||t-ex.start>2500){L.ex=null;}
 }
 return {push,reset,state,P};
}
/* The shape of an arm strike at its peak. */
function armType(e){
 const f=e.f,r=e.rest||{rel:[0,0],wristH:.3,erel:[0,0],depth:0,inward:0,levelDrop:0};
 const dx=f.rel[0]-r.rel[0],dy=f.rel[1]-r.rel[1],lift=-dy,dIn=f.inward-(r.inward||0),dDepth=-(f.depth-(r.depth||0));
 const eTravel=hyp(f.erel[0]-r.erel[0],f.erel[1]-r.erel[1]),wTravel=hyp(dx,dy);
 const bent=f.elbow<105,folded=f.elbow<75;
 const drop=(f.levelDrop||0)-(r.levelDrop||0);
 e.shape={dx,dy,dIn,dDepth,eTravel,wTravel,elbow:Math.round(f.elbow),wristH:f.wristH,reach:f.reach,drop};
 if(folded&&eTravel>wTravel*.8&&f.reach<.75)return 'elbow';
 /* a body shot: the fist ends low on the user's own torso, or the user dropped their level to throw it */
 if(f.wristH>.5||(drop>.18&&f.wristH>-.15))return 'body';
 if(lift>.30&&lift>Math.abs(dx)*1.1&&f.elbow<140&&f.reach>.2)return 'uppercut';
 if(f.elbow>=144)return 'straight';
 return 'hook';
}
/* The shape of a leg strike at its peak, measured against the user's own knee, hip and shoulder lines. */
function legType(e){
 const f=e.f,r=e.rest||f;
 const kLift=(r.kneeH??f.kneeH)-f.kneeH,aLift=f.ankleH!=null&&Number.isFinite(f.ankleH)&&r.ankleH!=null?r.ankleH-f.ankleH:NaN;
 const lateral=f.arel&&r.arel?Math.abs(f.arel[0]-r.arel[0]):Math.abs(f.krel[0]-r.krel[0]);
 const ext=Number.isFinite(f.knee)?f.knee:f.knee2d;
 e.shape={kLift,aLift,lateral,knee:Math.round(ext),shinMid:f.shinMid,ankleH:f.ankleH,shoulderLine:f.shoulderLine,depth:f.ankleDepth};
 /* the striking height: the ankle (shin) at its peak against the hip and shoulder lines */
 const top=Number.isFinite(f.ankleH)?Math.min(f.ankleH,f.kneeH):f.kneeH;
 const height=top<f.shoulderLine*.7?'high':top<.25?'body':'low';
 e.height=height;
 if(kLift>.45&&(ext<105||!(aLift>kLift+.3))&&lateral<.75)return 'knee';
 if(Number.isFinite(aLift)&&aLift>.55&&ext>=115&&lateral<.45)return 'teep';
 if(Number.isFinite(aLift)&&aLift>.45)return 'kick-'+height;
 if(kLift>.25)return 'lift';
 return 'step';
}
/* Which shapes a cue accepts. Families: a cue is scored when the right limb, on the right side, makes one of these. */
const ACCEPT=[
 [/^(JAB|CROSS|SUPERMAN PUNCH)$/,'arm',['straight']],
 [/OVERHAND/,'arm',['overhand','straight','hook']],
 /* body shots: the harness could not tell a body shot from a head-height punch on our footage (the fist stays at the
    user's shoulder line; the drop is in the legs), so a body cue also takes a punch of the same kind with that hand */
 [/BODY HOOK/,'arm',['body','hook']],
 [/^BODY$|TO THE BODY/,'arm',['body','straight']],
 [/^HOOK$|REAR HOOK/,'arm',['hook']],
 [/UPPERCUT/,'arm',['uppercut']],
 [/SPINNING BACKFIST/,'arm',['straight','hook','overhand']],
 [/ELBOW/,'arm',['elbow','hook','uppercut']],
 /* a teep and a knee look alike from the front (the foot comes at the camera): either one counts for the other */
 [/FLYING KNEE|KNEE$/,'leg',['knee','teep']],
 [/TEEP/,'leg',['teep','knee','kick-low','kick-body']],
 /* kick heights are measured against the user's own hip and shoulder lines, but the harness has no labelled heights
    yet: a call takes its own height and the next one */
 [/LOW KICK/,'leg',['kick-low','kick-body']],
 [/BODY KICK|SWITCH KICK/,'leg',['kick-body','kick-low','kick-high']],
 [/HIGH KICK|HOOK KICK|QUESTION MARK KICK/,'leg',['kick-high','kick-body']]];
function accepts(name,side,e){
 if(!e||e.side!==side)return false;
 for(const [re,kind,types] of ACCEPT)if(re.test(name))return e.kind===kind&&types.includes(e.type);
 return false;
}
/* For the cue list in CAMERA-TRACKING.md: the family a cue belongs to. */
function family(name){for(const [re,kind,types] of ACCEPT)if(re.test(name))return {kind,types};return null;}
/* Defence readings from the tracker's latest filtered frame: a bent knee raised and held (a check), both forearms up (shell). */
function checkReading(st){
 const p=st.pts,ok=st.ok;if(!p||!(st.scale>0))return null;
 const hipY=(p[23][1]+p[24][1])/2,out={};
 for(const s of ['L','R']){const I=SIDE[s];if(!ok[I.k]||!ok[I.h]){out[s]=null;continue;}
  out[s]={kneeH:(p[I.k][1]-hipY)/st.scale,knee:ok[I.a]?ang([p[I.h][0],p[I.h][1],0],[p[I.k][0],p[I.k][1],0],[p[I.a][0],p[I.a][1],0]):NaN};}
 return out;
}
function classifyCheck(side,cur,base){
 if(!cur||!base||!cur[side]||!base[side])return null;
 const o=other(side),rise=base[side].kneeH-cur[side].kneeH,orise=cur[o]&&base[o]?base[o].kneeH-cur[o].kneeH:0;
 const bend=cur[side].knee;
 return rise>=.30&&rise-orise>=.20&&(!Number.isFinite(bend)||bend<150)?'check':null;
}
return {create,accepts,family,checkReading,classifyCheck,P,SIDE};
})();
if(typeof module!=='undefined')module.exports=TMTrackCore;
/* TM-TRACK v2 page wiring (skipped outside the page): feed every pose result to the tracker, score pad cues of every
   discipline from it, and open the camera round in Kickboxing, Muay Thai and MMA. */
(()=>{
if(typeof document==='undefined'||!document.getElementById('canvas')||typeof detect!=='function')return;
const T=TMTrackCore;let tr=T.create(),fed=0;
const kicky=()=>!!(window.TMDisc&&TMDisc.round()&&TMDisc.kicks);
function feed(r,ts){
 const l=r&&r.landmarks&&r.landmarks[0],w=r&&r.worldLandmarks&&r.worldLandmarks[0];
 const asp=(v.videoWidth||1)/(v.videoHeight||1);fed++;
 return tr.push({t:ts,lm:l?l.map(p=>[p.x,p.y,p.z,p.visibility??1]):null,wl:w?w.map(p=>[p.x,p.y,p.z]):null,aspect:asp});
}
/* 1) tap the page's own pose results: the same frames, nothing extra is run */
const baseDetect=detect;
detect=function(now){
 if(tracker&&!tracker.__tmTrack){const f=tracker.detectForVideo.bind(tracker);tracker.detectForVideo=(vid,ts)=>{const r=f(vid,ts);try{feed(r,ts);}catch(e){}return r;};tracker.__tmTrack=1;}
 return baseDetect(now);
};
const baseReset=resetPose;resetPose=function(){baseReset();tr.reset();};
/* 2) pad cues: a strike of the called shape by the called limb, after the cue went up. The limb must be in view for the
   cue to count as tracked; a cue whose limb was never seen is skipped, never a miss (the page's rule). */
window.TMTrackScore=function(now){
 if(!active||!active.pad||now>active.until||now-active.at<32)return true;
 const fam=T.family(active.name);if(!fam)return false;   /* an unknown cue keeps the page's old rule */
 const I=T.SIDE[active.side],ok=tr.state.ok||[];
 const seen=fam.kind==='leg'?ok[I.k]&&ok[I.h]:ok[I.w]&&ok[I.e]&&ok[I.s];
 if(seen){active.trackedFrames++;active.lastTrackedAt=now;}
 const e=tr.state.events.find(e=>e.t>=active.at+60&&e.t<=now&&T.accepts(active.name,active.side,e));
 if(e){recordPadCue('Hit',now);fistFlashUntil=now+240;hit(now);return true;}
 const wrong=tr.state.events.find(e=>e.t>=active.at+60&&e.kind===fam.kind&&e.side===active.side);if(wrong)active.outside=true;
 return true;
};
/* 3) defence: the page's own rules (slip, duck, shell, cover, check) are kept: the harness found no gain in replacing them
   (CAMERA-TRACKING.md). A hook swing (PR #148, when it lands) is answered by a duck or a cover. */
const baseClassify=classifyDefense;
classifyDefense=function(kind,side,cur,base){
 if(!/swing/i.test(kind||''))return baseClassify(kind,side,cur,base);
 return baseClassify('duck',side,cur,base)||(cur&&cur.shell?'cover':null);
};
/* 4) the camera round for the kick disciplines: head-to-feet framing, the kick tips in the consent box */
const cam=document.getElementById('camera');const baseCam=cam&&cam.onclick;
if(cam&&baseCam)cam.onclick=function(){baseCam.call(this);const k=kicky()||drill==='kickcheck';$('boxingFrameTip').hidden=k;$('kickFrameTip').hidden=!k;};
/* 5) the app's copy: during camera setup and a camera round the joint read-out and the status line sit under the ring; take
   their height off the ring so the screen does not scroll (it ran 14 px over at 390x844 and 42 px at 360x640, Boxing too) */
try{const st=document.createElement('style');st.dataset.tm='track';
 st.textContent='html[data-embed] main:has(#poseHud:not([hidden])) .arena{height:clamp(260px,calc(100svh - 200px - var(--padwork-bottom)),640px)}';
 document.head.append(st);}catch(e){}
window.TMTrack={core:T,get tracker(){return tr;},get fed(){return fed;},kicky};
})();
