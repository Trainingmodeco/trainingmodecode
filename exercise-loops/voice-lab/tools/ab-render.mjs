// Render coach lines two ways from the bank: A = exactly as the app plays them (clips butted with the planned gaps),
// B = smoothed: silence trimmed to the voiced edge of every clip, shorter natural gaps, short crossfades.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const R = '/home/user/trainingmodecode/'; const OUT = process.env.OUT; const SR = 24000;
const { planDetail } = await import(R + 'components/training-mode/data/voiceClips.js');
const pcm = (f) => { const b = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const wav = (s, f) => { const n = s.length, buf = Buffer.alloc(44 + n * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s[i] * 32767))), 44 + i * 2); fs.writeFileSync(f, buf); };
const bounds = (s) => { const FR = 120; let pk = 0; for (let i = 0; i < s.length; i++) pk = Math.max(pk, Math.abs(s[i])); const th = pk * 0.03; let a = 0, b = s.length; for (let i = 0; i + FR <= s.length; i += FR) { let m = 0; for (let j = i; j < i + FR; j++) m = Math.max(m, Math.abs(s[j])); if (m > th) { a = i; break; } } for (let i = s.length - FR; i >= 0; i -= FR) { let m = 0; for (let j = i; j < i + FR; j++) m = Math.max(m, Math.abs(s[j])); if (m > th) { b = i + FR; break; } } return [Math.max(0, a - 144), Math.min(s.length, b + 288)]; };
const voicedRms = (s) => { let e = 0, n = 0; for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > 0.02) { e += s[i] * s[i]; n++; } return Math.sqrt(e / Math.max(1, n)); };
const norm = (s) => { const g = 0.12 / (voicedRms(s) || 1); const o = new Float32Array(s.length); let pk = 0; for (let i = 0; i < s.length; i++) { o[i] = s[i] * g; pk = Math.max(pk, Math.abs(o[i])); } if (pk > 0.95) for (let i = 0; i < o.length; i++) o[i] *= 0.95 / pk; return o; };
function build(plan, voice, smooth) {
  const bufs = plan.map((p) => { const s = pcm(R + `public/voice/${voice}/${p.file}`); if (!smooth) return s; const [a, b] = bounds(s); return s.slice(a, b); });
  const parts = []; let t = Math.round(0.02 * SR); const place = [];
  plan.forEach((p, i) => { let g = p.gap; if (smooth) g = Math.max(0, g * 0.55 - 0.005); let start = t + Math.round(g * SR); let ov = 0; if (smooth && i > 0 && g < 0.02) { ov = Math.round(0.010 * SR); start -= ov; } place.push(start); t = start + bufs[i].length; });
  const out = new Float32Array(t + Math.round(0.1 * SR));
  bufs.forEach((s, i) => { const f = smooth ? Math.round(0.008 * SR) : 0; for (let j = 0; j < s.length; j++) { let v = s[j]; if (f) { if (j < f) v *= j / f; if (j > s.length - f) v *= (s.length - j) / f; } out[place[i] + j] += v; } });
  return out;
}
const lines = JSON.parse(fs.readFileSync(process.env.LINES, 'utf8')); const res = [];
for (const voice of ['female', 'male']) { const m = JSON.parse(fs.readFileSync(R + `public/voice/${voice}/manifest.json`, 'utf8')); const bank = { voice, clips: Object.assign(Object.create(null), m.clips) };
  lines.forEach((l, k) => { const d = planDetail(bank, l.text); if (!d || !d.plan.length || d.missing.length) { console.log('NO PLAN', voice, l.text, d && d.missing); return; }
    for (const smooth of [false, true]) { const name = `${l.id}-${voice}-${smooth ? 'B' : 'A'}`; const s = norm(build(d.plan, voice, smooth)); wav(s, `${OUT}/${name}.wav`); execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', `${OUT}/${name}.wav`, '-ac', '1', '-b:a', '64k', `${OUT}/${name}.mp3`]); fs.unlinkSync(`${OUT}/${name}.wav`); res.push({ name, clips: d.plan.length, seconds: +(s.length / SR).toFixed(2) }); } }); }
console.log(JSON.stringify(res));
