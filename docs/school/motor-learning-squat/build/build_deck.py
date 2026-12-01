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
clone('TextBox 5', lines=['Animation: Training Mode app (violet avatar loop), slowed to 70% with a pause at the bottom'])
clone('TextBox 6', lines=['03'])

# split screen: left = Sean's own demo (placeholder + movable cue callouts), right = annotated animation
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.dml.color import RGBColor
from pptx.util import Pt
pw = int(6.0 * M); ph = pw * 9 // 16; top = int(1.62 * M)
xl = int(0.5 * M); xr = prs.slide_width - xl - pw
for x in (xl, xr):
    pn = clone('Rounded Rectangle 18', x=x - 0.06 * M, y=top - 0.06 * M, w=pw + 0.12 * M, h=ph + 0.12 * M + 0.62 * M, fill='0E0B1A')
    pn.find('.//a:gd', NS).set('fmla', 'val 4000')
caps = [(xl, 'Me: side-view demo', 'The same cues on a real squat'),
        (xr, 'Training Mode animation', 'Pauses at the bottom to show each cue')]
for x, h1, h2 in caps:
    t = clone('TextBox 20', x=x + 0.08 * M, y=top + ph + 0.04 * M, w=pw - 0.16 * M, h=0.3 * M, lines=[h1])
    t.find('.//a:defRPr/a:solidFill/a:srgbClr', NS).set('val', 'FFFFFF')
    for d in t.findall('.//a:defRPr', NS): d.set('sz', '1500')
    t = clone('TextBox 21', x=x + 0.08 * M, y=top + ph + 0.32 * M, w=pw - 0.16 * M, h=0.3 * M, lines=[h2])
    t.find('.//a:defRPr/a:solidFill/a:srgbClr', NS).set('val', 'D9CCFF')
    for d in t.findall('.//a:defRPr', NS): d.set('sz', '1200')

# left placeholder (sits at the back; put the photo/video on top of it, then Send Backward once)
ph_box = new.shapes.add_shape(MSO_SHAPE.RECTANGLE, xl, top, pw, ph)
ph_box.name = 'YOUR DEMO PHOTO OR VIDEO GOES HERE'
ph_box.fill.solid(); ph_box.fill.fore_color.rgb = RGBColor(0x1C, 0x17, 0x2E)
ph_box.line.color.rgb = RGBColor(0x5B, 0x4B, 0x8A); ph_box.line.dash_style = 4
tf = ph_box.text_frame; tf.word_wrap = True; tf.vertical_anchor = 1; tf.margin_top = int(0.1 * M)
tf.text = 'Your side-view squat goes here'
tf.paragraphs[0].runs[0].font.size = Pt(14); tf.paragraphs[0].runs[0].font.bold = True
tf.paragraphs[0].runs[0].font.color.rgb = RGBColor(0xD9, 0xCC, 0xFF)
p = tf.add_paragraph(); r = p.add_run()
r.text = 'Insert > Picture or Video, fit it to this box, Send Backward, then drag each dot onto your body'
r.font.size = Pt(10); r.font.color.rgb = RGBColor(0xA8, 0x9C, 0xD0)
for para in tf.paragraphs: para.alignment = 2

# callouts on the left, same places as in the animation (1280x720 frame coords)
sx = pw / 1280; sy = ph / 720
LEFT = [  # (num, label, side, label_y, target)
    (4, 'Chest up', 'L', 250, (597, 268)),
    (3, 'Knees follow toes', 'L', 420, (514, 398)),
    (1, 'Feet shoulder width, flat', 'L', 600, (551, 572)),
    (2, 'Hips back, go slow', 'R', 372, (743, 379)),
    (5, 'Push the floor away', 'R', 612, (719, 606)),
]
WHITE = RGBColor(0xEC, 0xE6, 0xFF); TEAL = RGBColor(0x3D, 0xD9, 0xC5); DARK = RGBColor(0x11, 0x0B, 0x22)
def P(x, y): return int(xl + x * sx), int(top + y * sy)
# mid-foot line
mx = P(643, 0)[0]
ln = new.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, mx, P(0, 170)[1], mx, P(0, 630)[1])
ln.line.color.rgb = TEAL; ln.line.width = Pt(1.5); ln.line.dash_style = 4; ln.name = 'Cue line: mid-foot'
tb = new.shapes.add_textbox(mx + int(0.05 * M), P(0, 165)[1] - int(0.05 * M), int(1.8 * M), int(0.25 * M))
tb.text_frame.text = 'Weight over mid-foot'; rr = tb.text_frame.paragraphs[0].runs[0]
rr.font.size = Pt(10); rr.font.color.rgb = TEAL
LW, LH = int(2.05 * M), int(0.27 * M)
for n, label, side, ly, (tx, ty) in LEFT:
    px, py = P(tx, ty); _, y = P(0, ly)
    lx = xl + int(0.08 * M) if side == 'L' else xl + pw - LW - int(0.08 * M)
    end = (lx + LW, y) if side == 'L' else (lx, y)
    c = new.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, end[0], end[1], px, py)
    c.line.color.rgb = WHITE; c.line.width = Pt(1.5); c.name = f'Cue line {n}'
    d = int(0.09 * M)
    dot = new.shapes.add_shape(MSO_SHAPE.OVAL, px - d // 2, py - d // 2, d, d)
    dot.fill.background(); dot.line.color.rgb = WHITE; dot.line.width = Pt(1.5); dot.name = f'Cue dot {n} (drag me)'
    box = new.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, lx, y - LH // 2, LW, LH)
    box.name = f'Cue label {n}'
    box.fill.solid(); box.fill.fore_color.rgb = DARK; box.line.fill.background()
    btf = box.text_frame; btf.margin_left = btf.margin_right = int(0.06 * M); btf.margin_top = btf.margin_bottom = 0
    bp = btf.paragraphs[0]; bp.alignment = 1
    r1 = bp.add_run(); r1.text = f'{n}  '; r1.font.bold = True; r1.font.color.rgb = TEAL; r1.font.size = Pt(12)
    r2 = bp.add_run(); r2.text = label; r2.font.bold = True; r2.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF); r2.font.size = Pt(12)

# banner (copy of slide 2's bottom strip)
clone('Rounded Rectangle 30')
clone('TextBox 31', lines=['Same 5 cues on both: they match the 5-point checklist I assess with.'])

# right: the annotated animation
dur = {}
import subprocess
mp4 = f'{DEMO}/squat-side-annotated.mp4'
d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]))
mv = new.shapes.add_movie(mp4, xr, top, pw, ph, poster_frame_image=f'{DEMO}/squat-side-annotated-poster.png', mime_type='video/mp4')
mv.name = 'Squat demo (Training Mode, side view, with cues)'
dur[mv.shape_id] = int(d * 1000)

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
prs.save(OUT)
print('saved', OUT, len(slides), 'slides')
