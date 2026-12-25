// Mirroring: (1) twice = the original, (2) a southpaw recording and its synthetic orthodox mirror give the same techniques with the same lead/rear role.
import fs from 'node:fs'; import path from 'node:path'; import { mirrorFrame, SWAP, sideOf, roleOf, createNormalizer } from '../src/landmarks.js'; import { createLimbTracker } from '../src/limbs.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
ok(SWAP.every((j, i) => SWAP[j] === i), 'the landmark swap undoes itself');
ok(sideOf('lead', 'southpaw') === 'R' && sideOf('rear', 'southpaw') === 'L' && sideOf('lead', 'orthodox') === 'L' && sideOf('rear', 'orthodox') === 'R' && roleOf('R', 'southpaw') === 'lead', 'southpaw leads right, orthodox leads left');
const dir = process.argv[2] || decodeURIComponent(new URL('./data', import.meta.url).pathname).replace(/^\/([A-Z]:)/i, '$1');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).slice(0, +(process.argv[3] || 12)); let n = 0, diff = 0, mx = 0;
// the engine puts an orthodox body into the southpaw stance frame by mirroring it
const run = (c, stance, fr) => { const N = createNormalizer(), T = createLimbTracker(), out = []; for (const f of c.frames) { const g = { t: f.t, lm: f.lm, wl: f.wl, aspect: c.size[0] / c.size[1] }, h = g.lm ? fr(g) : g; out.push(...T.push(N.push(h.lm && stance === 'orthodox' ? mirrorFrame(h) : h))); } return out; };
for (const f of files) { const c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); const a = run(c, 'southpaw', x => x), b = run(c, 'orthodox', mirrorFrame);
  n += a.length; if (a.length !== b.length) { diff += Math.abs(a.length - b.length); continue; } a.forEach((e, i) => { if (e.role !== b[i].role || e.kind !== b[i].kind || e.tPeak !== b[i].tPeak) diff++; e.features.forEach((v, k) => { mx = Math.max(mx, Math.abs(v - b[i].features[k])); }); }); }
ok(n > 20 && diff === 0 && mx < 1e-6, `${n} techniques in ${files.length} recordings: ${diff} differ after mirroring, largest feature difference ${mx.toExponential(1)}`);
process.exit(bad ? 1 : 0);
