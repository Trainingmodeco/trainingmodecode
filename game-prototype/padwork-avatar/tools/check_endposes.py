#!/usr/bin/env python3
"""Visual QA: for each pose state, show [approved target pose | the clip's actual last forward frame] side by side.
  python3 -I tools/check_endposes.py --trainer male --set assets/higgsfield/male --poses assets/padwork-poses --out check.png
AI video does NOT reliably honour the end frame's left/right (we saw mirrored 'right' and 'low' clips), so always look."""
import argparse, json, os
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('--trainer', required=True); ap.add_argument('--set', required=True)
ap.add_argument('--poses', required=True); ap.add_argument('--out', required=True); ap.add_argument('--states', default='left,right,low'); a = ap.parse_args()
M = json.load(open(os.path.join(a.set, 'manifest.json'))); W, H = M['cell']; void = (8, 0, 18, 255); cells = []
for st in a.states.split(','):
    ref = Image.open(os.path.join(a.poses, f'{a.trainer}-{st}.webp')).convert('RGBA'); ref = ref.crop(ref.getbbox())
    ref = ref.resize((int(ref.width * H / ref.height), H), Image.LANCZOS)
    n = M['states'][st]['frames']; last_fwd = (n + 1) // 2 - 1                      # ping-pong: forward half ends here
    end = Image.open(os.path.join(a.set, st, 'strip.png')).convert('RGBA').crop((last_fwd * W, 0, (last_fwd + 1) * W, H))
    for im in (ref, end):
        c = Image.new('RGBA', (max(ref.width, W), H), void); c.alpha_composite(im, ((c.width - im.width) // 2, 0)); cells.append(c.resize((c.width * 2, H * 2), Image.NEAREST))
sheet = Image.new('RGB', (sum(c.width for c in cells) + 8 * (len(cells) - 1), H * 2), (40, 30, 60)); x = 0
for c in cells: sheet.paste(c.convert('RGB'), (x, 0)); x += c.width + 8
sheet.save(a.out); print('wrote', a.out, sheet.size, '| pairs (target | clip end):', a.states)
