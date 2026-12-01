import copy, sys
from lxml import etree
from pptx import Presentation
from pptx.util import Emu
sys.path.insert(0, '.')
from narration import SLIDES

SRC, OUT, DEMO = sys.argv[1], sys.argv[2], sys.argv[3]
P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'
A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
NS = {'p': P_NS, 'a': A_NS}

prs = Presentation(SRC)
s2 = prs.slides[1]
by = {sh.name: sh for sh in s2.shapes}

new = prs.slides.add_slide(s2.slide_layout)
for ph in list(new.placeholders):
    ph._element.getparent().remove(ph._element)
# background
bg = s2._element.cSld.find('{%s}bg' % P_NS)
new._element.cSld.insert(0, copy.deepcopy(bg))
tree = new.shapes._spTree
next_id = [100]

def set_text(el, lines):
    ps = el.findall('.//a:p', NS)
    proto = ps[0]
    for p in ps:
        p.getparent().remove(p)
    body = el.find('.//p:txBody', NS)
    for line in lines:
        p = copy.deepcopy(proto)
        rs = p.findall('a:r', NS)
        for r in rs[1:]:
            p.remove(r)
        rs[0].find('a:t', NS).text = line
        body.append(p)

def clone(name, x=None, y=None, w=None, h=None, lines=None, fill=None):
    el = copy.deepcopy(by[name]._element)
    cnv = el.find('.//p:cNvPr', NS)
    next_id[0] += 1
    cnv.set('id', str(next_id[0]))
    off = el.find('.//a:xfrm/a:off', NS); ext = el.find('.//a:xfrm/a:ext', NS)
    if x is not None: off.set('x', str(int(x)))
    if y is not None: off.set('y', str(int(y)))
    if w is not None: ext.set('cx', str(int(w)))
    if h is not None: ext.set('cy', str(int(h)))
    if lines is not None: set_text(el, lines)
    if fill:
        el.find('.//p:spPr/a:solidFill/a:srgbClr', NS).set('val', fill)
    tree.append(el)
    return el

M = 914400
clone('Rectangle 1')
clone('TextBox 2', lines=['SKILL DEMONSTRATION'])
clone('TextBox 3', lines=['Demo: what a good squat looks like'])
clone('Rectangle 4')
clone('TextBox 5', lines=['Live demo: Sean Williams  |  Animation: Training Mode app, timed to the live reps'])
clone('TextBox 6', lines=['03'])

# one synced split-screen video (Sean live | Training Mode avatar) + a cue legend
from pptx.enum.shapes import MSO_SHAPE
from pptx.dml.color import RGBColor
from pptx.util import Pt
import subprocess
vw = int(8.7 * M); vh = vw // 2; top = int(1.55 * M); vx = int(0.5 * M)
fr = clone('Rounded Rectangle 18', x=vx - 0.05 * M, y=top - 0.05 * M, w=vw + 0.1 * M, h=vh + 0.1 * M, fill='9D6CFF')
fr.find('.//a:gd', NS).set('fmla', 'val 2500')
mp4 = f'{DEMO}/squat-split.mp4'
d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]))
mv = new.shapes.add_movie(mp4, vx, top, vw, vh, poster_frame_image=f'{DEMO}/squat-split-poster.png', mime_type='video/mp4')
mv.name = 'Squat demo: Sean and Training Mode avatar, synced'
dur = {mv.shape_id: int(d * 1000)}

# legend card
cx = vx + vw + int(0.3 * M); cw = prs.slide_width - cx - int(0.5 * M)
clone('Rounded Rectangle 18', x=cx, y=top - 0.05 * M, w=cw, h=vh + 0.1 * M)
clone('Rectangle 19', x=cx + 0.15 * M, y=top + 0.15 * M, h=vh - 0.2 * M)
clone('TextBox 20', x=cx + 0.32 * M, y=top + 0.08 * M, w=cw - 0.45 * M, lines=['The 5 cues'])
GOLD = RGBColor(0xF2, 0xBE, 0x45); TXT = RGBColor(0xEC, 0xEA, 0xF4); MUT = RGBColor(0xA9, 0xA3, 0xC4)
tb = new.shapes.add_textbox(cx + int(0.3 * M), top + int(0.6 * M), cw - int(0.4 * M), vh - int(0.7 * M))
tf = tb.text_frame; tf.word_wrap = True
cues = ['Feet shoulder width, flat', 'Hips back, go slow', 'Knees follow toes', 'Chest up', 'Push the floor away']
for i, c in enumerate(cues, 1):
    p = tf.paragraphs[0] if i == 1 else tf.add_paragraph()
    p.space_after = Pt(7)
    r = p.add_run(); r.text = f'{i}  '; r.font.bold = True; r.font.size = Pt(18); r.font.color.rgb = GOLD
    r = p.add_run(); r.text = c; r.font.size = Pt(17); r.font.color.rgb = TXT
p = tf.add_paragraph(); p.space_before = Pt(4)
r = p.add_run(); r.text = '¦  '; r.font.bold = True; r.font.size = Pt(16); r.font.color.rgb = GOLD
r = p.add_run(); r.text = 'Weight over mid-foot'; r.font.size = Pt(15); r.font.color.rgb = GOLD
p = tf.add_paragraph(); p.space_before = Pt(10)
r = p.add_run(); r.text = 'These match my 5-point checklist.'; r.font.size = Pt(13); r.font.italic = True; r.font.color.rgb = MUT

clone('Rounded Rectangle 30')
clone('TextBox 31', lines=['Me and the Training Mode avatar, rep for rep. Both pause at the bottom to show the cues.'])

# timing: both videos start automatically and loop until the slide ends
old = new._element.find('{%s}timing' % P_NS)
if old is not None:
    new._element.remove(old)
ids = list(dur)
cid = [2]
def nid():
    cid[0] += 1; return cid[0]
outer, inner = nid(), nid()
calls = ''
for k, spid in enumerate(ids):
    node = 'afterEffect' if k == 0 else 'withEffect'
    a, b = nid(), nid()
    calls += (f'<p:par><p:cTn id="{a}" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="{node}">'
              f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
              f'<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="{b}" dur="{dur[spid]}" fill="hold"/>'
              f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:cmd></p:childTnLst></p:cTn></p:par>')
media = ''
for spid in ids:
    media += (f'<p:video><p:cMediaNode vol="80000" mute="1"><p:cTn id="{nid()}" repeatCount="indefinite" fill="hold" display="0">'
              f'<p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>'
              f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cMediaNode></p:video>')
xml = (f'<p:timing xmlns:p="{P_NS}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
       f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
       f'<p:par><p:cTn id="{outer}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
       f'<p:par><p:cTn id="{inner}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{calls}</p:childTnLst></p:cTn></p:par>'
       f'</p:childTnLst></p:cTn></p:par>'
       f'</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
       f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
       f'{media}</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')
t_el = etree.fromstring(xml)
# timing must come after clrMapOvr / before extLst
ext = new._element.find('{%s}extLst' % P_NS)
if ext is not None: ext.addprevious(t_el)
else: new._element.append(t_el)

# move the new slide to position 3
lst = prs.slides._sldIdLst
el = lst[-1]; lst.remove(el); lst.insert(2, el)

# renumber page tags and small on-slide text edits
slides = list(prs.slides)
for idx, s in enumerate(slides, 1):
    for sh in s.shapes:
        if not sh.has_text_frame: continue
        tf = sh.text_frame
        if idx > 3 and sh.left > 10_900_000 and sh.top > 6_300_000 and tf.text.strip().isdigit():
            tf.paragraphs[0].runs[0].text = f'{idx:02d}'
        for p in tf.paragraphs:
            for r in p.runs:
                r.text = (r.text.replace('16–55', '16–65')
                          .replace('Requested / checks', 'When asked / checks')
                          .replace('Increase contextual interference only when the learner is ready; progression is flexible.',
                                   'Add variety (contextual interference) only when the learner is ready; session numbers are a guide.'))
# notes
assert len(slides) == len(SLIDES)
for s, (_, _, text) in zip(slides, SLIDES):
    ns = s.notes_slide
    if ns.notes_text_frame is None:
        src = slides[0].notes_slide.notes_placeholder._element
        ns.shapes._spTree.append(copy.deepcopy(src))
    ns.notes_text_frame.text = text
# ---- Training Mode colour scheme (trainingmode.co): dark violet base, violet accents, gold highlights
FILL = {'F6F8FA': '080012', 'FFFFFF': '0E0B18', 'E7F3F0': '1A1030', 'D4E6E8': '2A1F48', 'D6E0E4': '2A1F48',
        '112A38': '140B2A', '204552': '1F1440', '007F78': '9D6CFF', '526774': '6F7699', 'F1BE65': 'F2BE45'}
LN = dict(FILL, D6E0E4='2E2450')
TXTM = {'112A38': 'ECEAF4', '20333D': 'C9C2DA', '526774': 'A9A3C4', '007F78': 'F2BE45', 'F1BE65': 'F2BE45'}
for s_ in prs.slides:
    root = s_._element
    for c in root.iter('{%s}srgbClr' % A_NS):
        v = c.get('val').upper(); anc = [e.tag.split('}')[1] for e in c.iterancestors()]
        if 'bg' in anc: m = {**FILL, '112A38': '080012'}
        elif any(t in anc for t in ('rPr', 'defRPr', 'endParaRPr')): m = TXTM
        elif 'ln' in anc: m = LN
        else: m = FILL
        if v in m: c.set('val', m[v])
prs.save(OUT)
print('saved', OUT, len(slides), 'slides')
