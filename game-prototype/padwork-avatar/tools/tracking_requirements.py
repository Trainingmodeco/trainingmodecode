#!/usr/bin/env python3
"""Founder's tracking rules (2026-12-18), applied to the six Pad Work pages. Idempotent.

1. Default stance is ORTHODOX (jab = left hand). A saved Southpaw choice is still restored.
2. Boxing drills: head, arms (shoulders, elbows, wrists/fists) and torso are required; knees and feet stay optional.
3. Kickboxing (the kick-check drill): knees AND feet are also REQUIRED before a camera round starts. A foot counts when its ankle
   and its heel or toe are in frame. The tracking HUD shows KNEES / FEET as required (no "(OPTIONAL)") in that drill, and the status
   line asks for them back if they leave the frame mid-round (the round is not paused for it: a checking leg can hide a foot).
Camera processing stays on the device; nothing here records or uploads video."""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
EDITS = [
 # --- 1. default stance
 ('<button data-stance="southpaw" aria-pressed="true">SOUTHPAW</button><button data-stance="orthodox" aria-pressed="false">ORTHODOX</button></div><p id="stanceRead">Right lead · Left rear</p>',
  '<button data-stance="southpaw" aria-pressed="false">SOUTHPAW</button><button data-stance="orthodox" aria-pressed="true">ORTHODOX</button></div><p id="stanceRead">Left lead · Right rear</p>'),
 ("let stance='southpaw', guard=null", "let stance='orthodox', guard=null"),
 ("try{if(localStorage.getItem('tm-pad-stance')==='orthodox')setStance('orthodox');}catch{}",
  "try{if(localStorage.getItem('tm-pad-stance')==='southpaw')setStance('southpaw');}catch{}"),
 # --- 3. kickboxing needs knees and feet
 ("const GROUPS=[...REQUIRED,...OPTIONAL];",
  "const GROUPS=[...REQUIRED,...OPTIONAL];\n"
  "/* TM-TRACK: kickboxing needs the legs. A foot counts when its ankle and its heel or toe are in frame. */\n"
  "const kneesIn=ok=>!!(ok[25]&&ok[26]),feetIn=ok=>[[27,29,31],[28,30,32]].every(([a,h,t])=>ok[a]&&(ok[h]||ok[t]));\n"
  "const legsNeeded=()=>drill==='kickcheck';"),
 ("GROUPS.forEach(([name,ids], j)=>{const present=ids.every(i=>ok[i]),el=row.children[j], label=name+(present?' ✓':j>=REQUIRED.length?' (OPTIONAL)':' ·');",
  "GROUPS.forEach(([name,ids], j)=>{const present=name==='FEET'?feetIn(ok):ids.every(i=>ok[i]),el=row.children[j], label=name+(present?' ✓':j>=REQUIRED.length&&!legsNeeded()?' (OPTIONAL)':' ·');"),
 ("if(drill==='kickcheck'&&(!ok[25]||!ok[26]))return advise('Show both knees','Back up or tilt the phone down a little. Feet are optional.');",
  "if(legsNeeded()&&!kneesIn(ok))return advise('Show both knees','Back up or tilt the phone down until your knees and feet are in the picture.');\n"
  " if(legsNeeded()&&!feetIn(ok))return advise('Show your feet','Back up or tilt the phone down. Kickboxing tracks you from head to feet.');"),
 ("guide('red','Camera setup','Step into view','Show your head, arms and torso. Knees and feet are optional.',performance.now());status('FRAME HEAD, ARMS AND TORSO · KNEES AND FEET OPTIONAL.');",
  "if(legsNeeded()){guide('red','Camera setup','Step into view','Show your whole body, head to feet.',performance.now());status('FRAME HEAD TO FEET · KNEES AND FEET REQUIRED FOR KICKBOXING.');}"
  "else{guide('red','Camera setup','Step into view','Show your head, arms and torso. Knees and feet are optional.',performance.now());status('FRAME HEAD, ARMS AND TORSO · KNEES AND FEET OPTIONAL.');}"),
 ("status((drill==='kickcheck'?'KNEE CHECK TRACKING · ':'UPPER BODY TRACKING · ')+(stance==='southpaw'?'RIGHT LEAD / LEFT REAR':'LEFT LEAD / RIGHT REAR'));",
  "status(legsNeeded()&&!(kneesIn(ok)&&feetIn(ok))?'KEEP YOUR KNEES AND FEET IN FRAME.':(drill==='kickcheck'?'HEAD TO FEET TRACKING · ':'UPPER BODY TRACKING · ')+(stance==='southpaw'?'RIGHT LEAD / LEFT REAR':'LEFT LEAD / RIGHT REAR'));"),
 ('<p id="kickFrameTip" hidden>Step back until both knees are visible. Keeping feet in frame helps when possible.',
  '<p id="kickFrameTip" hidden>Step back until your whole body is visible, head to feet. Kickboxing needs both knees and both feet in frame.'),
]
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8'); n = 0
    for old, new in EDITS:
        if new in t: continue
        assert t.count(old) == 1, (rel, old[:70], t.count(old))
        t = t.replace(old, new); n += 1
    f.write_text(t, encoding='utf8'); print(('patched %d' % n) if n else 'already', rel)
