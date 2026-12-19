#!/usr/bin/env python3
"""Kick Pads: kick, knee and elbow targets in Touch Test, behind a flag (OFF unless the owner asks for it).

  python3 -I tools/kick_pads.py

Idempotent: a page that already carries the TM-KICKS marker gets its block refreshed. See KICKS-PLAN.md.

When is it on? Only with ?kicks=1 in the address, or <html data-kicks="1"> written by a later package step.
?kicks=0 turns it off. Off, the page behaves exactly as before: the block returns at once and adds nothing.

What it adds when on:
  - a KICK PADS drill tab (first on the kick page). The strike pool follows ?discipline= (kickboxing, muay-thai, mma;
    the kick page defaults to kickboxing, the punch page shows the tab only for a kicking discipline;
    either page opens on KICK PADS unless ?drill= says otherwise). Boxing gets none.
  - kick targets drawn by the page (navy pad, gold #F2BE45 edge, clipped corners; no new raster art) at calf, body and
    head height on the side the strike lands, a belly pad for teeps and knees, a chest pad for the flying knee.
    Elbows and the MMA hand specials use the trainer's existing mitts. The trainer's arms do NOT hold a kick pad yet:
    the existing holder strips stand in (idle for low and body kicks, the raised side mitt for high kicks, the low
    mitt for teeps and knees). Real kick-pad holder frames are the paid part of the plan.
  - Touch Test only: the camera button is hidden on KICK PADS (camera scoring of kicks is not built).
  - The round reports mode 'pad_work' (a mode the app already accepts) and the discipline; the app works out the XP.
No spoken lines are added (cues show as text and a tone).

Two one-token edits inside the page script, both inert until a kick cue exists:
  - TMSprites.key reads active.hold before active.pad (lets a kick cue borrow an existing holder strip);
  - the padwork_result discipline reads TMKicks.discipline on KICK PADS.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']

EDITS = [
    ("let k=active.pad;", "let k=active.hold||active.pad;"),
    ("discipline:drill==='kickcheck'?'Kickboxing':'Boxing'",
     "discipline:drill==='kickpads'?((window.TMKicks&&TMKicks.discipline)||'Kickboxing'):drill==='kickcheck'?'Kickboxing':'Boxing'"),
    ("kickcheck:'Kick Checks'}", "kickcheck:'Kick Checks',kickpads:'Kick Pads'}"),
]

MODULE = r"""<script data-tm="kicks">/* TM-KICKS v1: kick, knee and elbow pads in Touch Test, behind ?kicks=1 (off by default). KICKS-PLAN.md */(()=>{
const d=document.documentElement,q=new URLSearchParams(location.search),f=q.get('kicks');
if(f==='1')d.setAttribute('data-kicks','1');else if(f==='0')d.removeAttribute('data-kicks');
if(d.getAttribute('data-kicks')!=='1')return;
const kickPage=d.getAttribute('data-page')==='kick'||/\/kickboxing(\/|$)/.test(location.pathname);
const dq=(q.get('discipline')||'').toLowerCase().replace(/[^a-z]/g,'');
const discipline=dq==='muaythai'?'Muay Thai':dq==='mma'?'MMA':dq==='kickboxing'?'Kickboxing':dq==='boxing'?null:(kickPage?'Kickboxing':null);
if(!discipline)return;
/* Where each pad sits (a centre pad stays on the body axis; a held mitt only sets its height), in trainer heights (h) from the body axis and from the top of the sprite cell.
   hold: the existing holder strip that stands in until kick-pad holder frames exist. */
const PADS={
 calf:{dx:.13,dy:.70,w:.085,h:.17,tag:'LOW'},
 body:{dx:.14,dy:.45,w:.09,h:.18,tag:'BODY'},
 high:{dx:.17,dy:.12,w:.09,h:.16,tag:'HIGH',hold:'side'},
 teep:{dx:0,dy:.50,w:.18,h:.10,tag:'TEEP',hold:'low'},
 knee:{dx:0,dy:.54,w:.16,h:.10,tag:'KNEE',hold:'low'},
 fly:{dx:0,dy:.27,w:.16,h:.10,tag:'KNEE',hold:'upper'}};
/* lead: lead or rear limb. cross: lands on the far side (hook kick, spins). pad: a PADS key, or mitt: an existing mitt. */
const S={
 'LEAD TEEP':{label:'Lead teep',limb:'LEG',lead:1,pad:'teep',slow:1},
 'REAR TEEP':{label:'Rear teep',limb:'LEG',lead:0,pad:'teep',slow:1},
 'LEAD LOW KICK':{label:'Lead low kick',limb:'LEG',lead:1,pad:'calf',slow:1},
 'REAR LOW KICK':{label:'Rear low kick',limb:'LEG',lead:0,pad:'calf',slow:1},
 'LEAD BODY KICK':{label:'Lead body kick',limb:'LEG',lead:1,pad:'body',slow:1},
 'REAR BODY KICK':{label:'Rear body kick',limb:'LEG',lead:0,pad:'body',slow:1},
 'LEAD HIGH KICK':{label:'Lead high kick',limb:'LEG',lead:1,pad:'high',slow:1},
 'REAR HIGH KICK':{label:'Rear high kick',limb:'LEG',lead:0,pad:'high',slow:1},
 'SWITCH KICK':{label:'Switch kick',limb:'LEG',lead:1,pad:'body',slow:1},
 'HOOK KICK':{label:'Hook kick',limb:'LEG',lead:1,pad:'high',cross:1,slow:1},
 'QUESTION MARK KICK':{label:'Question mark kick',limb:'LEG',lead:1,pad:'high',slow:1},
 'LEAD KNEE':{label:'Lead knee',limb:'KNEE',lead:1,pad:'knee',slow:1},
 'REAR KNEE':{label:'Rear knee',limb:'KNEE',lead:0,pad:'knee',slow:1},
 'FLYING KNEE':{label:'Flying knee',limb:'KNEE',lead:0,pad:'fly',slow:1},
 'LEAD ELBOW':{label:'Lead elbow',limb:'ELBOW',lead:1,mitt:'side'},
 'REAR ELBOW':{label:'Rear elbow',limb:'ELBOW',lead:0,mitt:'side'},
 'SPINNING BACK ELBOW':{label:'Spinning back elbow',limb:'ELBOW',lead:0,mitt:'side',cross:1,slow:1},
 'SPINNING BACKFIST':{label:'Spinning backfist',limb:'HAND',lead:0,mitt:'side',cross:1,slow:1},
 'SUPERMAN PUNCH':{label:'Superman punch',limb:'HAND',lead:0,mitt:'center',slow:1}};
/* The app's strike list per discipline (components/training-mode/data/customCombos.js, DISCIPLINE_STRIKES). */
const KB=['LEAD TEEP','REAR TEEP','LEAD LOW KICK','REAR LOW KICK','LEAD BODY KICK','REAR BODY KICK','LEAD HIGH KICK','REAR HIGH KICK','SWITCH KICK','HOOK KICK'];
const POOLS={Kickboxing:KB,'Muay Thai':[...KB,'LEAD KNEE','REAR KNEE','LEAD ELBOW','REAR ELBOW','FLYING KNEE'],
 MMA:[...KB,'LEAD KNEE','REAR KNEE','LEAD ELBOW','REAR ELBOW','SUPERMAN PUNCH','SPINNING BACKFIST','SPINNING BACK ELBOW','QUESTION MARK KICK']};
const WINDOW={kick:1.25,hand:1};  /* a kick takes longer to throw than a punch; pace still scales both */
for(const [k,v] of Object.entries(S))labels[k]=v.label;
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
let deck=[];
function draw1(){if(!deck.length){deck=shuffled(POOLS[discipline]);if(deck[0]===lastLabel&&deck.length>1)deck.push(deck.shift());}return deck.shift();}
const kickPad=p=>typeof p==='string'&&p.startsWith('k-');
const basePadTarget=padTarget;
padTarget=function(g,pad){
 if(!kickPad(pad))return basePadTarget(g,pad);
 const [,kind,sc]=pad.split('-'),P=PADS[kind],sx=sc==='L'?-1:sc==='R'?1:0,anchor=P.hold&&g.sprite?g.points[pad]:null;
 return {x:anchor&&P.dx?anchor.x:g.x+g.w/2+sx*P.dx*g.h,y:anchor?anchor.y:g.y+P.dy*g.h,r:Math.max(29,Math.max(P.w,P.h)*g.h*.62),kind};
};
const baseNewCall=newCall;
newCall=function(now,forced,counter=false){
 if(drill!=='kickpads')return baseNewCall(now,forced,counter);
 const name=forced&&S[forced]?forced:draw1(),s=S[name],p=plan(name,stance);
 const win=Math.round(padWindow(false)*(s.slow?WINDOW.kick:WINDOW.hand));
 lastLabel=name;active={name,side:p.side,pad:p.pad,hold:p.hold,kick:true,base:pose,fistBase:null,trackedFrames:0,nearMissAt:null,counter:false,comboStep:0,comboSize:0,at:now,window:win,until:Math.min(end,now+win)};
 next=now+win+Math.round(450*pace.gap*(s.slow?1.4:1));spoken='';
 setCue(s.label.toUpperCase()+'!');setHand(handName(p.side)+' '+s.limb+' · '+(s.lead?'LEAD':'REAR'));tone(s.slow?470:550,.075);
};
const baseDrill=setDrill;
setDrill=function(value){
 const cam=document.getElementById('camera');
 if(value!=='kickpads'){if(cam)cam.hidden=false;return baseDrill(value);}
 baseDrill('pads');drill='kickpads';
 document.getElementById('drillTitle').textContent='KICK PADS';
 document.getElementById('drillBlurb').textContent='Tap the lit pad for each kick'+(discipline==='Kickboxing'?'':', knee and elbow')+' before it goes out. Touch Test only for now.';
 document.querySelectorAll('[data-drill]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.drill==='kickpads'));
 if(cam)cam.hidden=true;
};
const baseBegin=begin;
begin=function(kind){if(drill==='kickpads'&&kind!=='touch')kind='touch';baseBegin(kind);if(drill==='kickpads'){deck=[];status('TOUCH TEST / TAP THE LIT PAD.');}};
/* The pad drawn over the trainer: navy, gold edge, clipped corners, a tag. */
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
 if(drill!=='kickpads'||state!=='round')return;
 const pad=active?.pad||(reaction?.kind==='hit'&&now<reaction.until?reaction.pad:null);
 if(kickPad(pad))shield(g,pad,now);
 if(active&&mode==='touch'&&kickPad(active.pad))target.setAttribute('aria-label','Hit the '+S[active.name].label.toLowerCase()+' pad');
};
/* The tab, and its CSS (added only when the flag is on). */
const st=document.createElement('style');st.textContent='html[data-kicks] #camera[hidden]{display:none!important}html[data-kicks][data-page=kick] [data-drill=kickpads]{order:-2}';document.head.append(st);
const kicks=document.querySelector('[data-drill="kickcheck"]'),btn=document.createElement('button');
btn.dataset.drill='kickpads';btn.setAttribute('aria-pressed','false');btn.textContent='KICK PADS';btn.onclick=()=>setDrill('kickpads');
if(kicks)kicks.parentNode.insertBefore(btn,kickPage?kicks:kicks.nextSibling);
window.TMKicks={discipline,pool:POOLS[discipline].slice(),strikes:S,pads:PADS,plan,padTarget:(pad)=>padTarget(geometry(),pad)};
const want=q.get('drill');if(want==='kickpads'||((kickPage||dq)&&!want))setDrill('kickpads');
})();</script>
"""

ANCHOR = '<script data-tm="awake">'


def main():
    for rel in PAGES:
        f = DIST / rel
        t = f.read_text(encoding='utf8')
        for old, new in EDITS:
            if new in t:
                continue
            if t.count(old) != 1:
                sys.exit(f'{rel}: expected one "{old[:40]}", found {t.count(old)}')
            t = t.replace(old, new)
        t = re.sub(r'<script data-tm="kicks">.*?</script>\n', '', t, flags=re.S)
        if t.count(ANCHOR) != 1:
            sys.exit(f'{rel}: no awake anchor')
        t = t.replace(ANCHOR, MODULE + ANCHOR)
        f.write_text(t, encoding='utf8')
        print('kick pads', rel)


if __name__ == '__main__':
    main()
