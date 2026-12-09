#!/usr/bin/env node
// slow.mjs: make a slow-motion copy of a loop (the owner's rule, 2026-12-09: "slow motion mountain climbers, rows, dive bombers ... you have the
// permission to slow these down": a slow move needs no new filming, it is the same loop at half speed).
//
// Usage:
//   node slow.mjs <in.mp4> <outBase> [--factor 2]
//
// Writes <outBase>.mp4 (same format as cut.mjs makes: 640x640, 30 fps, h264 crf 23 slow, yuv420p, no audio, +faststart) and <outBase>.webp (poster, 320 px,
// the frame at 35 % of the loop, like cut.mjs). Every frame of the source is shown <factor> times (setpts=<factor>*PTS, then the frames held), so the output is exactly
// <factor> x the frames of the source, the clip is still whole cycles, and the seam from its last frame to its first is the source's own. Frames are held, not
// interpolated: motion interpolation (minterpolate) was tried on 2026-12-09 and smears a fast limb (Mountain Climbers legs leave streaks), while holding cannot
// invent a frame. The slowed loop goes through scripts/build-exercise-loops.mjs like any other factory loop (tight crop, 480 px).
// Prints ONE line of JSON: { in, out, factor, framesIn, framesOut, secondsIn, secondsOut, bytesIn, bytesOut, wrapJumpIn, wrapJumpOut } where wrapJump is the change from the
// last frame to the first, divided by the median change between neighbouring frames of the source (about 1 or under = a clean wrap).
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2); const fi = args.indexOf('--factor'); const factor = fi >= 0 ? Number(args.splice(fi, 2)[1]) : 2;
const [src, base] = args;
if (!src || !base || !Number.isInteger(factor) || factor < 2) { process.stderr.write('usage: node slow.mjs <in.mp4> <outBase> [--factor 2]   (factor: a whole number, 2 or more)\n'); process.exit(1); }
const FPS = 30, G = 96;
const run = (cmd, a, o = {}) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e8, ...o });
const probe = (f) => { const s = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames,duration,r_frame_rate', '-of', 'json', f])).streams[0]; return { w: s.width, h: s.height, n: Number(s.nb_read_frames), sec: Number(s.duration), fps: s.r_frame_rate }; };
const a = probe(src);
if (a.fps !== `${FPS}/1`) { process.stderr.write(`slow.mjs: ${src} runs at ${a.fps}, not ${FPS}/1: frame holding needs the 30 fps loops the factory makes\n`); process.exit(1); }
const n = a.n * factor;
run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-vf', `setpts=${factor}*PTS,fps=${FPS},tpad=stop_mode=clone:stop=${factor - 1}`, '-frames:v', String(n), '-r', String(FPS), '-an', '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${base}.mp4`]);
const b = probe(`${base}.mp4`);
if (b.n !== n) { process.stderr.write(`slow.mjs: wanted ${n} frames, ${base}.mp4 has ${b.n}\n`); process.exit(2); }
run('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-ss', (0.35 * b.n / FPS).toFixed(3), '-i', `${base}.mp4`, '-frames:v', '1', '-vf', 'scale=320:-2', '-c:v', 'libwebp', '-quality', '82', `${base}.webp`]);
// the seam: gray frames at 96 px, the change from the last frame to the first against the typical change between neighbours (of the source, whose frames are all different)
const gray = (f) => { const buf = execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-vf', `scale=${G}:${G},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1e9 }); const k = G * G; return Array.from({ length: buf.length / k }, (_, i) => buf.subarray(i * k, (i + 1) * k)); };
const mad = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s / p.length; };
const gi = gray(src), go = gray(`${base}.mp4`);
const steps = gi.slice(1).map((f, i) => mad(gi[i], f)).sort((x, y) => x - y); const med = steps[Math.floor(steps.length / 2)] || 1;
const r = (x) => Math.round(x * 100) / 100;
process.stdout.write(`${JSON.stringify({ in: src, out: `${base}.mp4`, factor, framesIn: a.n, framesOut: b.n, secondsIn: r(a.n / FPS), secondsOut: r(b.n / FPS), bytesIn: fs.statSync(src).size, bytesOut: fs.statSync(`${base}.mp4`).size, wrapJumpIn: r(mad(gi[gi.length - 1], gi[0]) / med), wrapJumpOut: r(mad(go[go.length - 1], go[0]) / med) })}\n`);
