#!/usr/bin/env python3
"""The result card shows the XP the APP awarded, not the prototype's own number.

Inside the app, the page posts its round result to the app (tools/result_event.py). The app recomputes the XP itself and
answers with one `padwork_award` message {v:1, type, id, xp, reason}; this script makes the card show that number.
  - on the result: the XP cell reads "…" and the note reads "Adding your XP…"
  - on the matching reply (same frame parent, same origin, same round id): the cell shows the app's XP and the note says what happened
  - no reply within 2.5 s: the cell shows "–" and the note says no XP was added
Opened on its own (no parent frame) nothing changes: the prototype card and its text stay as they were.
Idempotent. Its own <script data-tm="award"> block, so the page script is untouched.
"""
import pathlib, re

DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
OLD_NOTE = '<p>Prototype XP only. Camera estimates are not a form grade.</p>'
NEW_NOTE = '<p id="awardNote">Prototype XP only. Camera estimates are not a form grade.</p>'
JS = """<script data-tm="award">/* TM-AWARD v1 */(()=>{
const framed=()=>{try{return !!window.parent&&window.parent!==window;}catch(e){return false;}};
let rid=null,timer=0;
const xpCell=()=>[...document.querySelectorAll('#metrics span')].find(s=>s.firstChild&&s.firstChild.textContent==='SESSION XP');
const show=(xp,note,status)=>{const s=xpCell();if(s&&s.lastChild)s.lastChild.textContent=xp;const n=document.getElementById('awardNote');if(n)n.textContent=note;const t=document.getElementById('status');if(t)t.textContent=status;};
addEventListener('tm-padwork-result',e=>{if(!framed())return;rid=e.detail&&e.detail.id||null;show('\\u2026','Adding your XP\\u2026','SESSION RESULTS / SAVING\\u2026');clearTimeout(timer);
 timer=setTimeout(()=>{if(rid){rid=null;show('\\u2013','No XP was added for this round. Camera estimates are not a form grade.','SESSION RESULTS / NOT ADDED.');}},2500);});
addEventListener('message',e=>{const d=e.data;
 if(!framed()||e.source!==window.parent||e.origin!==location.origin||!d||d.type!=='padwork_award'||d.v!==1||!rid||d.id!==rid)return;
 const xp=Number.isInteger(d.xp)&&d.xp>=0&&d.xp<=1000?d.xp:0;clearTimeout(timer);rid=null;
 const why=d.reason==='capped'?"Today's Pad Work XP is used up.":d.reason==='short'?'Rounds of 30 seconds or more earn XP.':'';
 show(xp,(xp>0?'+'+xp+' XP added to Practice Mode.':'No XP this round. '+why)+' Camera estimates are not a form grade.','SESSION RESULTS / LOGGED IN PRACTICE MODE.');});
})();</script>"""

for p in PAGES:
    f = DIST / p; t = f.read_text(encoding='utf8')
    if 'TM-AWARD' in t:
        t2, k = re.subn(r'<script data-tm="award">.*?</script>', lambda m: JS, t, flags=re.S); assert k == 1
        f.write_text(t2, encoding='utf8'); print(p, 'refreshed'); continue
    assert t.count(OLD_NOTE) == 1 and t.count('</body>') == 1, p
    t = t.replace(OLD_NOTE, NEW_NOTE).replace('</body>', JS + '</body>')
    f.write_text(t, encoding='utf8'); print(p, 'patched')
