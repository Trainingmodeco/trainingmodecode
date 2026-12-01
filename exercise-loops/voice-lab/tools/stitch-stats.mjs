// How the coach's lines are really built: pieces per sentence, by feature, per voice. Read-only measurement.
import fs from 'node:fs';
const R = '/home/user/trainingmodecode/';
const { planDetail } = await import(R + 'components/training-mode/data/voiceClips.js');
const { spokenSweeps } = await import(R + 'scripts/spoken-sweeps.mjs');
const banks = Object.fromEntries(['female', 'male'].map((v) => { const m = JSON.parse(fs.readFileSync(R + `public/voice/${v}/manifest.json`, 'utf8')); return [v, { voice: v, clips: Object.assign(Object.create(null), m.clips) }]; }));
const sweeps = await spokenSweeps();
const agg = {};
for (const sw of sweeps) {
  const a = (agg[sw.feature] ||= { lines: 0, sentences: 0, how: {}, joins: 0, clips: 0, oneTakeLines: 0 });
  for (const line of sw.lines) {
    const d = planDetail(banks.female, line); if (!d) continue;
    a.lines++; let oneTake = true;
    for (const p of d.parts) { a.sentences++; a.how[p.how] = (a.how[p.how] || 0) + 1; if (p.how !== 'sentence' && p.how !== 'plain') oneTake = false; }
    a.clips += d.plan.length; a.joins += Math.max(0, d.plan.length - 1);
    if (d.plan.length === d.parts.length) oneTake = oneTake && true; else oneTake = false;
    if (d.plan.length === 1) a.oneTakeLines++;
  }
}
const rows = Object.entries(agg).sort((x, y) => y[1].lines - x[1].lines);
let T = { lines: 0, clips: 0, joins: 0, oneTakeLines: 0, how: {} };
console.log('feature | lines | clips/line | joins/line | lines that are ONE clip | how each sentence is said');
for (const [f, a] of rows) {
  T.lines += a.lines; T.clips += a.clips; T.joins += a.joins; T.oneTakeLines += a.oneTakeLines; for (const [k, v] of Object.entries(a.how)) T.how[k] = (T.how[k] || 0) + v;
  console.log(`${f} | ${a.lines} | ${(a.clips / a.lines).toFixed(2)} | ${(a.joins / a.lines).toFixed(2)} | ${(100 * a.oneTakeLines / a.lines).toFixed(0)}% | ${JSON.stringify(a.how)}`);
}
console.log(`TOTAL | ${T.lines} | ${(T.clips / T.lines).toFixed(2)} | ${(T.joins / T.lines).toFixed(2)} | ${(100 * T.oneTakeLines / T.lines).toFixed(0)}% | ${JSON.stringify(T.how)}`);
