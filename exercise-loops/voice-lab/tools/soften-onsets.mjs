#!/usr/bin/env node
// soften-onsets.mjs: the Node port of soften-onsets.py (same rule, same numbers), for a machine with no Python.
// Fades in clips whose voice starts with a hard jump: the first 5 ms frame above -20 dB (within the first 400 ms) rising 35 dB or more
// over the frame 10 ms earlier. The voice start is walked back to the first frame above -45 dB; the clip is padded so the voice starts
// 50 ms in, and faded in over a raised cosine: 15 ms when the key starts with a stop consonant (p t k b d g c q), else 45 ms.
//   node soften-onsets.mjs --voice male|female [--list <hard-onsets.txt>] [--out DIR] [--apply] [--jobs 6]
// Without --apply it writes softened copies to --out and changes nothing. With --apply it rewrites the bank clips and their manifest ms,
// and bumps the bank version once so the app drops its cached clips.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
const run = promisify(execFile);
const argv = process.argv.slice(2); const flag = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const voice = flag('--voice'); const out = flag('--out'); const apply = argv.includes('--apply'); const list = flag('--list'); const jobs = +flag('--jobs', 6);
if (!voice || (!out && !apply)) { process.stderr.write('usage: soften-onsets.mjs --voice male|female [--list f] (--out DIR | --apply)\n'); process.exit(1); }
const SR = 24000, W = 120; const STOPS = new Set('ptkbdgcq');
const vdir = path.join('public', 'voice', voice); const mf = path.join(vdir, 'manifest.json');
const man = JSON.parse(fs.readFileSync(mf, 'utf8')); const clips = man.clips;
const byFile = new Map(); for (const [k, c] of Object.entries(clips)) { if (!byFile.has(c.file)) byFile.set(c.file, k); }
let files = [...byFile.keys()];
if (list) { const want = new Set(fs.readFileSync(list, 'utf8').split(/\r?\n/).filter((l) => l.startsWith(`public/voice/${voice}/`)).map((l) => path.basename(l.split('\t')[0]))); files = files.filter((f) => want.has(f)); }
const dec = async (f) => { const { stdout } = await run('ffmpeg', ['-nostdin', '-v', 'quiet', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-'], { encoding: 'buffer', maxBuffer: 1e9 }); return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length)); };
const enc = (s, f) => new Promise((res, rej) => { const p = execFile('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', f], (e) => (e ? rej(e) : res())); p.stdin.end(Buffer.from(s.buffer, s.byteOffset, s.byteLength)); });
const frameDb = (s, i) => { let e = 0; for (let n = i * W; n < (i + 1) * W; n++) e += s[n] * s[n]; return 20 * Math.log10(Math.sqrt(e / W) + 1e-9); };
const onset = (s) => { const n = Math.min(Math.floor(s.length / W), 80); const db = []; for (let i = 0; i < n; i++) db.push(frameDb(s, i));
  for (let i = 0; i < n; i++) if (db[i] > -20) return [i, db[i] - (i >= 2 ? db[i - 2] : -120)]; return [null, 0]; };
let done = 0; const changed = []; let next = 0;
async function worker() {
  while (next < files.length) {
    const file = files[next++]; const k = byFile.get(file); const f = path.join(vdir, file); const s = await dec(f);
    const [i, rise] = onset(s); if (i === null || rise < 35) continue;
    let j = i; while (j > 0 && frameDb(s, j - 1) > -45) j--; const start = j * W;
    const first = (k.toLowerCase().match(/[a-z]/) || ['a'])[0]; const fade = STOPS.has(first) ? 0.015 : 0.045;
    const pad = Math.max(0, Math.round(0.05 * SR) - start); const o = new Float32Array(pad + s.length);
    for (let n = start; n < s.length; n++) { const t = Math.min((n - start) / SR / fade, 1); o[pad + n] = s[n] * (0.5 - 0.5 * Math.cos(Math.PI * t)); }
    const dst = out ? path.join(out, file) : f; if (out) fs.mkdirSync(out, { recursive: true });
    await enc(o, dst);
    if (apply) { const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst]); changed.push([file, Math.round(parseFloat(stdout) * 1000)]); }
    done++; process.stdout.write(`${k}\trise=${rise.toFixed(0)}dB\tfade=${fade * 1000}ms\tpad=${Math.round(pad * 1000 / SR)}ms\n`);
  }
}
await Promise.all(Array.from({ length: jobs }, worker));
if (apply && changed.length) { const ms = new Map(changed); for (const c of Object.values(clips)) if (ms.has(c.file)) c.ms = ms.get(c.file); man.version += 1; fs.writeFileSync(mf, JSON.stringify(man, null, 1) + '\n'); }
process.stderr.write(`${voice}: ${done} of ${files.length} clips softened${apply ? `; version ${man.version}` : ''}\n`);
