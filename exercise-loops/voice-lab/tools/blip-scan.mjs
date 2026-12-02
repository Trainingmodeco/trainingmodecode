// blip-scan.mjs [--voice female|male] [--files a.mp3,b.mp3] [--json out.json]: find clips with a stray blip at the start or end:
// a short voiced burst (<= 60 ms in 10 ms frames, above -35 dB of the clip's loud level) set apart from the voice by >= 30 ms of
// silence, before the first word or after the last one (the generator's click, a lip smack or a breath the cut kept).
import fs from 'node:fs'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import os from 'node:os';
const run = promisify(execFile); const R = new URL('../../../', import.meta.url).pathname; const argv = process.argv.slice(2); const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
export function blips(s) { const F = 240; const fr = []; for (let i = 0; i + F <= s.length; i += F) { let e = 0; for (let j = 0; j < F; j++) e += s[i + j] ** 2; fr.push(Math.sqrt(e / F)); }
  const pk = [...fr].sort((a, b) => b - a)[Math.floor(fr.length * 0.05)] || 1e-6; const th = pk * 10 ** (-35 / 20); const runs = []; let cur = null;
  fr.forEach((v, i) => { if (v > th) { if (cur && i - cur[1] <= 1) cur[1] = i; else { cur = [i, i]; runs.push(cur); } } });
  const out = []; if (runs.length < 2) return out; const len = (r) => (r[1] - r[0] + 1) * 10, gap = (a, b) => (b[0] - a[1] - 1) * 10;
  if (len(runs[0]) <= 60 && gap(runs[0], runs[1]) >= 30 && len(runs[1]) > len(runs[0])) out.push({ at: 'start', ms: len(runs[0]), gapMs: gap(runs[0], runs[1]), fromMs: runs[0][0] * 10 });
  const a = runs[runs.length - 2], b = runs[runs.length - 1]; if (len(b) <= 60 && gap(a, b) >= 30 && len(a) > len(b)) out.push({ at: 'end', ms: len(b), gapMs: gap(a, b), fromMs: b[0] * 10 });
  return out; }
if (process.argv[1] && process.argv[1].endsWith('blip-scan.mjs')) {
  const voices = flag('--voice') ? [flag('--voice')] : ['female', 'male']; const list = [];
  for (const v of voices) { const m = JSON.parse(fs.readFileSync(`${R}public/voice/${v}/manifest.json`, 'utf8')); const only = flag('--files') ? new Set(flag('--files').split(',')) : null;
    for (const [key, e] of Object.entries(m.clips)) if (!only || only.has(e.file)) list.push({ voice: v, key, file: e.file }); }
  const found = []; let i = 0; const work = async () => { while (i < list.length) { const c = list[i++]; const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', `${R}public/voice/${c.voice}/${c.file}`, '-ac', '1', '-ar', '24000', '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1e9 });
    const s = new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4); const b = blips(s); if (b.length) found.push({ ...c, blips: b }); } };
  await Promise.all(Array.from({ length: os.cpus().length }, work));
  console.log(JSON.stringify({ scanned: list.length, withBlip: found.length, start: found.filter((f) => f.blips.some((b) => b.at === 'start')).length, end: found.filter((f) => f.blips.some((b) => b.at === 'end')).length }));
  if (flag('--json')) fs.writeFileSync(flag('--json'), JSON.stringify(found, null, 1)); }
