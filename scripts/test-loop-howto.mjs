// The tap-to-expand how-to of an exercise loop (shared/LoopHowTo.jsx, data/exerciseHowTo.js).
//
// Every move the app can show with a loop (the library, Combat Conditioning drills, Quick Mission pools, the mission
// catalog and the Fit Card) must have a how-to of 1 to 3 bullets (SET UP, MOVE, TIPS), each 12 words or fewer. Fails
// on a move with no text, more than three bullets, a long or empty bullet, or a text entry nothing uses. The how-to is
// text only: it must never speak (the coach's voice rule, CLAUDE.md).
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
import { HOW_TO } from '../components/training-mode/data/exerciseHowToText.js';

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
  for (const [k, v] of Object.entries(HOW_TO)) if (v === found.entry) used.add(k);
  const n = info.bullets.length;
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

// A family's "Easier: X." is dropped on X itself.
const knee = howTo({ name: 'Knee Push-Ups' });
ok(!knee || !knee.bullets.some((b) => /Easier:\s*Knee Push-Ups/i.test(b.text)), 'an easier version is never suggested to itself');

// Text only: the how-to never speaks.
const ui = fs.readFileSync(path.join(root, 'components/training-mode/shared/LoopHowTo.jsx'), 'utf8')
  + fs.readFileSync(path.join(root, 'components/training-mode/data/exerciseHowTo.js'), 'utf8');
ok(!/voiceCoach|speak|speech|playClip|coachSay/i.test(ui.replace(/\/\/.*$/gm, '')), 'the how-to imports nothing that speaks');

console.log(`\n${checked} moves checked`);
if (fail) { console.error(`\n${fail} check(s) failed`); process.exit(1); }
