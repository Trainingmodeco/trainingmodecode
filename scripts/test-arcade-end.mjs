#!/usr/bin/env node
// END in an Arcade cardio or cadence player's stop prompt leaves the stage with no credit (owner check, 2026-12-10).
// It used to run `onExit?.() || onSkip?.()`; the session player's save-for-later returns nothing, so the skip ran too and
// banked the task (a full Fit Mode session and the block on the last task of a stage). The rule runs on fakes; the wiring
// is checked in the source.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leaveWithoutCredit } from '../components/training-mode/data/arcadeLeave.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'training-mode');
let pass = 0; let fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('FAIL', m); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// The rule.
const calls = [];
const rec = (name, ret) => () => { calls.push(name); return ret; };
const run = (opts) => { calls.length = 0; const r = leaveWithoutCredit(opts); return { r, calls: [...calls] }; };

let o = run({ onExit: rec('exit', undefined), onSkip: rec('skip') });
ok(o.r === 'exit' && o.calls.join() === 'exit', 'an exit that returns nothing (the session player\'s save-for-later) does not run the skip: that was the bug');
o = run({ onExit: rec('exit', true), onSkip: rec('skip') });
ok(o.calls.join() === 'exit', 'an exit that returns true leaves it at that');
o = run({ onExit: rec('exit', false), onSkip: rec('skip') });
ok(o.calls.join() === 'exit', 'an exit that returns false does not fall through to the skip either');
o = run({ onSkip: rec('skip') });
ok(o.r === 'skip' && o.calls.join() === 'skip', 'with no exit at all, END falls back to the skip (the old fallback)');
o = run({ onExit: rec('exit') });
ok(o.r === 'exit' && o.calls.join() === 'exit', 'an exit with no skip just exits');
ok(run({}).r === 'none' && run().r === 'none', 'neither handed in: nothing runs and nothing throws');

// The wiring.
for (const f of ['ArcadeCardioPlayer.jsx', 'ArcadeCadenceRepPlayer.jsx']) {
  const src = read(f);
  ok(/import \{ leaveWithoutCredit \} from '\.\/data\/arcadeLeave'/.test(src), `${f} uses the shared leave rule`);
  ok(/handleStopConfirm = useCallback\(\(\) => \{[\s\S]*?leaveWithoutCredit\(\{ onExit, onSkip \}\);[\s\S]*?\}, \[onExit, onSkip\]\)/.test(src), `${f}: END in the stop prompt calls leaveWithoutCredit`);
  ok(!/onExit\?\.\(\)\s*\|\|/.test(src), `${f}: no \`onExit?.() ||\` left`);
}
ok(/onClick=\{onSkip\}/.test(read('ArcadeCardioPlayer.jsx')), 'the cardio SKIP button still skips (a deliberate skip keeps its credit rule)');
ok(/const handleSkip = useCallback\(\(\) => \{[\s\S]*?onSkip\(\);/.test(read('ArcadeCadenceRepPlayer.jsx')), 'the cadence SKIP button still skips');
const session = read('ArcadeSessionPlayer.jsx');
ok(/function handleSaveForLater\(\) \{\s*onExit\(\);\s*\}/.test(session), 'the session player\'s save-for-later is still only onExit (it returns nothing, which is why `||` was wrong)');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
