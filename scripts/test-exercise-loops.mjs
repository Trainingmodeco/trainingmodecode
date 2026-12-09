// test-exercise-loops.mjs: the exercise loops the app serves are whole and findable.
//   - every loop in the manifest has its file under public/static/exercise-loops, and every file there is in the manifest
//   - every byId / byName entry points at a loop the manifest has
//   - loopKey (the app) and the build script's key give the same answer for a spread of names
//   - loopFor finds a loop by id, by name, by name with brackets/plurals, and returns null for an exercise with none
//   - a file is a real video of a sane size (nothing over 500 KB) and the whole folder stays under the budget
import fs from 'node:fs';
import path from 'node:path';
import { loopFor, loopKey, loopCount, LOOP_BASE } from '../components/training-mode/data/exerciseLoops.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(ROOT, 'public', 'static', 'exercise-loops');
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'components/training-mode/data/exerciseLoops.manifest.json'), 'utf8'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log(`FAIL ${m}`); } };

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.mp4')).map((f) => f.slice(0, -4));
ok(files.length === Object.keys(M.loops).length, `${files.length} files but ${Object.keys(M.loops).length} loops in the manifest`);
for (const s of Object.keys(M.loops)) ok(files.includes(s), `loop ${s} has no file`);
for (const s of files) ok(M.loops[s], `file ${s}.mp4 is not in the manifest`);
for (const [k, s] of Object.entries(M.byId)) ok(M.loops[s], `byId ${k} -> ${s} is not a loop`);
for (const [k, s] of Object.entries(M.byName)) ok(M.loops[s], `byName ${k} -> ${s} is not a loop`);
ok(loopCount() === Object.keys(M.loops).length, 'loopCount');

// the build script's key is the app's key
const src = fs.readFileSync(path.join(ROOT, 'scripts/build-exercise-loops.mjs'), 'utf8');
const m = src.match(/const loopKey = \(s\) => ([\s\S]*?);\nconst rd/);
ok(!!m, 'build script has no loopKey');
if (m) {
  const theirs = eval(`(s) => ${m[1]}`); // eslint-disable-line no-eval
  for (const n of ['Push-Ups', 'Push-Up', 'Squats', 'Bench or Step Triceps Dips', "Archer Push-Ups (focusing on one arm's triceps at a time)", 'Burpees', '  Jumping   Jacks ', 'TRX Rows', 'Dips', 'Press', '', null]) {
    ok(theirs(n) === loopKey(n), `loopKey differs for ${JSON.stringify(n)}: app "${loopKey(n)}" build "${theirs(n)}"`);
  }
}

// lookups
const anyId = Object.keys(M.byId)[0];
if (anyId) ok(loopFor({ id: anyId }) && loopFor({ id: anyId }).slug === M.byId[anyId], 'loopFor by id');
const anyName = Object.keys(M.byName)[0];
ok(loopFor({ name: anyName }) && loopFor({ name: anyName }).slug === M.byName[anyName], 'loopFor by name');
const l1 = loopFor({ name: 'Inverted Rows' }), l2 = loopFor({ name: 'Inverted Row' }), l3 = loopFor({ name: 'inverted rows (wide)' });
ok(l1 && l2 && l1.slug === l2.slug, 'Inverted Rows and Inverted Row find the same loop');
ok(l3 && l1 && l3.slug === l1.slug, 'brackets are ignored');
ok(loopFor({ name: 'A Move That Does Not Exist Anywhere' }) === null, 'no loop gives null');
ok(loopFor(null) === null && loopFor({}) === null, 'loopFor of nothing gives null');
// a program move named differently from its library move finds the loop by its own name (a program day passes no id; 2026-12-09)
for (const [name, slug] of [['Torso Twists', 'russian-twists'], ['Tuck-Ins', 'seated-knee-tucks'], ['Alternating Toe Touches', 'alternating-toe-taps']]) ok(loopFor({ name })?.slug === slug, `${name} shows the ${slug} loop`);
// a loop named outright (`loop`: a Combat Conditioning library entry's slug, passed to ExerciseLoop as `slug`)
const someSlug = Object.keys(M.loops)[0];
const otherSlug = Object.keys(M.loops).find((s) => s !== (l1 && l1.slug));
ok(loopFor({ name: 'A Move That Does Not Exist Anywhere', loop: someSlug })?.slug === someSlug, 'loopFor by an explicit loop slug');
ok(loopFor({ name: 'Inverted Rows', loop: otherSlug })?.slug === otherSlug, 'an explicit loop slug wins over the name');
ok(loopFor({ name: 'Inverted Rows', loop: 'no-such-loop' })?.slug === l1?.slug, 'a slug the manifest does not hold falls back to the name');
ok(loopFor({ name: 'A Move That Does Not Exist Anywhere', loop: 'no-such-loop' }) === null, 'an unknown slug and no name match gives null');
const u = loopFor({ name: 'Inverted Rows' });
ok(u && u.url.startsWith(`${LOOP_BASE}/`) && /\.mp4\?h=[0-9a-f]{8}$/.test(u.url), `loop url shape ${u && u.url}`);

// files
let total = 0, biggest = 0, bigName = '';
for (const s of files) {
  const f = path.join(DIR, `${s}.mp4`);
  const buf = fs.readFileSync(f);
  total += buf.length;
  if (buf.length > biggest) { biggest = buf.length; bigName = s; }
  ok(buf.length > 8000, `${s}.mp4 is only ${buf.length} bytes`);
  ok(buf.length <= 500 * 1024, `${s}.mp4 is ${Math.round(buf.length / 1024)} KB, over 500 KB`);
  ok(buf.slice(4, 8).toString('latin1') === 'ftyp', `${s}.mp4 is not an mp4`);
}
const MB = total / 1e6;
ok(MB <= 80, `the loops are ${MB.toFixed(1)} MB, over the 80 MB budget`);
console.log(`${fails ? 'FAILED' : 'ok'}: ${files.length} loops, ${MB.toFixed(1)} MB (largest ${bigName} ${Math.round(biggest / 1024)} KB), ${Object.keys(M.byId).length} ids, ${Object.keys(M.byName).length} names`);
process.exit(fails ? 1 : 0);
