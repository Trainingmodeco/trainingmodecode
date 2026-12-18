#!/usr/bin/env python3
"""Put the app's TM fight-ring backdrop (public/static/fight-ring-bg.webp, copied to dist/moves/ring/) behind the trainer.
Same treatment as the app's FightRingBackdrop.jsx: image on the arena with a dark top-to-bottom scrim so the HUD stays readable.
Shown while the trainer is on screen (touch rounds, setup preview, camera 'trainer' view); not over the live camera framing view. Idempotent."""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
CSS = (".arena.arena[data-view=game],.arena.arena[data-view=trainer]{background:"
       "radial-gradient(ellipse 42% 52% at 50% 56%,rgba(8,2,18,.9) 0%,rgba(8,2,18,.82) 62%,rgba(8,2,18,0) 100%),"  # hides the boxer silhouette in the art
       "linear-gradient(180deg,rgba(8,2,18,.62) 0%,rgba(8,2,18,.12) 42%,rgba(8,2,18,.55) 100%),"
       "url(/moves/ring/fight-ring-bg.webp) center 30%/cover no-repeat,#080012}/* TM-RING */\n")
ANCHOR = ".arena[data-view=trainer] video{"
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8')
    if 'TM-RING' in t: print('already', rel); continue
    assert t.count(ANCHOR) == 1, rel
    f.write_text(t.replace(ANCHOR, CSS + ANCHOR), encoding='utf8'); print('ring bg', rel)
