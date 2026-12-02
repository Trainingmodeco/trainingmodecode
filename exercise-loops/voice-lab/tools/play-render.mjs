// Render coach lines exactly as the app's player schedules them (voiceClips.js playPlan: each clip starts at the end of
// the one before plus its planned gap), from a given checkout's planner and bank. Used for the owner's listening pages.
//   ROOT=<checkout> LINES=<lines.json [{id,text}]> OUT=<dir> TAG=<suffix> node play-render.mjs
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const ROOT = (process.env.ROOT || '/home/user/trainingmodecode').replace(/\/?$/, '/'); const OUT = process.env.OUT; const TAG = process.env.TAG || 'x'; const SR = 24000;
const { planDetail } = await import(ROOT + 'components/training-mode/data/voiceClips.js');
const pcm = (f) => { const b = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
fs.mkdirSync(OUT, { recursive: true }); const res = [];
for (const voice of ['female', 'male']) {
  const m = JSON.parse(fs.readFileSync(ROOT + `public/voice/${voice}/manifest.json`, 'utf8')); const bank = { voice, clips: Object.assign(Object.create(null), m.clips) };
  for (const l of JSON.parse(fs.readFileSync(process.env.LINES, 'utf8'))) {
    const d = planDetail(bank, l.text); if (!d || !d.plan.length || d.missing.length) { console.error('NO PLAN', voice, l.text, d && d.missing); continue; }
    const bufs = d.plan.map((p) => pcm(ROOT + `public/voice/${voice}/${p.file}`)); const at = []; let t = 0;
    d.plan.forEach((p, i) => { t += Math.round(p.gap * SR); at.push(t); t += bufs[i].length; });
    const out = new Float32Array(t); bufs.forEach((s, i) => out.set(s, at[i]));
    const name = `${l.id}-${voice}-${TAG}`; const raw = `${OUT}/${name}.f32`; fs.writeFileSync(raw, Buffer.from(out.buffer));
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw, '-af', 'apad=pad_dur=0.15', '-c:a', 'libmp3lame', '-b:a', '96k', `${OUT}/${name}.mp3`]); fs.unlinkSync(raw);
    res.push({ name, clips: d.plan.length, seconds: +(t / SR).toFixed(2), how: d.parts.map((p) => p.how).join('+') });
  }
}
console.log(JSON.stringify(res));
