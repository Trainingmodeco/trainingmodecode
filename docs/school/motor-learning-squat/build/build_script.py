import sys, copy
sys.path.insert(0, '.')
import docx
from narration import SLIDES
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
d = docx.Document(sys.argv[1])
body = d.element.body
paras = list(d.paragraphs)
title, sub, note = paras[0], paras[1], paras[2]
h2 = [p for p in paras if p.style.name == 'Heading 2'][0]
normal = [p for p in paras if p.style.name == 'Normal' and len(p.text) > 200][0]
ph, pn = copy.deepcopy(h2._p), copy.deepcopy(normal._p)
secs = [max(10, round(len(t.split()) / 140 * 60 / 5) * 5) for _, _, t in SLIDES]
tot = sum(secs)
def settext(p, text):
    rs = p.findall(f'.//{W}r')
    for r in rs[1:]: r.getparent().remove(r)
    t = rs[0].findall(f'{W}t')[0]; t.text = text
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')
for p in paras[3:]: p._p.getparent().remove(p._p)
for t in d.tables: t._tbl.getparent().remove(t._tbl)
sub.runs[0].text = f'Slide-by-slide narration  •  {len(SLIDES)} slides  •  Target: about {tot // 60} minutes {tot % 60} seconds'
for r in sub.runs[1:]: r.text = ''
note.runs[0].text = ("Talk it, don't read it word for word. Times are rough. On slide 3, point at each cue "
                     "while you and the avatar pause at the bottom; the video loops, so you can let it run.")
for r in note.runs[1:]: r.text = ''
sect = body.find(f'{W}sectPr')
for i, ((name, _, text), s) in enumerate(zip(SLIDES, secs), 1):
    h = copy.deepcopy(ph); settext(h, f'Slide {i:02d}  |  {name}  ({s // 60}:{s % 60:02d})')
    n = copy.deepcopy(pn); settext(n, text)
    sect.addprevious(h); sect.addprevious(n)
n = copy.deepcopy(pn); settext(n, 'Recording note: show the references slide for a few seconds; no need to read the citations.')
sect.addprevious(n)
d.save(sys.argv[2])
print(tot, sum(len(t.split()) for _, _, t in SLIDES), 'words')
