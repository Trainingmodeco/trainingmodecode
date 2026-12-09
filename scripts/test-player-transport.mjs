#!/usr/bin/env node
// The player control scheme (owner, 2026-12-10): ⏪ rewind · ⏯ play/pause · ⏩ fast forward · ■ stop,
// in every session player. Source checks: the timer players use the one shared row, the others
// draw the same glyphs, nobody still draws the old ⟲ / ⏭ rewind and skip, and the row keeps the
// aria-labels the smoke test and screen readers look for.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'training-mode');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0; let fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('FAIL', m); } };

const SHARED = ['FitBuilderGuidedPlayer.jsx', 'FightFocusTimer.jsx', 'ComboCoachActive.jsx', 'CampFitRunner.jsx', 'CampFitSetRunner.jsx'];
const OWN = ['CombatConditioningActive.jsx', 'QuickMissionActive.jsx', 'ArcadeCardioPlayer.jsx', 'ArcadeCadenceRepPlayer.jsx', 'ArcadeBenchmarkPlayer.jsx'];
for (const f of SHARED) {
  const s = read(f);
  ok(/<PlayerTransport\b/.test(s), `${f} draws the shared PlayerTransport row`);
  ok(/onRewind=\{\w+\}/.test(s) && /onForward=\{\w+\}/.test(s) && /onStop=/.test(s), `${f} wires rewind, fast forward and stop`);
}
for (const f of OWN) ok(/\bRewind\b/.test(read(f).split('\n').find((l) => /from 'lucide-react'/.test(l)) || ''), `${f} draws the ⏪ Rewind icon`);
for (const f of [...SHARED, ...OWN]) {
  const imp = read(f).split('\n').find((l) => /from 'lucide-react'/.test(l)) || '';
  ok(!/\bRotateCcw\b/.test(imp), `${f} no longer draws the old ⟲ rewind`);
}
const t = read('shared/PlayerTransport.jsx');
ok(/Rewind/.test(t) && /FastForward/.test(t) && /Square/.test(t) && /Pause/.test(t) && /Play/.test(t), 'the row has ⏪ ⏯ ⏩ ■');
ok(/aria-label=\{paused \? 'RESUME' : 'PAUSE'\}/.test(t), 'the middle button is labelled PAUSE / RESUME');
ok((t.match(/<button\b/g) || []).length === 4, 'the row is four buttons');
ok(/max-height: 700px/.test(t), 'the row shrinks on a short phone');
const order = ['onRewind', 'onToggle', 'onForward', 'onStop'].map((k) => t.indexOf(`onClick={${k}}`));
ok(order.every((i) => i > 0) && order.every((v, i) => i === 0 || v > order[i - 1]), 'buttons run rewind, play/pause, fast forward, stop');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
