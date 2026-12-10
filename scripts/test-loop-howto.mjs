// The tap-to-expand how-to of an exercise loop (shared/LoopHowTo.jsx, data/exerciseHowTo.js).
//
// Every move the app can show with a loop (the library, Combat Conditioning drills, Quick Mission pools, the mission
// catalog and the Fit Card) must have a how-to of 1 to 3 bullets (SET UP, MOVE, TIPS), each 12 words or fewer, unless it
// is listed in NO_HOW_TO (no family's words fit it): then it shows no bullets. Fails on a move with no text, more than
// three bullets, a long or empty bullet, or a text entry or NO_HOW_TO key nothing uses, and on the wrong family words
// a review found (2026-12-10). The how-to is text only: it must never speak (the coach's voice rule, CLAUDE.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIT_MODE_EXERCISES } from '../components/training-mode/fit-mode/fitModeExerciseData.js';
import { CC_EXERCISE_LIBRARY } from '../components/training-mode/data/combatConditioningData.js';
import { QUICK_MISSION_POOL_NAMES } from '../components/training-mode/fit-mode/quickMissionGenerator.js';
import { MOVES } from '../components/training-mode/data/missionMoves.js';
import { WARRIOR_MOVES } from '../components/training-mode/data/fitCard.js';
import { loopFor } from '../components/training-mode/data/exerciseLoops.js';
import { howTo, howToEntry, howToWords, HOW_TO_LABELS, HOW_TO_MAX_WORDS } from '../components/training-mode/data/exerciseHowTo.js';
import { HOW_TO, NO_HOW_TO } from '../components/training-mode/data/exerciseHowToText.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const bad = [];
const ok = (cond, msg) => { if (!cond) { fail++; console.error('FAIL', msg); } else console.log('ok  ', msg); };

const moves = [
  ...FIT_MODE_EXERCISES.filter((e) => e.active !== false).map((e) => ({ src: 'library', id: e.id, name: e.name, loop: e.loop })),
  ...CC_EXERCISE_LIBRARY.map((d) => ({ src: 'combat', name: d.name, loop: d.loop })),
  ...QUICK_MISSION_POOL_NAMES.map((name) => ({ src: 'quick mission', name })),
  ...MOVES.map((m) => ({ src: 'mission', id: m.id, name: m.name, loop: m.loop })),
  ...WARRIOR_MOVES.map((m) => ({ src: 'fit card', id: m.id, name: m.name, loop: m.loop })),
].filter((m) => loopFor(m));

const used = new Set();
let checked = 0;
for (const m of moves) {
  checked++;
  const found = howToEntry(m);
  const info = howTo(m);
  const where = `${m.src}: ${m.name}`;
  if (!info || !found) { bad.push(`${where}: no how-to text`); continue; }
  used.add(found.key);
  const n = info.bullets.length;
  if (found.none) { if (n) bad.push(`${where}: listed in NO_HOW_TO but shows ${n} bullets`); continue; }
  if (n < 1 || n > 3) bad.push(`${where}: ${n} bullets (1 to 3)`);
  for (const b of info.bullets) {
    if (!HOW_TO_LABELS.includes(b.label)) bad.push(`${where}: unknown label ${b.label}`);
    if (!b.text) bad.push(`${where}: empty ${b.label}`);
    if (howToWords(b.text) > HOW_TO_MAX_WORDS) bad.push(`${where}: ${b.label} has ${howToWords(b.text)} words: "${b.text}"`);
  }
}
ok(moves.length > 400, `${moves.length} moves with a loop found`);
ok(bad.length === 0, `every move with a loop has 1 to 3 bullets of ${HOW_TO_MAX_WORDS} words or fewer${bad.length ? `\n  ${bad.slice(0, 40).join('\n  ')}${bad.length > 40 ? `\n  ...and ${bad.length - 40} more` : ''}` : ''}`);

// Every entry has the three fields, each a sentence, and every entry is shown by some move.
const shape = Object.entries(HOW_TO).filter(([, v]) => !v || typeof v.setup !== 'string' || typeof v.move !== 'string' || typeof v.tips !== 'string');
ok(shape.length === 0, `every text entry has setup, move and tips${shape.length ? ': ' + shape.map(([k]) => k).join(', ') : ''}`);
const orphans = Object.keys(HOW_TO).filter((k) => !used.has(k));
ok(orphans.length === 0, `every text entry is used by a move with a loop${orphans.length ? ': ' + orphans.join(', ') : ''}`);
const noneOrphans = Object.keys(NO_HOW_TO).filter((k) => !used.has(k) || HOW_TO[k]);
ok(noneOrphans.length === 0, `every NO_HOW_TO key is a move with a loop and has no words of its own${noneOrphans.length ? ': ' + noneOrphans.join(', ') : ''}`);
const extras = Object.entries(HOW_TO).filter(([k, v]) => (v.gear || v.muscles) && k.startsWith('family:'));
ok(extras.length === 0, `only a move's own entry names its kit or muscles${extras.length ? ': ' + extras.map(([k]) => k).join(', ') : ''}`);

// The wrong family words a review of the how-to found (2026-12-10): each move now has words that fit it, or none.
const text = (ex) => (howTo(ex)?.bullets || []).map((b) => b.text).join(' ');
const never = [
  [{ name: 'Burpees' }, /drive off the whole foot|arms relaxed at your sides/i],
  [{ name: 'Wall Push-Ups' }, /Easier: Knee Push-Ups|floor/i],
  [{ name: 'Maltese Push-Ups' }, /Easier: Knee Push-Ups/i],
  [{ name: 'Planche Push-Ups' }, /Easier: Knee Push-Ups/i],
  [{ id: 'row-cal', name: 'Row (calories)' }, /weight|elbow past your ribs/i],
  [{ name: 'Parallel Bar Chest Dips' }, /bench/i],
  [{ name: 'Parallel-Bar Dips' }, /bench/i],
  [{ name: 'Kettlebell Kneeling Hip Thrusts' }, /Lie on your back/i],
  [{ name: 'Alternating Roundhouse Kicks' }, /Squat, then lift/i],
];
for (const [ex, re] of never) ok(!re.test(text(ex)), `${ex.name}: no wrong family words`);
const burpees = moves.filter((m) => /burpee/i.test(m.name));
const jumpy = burpees.filter((m) => howToEntry(m)?.key === 'family:jump');
ok(jumpy.length === 0, `no burpee shows the jump family's words${jumpy.length ? ': ' + jumpy.map((m) => m.name).join(', ') : ''}`);
const row = howTo({ id: 'row-cal', name: 'Row (calories)' });
ok(!!row?.gear && !!row?.muscles, 'Row (calories) names its machine and muscles');
const swingRow = howTo({ name: 'Kettlebell Swing to Front Row' });
ok(!swingRow?.bullets.length || /swing|hip/i.test(swingRow.bullets.map((b) => b.text).join(' ')), 'Kettlebell Swing to Front Row is not told only how to row');

// A family's "Easier: X." is dropped on X itself.
const knee = howTo({ name: 'Knee Push-Ups' });
ok(!knee || !knee.bullets.some((b) => /Easier:\s*Knee Push-Ups/i.test(b.text)), 'an easier version is never suggested to itself');

// Text only: the how-to never speaks.
const ui = fs.readFileSync(path.join(root, 'components/training-mode/shared/LoopHowTo.jsx'), 'utf8')
  + fs.readFileSync(path.join(root, 'components/training-mode/data/exerciseHowTo.js'), 'utf8');
ok(!/voiceCoach|speak|speech|playClip|coachSay/i.test(ui.replace(/\/\/.*$/gm, '')), 'the how-to imports nothing that speaks');

const noneMoves = moves.filter((m) => howToEntry(m)?.none);
console.log(`\n${checked} moves checked, ${noneMoves.length} shown with no bullets (NO_HOW_TO)`);
if (fail) { console.error(`\n${fail} check(s) failed`); process.exit(1); }
