#!/usr/bin/env python3
"""Soften clips whose voice starts with a hard jump (the "pop" the owner heard on the
male "Aim pace", 2026-12-03). For each clip it finds the first 5 ms frame above -20 dB;
if that frame is 35 dB or more above the frame 10 ms earlier, the start is hard. It then
  - pads silence so the voice starts 50 ms into the file (the bank's lead margin), and
  - fades the voice in over a raised cosine: 45 ms for a vowel or soft start, 15 ms for a
    stop consonant (p t k b d g c q), so "punch" keeps its punch.
Usage: soften-onsets.py --voice male|female [--keys k1,k2] [--out DIR] [--apply]
Without --apply it writes to --out (a listening sample) and changes nothing in the bank.
With --apply it rewrites the bank clips and their manifest ms (bump the version yourself).
"""
import argparse, json, os, subprocess, sys
import numpy as np
SR = 24000; W = 120  # 5 ms frames
STOPS = set('ptkbdgcq')
ap = argparse.ArgumentParser()
ap.add_argument('--voice', required=True); ap.add_argument('--keys'); ap.add_argument('--out')
ap.add_argument('--apply', action='store_true'); ap.add_argument('--root', default='.')
a = ap.parse_args()
vdir = os.path.join(a.root, 'public/voice', a.voice)
man = json.load(open(os.path.join(vdir, 'manifest.json')))
clips = man['clips']
keys = a.keys.split('|') if a.keys else list(clips)
def dec(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32).copy()
def enc(s, f):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', f], input=s.astype(np.float32).tobytes(), check=True)
def onset(s):
    n = min(len(s) // W, 80)
    db = [20 * np.log10(np.sqrt(np.mean(s[i*W:(i+1)*W] ** 2)) + 1e-9) for i in range(n)]
    for i, v in enumerate(db):
        if v > -20:
            prev = db[i-2] if i >= 2 else -120
            return (i, v - prev)
    return (None, 0)
done = 0; seen = set()
for k in keys:
    c = clips.get(k)
    if not c or c['file'] in seen: continue
    seen.add(c['file'])
    f = os.path.join(vdir, c['file']); s = dec(f)
    i, rise = onset(s)
    if i is None or rise < 35: continue
    # the voice starts at the first frame above -45 dB before the loud frame
    j = i
    while j > 0 and 20 * np.log10(np.sqrt(np.mean(s[(j-1)*W:j*W] ** 2)) + 1e-9) > -45: j -= 1
    start = j * W
    first = next((ch for ch in k.lower() if ch.isalpha()), 'a')
    fade = 0.015 if first in STOPS else 0.045
    t = (np.arange(len(s)) - start) / SR
    g = 0.5 - 0.5 * np.cos(np.pi * np.clip(t / fade, 0, 1))
    g[:start] = 0
    out = s * g
    pad = max(0, int(0.05 * SR) - start)
    out = np.concatenate([np.zeros(pad, np.float32), out])
    dst = os.path.join(a.out, c['file']) if a.out else f
    if a.out: os.makedirs(a.out, exist_ok=True)
    if a.out or a.apply:
        enc(out, dst)
        if a.apply:
            ms = round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout) * 1000)
            for kk, cc in clips.items():
                if cc['file'] == c['file']: cc['ms'] = ms
    done += 1
    print(f"{k}\trise={rise:.0f}dB\tfade={int(fade*1000)}ms\tpad={pad*1000//SR}ms")
if a.apply:
    json.dump(man, open(os.path.join(vdir, 'manifest.json'), 'w'), indent=1); open(os.path.join(vdir, 'manifest.json'), 'a').write('\n')
print(f"{a.voice}: {done} clips softened", file=sys.stderr)
