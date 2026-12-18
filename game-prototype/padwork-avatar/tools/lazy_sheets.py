#!/usr/bin/env python3
"""Backlog item 2: stop fetching the 9 move sheets (6.5 MB) until a drill that draws them is opened.
Touch/camera Pad Work (drill 'pads') never draws them. Idempotent. Usage: python3 tools/lazy_sheets.py [dist-dir]"""
import pathlib, sys
dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / 'dist')
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
A_OLD = "if(typeof location!=='undefined'){artSheets.base.src="
A_NEW = ("/* TM-LAZY: move sheets load on first non-pads drill, technique preview or female avatar there */\n"
         "function loadFemaleSheets(){if(typeof location==='undefined')return;for(const k of ['female-box','female-kick','female-blocks'])if(!artSheets[k].src)artSheets[k].src='/moves/'+k+(k==='female-blocks'?'':'-burgundy')+'.webp';}\n"
         "var tmWant;function loadMoveSheets(){if(loadMoveSheets.on||typeof location==='undefined')return;if(avatar==='female')loadFemaleSheets();artSheets.base.src=")
B_OLD = "artSheets['male-blocks'].src='/moves/male-blocks.webp';}"
B_NEW = "artSheets['male-blocks'].src='/moves/male-blocks.webp';loadMoveSheets.on=1;}\nif(tmWant)loadMoveSheets();"
EDITS = [
 ("function setDrill(value){\n drill=value;", "function setDrill(value){\n if(value!=='pads'){tmWant=1;try{loadMoveSheets();}catch{}}drill=value;"),
 ("function showTechnique(request){\n state='technique';", "function showTechnique(request){\n loadMoveSheets();state='technique';"),
 ("  for(const k of ['female-box','female-kick','female-blocks'])if(!artSheets[k].src)artSheets[k].src='/moves/'+k+(k==='female-blocks'?'':'-burgundy')+'.webp';\n",
  "  if(loadMoveSheets.on)loadFemaleSheets();\n"),
]
for rel in PAGES:
    f = dist / rel; t = f.read_text(encoding='utf8')
    if 'TM-LAZY' in t:
        if 'tmWant' not in t:  # upgrade the first revision, which hit the artSheets TDZ on routes that set the drill at load
            t = t.replace("function loadMoveSheets(){", "var tmWant;function loadMoveSheets(){", 1)
            t = t.replace(B_OLD, B_NEW, 1)
            t = t.replace("if(value!=='pads')loadMoveSheets();drill=value;", "if(value!=='pads'){tmWant=1;try{loadMoveSheets();}catch{}}drill=value;", 1)
            f.write_text(t, encoding='utf8'); print('upgraded', rel)
        else: print('already', rel)
        continue
    assert t.count(A_OLD) == 1, rel
    t = t.replace(A_OLD, A_NEW)
    assert t.count(B_OLD) == 1, rel; t = t.replace(B_OLD, B_NEW)
    for o, n in EDITS:
        assert t.count(o) == 1, (rel, o[:50]); t = t.replace(o, n)
    f.write_text(t, encoding='utf8'); print('lazy', rel)
