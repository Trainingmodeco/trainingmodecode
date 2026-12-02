// Which sentences the app says are NOT one recording today (tiled from pieces), by template. Sentence = one take is the "C" target.
import fs from 'node:fs';
const R = '/home/user/trainingmodecode/';
const { planDetail } = await import(R + 'components/training-mode/data/voiceClips.js');
const { spokenSweeps } = await import(R + 'scripts/spoken-sweeps.mjs');
const { FIT_MODE_EXERCISES } = await import(R + 'components/training-mode/fit-mode/fitModeExerciseData.js');
const mm = await import(R + 'components/training-mode/data/missionMoves.js');
const names = [...new Set([...FIT_MODE_EXERCISES.filter((e) => e.active).map((e) => e.name), ...mm.MOVES.map((m) => m.name)].filter(Boolean))].sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const nameRe = new RegExp('\\b(' + names.map(esc).join('|') + ')\\b', 'gi');
const bank = (() => { const m = JSON.parse(fs.readFileSync(R + 'public/voice/female/manifest.json', 'utf8')); return { voice: 'female', clips: Object.assign(Object.create(null), m.clips) }; })();
const sweeps = await spokenSweeps();
const distinct = new Map(); // sentence -> { feature, how }
for (const sw of sweeps) for (const line of sw.lines) for (const sent of line.split(/(?<=[.!?])\s+/)) { if (distinct.has(sent)) continue; const d = planDetail(bank, sent); distinct.set(sent, { feature: sw.feature, how: d ? d.parts.map((p) => p.how).join('+') : 'none', clips: d ? d.plan.length : 0 }); }
const byHow = {}; for (const v of distinct.values()) byHow[v.how] = (byHow[v.how] || 0) + 1;
console.log('distinct sentences', distinct.size); console.log('by how (female bank):', JSON.stringify(byHow));
const multi = [...distinct].filter(([, v]) => v.clips > 1 && !/^(mid|closing)/.test(v.how));
console.log('distinct sentences that are more than one clip and not Cardio mid/closing takes:', multi.length);
const feat = {}; for (const [, v] of multi) feat[v.feature] = (feat[v.feature] || 0) + 1; console.log('by feature:', JSON.stringify(feat));
const tm = new Map(); for (const [s] of multi) { const t = s.replace(nameRe, '<NAME>').replace(/\d+(?:\.\d+)?/g, '#'); tm.set(t, (tm.get(t) || 0) + 1); }
const arr = [...tm].sort((a, b) => b[1] - a[1]); console.log('templates among them:', arr.length); for (const [t, c] of arr.slice(0, 25)) console.log('  ', c, '|', t);
const withName = arr.filter(([t]) => t.includes('<NAME>')); const nameSent = withName.reduce((a, [, c]) => a + c, 0); const numOnly = arr.filter(([t]) => !t.includes('<NAME>')).reduce((a, [, c]) => a + c, 0);
console.log('sentences carrying a move name:', nameSent, 'in', withName.length, 'templates;  sentences with numbers/words only:', numOnly);
const len = (s) => s.length; const avg = multi.reduce((a, [s]) => a + len(s), 0) / Math.max(1, multi.length); console.log('avg characters per such sentence', avg.toFixed(0));
fs.writeFileSync(process.env.OUT, JSON.stringify(multi.map(([s, v]) => ({ s, ...v })), null, 0));
