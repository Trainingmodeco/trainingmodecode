#!/usr/bin/env python3
"""Keep the phone screen on while a Pad Work page is open (Screen Wake Lock API).

During a camera round nobody touches the screen, so the phone's screen timeout would switch it off.
The page asks for a screen wake lock when it opens, on every touch if it does not hold one, and again
each time the page becomes visible (the browser drops the lock when the tab is hidden). It is released
when the page is left. Browsers without the API are left alone; nothing else changes.

Idempotent. Its own <script data-tm="awake"> block, so the page script is untouched.
"""
import pathlib, re

DIST = pathlib.Path(__file__).resolve().parent.parent / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
JS = """<script data-tm="awake">/* TM-AWAKE v1 */(()=>{let lock=null,busy=false,tries=0,last='';
const get=async()=>{if(lock||busy||document.visibilityState!=='visible'||!navigator.wakeLock)return;busy=true;tries++;
try{const l=await navigator.wakeLock.request('screen');lock=l;last='held';l.addEventListener('release',()=>{if(lock===l)lock=null;});}catch(e){last=String(e&&e.name||e);}busy=false;};
addEventListener('pointerdown',get,{capture:true,passive:true});addEventListener('keydown',get,true);
document.addEventListener('visibilitychange',get);addEventListener('pageshow',get);
addEventListener('pagehide',()=>{try{lock&&lock.release();}catch(e){}lock=null;});
window.__tmAwake=()=>({supported:!!navigator.wakeLock,held:!!lock,tries,last});get();})();</script>"""

for p in PAGES:
    f = DIST / p; t = f.read_text(encoding='utf8')
    if 'TM-AWAKE' in t:
        t2, k = re.subn(r'<script data-tm="awake">.*?</script>', lambda m: JS, t, flags=re.S); assert k == 1
        f.write_text(t2, encoding='utf8'); print(p, 'refreshed'); continue
    assert t.count('</body>') == 1, p
    f.write_text(t.replace('</body>', JS + '</body>'), encoding='utf8'); print(p, 'patched')
