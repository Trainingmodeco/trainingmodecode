import fs from 'node:fs';
const R = '/home/user/trainingmodecode/';
const { spokenSweeps } = await import(R + 'scripts/spoken-sweeps.mjs');
const { FIT_MODE_EXERCISES } = await import(R + 'components/training-mode/fit-mode/fitModeExerciseData.js');
const mm = await import(R + 'components/training-mode/data/missionMoves.js');
const names = [...new Set([...FIT_MODE_EXERCISES.map((e) => e.name), ...mm.MOVES.map((m) => m.name)].filter(Boolean))].sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const nameRe = new RegExp('\\b(' + names.map(esc).join('|') + ')\\b', 'gi');
const sweeps = await spokenSweeps(); const tmpl = new Map(); let total = 0; const uniqS = new Set();
for (const sw of sweeps) for (const line of sw.lines) for (const sent of line.split(/(?<=[.!?])\s+/)) { total++; uniqS.add(sent);
  const t = sent.replace(nameRe, '<NAME>').replace(/\d+(?:\.\d+)?/g, '#'); tmpl.set(t, (tmpl.get(t) || 0) + 1); }
const arr = [...tmpl.entries()].sort((a, b) => b[1] - a[1]); let acc = 0; const marks = [50, 80, 90, 95, 99]; const at = {};
arr.forEach(([t, c], i) => { acc += c; for (const m of marks) if (!at[m] && acc / total >= m / 100) at[m] = i + 1; });
console.log('sentences said (with repeats over the value sweeps):', total, ' distinct sentences:', uniqS.size, ' distinct templates (numbers and names as slots):', arr.length);
console.log('templates needed to cover 50/80/90/95/99% of sentence volume:', JSON.stringify(at));
console.log('top templates:'); for (const [t, c] of arr.slice(0, 12)) console.log('  ', c, '|', t);
const nameTemplates = arr.filter(([t]) => t.includes('<NAME>')).length; console.log('templates that carry an exercise name:', nameTemplates, ' of', arr.length);
