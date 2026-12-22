#!/usr/bin/env python3
"""One Pad Work round per discipline (owner, 2026-12-19): the discipline decides what the round holds.

  python3 -I tools/discipline.py [dist-dir]

Run it AFTER tools/app_menu_style.py, tools/app_award.py and tools/app_embed.py (it edits one line of the embed block).
Idempotent: the TM-DISC blocks are refreshed, the one-token edits are skipped when already in place. It replaces the old
tools/kick_pads.py (Kick Pads behind ?kicks=1): the flag and the separate KICK PADS drill are gone, and an old
<script data-tm="kicks"> block is removed. See DISCIPLINES.md.

The owner's rule: "Don't separate between pad work. Just separate between boxing, kickboxing, Muay Thai, and MMA."
  - BOXING: the punch pads, head movement (slips, duck, shell, covers) and counter punches: the existing Boxing Combo
    round, unchanged (timing, scoring, camera path). Camera round and touch.
  - KICKBOXING / MUAY THAI: punches, kicks AND knees (the owner, 2026-12-19: Kickboxing gets the lead/rear knee too,
    though the app's Kickboxing list has none; Muay Thai also elbows and the flying knee) on the pads in one round, about
    60% kicks/knees/elbows and 40% punches, with defensive exchanges that use only the blocks and checks the page already
    has (shell block against the jab-cross, bent-knee check against the trainer's lead/rear roundhouse), each followed by
    a counter punch. No head movement. Camera or touch: the camera round scores kicks, knees and elbows by their shape
    (tools/camera_track.py, CAMERA-TRACKING.md, 2026-12-21); before that these rounds were touch only.
  - MMA: its own config, wired like Kickboxing for now, with the app's MMA strike list. Content not decided by the owner.

Which discipline? ?discipline=boxing|kickboxing|muay-thai|mma (the app passes the profile's). Without it: kickboxing on
the /kickboxing/ route, boxing anywhere else. Embed mode (the app): no drill tabs, no picker, always the discipline round.
Standalone: the drill tabs give way to a small discipline picker; the old single drills stay reachable for demos only with
?drill=pads|defense|kickcheck (and the /defense/ route).

The round reports mode 'pad_work' (a mode the app already accepts) and the discipline (Boxing, Kickboxing, Muay Thai,
MMA); the app works out XP itself, so the XP rule does not change. No spoken lines are added (a tone marks each call).
The trainer's arms do NOT hold a kick pad during a strike yet: the existing holder strips stand in (see DISCIPLINES.md,
part D). The neutral stance of the three kick disciplines shows the Thai-pad READY still (owner, 2026-12-20) in the colour of the
discipline's tab: Kickboxing blue, Muay Thai gold, MMA black with white piping (tools/recolor_pads.py makes the variants);
this tool copies assets/padwork-poses/<trainer>-thai-ready[-kickboxing|-mma].webp to dist/moves/poses/.
During a kick round's strikes the trainer holds the Thai pads too: the 18 keyed hold loops, in the same colours, drawn by
the TM-THAI module that tools/thai_clips.py adds at the end of this run (it also builds dist/moves/thai/ when the clips
changed). Boxing keeps the red mitts. Then tools/intro_fail.py adds the trainer STARTER and FAIL / FAIL_CAMERA
animations (from the approved stills) to all four disciplines, and tools/boxing_holds.py the male Boxing overhand and
body hook holds and the hook swing (BOXING-ART.md).
"""
import pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']

# (old texts, new text): one of the old texts must occur once, unless the new text is already there.
EDITS = [
    (["let k=active.pad;"], "let k=active.hold||active.pad;"),
    (["mode:MODE[drill]||'pad_work',discipline:drill==='kickpads'?((window.TMKicks&&TMKicks.discipline)||'Kickboxing'):drill==='kickcheck'?'Kickboxing':'Boxing'",
      "mode:MODE[drill]||'pad_work',discipline:drill==='kickcheck'?'Kickboxing':'Boxing'"],
     "mode:window.TMDisc&&TMDisc.round()?'pad_work':MODE[drill]||'pad_work',discipline:window.TMDisc&&TMDisc.round()?TMDisc.label:drill==='kickcheck'?'Kickboxing':'Boxing'"),
    (["'ATTACK · PUNCH '+active.comboStep"], "'ATTACK · '+(window.TMDisc&&TMDisc.kicks?'STRIKE ':'PUNCH ')+active.comboStep"),
    # embed result card: "Pad Work · Kickboxing · touch round"
    # Kickboxing / Muay Thai / MMA: the neutral stance shows the gold Thai-pad READY still, not the red boxing mitts
    # (owner, 2026-12-20). Only while no strike strip is up; a Thai idle clip does not exist yet (held frame).
    (["const strip=cur?get(a,cur):get(a,'idle'),idx="],
     "if(!cur&&window.TMThai){const th=TMThai(a);if(th){c.drawImage(th,Math.round(g.x),Math.round(g.y+off),Math.round(g.w),Math.round(g.h));return true;}}const strip=cur?get(a,cur):get(a,'idle'),idx="),
    (["ctx.drawImage(imgs[g.key],Math.round(g.x)"], "ctx.drawImage((!active?.pad&&window.TMThai&&TMThai(avatar))||imgs[g.key],Math.round(g.x)"),
    (["sub.textContent=(NAMES[g(()=>drill,'pads')]||'Pad Work')"],
     "sub.textContent=(window.TMDisc&&TMDisc.round()?'Pad Work \\u00b7 '+TMDisc.label:NAMES[g(()=>drill,'pads')]||'Pad Work')"),
]

HEAD = """<style data-tm="disc">/* TM-DISC v1 */
.tmField:has([aria-label="Drill"]){display:none!important}
#camera[hidden],#warmOption[hidden]{display:none!important}
#tmDisc{display:flex;gap:0;margin:0;padding:0}
#tmDisc button{flex:1 1 0;min-width:0;min-height:44px;margin:0 0 0 -6px;padding:4px 2px 4px 10px;border:0;border-radius:0;clip-path:polygon(12px 0,100% 0,100% 100%,0 100%);
 background:rgba(30,34,72,.85);box-shadow:inset 0 -2px 0 rgba(143,180,255,.28);color:#8F96B8;font:700 11px 'Chakra Petch',system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap}
#tmDisc button:first-child{margin-left:0}
#tmDisc button[aria-pressed=true]{box-shadow:inset 0 -2px 0 #F2BE45}
#tmDisc button[aria-pressed=true][data-disc=boxing]{background:linear-gradient(180deg,#8E1420 0%,#4A0A12 60%,#2A060B 100%);color:#fff}
#tmDisc button[aria-pressed=true][data-disc=kickboxing]{background:linear-gradient(180deg,#16307A 0%,#0C1838 60%,#081026 100%);color:#fff}
#tmDisc button[aria-pressed=true][data-disc=muay-thai]{background:linear-gradient(180deg,#3A2A08 0%,#15100A 60%,#0A0806 100%);color:#F2BE45}
#tmDisc button[aria-pressed=true][data-disc=mma]{background:linear-gradient(180deg,#26262B 0%,#101014 60%,#060608 100%);color:#fff}
#tmDisc button:focus-visible{outline:2px solid #F2BE45;outline-offset:-2px}
html[data-disc-touch] .tmCta #touch{background:linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%);color:#1A1204;border-color:transparent}
html[data-embed][data-disc-touch] .tmCta #touch{height:54px;min-height:54px;border:0;border-radius:0;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);font-size:15px}
</style>"""

MODULE = r"""<script data-tm="disc">/* TM-DISC v1: one Pad Work round per discipline (boxing, kickboxing, muay-thai, mma). DISCIPLINES.md */(()=>{
const d=document.documentElement,q=new URLSearchParams(location.search),$=id=>document.getElementById(id);
const embed=d.getAttribute('data-embed')==='app',kickRoute=/\/kickboxing(\/|$)/.test(location.pathname);
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
const KEYS={boxing:'boxing',kickboxing:'kickboxing',muaythai:'muay-thai',mma:'mma'};
/* Kick-side strikes: where the pad sits (trainer heights h from the body axis and from the top of the cell) and which
   existing holder strip stands in (hold). The trainer's arms do not hold a kick pad yet. */
const PADS={
 calf:{dx:.13,dy:.70,w:.085,h:.17,tag:'LOW'},
 body:{dx:.14,dy:.45,w:.09,h:.18,tag:'BODY'},
 high:{dx:.17,dy:.12,w:.09,h:.16,tag:'HIGH',hold:'side'},
 teep:{dx:0,dy:.50,w:.18,h:.10,tag:'TEEP',hold:'low'},
 knee:{dx:0,dy:.54,w:.16,h:.10,tag:'KNEE',hold:'low'},
 fly:{dx:0,dy:.27,w:.16,h:.10,tag:'KNEE',hold:'upper'}};
/* lead: lead or rear limb. cross: lands on the far side (hook kick, spins). pad: a PADS key, or mitt: an existing mitt. */
const S={
 'LEAD TEEP':{label:'Lead teep',short:'Lead teep',limb:'LEG',lead:1,pad:'teep',slow:1},
 'REAR TEEP':{label:'Rear teep',short:'Rear teep',limb:'LEG',lead:0,pad:'teep',slow:1},
 'LEAD LOW KICK':{label:'Lead low kick',short:'Lead low',limb:'LEG',lead:1,pad:'calf',slow:1},
 'REAR LOW KICK':{label:'Rear low kick',short:'Rear low',limb:'LEG',lead:0,pad:'calf',slow:1},
 'LEAD BODY KICK':{label:'Lead body kick',short:'Lead body',limb:'LEG',lead:1,pad:'body',slow:1},
 'REAR BODY KICK':{label:'Rear body kick',short:'Rear body',limb:'LEG',lead:0,pad:'body',slow:1},
 'LEAD HIGH KICK':{label:'Lead high kick',short:'Lead high',limb:'LEG',lead:1,pad:'high',slow:1},
 'REAR HIGH KICK':{label:'Rear high kick',short:'Rear high',limb:'LEG',lead:0,pad:'high',slow:1},
 'SWITCH KICK':{label:'Switch kick',short:'Switch',limb:'LEG',lead:1,pad:'body',slow:1},
 'HOOK KICK':{label:'Hook kick',short:'Hook kick',limb:'LEG',lead:1,pad:'high',cross:1,slow:1},
 'QUESTION MARK KICK':{label:'Question mark kick',short:'Q-mark',limb:'LEG',lead:1,pad:'high',slow:1},
 'LEAD KNEE':{label:'Lead knee',short:'Lead knee',limb:'KNEE',lead:1,pad:'knee',slow:1},
 'REAR KNEE':{label:'Rear knee',short:'Rear knee',limb:'KNEE',lead:0,pad:'knee',slow:1},
 'FLYING KNEE':{label:'Flying knee',short:'Fly knee',limb:'KNEE',lead:0,pad:'fly',slow:1},
 'LEAD ELBOW':{label:'Lead elbow',short:'Lead elbow',limb:'ELBOW',lead:1,mitt:'side'},
 'REAR ELBOW':{label:'Rear elbow',short:'Rear elbow',limb:'ELBOW',lead:0,mitt:'side'},
 'SPINNING BACK ELBOW':{label:'Spinning back elbow',short:'Spin elbow',limb:'ELBOW',lead:0,mitt:'side',cross:1,slow:1},
 'SPINNING BACKFIST':{label:'Spinning backfist',short:'Backfist',limb:'HAND',lead:0,mitt:'side',cross:1,slow:1},
 'SUPERMAN PUNCH':{label:'Superman punch',short:'Superman',limb:'HAND',lead:0,mitt:'center',slow:1}};
for(const [k,v] of Object.entries(S)){labels[k]=v.label;comboShort[k]=v.short;}
/* The app's strike lists (components/training-mode/data/customCombos.js, DISCIPLINE_STRIKES). Kickboxing adds the
   lead/rear knee (the owner, 2026-12-19, over the app's list); no elbows and no flying knee in Kickboxing. */
const KB=['LEAD TEEP','REAR TEEP','LEAD LOW KICK','REAR LOW KICK','LEAD BODY KICK','REAR BODY KICK','LEAD HIGH KICK','REAR HIGH KICK','SWITCH KICK','HOOK KICK'];
const BOX0=BOX_SEQUENCES.map(s=>s.slice()),DEF0=DEF.slice(),BLOCK=DEF0.find(s=>s.name==='block');
/* Each discipline: its pad sequences (punches between kicks, about 60% kicks/knees/elbows), its defensive exchanges
   (each followed by a counter punch) and whether the camera round is offered. Boxing is the Boxing Combo round as it was. */
const DISC={
 boxing:{label:'Boxing',kicks:false,camera:true,seq:BOX0,def:DEF0,
  blurb:'Boxing pad work: punch combos on the mitts, slip and duck when the trainer throws, then counter.'},
 kickboxing:{label:'Kickboxing',kicks:true,camera:true,pool:[...KB,'LEAD KNEE','REAR KNEE'],def:[BLOCK,...KICK_DEF],
  blurb:'Kickboxing pad work: punches, kicks and knees on the pads, block or check when the trainer strikes, then counter. Camera or touch.',
  seq:[['JAB','CROSS','REAR LOW KICK'],['LEAD TEEP','REAR BODY KICK'],['JAB','REAR HIGH KICK'],['SWITCH KICK','CROSS'],['CROSS','HOOK','LEAD LOW KICK'],['REAR TEEP','CROSS'],
   ['HOOK KICK','CROSS'],['CROSS','LEAD HIGH KICK'],['LEAD BODY KICK','REAR LOW KICK'],['JAB','REAR BODY KICK'],['REAR LOW KICK','LEAD TEEP'],['LEAD TEEP','REAR HIGH KICK'],
   ['JAB','REAR KNEE'],['LEAD KNEE','CROSS']]},
 'muay-thai':{label:'Muay Thai',kicks:true,camera:true,pool:[...KB,'LEAD KNEE','REAR KNEE','LEAD ELBOW','REAR ELBOW','FLYING KNEE'],def:[BLOCK,...KICK_DEF],
  blurb:'Muay Thai pad work: punches, kicks, knees and elbows on the pads, block or check when the trainer strikes, then counter. Camera or touch.',
  seq:[['JAB','CROSS','REAR LOW KICK'],['LEAD TEEP','REAR BODY KICK'],['JAB','REAR KNEE'],['LEAD ELBOW','REAR ELBOW'],['CROSS','HOOK','LEAD LOW KICK'],['REAR TEEP','CROSS'],['JAB','FLYING KNEE'],
   ['CROSS','LEAD HIGH KICK'],['SWITCH KICK','REAR KNEE'],['JAB','REAR HIGH KICK'],['LEAD KNEE','CROSS'],['HOOK KICK','CROSS'],['LEAD BODY KICK','REAR ELBOW']]},
 /* MMA: content not decided by the owner. Wired like Kickboxing, with the app's MMA strike list. */
 mma:{label:'MMA',kicks:true,camera:true,undecided:true,pool:[...KB,'LEAD KNEE','REAR KNEE','LEAD ELBOW','REAR ELBOW','SUPERMAN PUNCH','SPINNING BACKFIST','SPINNING BACK ELBOW','QUESTION MARK KICK'],def:[BLOCK,...KICK_DEF],
  blurb:'MMA pad work: punches, kicks, knees, elbows and spinning strikes on the pads, block or check when the trainer strikes, then counter. Camera or touch.',
  seq:[['JAB','CROSS','REAR LOW KICK'],['LEAD TEEP','REAR BODY KICK'],['JAB','REAR KNEE'],['JAB','SUPERMAN PUNCH'],['CROSS','HOOK','LEAD LOW KICK'],['REAR TEEP','CROSS'],['SPINNING BACKFIST','CROSS'],
   ['CROSS','LEAD HIGH KICK'],['SWITCH KICK','REAR KNEE'],['JAB','SPINNING BACK ELBOW'],['LEAD ELBOW','REAR ELBOW'],['HOOK KICK','CROSS'],['QUESTION MARK KICK','REAR HIGH KICK'],['LEAD KNEE','LEAD BODY KICK'],['REAR BODY KICK','LEAD TEEP']]}};
COUNTERS.check='CROSS';  /* after a checked kick: the rear cross on the open mitt */
let key=KEYS[norm(q.get('discipline'))]||(kickRoute?'kickboxing':'boxing'),cfg=DISC[key];
/* Side logic, same rule as the punch pads: the limb is lead or rear for the stance; a right-side strike lands on the
   trainer's left, drawn on screen right (padFor in the page). cross flips it. Centre pads say the limb in the hand line. */
function plan(name,st){
 const s=S[name],lead=st==='southpaw'?'R':'L',side=s.lead?lead:(lead==='R'?'L':'R');
 const screen=s.cross?(side==='R'?'L':'R'):side;
 let pad,hold=null;
 if(s.mitt==='side')pad=screen==='R'?'right':'left';
 else if(s.mitt==='center'){pad='center';hold='center'+side;}
 else{const P=PADS[s.pad];pad='k-'+s.pad+'-'+(P.dx?screen:'C');
  hold=P.hold==='side'?(screen==='R'?'right':'left'):P.hold==='upper'?'upper'+side:P.hold||null;}
 return {side,screen:s.mitt==='center'||(s.pad&&!PADS[s.pad].dx)?'C':screen,pad,hold};
}
const kickPad=p=>typeof p==='string'&&p.startsWith('k-');
const basePadTarget=padTarget;
padTarget=function(g,pad){
 if(!kickPad(pad))return basePadTarget(g,pad);
 const [,kind,sc]=pad.split('-'),P=PADS[kind],sx=sc==='L'?-1:sc==='R'?1:0,anchor=P.hold&&g.sprite?g.points[pad]:null;
 return {x:anchor&&P.dx?anchor.x:g.x+g.w/2+sx*P.dx*g.h,y:anchor?anchor.y:g.y+P.dy*g.h,r:Math.max(29,Math.max(P.w,P.h)*g.h*.62),kind};
};
/* A kick-side call inside a pad sequence: the fields of a punch call, a longer window for kicks, knees and spins. */
const WINDOW={kick:1.25,hand:1};
const baseNewCall=newCall;
newCall=function(now,forced,counter=false){
 if(!forced||!S[forced])return baseNewCall(now,forced,counter);
 const name=forced,s=S[name],p=plan(name,stance),win=Math.round(padWindow(counter)*(s.slow?WINDOW.kick:WINDOW.hand));
 lastLabel=name;active={name,side:p.side,pad:p.pad,hold:p.hold,strike:true,base:pose,fistBase:null,trackedFrames:0,nearMissAt:null,counter,comboStep:group?group.step+1:0,comboSize:group?.moves.length??0,at:now,window:win,until:Math.min(end,now+win)};
 next=now+win+Math.round(450*pace.gap*(s.slow?1.4:1));spoken='';
 setCue(s.label.toUpperCase()+'!',!counter);
 setHand(handName(p.side)+' '+s.limb+' · '+(s.lead?'LEAD':'REAR')+(group?' · '+group.moves.map(m=>comboShort[m]).join(' → '):''));tone(s.slow?470:550,.075);
};
function controls(on){
 const cam=$('camera'),warm=$('warmOption'),touch=$('touch');
 d.toggleAttribute('data-disc-touch',!on);if(cam)cam.hidden=!on;if(warm)warm.hidden=!on;
 if(touch)touch.textContent=on?'TOUCH TEST · NO CAMERA':'START TOUCH ROUND';
}
function apply(){
 BOX_SEQUENCES.splice(0,BOX_SEQUENCES.length,...cfg.seq.map(s=>s.slice()));DEF.splice(0,DEF.length,...cfg.def);
 d.setAttribute('data-discipline',key);controls(cfg.camera);
 for(const b of document.querySelectorAll('[data-disc]'))b.setAttribute('aria-pressed',String(b.dataset.disc===key));
}
function restore(){
 BOX_SEQUENCES.splice(0,BOX_SEQUENCES.length,...BOX0.map(s=>s.slice()));DEF.splice(0,DEF.length,...DEF0);
 d.removeAttribute('data-discipline');controls(true);
 for(const b of document.querySelectorAll('[data-disc]'))b.setAttribute('aria-pressed','false');
}
const baseDrill=setDrill;
setDrill=function(value){
 baseDrill(value);
 if(value!=='combo'){restore();return;}
 apply();$('drillTitle').textContent='PAD WORK';$('drillBlurb').textContent=cfg.blurb;$('hitsLabel').textContent='LANDED';
};
function setDisc(k){if(!DISC[k])return;key=k;cfg=DISC[k];setDrill('combo');}
const baseBegin=begin;
begin=function(kind){
 if(drill==='combo'&&!cfg.camera)kind='touch';
 baseBegin(kind);
 if(drill==='combo'&&cfg.kicks&&mode==='touch')status('TOUCH TEST / TAP THE LIT PAD ON ATTACK, THEN USE THE BLOCK AND CHECK BUTTONS.');
};
/* Result card: the discipline in the heading; kick disciplines list blocks and checks, not slips and ducks. */
const baseFinish=finish;
finish=function(early=false){
 baseFinish(early);
 if(drill!=='combo'||state!=='result')return;
 $('resultMode').textContent='PAD WORK · '+cfg.label.toUpperCase()+' / '+(mode==='camera'?'CAMERA':'TOUCH TEST');
 if(!cfg.kicks||!out)return;
 const name=e=>e.firstChild&&e.firstChild.textContent;
 for(const e of [...document.querySelectorAll('#metrics span')])if(['OUTSIDE / INSIDE','DUCKS / BLOCKS','COVERS'].includes(name(e)))e.remove();
 const e=document.createElement('span'),b=document.createElement('b');b.textContent=(out.defense.block||0)+' / '+(out.defense.check||0);e.append('BLOCKS / CHECKS',b);
 const lost=[...document.querySelectorAll('#metrics span')].find(x=>name(x)==='POINTS LOST');$('metrics').insertBefore(e,lost||null);
};
/* The kick pad drawn over the trainer: navy, gold edge, clipped corners, a tag. */
function shield(g,pad,now){
 const p=padTarget(g,pad),P=PADS[p.kind],w=P.w*g.h,h=P.h*g.h,x=p.x-w/2,y=p.y-h/2,c=Math.min(w,h)*.24;
 const lit=!!active&&active.pad===pad,flash=!lit&&reaction?.kind==='hit'&&now<reaction.until;
 ctx.save();ctx.beginPath();ctx.moveTo(x+c,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+h-c);ctx.lineTo(x+w-c,y+h);ctx.lineTo(x,y+h);ctx.lineTo(x,y+c);ctx.closePath();
 ctx.fillStyle=flash?'#F2BE45':'#0B0F22';ctx.globalAlpha=flash?.85:.94;ctx.fill();ctx.globalAlpha=1;
 ctx.lineWidth=3;ctx.strokeStyle='#F2BE45';ctx.stroke();
 ctx.strokeStyle='#F2BE4566';ctx.lineWidth=2;const v=h>w;ctx.beginPath();
 for(const t of [.3,.7]){if(v){ctx.moveTo(x+3,y+h*t);ctx.lineTo(x+w-3,y+h*t);}else{ctx.moveTo(x+w*t,y+3);ctx.lineTo(x+w*t,y+h-3);}}ctx.stroke();
 const fs=Math.max(9,Math.round(Math.min(w*.3,h*.22)));ctx.font='700 '+fs+'px "Chakra Petch",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle=flash?'#1A1204':'#F2BE45';
 if(v){ctx.translate(p.x,p.y);ctx.rotate(-Math.PI/2);ctx.fillText(P.tag,0,0);}else ctx.fillText(P.tag,p.x,p.y);
 ctx.restore();
}
const baseDraw=draw;
draw=function(now,g){
 baseDraw(now,g);
 if(state!=='round')return;
 const pad=active?.pad||(reaction?.kind==='hit'&&now<reaction.until?reaction.pad:null);
 if(kickPad(pad)&&!(window.TMThaiClips&&TMThaiClips.on()))shield(g,pad,now);  /* the Thai-pad clips show the real pad */
 if(active?.strike&&S[active.name]&&mode==='touch')target.setAttribute('aria-label','Hit the '+S[active.name].label.toLowerCase()+' pad');
};
/* Standalone: a small discipline picker in place of the drill tabs. Embed: the app decides, no picker. */
const drillRow=document.querySelector('[aria-label="Drill"]')?.closest('.tmField');if(drillRow)drillRow.hidden=true;
if(!embed&&drillRow){
 const f=document.createElement('div');f.className='tmField';f.id='tmDiscField';
 const l=document.createElement('span');l.className='tmLabel';l.setAttribute('aria-hidden','true');l.textContent='DISCIPLINE';
 const row=document.createElement('div');row.id='tmDisc';row.setAttribute('role','group');row.setAttribute('aria-label','Discipline');
 for(const k of Object.keys(DISC)){const b=document.createElement('button');b.type='button';b.dataset.disc=k;b.textContent=DISC[k].label.toUpperCase();b.setAttribute('aria-pressed','false');b.onclick=()=>setDisc(k);row.append(b);}
 f.append(l,row);drillRow.before(f);
}
/* Thai-pad READY still for the kick disciplines' neutral stance, in the discipline's tab colour (Kickboxing blue, Muay Thai
   gold, MMA black with white piping); same 380x560 frame as the poses, next to them. */
const thai={},THAI_SUF={kickboxing:'-kickboxing',mma:'-mma'};window.TMThai=a=>{if(!cfg.kicks||drill!=='combo'||typeof ART==='undefined'||!ART[a])return null;
 const n=a+'-thai-ready'+(THAI_SUF[key]||''),im=thai[n]??=(()=>{const i=new Image();i.src=ART[a].url.replace(/[^/]+$/,n+'.webp');return i;})();return im.complete&&im.naturalWidth?im:null;};
window.TMDisc={get key(){return key;},get label(){return cfg.label;},get kicks(){return cfg.kicks;},get camera(){return cfg.camera;},round:()=>drill==='combo',
 set:setDisc,configs:DISC,strikes:S,pads:PADS,plan,padTarget:(pad)=>padTarget(geometry(),pad)};
/* Standalone demos of the old single drills: ?drill=pads|defense|kickcheck, or the /defense/ route. */
const demo=q.get('drill'),demoOk=!embed&&(['pads','defense','kickcheck'].includes(demo)||(!demo&&!q.has('discipline')&&/\/defense(\/|$)/.test(location.pathname)));
if(demoOk){if(demo)setDrill(demo);}else setDisc(key);
})();</script>
"""

ANCHOR = '<script data-tm="awake">'


def copy_thai_ready():
    from PIL import Image
    for t in ('male', 'female'):
        for suf in ('', '-kickboxing', '-mma'):
            src = ROOT / 'assets' / 'padwork-poses' / f'{t}-thai-ready{suf}.webp'
            Image.open(src).save(DIST / 'moves' / 'poses' / f'{t}-thai-ready{suf}.webp', 'WEBP', quality=90, method=6)


def main():
    copy_thai_ready()
    for rel in PAGES:
        f = DIST / rel
        t = f.read_text(encoding='utf8')
        for olds, new in EDITS:
            if new in t:
                continue
            old = next((o for o in olds if t.count(o) == 1), None)
            if old is None:
                sys.exit(f'{rel}: none of {[o[:40] for o in olds]} found once')
            t = t.replace(old, new)
        t = re.sub(r'<script data-tm="kicks">.*?</script>\n', '', t, flags=re.S)
        t = re.sub(r'<script data-tm="disc">.*?</script>\n', '', t, flags=re.S)
        t = re.sub(r'<style data-tm="disc">.*?</style>', '', t, flags=re.S)
        if t.count(ANCHOR) != 1 or t.count('</head>') != 1:
            sys.exit(f'{rel}: no awake anchor or </head>')
        t = t.replace('</head>', HEAD + '</head>').replace(ANCHOR, MODULE + ANCHOR)
        f.write_text(t, encoding='utf8')
        print('discipline', rel)
    import thai_clips   # the Thai-pad hold loops for the kick disciplines (assets when out of date, then the TM-THAI module)
    thai_clips.main(DIST)
    import intro_fail   # the trainer STARTER / FAIL / FAIL_CAMERA from the stills (INTRO-FAIL-ANIMATIONS.md)
    intro_fail.main(DIST)
    import boxing_holds   # Boxing, male: overhand / body hook holds and the hook swing (BOXING-ART.md)
    boxing_holds.main(DIST)


if __name__ == '__main__':
    main()
