#!/usr/bin/env python3
"""Move the 8 base64 pad-holder poses out of the six entry pages into dist/moves/poses/<key>.webp (backlog item 1).
Idempotent. Pages keep the same ART table; only `url` changes from a data: URI to '/moves/poses/<key>.webp'
(override with <meta name="tm-sprite-base" content="..."> is NOT used here: poses share the /moves/ root like the sheets)."""
import base64, pathlib, re, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
out = dist / 'moves' / 'poses'; out.mkdir(parents=True, exist_ok=True)
pat = re.compile(r'"([a-z-]+)":\{"ratio":([0-9.]+),"m":(\[[0-9.,]+\]),"url":"data:image/webp;base64,([A-Za-z0-9+/=]+)"\}')
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8'); n = 0
    def sub(m):
        global n; n += 1
        (out / f'{m.group(1)}.webp').write_bytes(base64.b64decode(m.group(4)))
        return f'"{m.group(1)}":{{"ratio":{m.group(2)},"m":{m.group(3)},"url":"/moves/poses/{m.group(1)}.webp"}}'
    t = pat.sub(sub, t)
    f.write_text(t, encoding='utf8'); print(rel, 'externalized', n, 'bytes', len(t.encode()))
