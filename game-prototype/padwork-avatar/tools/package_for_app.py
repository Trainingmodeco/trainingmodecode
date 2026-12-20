#!/usr/bin/env python3
"""Package the Pad Work build for hosting under a SUB-PATH of the app's own site (default /pad-work), ready to embed in Practice Mode.

  python3 -I tools/package_for_app.py --base /pad-work --out build/pad-work [--zip build/pad-work.zip] [--no-camera] [--embed]

dist/ is written for the site root (/moves/..., /vendor/..., /models/..., /sw.js, and the /boxing /combo ... routes). The app already
owns the root, so this copies dist/ and prefixes every root-absolute path with --base. dist/ itself is never modified.
--no-camera leaves out the 34 MB MediaPipe runtime and pose models (touch rounds only; the camera button then reports it is unavailable).
Unzip so the files land at <app>/public<base>/ (e.g. public/pad-work/index.html) and the page is served at https://<app-domain><base>/ ."""
import argparse, pathlib, re, shutil, sys, zipfile
ap = argparse.ArgumentParser()
ap.add_argument('--base', default='/pad-work'); ap.add_argument('--out', required=True); ap.add_argument('--zip'); ap.add_argument('--no-camera', action='store_true')
ap.add_argument('--no-compare', action='store_true', help='leave out the dev-only trainer comparison page and its link')
ap.add_argument('--no-trainer-picker', action='store_true', help='the host app decides the trainer: no picker; male unless the page is opened with ?trainer=female')
ap.add_argument('--embed', action='store_true', help='mark the pages as the app copy (<html data-embed="app">): app look, no duplicate title or HUD, hand-off buttons; see tools/app_embed.py. The page also turns it on by itself inside a same-origin frame')
ap.add_argument('--no-sw', action='store_true', help='do not ship or register the Pad Work service worker (use when the host app has its own and sets cache headers)')
a = ap.parse_args()
base = '/' + a.base.strip('/'); assert re.fullmatch(r'(/[A-Za-z0-9_-]+)+', base), 'base must look like /pad-work'
root = pathlib.Path(__file__).resolve().parent.parent; dist = root / 'dist'; out = pathlib.Path(a.out)
if out.exists(): shutil.rmtree(out)
skipped = (['vendor', 'models'] if a.no_camera else []) + (['compare', 'comparison-data.js'] if a.no_compare else []) + (['sw.js'] if a.no_sw else [])
shutil.copytree(dist, out, ignore=shutil.ignore_patterns(*skipped) if skipped else None)
TRAINER = """<script data-tm="trainer">try{document.documentElement.setAttribute('data-profile-avatar',new URLSearchParams(location.search).get('trainer')==='female'?'female':'male');}catch(e){document.documentElement.setAttribute('data-profile-avatar','male');}</script>"""
PAT = re.compile(r"""(["'(])/(compare|kickboxing|boxing|combo|defense|technique|moves|models|vendor|sw\.js)(?![A-Za-z0-9_])""")
n = 0
for f in out.rglob('*'):
    if f.is_file() and f.suffix in ('.html', '.js', '.css') and 'vendor' not in f.relative_to(out).parts:
        t = f.read_text(encoding='utf8')
        if a.no_compare: t = re.sub(r'<a class="compare-link" href="/compare/">[^<]*</a>', '', t)
        if a.no_trainer_picker and f.suffix == '.html' and 'id="trainerSelect"' in t:
            # The page already hides both pickers when <html data-profile-avatar> is set; this sets it before the page script runs.
            assert t.count('</head>') == 1
            t = t.replace('</head>', TRAINER + '</head>').replace('Pick your trainer and stance.', 'Pick your stance.').replace(' Both trainers support this drill.', '')
            assert 'Pick your trainer' not in t and 'Both trainers' not in t
        if a.no_sw: t = t.replace("try{navigator.serviceWorker?.register('/sw.js');}catch{}", '')
        if a.embed and f.suffix == '.html' and 'id="trainerSelect"' in t:
            assert t.count('<html lang="en">') == 1 and 'TM-EMBED' in t, f'{f}: run tools/app_embed.py first'
            t = t.replace('<html lang="en">', '<html lang="en" data-embed="app">')
        orig = f.read_text(encoding='utf8')
        t2, k = PAT.subn(lambda m: m.group(1) + base + '/' + m.group(2), t)
        if t2 != orig: f.write_text(t2, encoding='utf8'); n += k
left = [str(f.relative_to(out)) for f in out.rglob('*.html') if re.search(r"""["'(]/(moves|models|vendor|sw\.js)""", f.read_text(encoding='utf8'))]
assert not left, f'un-rebased paths left in {left}'
if a.no_compare: assert not [f for f in out.rglob('*.html') if '/compare/' in f.read_text(encoding='utf8')], 'a link to the comparison page is left'
size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
print(f'{out}: {n} paths rebased to {base}/, {size / 1e6:.1f} MB' + (' (no camera files)' if a.no_camera else ''))
if a.zip:
    z = pathlib.Path(a.zip); z.parent.mkdir(parents=True, exist_ok=True); top = base.strip('/').split('/')[-1]
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in sorted(out.rglob('*')):
            if f.is_file(): zf.write(f, f'{top}/{f.relative_to(out)}')
    print(f'{z}: {z.stat().st_size / 1e6:.1f} MB (unzip into the app\'s public/ folder -> public/{top}/)')
