"""Side-view squat loop with cue callouts: squat down, hold at the bottom while
the cue lines draw in one by one, stand up. Writes PNG frames to out/."""
import os, sys
from PIL import Image, ImageDraw, ImageFont

FR = sys.argv[1]            # folder of source frames 00..52.png
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
W, H = 1280, 720
BG = (9, 0, 19)
CROP = (85, 150, 555, 620)  # 470 x 470 of the 640 frame
K = 720 / 470
OX = 280
BOTTOM = 26
HOLD = 3.6                  # seconds at the bottom
FPS = 30
SLOW = 0.7                  # same speed as the other demo clip

def m(x, y):
    return (int((x - CROP[0]) * K + OX), int((y - CROP[1]) * K))

F = '/usr/share/fonts/opentype/inter/'
font = ImageFont.truetype(F + 'Inter-SemiBold.otf', 34)
small = ImageFont.truetype(F + 'Inter-Medium.otf', 27)
badge_f = ImageFont.truetype(F + 'Inter-Bold.otf', 24)
LINE = (236, 230, 255)
TEAL = (61, 217, 197)

# (number, label, side, label y, target point in source-frame coords)
CUES = [
    (1, 'Feet shoulder width, flat', 'L', 600, (262, 524)),
    (2, 'Hips back, go slow', 'R', 372, (388, 398)),
    (3, 'Knees follow toes', 'L', 420, (238, 410)),
    (4, 'Chest up', 'L', 250, (292, 326)),
    (5, 'Push the floor away', 'R', 612, (372, 546)),
]
MID_X = 322                 # mid-foot line, source coords

def callouts(img, t):
    """t: seconds into the hold. Each cue fades in 0.45 s after the one before."""
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    # dashed mid-foot line first
    a = max(0.0, min(1.0, t / 0.3))
    if a > 0:
        x = m(MID_X, 0)[0]
        y0, y1 = m(0, 228)[1], m(0, 560)[1]
        for y in range(y0, y1, 18):
            d.line([(x, y), (x, min(y + 9, y1))], fill=TEAL + (int(255 * a),), width=3)
        d.text((x + 14, y0 - 4), 'Weight over mid-foot', font=small, fill=TEAL + (int(255 * a),))
    for i, (n, label, side, ly, pt) in enumerate(CUES):
        a = max(0.0, min(1.0, (t - 0.35 - i * 0.45) / 0.3))
        if a <= 0:
            continue
        A = int(255 * a)
        px, py = m(*pt)
        tw = d.textlength(label, font=font)
        if side == 'L':
            bx = 40; tx = bx + 44; end = (tx + tw + 14, ly)
        else:
            tx = W - 40 - tw; bx = tx - 44; end = (bx - 14, ly)
        d.line([end, (px, py)], fill=LINE + (A,), width=3)
        d.ellipse([px - 9, py - 9, px + 9, py + 9], outline=LINE + (A,), width=3)
        d.ellipse([bx, ly - 17, bx + 34, ly + 17], fill=TEAL + (A,))
        d.text((bx + 17, ly), str(n), font=badge_f, fill=BG + (A,), anchor='mm')
        d.text((tx, ly), label, font=font, fill=(255, 255, 255, A), anchor='lm')
    return Image.alpha_composite(img.convert('RGBA'), lay).convert('RGB')

def base(i):
    src = Image.open(f'{FR}/{i+1:02d}.png').convert('RGB').crop(CROP).resize((720, 720), Image.LANCZOS)
    c = Image.new('RGB', (W, H), BG)
    mask = Image.new('L', (720, 720), 255)
    md = ImageDraw.Draw(mask)
    for k in range(80):
        v = int(255 * k / 80)
        md.rectangle([k, k, 719 - k, 719 - k], outline=v)
    c.paste(src, (OX, 0), mask)
    return c

n = 0
def emit(img):
    global n
    img.save(f'{OUT}/{n:04d}.png'); n += 1

per = 1 / (FPS * SLOW / 30) / FPS  # seconds per source frame after slowing
reps = lambda: round(1 / SLOW) if False else None
# play the source frames at 70% speed by repeating on a 30 fps timeline
acc = 0.0
def play(frames):
    global acc
    for i in frames:
        acc += 1 / SLOW
        while acc >= 1:
            emit(base(i)); acc -= 1
play(range(0, BOTTOM + 1))
b = base(BOTTOM)
for k in range(int(HOLD * FPS)):
    emit(callouts(b, k / FPS))
play(range(BOTTOM + 1, 53))
callouts(b, 99).save(f'{OUT}/../poster.png')
print(n, 'frames', n / FPS, 's')
