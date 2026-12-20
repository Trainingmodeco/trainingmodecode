"""Retouch LOW6-1: remove the stray gold sliver between the low pad's forearm and the thigh (owner-marked).
Inside the marked polygon every gold/bright pixel is repainted with the neighbouring dark cloth colour; dark and
green pixels are kept, so the texture stays and only the stray line disappears."""
import sys
import numpy as np
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int).copy()
poly = [(548,1105),(585,1115),(565,1250),(568,1300),(512,1400),(480,1480),(458,1520),(445,1560),(440,1620),(432,1670),(405,1700),(372,1695),(370,1640),(378,1560),(395,1500),(420,1400),(458,1300),(502,1230),(532,1165)]
m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); m = np.asarray(m) > 0
r, g, b = a[..., 0], a[..., 1], a[..., 2]
green = (g - np.maximum(r, b)) > 60
bright = (np.maximum(np.maximum(r, g), b) > 70) & ~green
sel = m & bright
a[sel] = (26, 24, 32)
Image.fromarray(a.astype('uint8')).save(out)
print('repainted px', int(sel.sum()))
