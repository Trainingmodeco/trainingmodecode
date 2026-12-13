#!/usr/bin/env node
// build-exercise-loops.mjs: turn the approved exercise loops (exercise-loops/loops and exercise-loops/factory-loops,
// 640x640 avatar videos) into what the app serves, and the list that tells the app which loop shows which exercise.
//
//   node scripts/build-exercise-loops.mjs [--only <slug,slug>] [--dry] [--jobs 6]
//
// Writes (both are committed):
//   public/static/exercise-loops/<slug>.mp4                                  tight crop, 480x480, h264, no audio, faststart
//   components/training-mode/data/exerciseLoops.manifest.json                { v, loops: { slug: { h, d } }, byId, byName }
//
// Why a tight crop: the avatar fills a third of the square on floor moves, so a 76 px tile shows a speck. The crop is the box of
// everything bright over seven moments of the loop, squared, plus a 22 % margin, so no limb is cut at any moment of the loop.
// Why 480 px: the biggest tile in the app is about 230 CSS px (460 px at 2x).
//
// Which loop shows which exercise (see data/exerciseLoops.js for the runtime side):
//   byId    the app's own exercise ids (library, "mission:", "quick:", "program:" ...) from exercise-loops/board/board.json entries
//           the loops were matched to (direct matches only: a "close" variation is never shown as the move), plus the entryId the
//           owner or Claude gave a factory loop on the board.
//   byName  the loop's own name (the owner's name on the board) and the names of the entries it is matched to, in the app's lookup
//           key (loopKey in data/exerciseLoops.js). Quick Mission pools, missions and Combat Conditioning drills have no ids, so they
//           find their loop by name.
// A name that two loops share goes to the first of: a library loop, then the newest factory loop.
// exercise-loops/loop-match-exclude.json ({ pairs: [{ entry: <entry id>, loop: <loop slug>, why }] }) removes matches that audit judged to show a
// different move (a clasped-hand push-up is not a push-up): showing the wrong demo is worse than showing none. The loop still shows for its own name
// (unless the file's `names` list drops that too). loop-match-include.json also has `aliases` (names to loops) beside `pairs` (ids to loops).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EL = path.join(ROOT, 'exercise-loops');
const OUT = path.join(ROOT, 'public', 'static', 'exercise-loops');
const MANIFEST = path.join(ROOT, 'components', 'training-mode', 'data', 'exerciseLoops.manifest.json');
const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const ONLY = opt('--only') ? new Set(opt('--only').split(',')) : null;
const JOBS = Number(opt('--jobs') || 6);
const DRY = flag('--dry');

// the same key the app uses (data/exerciseLoops.js loopKey): keep the two in step (test-exercise-loops.mjs checks it)
const loopKey = (s) => String(s || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)).join(' ');
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const exFile = path.join(EL, 'loop-match-exclude.json');
const EXCL = new Set((fs.existsSync(exFile) ? rd(exFile).pairs : []).map((x) => `${x.entry}|${x.loop}`));
const excluded = (entryId, slug) => EXCL.has(`${entryId}|${slug}`);

// ── the loops: library (45) first, then the factory's, newest first ──
const board = rd(path.join(EL, 'board', 'board.json'));
const approved = fs.existsSync(path.join(EL, 'approved.json')) ? rd(path.join(EL, 'approved.json')) : { libraryLoops: [] };
const ownerLib = new Map((approved.libraryLoops || []).map((l) => [l.slug, l.name]));
const loops = [];
const libServes = new Map();
for (const [key, l] of Object.entries(board.loops || {})) {
  const slug = l.file ? path.basename(l.file, '.mp4') : key;
  const src = path.join(EL, 'loops', `${slug}.mp4`);
  if (!fs.existsSync(src)) continue;
  loops.push({ slug, name: ownerLib.get(slug) || l.name || slug, src, source: 'library', entryId: null, at: '0' });
  libServes.set(slug, (l.serves || []).filter((x) => x.match === 'direct'));
}
const fidx = fs.existsSync(path.join(EL, 'factory-loops', 'index.json')) ? rd(path.join(EL, 'factory-loops', 'index.json')).loops : [];
const taken = new Set(loops.map((l) => l.slug));
for (const l of fidx) {
  const src = path.join(EL, 'factory-loops', l.file);
  if (!fs.existsSync(src)) continue;
  let slug = l.slug;
  if (taken.has(slug)) slug = `${slug}-f`;
  taken.add(slug);
  loops.push({ slug, name: l.name || slug, src, source: 'factory', entryId: l.entryId || null, at: l.approvedAt || '', origSlug: l.slug });
}
if (!loops.length) { console.error('no loops found under exercise-loops/'); process.exit(1); }

// ── the tight crop ──
async function box(src) {
  const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString()) || 2;
  const N = 240; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const at of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
    const { stdout } = await run('ffmpeg', ['-v', 'error', '-ss', String(dur * at), '-i', src, '-frames:v', '1', '-vf', `scale=${N}:${N},format=gray`, '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1e7 });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (stdout[y * N + x] > 70) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return { l: 0, t: 0, s: 1, dur };
  const cx = (x0 + x1) / 2 / N, cy = (y0 + y1) / 2 / N;
  let s = (Math.max(x1 - x0, y1 - y0) / N) * 1.22; s = Math.min(1, Math.max(0.42, s));
  return { l: Math.min(1 - s, Math.max(0, cx - s / 2)), t: Math.min(1 - s, Math.max(0, cy - s / 2)), s, dur };
}

async function exportOne(l) {
  const dst = path.join(OUT, `${l.slug}.mp4`);
  const b = await box(l.src);
  const meta = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', l.src]).toString()).streams[0];
  const W = meta.width, H = meta.height;
  const side = Math.round(b.s * Math.min(W, H)), left = Math.round(b.l * W), top = Math.round(b.t * H);
  const vf = `crop=${side}:${side}:${Math.min(left, W - side)}:${Math.min(top, H - side)},scale=480:480:flags=lanczos`;
  // A long clip (a whole 20 s routine, say) at crf 26 runs past the 500 KB a file may weigh (scripts/test-exercise-loops.mjs): squeeze only that one harder.
  for (const crf of ['26', '30', '34']) {
    await run('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', l.src, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dst]);
    if (fs.statSync(dst).size <= 490 * 1024) break;
  }
  const buf = fs.readFileSync(dst);
  return { h: crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8), d: Math.round(b.dur * 100) / 100, bytes: buf.length, crop: { l: +b.l.toFixed(4), t: +b.t.toFixed(4), s: +b.s.toFixed(4) } };
}

// ── the lookup ──
const bySlug = new Map(loops.map((l) => [l.slug, l]));
const factorySlugOf = new Map(loops.filter((l) => l.source === 'factory').map((l) => [l.origSlug, l.slug]));
const rank = (l) => (l.source === 'library' ? '9' : '5') + l.at; // library first, then newest factory
const sorted = [...loops].sort((a, b) => (rank(a) < rank(b) ? 1 : -1));
const byName = {}; const byId = {};
const putName = (name, slug) => { const k = loopKey(name); if (k && !byName[k]) byName[k] = slug; };
for (const l of sorted) putName(l.name, l.slug);
for (const [slug, serves] of libServes) for (const x of serves) { if (excluded(x.id, slug)) continue; if (x.id) { if (!byId[x.id]) byId[x.id] = slug; } putName(x.name, slug); }
const entries = board.entries || [];
const byEntry = new Map(entries.map((e) => [e.id, e]));
const putId = (id, slug) => { if (id && !byId[id]) byId[id] = slug; };
for (const e of entries) {
  if (e.nonExercise || e.dupOf) continue;
  const slugs = [];
  if (e.match === 'direct' && e.loop && bySlug.has(e.loop) && !excluded(e.id, e.loop)) slugs.push(e.loop);
  for (const fs_ of e.factoryLoops || []) { if (excluded(e.id, fs_)) continue; const s = factorySlugOf.get(fs_) || (bySlug.has(fs_) ? fs_ : null); if (s) slugs.push(s); }
  if (!slugs.length) continue;
  putId(e.id, slugs[0]);
  putName(e.name, slugs[0]);
}
for (const l of sorted) if (l.entryId && !excluded(l.entryId, l.origSlug || l.slug) && byEntry.has(l.entryId) && !byEntry.get(l.entryId).nonExercise) { putId(l.entryId, l.slug); putName(byEntry.get(l.entryId).name, l.slug); }
// exercise-loops/loop-match-include.json ({ pairs: [{ entry, loop, why }] }): a loop that shows the SAME move as an app exercise the board never
// matched (the owner's name for the loop differs from the library's: "Landmind single arm row" for "Landmine Single-Arm Rows"). `entry` is the
// app exercise id, `loop` the loop's slug. It comes last, so it never replaces a match the board already made. A program,
// mission or Quick Mission move has no id on its screen (a program day passes only the name), so such an entry's board name
// goes to byName too ("Tuck-Ins" finds the Seated Knee Tucks loop).
const incFile = path.join(EL, 'loop-match-include.json');
for (const p of (fs.existsSync(incFile) ? rd(incFile).pairs : [])) {
  const s = factorySlugOf.get(p.loop) || (bySlug.has(p.loop) ? p.loop : null);
  if (!s) continue;
  putId(p.entry, s);
  if (/^(program|mission|quick):/.test(p.entry) && byEntry.has(p.entry)) putName(byEntry.get(p.entry).name, s);
}
// exclude `names` ({ name, loop, why }): a loop whose own name says a move it does not show ("Kettlebell Hip Thrust" is a standing swing). Drops that
// byName key when it still points at that loop, before the aliases below can put a better loop on it.
for (const p of (fs.existsSync(exFile) ? rd(exFile).names || [] : [])) {
  const k = loopKey(p.name); const s = factorySlugOf.get(p.loop) || p.loop;
  if (byName[k] === s) delete byName[k];
}
// include `aliases` ({ name, loop, why }, 2026-12-13, the loop map): a move with no id and no board entry (a Quick Mission pool name, a timer move, a
// program row) that a loop shows honestly. The name goes to byName and never replaces a name already set.
for (const p of (fs.existsSync(incFile) ? rd(incFile).aliases || [] : [])) {
  const s = bySlug.has(p.loop) ? p.loop : factorySlugOf.get(p.loop) || null; // a slug is the loop's final slug here: "squats" is the library loop, "squats-f" the factory's
  if (s) putName(p.name, s);
}

// ── export ──
fs.mkdirSync(OUT, { recursive: true });
const todo = loops.filter((l) => !ONLY || ONLY.has(l.slug));
const info = {};
if (!DRY) {
  let i = 0, done = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => {
    while (i < todo.length) {
      const l = todo[i++];
      try { info[l.slug] = await exportOne(l); } catch (e) { console.error('FAILED', l.slug, String(e.message).split('\n')[0]); }
      if (++done % 25 === 0) console.error(`${done}/${todo.length}`);
    }
  }));
}
const prev = fs.existsSync(MANIFEST) ? rd(MANIFEST) : { loops: {} };
const out = { v: 1, loops: {}, byId: {}, byName: {} };
for (const l of loops) {
  const f = path.join(OUT, `${l.slug}.mp4`);
  if (!fs.existsSync(f)) continue;
  out.loops[l.slug] = info[l.slug] ? { h: info[l.slug].h, d: info[l.slug].d } : prev.loops[l.slug] || { h: crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 8), d: 0 };
}
const keep = (m) => Object.fromEntries(Object.entries(m).filter(([, s]) => out.loops[s]).sort(([a], [b]) => (a < b ? -1 : 1)));
out.byId = keep(byId); out.byName = keep(byName);
if (!DRY) fs.writeFileSync(MANIFEST, `${JSON.stringify(out)}\n`);
const bytes = Object.values(info).reduce((a, x) => a + x.bytes, 0);
console.log(JSON.stringify({ loops: Object.keys(out.loops).length, byId: Object.keys(out.byId).length, byName: Object.keys(out.byName).length, exported: Object.keys(info).length, mb: +(bytes / 1e6).toFixed(1), dry: DRY }));
