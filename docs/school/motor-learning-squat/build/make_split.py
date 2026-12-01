"""One 1920x960 split-screen video: left = Sean's live squat, right = the Training Mode
avatar retimed to squat in step with him (rep by rep, from his tracked torso height).
On rep 2 both freeze at the bottom while the five cue lines draw in, then carry on.

usage: make_split.py <live.mp4> <ys.npy> <avatar frames dir (01..53.png)> <out.mp4> <poster.png>
"""
import sys, math, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

LIVE, YS, AF, OUT, POSTER = sys.argv[1:6]
FONTS = '/home/user/trainingmodecode/website/fonts/'
W, H, HALF = 1920, 960, 960
BG = (8, 0, 18); CARD = (14, 11, 24); GOLD = (242, 190, 69); VIOLET = (157, 108, 255)
TEXT = (236, 234, 244); LINE = (236, 230, 255)
FPS = 30
FREEZE = 141            # live frame at the bottom of rep 2 (4.7 s)
HOLD = int(3.6 * FPS)

f_lab = ImageFont.truetype(FONTS + 'chakra-petch-700.woff2', 30)
f_num = ImageFont.truetype(FONTS + 'chakra-petch-700.woff2', 25)
f_small = ImageFont.truetype(FONTS + 'chakra-petch-600.woff2', 26)
f_tag = ImageFont.truetype(FONTS + 'orbitron-800.woff2', 26)

# ---- live footage: crop y 360..1600 of 1080x1920, scale to 960 tall
SRC_Y0, SRC_H = 360, 1240
s = H / SRC_H
LW = int(round(1080 * s)) // 2 * 2
LX = (HALF - LW) // 2
def L(x, y): return (int(x * s + LX), int((y - SRC_Y0) * s))

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', LIVE, '-vf', f'crop=1080:{SRC_H}:0:{SRC_Y0},scale={LW}:{H}',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
def live_frames():
    n = LW * H * 3
    while True:
        b = dec.stdout.read(n)
        if len(b) < n: return
        yield Image.frombuffer('RGB', (LW, H), b)

# ---- avatar: crop (40,50)-(600,610) of the 640 frame, scale to 960
AC = (40, 50, 600, 610); AS = 900; ak = AS / 560; AX, AY = HALF + 60, 30
avatar = [Image.open(f'{AF}/{i + 1:02d}.png').convert('RGB').crop(AC).resize((AS, AS), Image.LANCZOS) for i in range(53)]
from PIL import ImageFilter
AMASK = Image.new('L', (AS, AS), 0); ImageDraw.Draw(AMASK).rectangle([70, 40, AS - 70, AS - 40], fill=255)
AMASK = AMASK.filter(ImageFilter.GaussianBlur(45))
def A(x, y): return (int(AX + (x - AC[0]) * ak), int(AY + (y - AC[1]) * ak))

# ---- retime the avatar from the live torso height
ys = np.load(YS)
ys = np.where(np.isnan(ys), np.nanmedian(ys), ys)
ys = np.convolve(ys, np.ones(3) / 3, mode='same')
stand, bottom = np.percentile(ys, 10), np.percentile(ys, 97)
depth = np.clip((ys - stand) / (bottom - stand), 0, 1)
vel = np.gradient(ys)
def avatar_index(i):
    d = depth[min(i, len(depth) - 1)]
    if d < 0.04: return 0
    f = 26 * math.acos(1 - 2 * d) / math.pi
    return int(round(f)) if vel[min(i, len(vel) - 1)] >= 0 else int(round(52 - f)) % 53

# ---- cues (number, label, side, label y, live point, avatar point in source coords)
CUES = [  # (n, label, live: (side, chip y, point), avatar: (side, chip y, point))
    (1, 'Feet shoulder width, flat', ('L', 905, (420, 1445)), ('L', 880, (262, 524))),
    (2, 'Hips back, go slow',        ('R', 560, (705, 1190)), ('R', 500, (388, 398))),
    (3, 'Knees follow toes',         ('R', 740, (575, 1238)), ('R', 680, (238, 410))),
    (4, 'Chest up',                  ('L', 400, (560, 1040)), ('L', 360, (292, 326))),
    (5, 'Push the floor away',       ('R', 905, (650, 1540)), ('R', 900, (372, 546))),
]

def chip(d, x, y, n, label, side, a, x0):
    tw = d.textlength(label, font=f_lab)
    w = int(tw + 64); h = 46
    bx = x0 + 18 if side == 'L' else x0 + HALF - 18 - w
    d.rounded_rectangle([bx, y - h // 2, bx + w, y + h // 2], 12, fill=CARD + (int(225 * a),), outline=VIOLET + (int(200 * a),), width=2)
    d.ellipse([bx + 8, y - 16, bx + 40, y + 16], fill=GOLD + (int(255 * a),))
    d.text((bx + 24, y + 1), str(n), font=f_num, fill=BG + (int(255 * a),), anchor='mm')
    d.text((bx + 50, y + 1), label, font=f_lab, fill=TEXT + (int(255 * a),), anchor='lm')
    return (bx + w, y) if side == 'L' else (bx, y)

def overlay(t, hold):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for x0, tag in ((0, 'ME'), (HALF, 'TRAINING MODE')):
        tw = d.textlength(tag, font=f_tag)
        d.rounded_rectangle([x0 + 18, 18, x0 + 18 + tw + 32, 66], 10, fill=CARD + (220,))
        d.text((x0 + 34, 42), tag, font=f_tag, fill=GOLD, anchor='lm')
    d.line([(HALF, 0), (HALF, H)], fill=VIOLET, width=4)
    if not hold:
        return lay
    a = max(0.0, min(1.0, t / 0.3))
    for x, y0, y1 in ((L(520, 0)[0], L(0, 860)[1], L(0, 1560)[1]), (A(322, 0)[0], A(0, 228)[1], A(0, 560)[1])):
        for y in range(y0, y1, 22):
            d.line([(x, y), (x, min(y + 11, y1))], fill=GOLD + (int(255 * a),), width=4)
        d.text((x + 14, y0 - 18), 'Weight over mid-foot', font=f_small, fill=GOLD + (int(255 * a),), anchor='lm')
    for i, (n, label, lv, av) in enumerate(CUES):
        a = max(0.0, min(1.0, (t - 0.35 - i * 0.45) / 0.3))
        if a <= 0: continue
        for x0, (side, yy, pt), fn in ((0, lv, L), (HALF, av, A)):
            p = fn(*pt)
            e = chip(d, 0, yy, n, label, side, a, x0)
            d.line([e, p], fill=LINE + (int(255 * a),), width=3)
            d.ellipse([p[0] - 10, p[1] - 10, p[0] + 10, p[1] + 10], outline=LINE + (int(255 * a),), width=3)
    return lay

enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                        '-i', '-', '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p',
                        '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
base_cache = {}
def compose(live_img, ai, t=0, hold=False):
    c = Image.new('RGB', (W, H), BG)
    c.paste(live_img, (LX, 0))
    c.paste(avatar[ai], (AX, AY), AMASK)
    return Image.alpha_composite(c.convert('RGBA'), overlay(t, hold)).convert('RGB')

n = 0
for i, fr in enumerate(live_frames()):
    out = compose(fr, avatar_index(i))
    enc.stdin.write(out.tobytes()); n += 1
    if i == FREEZE:
        for k in range(HOLD):
            out = compose(fr, 26, k / FPS, True)
            enc.stdin.write(out.tobytes()); n += 1
        out.save(POSTER)
enc.stdin.close(); enc.wait()
print(n, 'frames', round(n / FPS, 2), 's')
