#!/usr/bin/env node
// derive.mjs: make a new loop from frames of an existing master, with no new filming and no credits (owner, 2026-12-13: "rename any workouts that you can
// recreate easily that are a modification of the same workout, you can generate as well"). Same output as slow.mjs and cut.mjs make: 640x640, 30 fps, h264
// crf 23 slow, yuv420p, no audio, +faststart, plus a 320 px poster .webp (the frame at 35 % of the loop).
//
// Usage:
//   node derive.mjs <in.mp4> <outBase> [--seq "a-b,c-d"] [--hold 2] [--hflip] [--speed 0.6]
//
//   --seq    which source frames, in order, as inclusive ranges of frame numbers (counted from 0). A range written high-low plays backwards, so
//            "13-26,25-14" plays the frames 13 to 26 and then back down to 14: a ping-pong, whose seam (the last frame to the first) is one
//            ordinary step of the movement, so a held pose never jumps. Default: the whole source.
//   --hold   show every frame this many times (a whole number, default 1): a slower, steadier pose.
//   --hflip  mirror the picture left to right (the other leg, the other side).
//   --speed  play at this fraction of the speed (0.6 = 60 %); frames are held or dropped to the nearest, never blended (slow.mjs says why).
//            Not together with --hold.
// Prints ONE line of JSON: { in, out, seq, hold, hflip, speed, framesSeq, framesOut, secondsOut, bytesOut, wrapJump, medianStep } where wrapJump is the change from the
// last frame to the first, divided by the median of the changes between neighbouring frames that do change (about 1 or under = a clean wrap).
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2); const take = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const has = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const seqArg = take('--seq', null); const hold = Number(take('--hold', 1)); const speedArg = take('--speed', null); const speed = speedArg == null ? null : Number(speedArg); const hflip = has('--hflip');
const [src, base] = args;
if (!src || !base || !Number.isInteger(hold) || hold < 1 || (speed != null && !(speed > 0 && speed < 1)) || (speed != null && hold > 1)) { process.stderr.write('usage: node derive.mjs <in.mp4> <outBase> [--seq "a-b,c-d"] [--hold 2] [--hflip] [--speed 0.6]\n'); process.exit(1); }
const FPS = 30, G = 96;
const run = (cmd, a, o = {}) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8, ...o });
const probe = (f) => { const s = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames,r_frame_rate', '-of', 'json', f])).streams[0]; return { w: s.width, h: s.height, n: Number(s.nb_read_frames), fps: s.r_frame_rate }; };
const a = probe(src);
if (a.fps !== `${FPS}/1` || a.w !== 640 || a.h !== 640) { process.stderr.write(`derive.mjs: ${src} is ${a.w}x${a.h} at ${a.fps}, not 640x640 at ${FPS}/1\n`); process.exit(1); }
const ranges = (seqArg || `0-${a.n - 1}`).split(',').map((r) => { const m = /^(\d+)-(\d+)$/.exec(r.trim()); if (!m) { process.stderr.write(`derive.mjs: bad range "${r}"\n`); process.exit(1); } return [Number(m[1]), Number(m[2])]; });
for (const [p, q] of ranges) if (p >= a.n || q >= a.n) { process.stderr.write(`derive.mjs: ${src} has ${a.n} frames (0 to ${a.n - 1}), asked for ${p}-${q}\n`); process.exit(1); }
const framesSeq = ranges.reduce((s, [p, q]) => s + Math.abs(p - q) + 1, 0);
const parts = ranges.map(([p, q], i) => `[0:v]trim=start_frame=${Math.min(p, q)}:end_frame=${Math.max(p, q) + 1},setpts=PTS-STARTPTS${p > q ? ',reverse' : ''}[s${i}]`);
let chain = `${ranges.map((_, i) => `[s${i}]`).join('')}concat=n=${ranges.length}:v=1:a=0[c]`;
let last = '[c]'; const post = [];
if (hflip) post.push('hflip');
let framesOut;
if (speed != null) { post.push(`setpts=PTS/${speed}`, `fps=${FPS}:round=near`); framesOut = Math.round(framesSeq / speed); }
else if (hold > 1) { post.push(`setpts=${hold}*PTS`, `fps=${FPS}`, `tpad=stop_mode=clone:stop=${hold - 1}`); framesOut = framesSeq * hold; }
else framesOut = framesSeq;
const graph = [...parts, chain, `${last}${post.length ? post.join(',') : 'null'}[v]`].join(';');
run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-filter_complex', graph, '-map', '[v]', '-frames:v', String(framesOut), '-r', String(FPS), '-an', '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${base}.mp4`]);
const b = probe(`${base}.mp4`);
if (b.n !== framesOut) { process.stderr.write(`derive.mjs: wanted ${framesOut} frames, ${base}.mp4 has ${b.n}\n`); process.exit(2); }
run('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-ss', (0.35 * b.n / FPS).toFixed(3), '-i', `${base}.mp4`, '-frames:v', '1', '-vf', 'scale=320:-2', '-c:v', 'libwebp', '-quality', '82', `${base}.webp`]);
const gray = (f) => { const buf = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-vf', `scale=${G}:${G},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1e9 }); const k = G * G; return Array.from({ length: buf.length / k }, (_, i) => buf.subarray(i * k, (i + 1) * k)); };
const mad = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s / p.length; };
const go = gray(`${base}.mp4`);
const steps = go.slice(1).map((f, i) => mad(go[i], f)).filter((x) => x > 0.15).sort((x, y) => x - y); const med = steps[Math.floor(steps.length / 2)] || 1;
const r = (x) => Math.round(x * 100) / 100;
process.stdout.write(`${JSON.stringify({ in: src, out: `${base}.mp4`, seq: seqArg || 'all', hold, hflip, speed, framesSeq, framesOut: b.n, secondsOut: r(b.n / FPS), bytesOut: fs.statSync(`${base}.mp4`).size, wrapJump: r(mad(go[go.length - 1], go[0]) / med), medianStep: r(med) })}\n`);
