"""Find the held pad in a keyed RGBA frame by its colour (shared by key_still.py and build_trainer_set.py).

red:  the focus mitts (strongly red-dominant; nothing else on the trainers is).
gold: the Thai pads (owner's choice 2026-12-20: gold with black straps). Gold is NOT unique on the trainers: the pants
      stripes, shoe trim, drawstrings, T logo and earrings share the hue. They are thin, so the mask keeps only connected
      gold blobs of at least `min_frac` of the frame's opaque area (a pad is a solid block; the trim is a few pixels wide).
"""
import numpy as np


def raw_mask(a, kind):
    a = a.astype(int); r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    if kind == 'red':
        return (r >= 100) & (r - g >= 90) & (r - b >= 80) & (al > 0)
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1)
    # golden yellow: red high, green a bit lower, blue far lower (hue ~30-55 deg), bright and saturated
    return (r >= 150) & (g >= 0.55 * r) & (g <= 0.95 * r) & (b <= 0.55 * g) & (sat >= 0.5) & (al > 0)


def components(m):
    """4-connected components of a bool mask: list of (size, ys, xs). Plain BFS (no scipy here)."""
    h, w = m.shape; lab = np.zeros((h, w), np.int32); out = []; n = 0
    flat = m.ravel(); lab_f = lab.ravel()
    for start in np.flatnonzero(flat):
        if lab_f[start]: continue
        n += 1; stack = [start]; lab_f[start] = n; pix = []
        while stack:
            i = stack.pop(); pix.append(i); y, x = divmod(i, w)
            for j in ((i - w) if y else -1, (i + w) if y < h - 1 else -1, (i - 1) if x else -1, (i + 1) if x < w - 1 else -1):
                if j >= 0 and flat[j] and not lab_f[j]: lab_f[j] = n; stack.append(j)
        pix = np.array(pix); out.append((len(pix), pix // w, pix % w))
    return out


def pad_mask(a, kind='gold', min_frac=0.012, open_px=1):
    """Bool mask of the pads only. For gold: erode `open_px` (cuts the 1-3 px trim lines away from anything they touch),
    keep blobs >= min_frac of the opaque area, then grow the kept blobs back inside the raw gold mask."""
    m = raw_mask(np.asarray(a), kind)
    if kind == 'red': return m
    e = m.copy()
    for _ in range(open_px):
        e = e & np.roll(e, 1, 0) & np.roll(e, -1, 0) & np.roll(e, 1, 1) & np.roll(e, -1, 1)
    area = max(1, int((np.asarray(a)[..., 3] > 0).sum()))
    keep = np.zeros_like(m)
    for size, ys, xs in components(e):
        if size >= min_frac * area: keep[ys, xs] = True
    for _ in range(open_px + 1):          # grow back, but only into gold pixels
        keep = m & (keep | np.roll(keep, 1, 0) | np.roll(keep, -1, 0) | np.roll(keep, 1, 1) | np.roll(keep, -1, 1))
    return keep


def pad_blobs(a, kind='gold', min_frac=0.012):
    """[(size, x0, y0, x1, y1, cx, cy)] of each pad blob, largest first."""
    out = []
    for size, ys, xs in components(pad_mask(a, kind, min_frac)):
        out.append((int(size), int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), round(float(xs.mean()), 1), round(float(ys.mean()), 1)))
    return sorted(out, reverse=True)
