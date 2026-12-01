// Measure the seams of stitched coach lines: silence, loudness step, pitch step, and the "full stop" fall at the end of a clip.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const R = '/home/user/trainingmodecode/'; const SR = 24000;
const { planDetail } = await import(R + 'components/training-mode/data/voiceClips.js');
const { GAP_STRIKE, GAP_SENTENCE, GAP_COMMA, GAP_COLON } = await import(R + 'components/training-mode/data/voicePhrases.js');
const { spokenSweeps } = await import(R + 'scripts/spoken-sweeps.mjs');
const pcm = (f) => { const b = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const rmsDb = (s, a, b) => { let e = 0, n = 0; for (let i = a; i < b; i++) { e += s[i] * s[i]; n++; } return n ? 10 * Math.log10(e / n + 1e-12) : -99; };
function f0(s, a, win = 960) { // autocorrelation pitch at s[a..a+win], Hz or 0
  if (a < 0 || a + win > s.length) return 0; let e = 0; const w = new Float32Array(win); for (let i = 0; i < win; i++) { w[i] = s[a + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / win)); e += w[i] * w[i]; }
  if (e / win < 1e-6) return 0; let best = 0, bl = 0; const lo = Math.floor(SR / globalThis.RANGE[1]), hi = Math.floor(SR / globalThis.RANGE[0]);
  for (let l = lo; l <= hi; l++) { let c = 0; for (let i = 0; i + l < win; i++) c += w[i] * w[i + l]; c /= e; if (c > best) { best = c; bl = l; } }
  return best > 0.4 ? SR / bl : 0; }
const cache = new Map(); const info = (voice, file) => { const k = voice + file; if (cache.has(k)) return cache.get(k);
  const s = pcm(R + `public/voice/${voice}/${file}`); const FR = 240; const fr = []; let pk = 0; for (let i = 0; i + FR <= s.length; i += FR) { let m = 0; for (let j = i; j < i + FR; j++) m = Math.max(m, Math.abs(s[j])); fr.push(m); pk = Math.max(pk, m); }
  const th = pk * 0.03; let a = fr.findIndex((v) => v > th), b = fr.length - 1 - [...fr].reverse().findIndex((v) => v > th);
  const head = a * 10, tail = (fr.length - 1 - b) * 10; const A = a * FR, B = (b + 1) * FR; const med = (xs) => { xs = xs.filter(Boolean).sort((x, y) => x - y); return xs.length ? xs[Math.floor(xs.length / 2)] : 0; };
  const st = (x) => 12 * Math.log2(x); const f0s = (from, to) => { const v = []; for (let p = from; p + 960 < to; p += 240) v.push(f0(s, p)); return med(v); };
  const dur = B - A; const startF = f0s(A, Math.min(B, A + 3600)), endF = f0s(Math.max(A, B - 3600), B), preF = f0s(Math.max(A, B - 7200), Math.max(A, B - 3600));
  const o = { head, tail, level: rmsDb(s, A, B), startF, endF, fall: endF && preF ? st(endF / preF) : null, ms: dur / SR * 1000 }; cache.set(k, o); return o; };
const banks = Object.fromEntries(['female', 'male'].map((v) => { const m = JSON.parse(fs.readFileSync(R + `public/voice/${v}/manifest.json`, 'utf8')); return [v, { voice: v, clips: Object.assign(Object.create(null), m.clips) }]; }));
const sweeps = await spokenSweeps(); const per = Number(process.env.PER || 30); const out = { female: [], male: [] };
for (const voice of ['female', 'male']) {
  globalThis.RANGE = voice === 'female' ? [140, 330] : [75, 200];
  const joins = []; const lastFall = []; const midFall = [];
  for (const sw of sweeps) { const step = Math.max(1, Math.floor(sw.lines.length / per)); for (let i = 0; i < sw.lines.length; i += step) {
    const d = planDetail(banks[voice], sw.lines[i]); if (!d || d.plan.length < 2) continue;
    for (let k = 1; k < d.plan.length; k++) { const A = info(voice, d.plan[k - 1].file), B = info(voice, d.plan[k].file); const gap = d.plan[k].gap * 1000;
      joins.push({ feature: sw.feature, gap: A.tail + gap + B.head, planned: gap, dLevel: B.level - A.level, dPitch: A.endF && B.startF ? 12 * Math.log2(B.startF / A.endF) : null, endsFalling: A.fall }); }
    d.plan.forEach((p, k) => { const x = info(voice, p.file); if (x.fall != null) (k === d.plan.length - 1 ? lastFall : midFall).push(x.fall); }); } }
  const q = (xs, p) => { xs = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b); return xs.length ? +xs[Math.min(xs.length - 1, Math.floor(xs.length * p))].toFixed(2) : null; };
  const abs = (xs) => xs.map((x) => (x == null ? null : Math.abs(x)));
  console.log(`\n=== ${voice}: ${joins.length} joins sampled from ${cache.size} clips`);
  console.log('realised silence at a join (ms): median', q(joins.map((j) => j.gap), 0.5), ' p10', q(joins.map((j) => j.gap), 0.1), ' p90', q(joins.map((j) => j.gap), 0.9), ' (planned gap alone: median', q(joins.map((j) => j.planned), 0.5) + ')');
  console.log('loudness step between neighbours |dB|: median', q(abs(joins.map((j) => j.dLevel)), 0.5), ' p90', q(abs(joins.map((j) => j.dLevel)), 0.9));
  console.log('pitch step across a join |semitones|: median', q(abs(joins.map((j) => j.dPitch)), 0.5), ' p90', q(abs(joins.map((j) => j.dPitch)), 0.9));
  console.log('end-of-clip pitch change (semitones, negative = falling) clips that END a line: median', q(lastFall, 0.5), '| clips that are followed by more speech: median', q(midFall, 0.5), ' share falling >1.5 st:', midFall.length ? Math.round(100 * midFall.filter((x) => x < -1.5).length / midFall.length) + '%' : '-');
  // by the kind of gap planned before the second clip (sentence / comma / colon / strike): the realised silence of each
  const kindOf = (g) => { const m = (v) => Math.abs(g - v * 1000) < 0.5; return m(GAP_SENTENCE) ? 'sentence' : m(GAP_COLON) ? 'colon' : m(GAP_COMMA) ? 'comma' : m(GAP_STRIKE) ? 'strike' : 'other'; };
  const byK = {}; for (const j of joins) (byK[kindOf(j.planned)] ||= []).push(j);
  for (const k of ['sentence', 'colon', 'comma', 'strike', 'other']) if (byK[k]) console.log('  gap kind', k.padEnd(8), 'joins', byK[k].length, 'planned', q(byK[k].map((j) => j.planned), 0.5), 'ms | realised silence median', q(byK[k].map((j) => j.gap), 0.5), 'p10', q(byK[k].map((j) => j.gap), 0.1), 'p90', q(byK[k].map((j) => j.gap), 0.9), 'max', q(byK[k].map((j) => j.gap), 0.9999));
  const byF = {}; for (const j of joins) (byF[j.feature] ||= []).push(j); for (const [f, js] of Object.entries(byF)) console.log('  ', f, 'joins', js.length, 'silence median', q(js.map((j) => j.gap), 0.5), 'ms, pitch step median', q(abs(js.map((j) => j.dPitch)), 0.5), 'st, level step median', q(abs(js.map((j) => j.dLevel)), 0.5), 'dB');
}
