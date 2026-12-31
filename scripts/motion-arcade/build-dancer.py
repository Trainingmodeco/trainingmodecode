#!/usr/bin/env python3
"""Night Shift's neon dancer: cuts the app's own approved exercise loops into rep frames, top to bottom.

    python3 scripts/motion-arcade/build-dancer.py [--preview out.png]

Reads public/static/exercise-loops/<loop>.mp4, takes one lowering phase, removes the dark backdrop and writes
scripts/motion-arcade/night/dancer-<move>.webp: a strip of FRAMES cells, cell 0 standing (or arms straight), the last
cell the bottom of the rep. The game scrubs the strip, so any tempo can be shown from the same frames.
To add a movement: add a row to LOOPS, run this, then add the move to MOVES in night/chamber.mjs.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1] / 'public/static/exercise-loops'
OUT = HERE / 'night'
FRAMES, CELL = 14, 300
# move: (loop, first frame, last frame of one lowering phase, outline threshold, how far above the backdrop a hole may be,
#        how wide a gap in the outline is closed)
LOOPS = {'squat': ('squats-2', 46, 80, 70, 12, 7), 'lunge': ('reverse-lunges', 0, 60, 84, 16, 7), 'pushup': ('low-push-ups', 20, 104, 62, 3, 19)}


def frames(name):
    cap = cv2.VideoCapture(str(SRC / f'{name}.mp4'))
    out = []
    while True:
        ok, f = cap.read()
        if not ok:
            return out
        out.append(f)


def cut(f, line, gap, close):
    """BGR frame -> RGBA float with the backdrop gone and the body solid."""
    v = f.max(axis=2).astype(np.float32)
    lines = (cv2.GaussianBlur(v, (0, 0), 1.2) > line).astype(np.uint8)
    lines = cv2.morphologyEx(lines, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(lines)
    keep = np.zeros_like(lines)
    if n > 1:
        big = st[1:, cv2.CC_STAT_AREA].max()
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] > max(30, big * .02):
                keep[lab == i] = 1
    cs, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    body = np.zeros_like(keep)
    cv2.drawContours(body, cs, -1, 1, -1)
    # Holes that show the backdrop (between the legs, under the chest) stay open.
    back = float(np.median(v[body == 0]))
    inner = ((body == 1) & (cv2.GaussianBlur(v, (0, 0), 2) < back + gap)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(inner)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] > 260:
            body[lab == i] = 0
    solid = cv2.GaussianBlur(body.astype(np.float32), (0, 0), .8)
    near = cv2.GaussianBlur(cv2.dilate(body, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 5)
    glow = np.clip((v - 34) / 150, 0, 1) * near
    a = np.maximum(solid, glow)
    rgb = f[:, :, ::-1].astype(np.float32)
    rgb = np.clip(rgb * 1.25 + 6, 0, 255)
    return np.dstack([rgb, a * 255]), body


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for move, (loop, a, b, line, gap, close) in LOOPS.items():
        fs = frames(loop)[a:b + 1]
        cuts = [cut(f, line, gap, close) for f in fs]
        def height(body):
            ys = np.where(body.sum(axis=1) > 2)[0]
            return ys[0]
        # Head height for a standing move, shoulder/head height for the push-up: the highest body row.
        top = np.array([height(c[1]) for c in cuts], float)
        lo = int(np.argmax(top[: len(top)]))
        hi = int(np.argmin(top[:lo + 1])) if lo else 0
        # the last standing frame before the drop
        while hi + 1 < lo and top[hi + 1] - top[hi] < .6:
            hi += 1
        print(move, 'frames', a + hi, '->', a + lo, 'rows', top[hi], '->', top[lo])
        # Even steps of height, not of time: the game sets the timing.
        want = np.linspace(top[hi], top[lo], FRAMES)
        idx = [hi]
        for w in want[1:]:
            j = idx[-1]
            while j < lo and top[j] < w - .5:
                j += 1
            idx.append(j)
        idx[-1] = lo
        ys, xs = np.where(np.any([cuts[i][1] for i in idx], axis=0))
        pad = 16
        y0, y1, x0, x1 = max(0, ys.min() - pad), min(479, ys.max() + pad), max(0, xs.min() - pad), min(479, xs.max() + pad)
        side = max(y1 - y0, x1 - x0)
        cx = (x0 + x1) // 2
        strip = Image.new('RGBA', (CELL * FRAMES, CELL))
        for k, i in enumerate(idx):
            im = Image.fromarray(cuts[i][0].astype(np.uint8), 'RGBA').crop((cx - side // 2, y1 - side, cx - side // 2 + side, y1))
            strip.paste(im.resize((CELL, CELL), Image.LANCZOS), (k * CELL, 0))
        strip.save(OUT / f'dancer-{move}.webp', quality=82, method=6, alpha_quality=85)
        rows.append(strip)
    if '--preview' in sys.argv:
        sheet = Image.new('RGB', (CELL * FRAMES, CELL * len(rows)), (70, 90, 110))
        for r, s in enumerate(rows):
            sheet.paste(s, (0, r * CELL), s)
        sheet.resize((sheet.width // 2, sheet.height // 2)).save(sys.argv[sys.argv.index('--preview') + 1])


main()
