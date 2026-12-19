#!/usr/bin/env python3
"""Give the Pad Work pages the Training Mode app look and a shorter setup menu.

Run LAST, after every other tools/*.py patch (it rewrites the setup markup the others match on).
Idempotent: a page that already carries the TM-APP-MENU marker only gets its style block refreshed.

What it changes (ids and data-* attributes are kept, so the page script is untouched):
  - fonts: Chakra Petch for headings, buttons and numbers, Barlow for body text (the app's two fonts,
    copied to dist/moves/fonts, OFL licence)
  - colours: navy cards, thin blue lines, gold primary button (the app's Fight hub button)
  - setup menu: three labelled switch rows (drill, trainer, stance), one gold start button, one outline
    touch button; pace, warm-up, move library and previews sit in a closed MORE OPTIONS section
  - inside the app's frame the page's own TRAINING MODE title is hidden (the app already shows one)
  - privacy text: the tracking files load from this site, not a CDN (true since self_host_mediapipe.py)
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
FONTS = ['chakra-petch-latin-600-normal.woff2', 'chakra-petch-latin-700-normal.woff2', 'barlow-latin-500-normal.woff2', 'barlow-latin-700-normal.woff2']
GOLD = 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)'
HEAD = "'Chakra Petch',system-ui,sans-serif"

CSS = f"""
/* TM-APP-MENU v1 */
@font-face{{font-family:'Chakra Petch';font-weight:600;font-display:swap;src:url(/moves/fonts/chakra-petch-latin-600-normal.woff2) format('woff2')}}
@font-face{{font-family:'Chakra Petch';font-weight:700;font-display:swap;src:url(/moves/fonts/chakra-petch-latin-700-normal.woff2) format('woff2')}}
@font-face{{font-family:'Barlow';font-weight:500;font-display:swap;src:url(/moves/fonts/barlow-latin-500-normal.woff2) format('woff2')}}
@font-face{{font-family:'Barlow';font-weight:700;font-display:swap;src:url(/moves/fonts/barlow-latin-700-normal.woff2) format('woff2')}}
:root{{--tm-gold:#F2BE45;--tm-line:rgba(143,180,255,.3);--tm-card:#0B0F1F;--tm-well:#070A17;--tm-mute:#A9B4D6}}
body{{font-family:Barlow,system-ui,sans-serif;font-weight:500;color:#fff}}
button{{font:700 13px {HEAD};letter-spacing:.12em;border-radius:11px;border-color:var(--tm-line);background:#111831;color:#fff}}
button.primary{{background:{GOLD};color:#1A1204;border-color:transparent;box-shadow:0 0 22px rgba(242,190,69,.35),inset 0 1px 0 rgba(255,255,255,.6)}}
button[aria-pressed=true]{{border-color:var(--tm-gold);color:var(--tm-gold)}}
button:focus-visible{{outline-color:var(--tm-gold)}}
header strong{{font:700 15px {HEAD};letter-spacing:.22em;color:#fff}}
html[data-framed] header strong{{visibility:hidden}}
#sound{{min-height:34px;font-size:11px}}
.stats{{border:1px solid var(--tm-line);border-radius:12px;background:var(--tm-card);font:600 10px {HEAD};letter-spacing:.16em;color:var(--tm-mute)}}
.stats strong{{font:700 24px {HEAD};letter-spacing:.04em;color:var(--tm-gold)}}
#roundPhase{{color:var(--tm-mute)}}
.arena{{border-color:var(--tm-line);border-radius:14px}}
.cue,#cueHand,#comboPhase,#defenseFlash,#guidePhase,#trackingParts span,.results span,.kicker,.status,#paceField label,#paceTicks,#previewPanel p,#techniquePreview p,dialog h2,.romtable,#trackingTrace{{font-family:{HEAD}}}
.cue{{font-weight:700;letter-spacing:.08em}}
.status{{color:var(--tm-mute);letter-spacing:.12em;font-size:11px}}
.kicker{{color:var(--tm-gold);letter-spacing:.2em;font-size:11px}}
.panel{{background:rgba(4,6,16,.8);overflow:auto;padding:12px}}
.panel>div{{background:var(--tm-card);border:1px solid var(--tm-line);border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.55);padding:16px}}
.panel h1,.panel h2{{font:700 clamp(21px,5.8vw,27px) {HEAD};letter-spacing:.08em;color:#fff;margin:0 0 4px}}
.panel p{{color:var(--tm-mute);font-size:13.5px}}
.results span{{border:1px solid var(--tm-line);border-radius:10px;background:var(--tm-well);font-weight:600;font-size:11px;letter-spacing:.14em;color:var(--tm-mute)}}
.results b{{color:var(--tm-gold);font-size:23px;letter-spacing:.02em}}
#poseHud{{border-color:var(--tm-line);border-radius:12px;background:var(--tm-card)}}
#trackingParts span{{border-color:var(--tm-line);border-radius:8px;font-weight:600;font-size:11px;letter-spacing:.08em}}
dialog{{background:var(--tm-card);color:#fff;border:1px solid var(--tm-line);border-radius:16px}}
dialog h2{{font-weight:700;letter-spacing:.08em;color:#fff}}dialog p{{color:var(--tm-mute)}}
.tmField{{margin:11px 0 0}}
.tmField:has(#trainerSelect[hidden]){{display:none}}
.tmLabel{{display:block;font:600 10px {HEAD};letter-spacing:.22em;color:var(--tm-mute);margin:0 0 5px}}
.tmSeg.tmSeg{{display:flex;flex-wrap:nowrap;gap:4px;margin:0;padding:4px;border:1px solid var(--tm-line);border-radius:12px;background:var(--tm-well)}}
.tmSeg button{{flex:1 1 0;min-width:0;min-height:40px;padding:4px 4px;border-color:transparent;background:transparent;color:var(--tm-mute);font-size:12px;letter-spacing:.1em;border-radius:9px}}
.tmSeg button[aria-pressed=true]{{background:{GOLD};color:#1A1204;border-color:transparent}}
#stanceRead{{font:500 12px Barlow,system-ui,sans-serif;color:var(--tm-mute);margin:5px 2px 0}}
.tmCta.tmCta{{display:grid;grid-template-columns:1fr;gap:8px;margin:14px 0 0}}
.tmCta button{{width:100%;min-height:48px;font-size:14px;letter-spacing:.16em}}
.tmCta #touch{{background:transparent;border-color:var(--tm-line)}}
.tmMore{{margin-top:10px;border-top:1px solid var(--tm-line)}}
.tmMore summary{{min-height:44px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;font:600 11px {HEAD};letter-spacing:.22em;color:var(--tm-mute);list-style:none}}
.tmMore summary::-webkit-details-marker{{display:none}}
.tmMore summary::after{{content:'+';font-size:18px;letter-spacing:0;color:var(--tm-gold)}}
.tmMore[open] summary::after{{content:'\\2013'}}
.tmMore summary:focus-visible{{outline:3px solid var(--tm-gold);outline-offset:2px;border-radius:6px}}
.tmMore button,.tmMore .compare-link{{width:100%;margin-top:6px}}
#warmOption{{color:#fff;font-size:13.5px;margin-top:0}}#warmOption input,#coachOption input{{accent-color:var(--tm-gold)}}
#paceField{{background:var(--tm-well);border-color:var(--tm-line);border-radius:12px}}
#paceField label{{font-weight:600;font-size:11px;letter-spacing:.16em;color:var(--tm-mute)}}
#paceName{{color:var(--tm-gold)}}#paceSlider{{accent-color:var(--tm-gold)}}#paceTicks{{color:var(--tm-mute)}}
#techniqueOpen,#previewAttack{{border-color:var(--tm-line);color:#fff}}
#techniqueMove{{background:var(--tm-well);border-color:var(--tm-line);border-radius:11px}}
#previewPanel,#techniquePreview{{background:rgba(11,15,31,.96);border-top-color:var(--tm-line)}}
.compare-link{{background:transparent;border-color:var(--tm-line);border-radius:11px;color:var(--tm-mute);font:600 11px {HEAD};letter-spacing:.14em}}
.arena.arena:has(#setup:not([hidden])){{height:auto;min-height:0}}
.arena:has(#setup:not([hidden])) #setup{{position:relative}}
@media(max-width:370px){{.panel{{padding:8px}}.panel>div{{padding:12px}}.tmSeg button{{font-size:11px;letter-spacing:.06em}}}}
/* /TM-APP-MENU */
"""

# The attribute keeps this from being taken for the page script (verify.mjs reads the first bare <script>).
FRAMED = "<script data-tm=\"framed\">/* TM-APP-MENU */try{if(window.parent&&window.parent!==window)document.documentElement.setAttribute('data-framed','1');}catch(e){}</script>"

# (old, new) pairs for the setup markup. Every old string must be present exactly once on a first run.
SWAPS = [
    ('<section class="panel" id="setup"><div><div class="kicker">PRACTICE MODE / 03</div><h1 id="drillTitle">',
     '<section class="panel" id="setup"><div class="tmMenu"><h1 id="drillTitle">'),
    ('<div class="actions select" role="group" aria-label="Drill"><button data-drill="pads" aria-pressed="true">PAD WORK</button><button data-drill="defense" aria-pressed="false">DEFENSE</button><button data-drill="combo" aria-pressed="false">COMBO ROUND</button><button data-drill="kickcheck" aria-pressed="false">KICK CHECKS</button></div>',
     '<div class="tmField"><span class="tmLabel" aria-hidden="true">DRILL</span><div class="actions select tmSeg" role="group" aria-label="Drill"><button data-drill="pads" aria-pressed="true">PADS</button><button data-drill="defense" aria-pressed="false">DEFENSE</button><button data-drill="combo" aria-pressed="false">COMBO</button><button data-drill="kickcheck" aria-pressed="false">KICKS</button></div></div>'),
    ('<div class="actions select" id="trainerSelect" aria-label="Trainer"><button data-avatar="male" aria-pressed="true">MALE TRAINER</button><button data-avatar="female" aria-pressed="false">FEMALE TRAINER</button></div>',
     '<div class="tmField"><span class="tmLabel" aria-hidden="true">TRAINER</span><div class="actions select tmSeg" id="trainerSelect" role="group" aria-label="Trainer"><button data-avatar="male" aria-pressed="true">MALE</button><button data-avatar="female" aria-pressed="false">FEMALE</button></div></div>'),
    ('<div class="actions" role="group" aria-label="Your stance"><button data-stance="southpaw" aria-pressed="false">SOUTHPAW</button><button data-stance="orthodox" aria-pressed="true">ORTHODOX</button></div><p id="stanceRead">',
     '<div class="tmField"><span class="tmLabel" aria-hidden="true">YOUR STANCE</span><div class="actions tmSeg" role="group" aria-label="Your stance"><button data-stance="orthodox" aria-pressed="true">ORTHODOX</button><button data-stance="southpaw" aria-pressed="false">SOUTHPAW</button></div><p id="stanceRead">'),
    ('</p><label id="warmOption">', '</p></div><details id="moreOptions" class="tmMore"><summary>MORE OPTIONS</summary><label id="warmOption">'),
    ('<div class="actions select"><button class="primary" id="camera">CAMERA ROUND</button><button id="touch">TOUCH TEST</button></div>', ''),
    ('Camera mode downloads the tracking library and pose model from a CDN.', 'The tracking files load from this site.'),
]
CTA = '<div class="actions select tmCta"><button class="primary" id="camera">START CAMERA ROUND</button><button id="touch">TOUCH TEST · NO CAMERA</button></div>'


def patch(path):
    t = path.read_text(encoding='utf8')
    # The page's policy is default-src 'none': the two app fonts need their own allowance (same origin only).
    if "font-src 'self'" not in t:
        assert t.count("img-src 'self' data:;") == 1, f'{path}: content security policy not found'
        t = t.replace("img-src 'self' data:;", "img-src 'self' data:; font-src 'self';")
    if 'TM-APP-MENU' in t:
        t2, k = re.subn(r'\n/\* TM-APP-MENU v\d+ \*/.*?/\* /TM-APP-MENU \*/\n', lambda m: CSS, t, flags=re.S)
        assert k == 1, f'{path}: style block not found for refresh'
        path.write_text(t2, encoding='utf8'); return 'refreshed'
    for old, new in SWAPS:
        assert t.count(old) == 1, f'{path}: expected once: {old[:70]}'
        t = t.replace(old, new)
    # The two start buttons move up, above MORE OPTIONS; everything after them stays inside it.
    a = '<details id="moreOptions" class="tmMore">'
    t = t.replace(a, CTA + a)
    m = re.search(r'(<details id="moreOptions".*?)(</div></section>)', t, flags=re.S)
    assert m, f'{path}: end of the setup panel not found'
    t = t[:m.end(1)] + '</details>' + t[m.end(1):]
    i = t.index('</style>'); t = t[:i] + CSS + t[i:]
    assert t.count('</head>') == 1; t = t.replace('</head>', FRAMED + '</head>')
    path.write_text(t, encoding='utf8'); return 'patched'


def main():
    src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    dst = DIST / 'moves' / 'fonts'; dst.mkdir(parents=True, exist_ok=True)
    for f in FONTS:
        if not (dst / f).exists():
            assert src and (src / f).exists(), f'{f} missing: pass the app\'s public/fonts folder as the first argument'
            shutil.copyfile(src / f, dst / f)
    for p in PAGES:
        print(p, patch(DIST / p))


if __name__ == '__main__':
    main()
