#!/usr/bin/env python3
"""Put the app's TM T-logo ring backdrop (public/static/app-bg.webp, copied to dist/moves/ring/tm-ring-bg.webp) behind the trainer.
Same treatment as the app's FightRingBackdrop.jsx: image on the arena with a dark top-to-bottom scrim so the HUD stays readable.
Shown while the trainer is on screen (touch rounds, setup preview, camera 'trainer' view); not over the live camera framing view. Idempotent."""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
# The trainer stands in front of the logo, so the art is drawn 115% wide and nudged so the T's top bar frames the trainer's head
# (at plain 'cover' the whole T hides behind the torso). Still covers the arena at every width the page allows (max 620 px).
CSS = (".arena.arena[data-view=game],.arena.arena[data-view=trainer]{background:linear-gradient(180deg,rgba(8,2,18,.52) 0%,rgba(8,2,18,.24) 38%,rgba(8,2,18,.46) 100%),"
       "url(/moves/ring/tm-ring-bg.webp) center 38%/115% auto no-repeat,#080012}/* TM-RING */\n")
ANCHOR = ".arena[data-view=trainer] video{"
import re
OLD = re.compile(r"\.arena\.arena\[data-view=game\][^\n]*/\* TM-RING \*/\n")
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8')
    if CSS in t: print('already', rel); continue
    if OLD.search(t): f.write_text(OLD.sub(lambda m: CSS, t, count=1), encoding='utf8'); print('ring bg updated', rel); continue
    assert t.count(ANCHOR) == 1, rel
    f.write_text(t.replace(ANCHOR, CSS + ANCHOR), encoding='utf8'); print('ring bg', rel)
