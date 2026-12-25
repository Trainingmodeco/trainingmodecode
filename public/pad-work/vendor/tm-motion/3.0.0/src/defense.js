/* Head and body defence that no single limb shows: slips, ducks, pull-backs. Blocks and parries come from the arm classifier, checks from the leg classifier.
   All three start with a short dip of the head. What the head and the hips did sideways during that dip tells them apart. */
import { swing } from './body.js';
export const DEFENSE = { dip: 0.16, maxMs: 1700, duck: 0.6, slip: 0.14, pull: 0.2 };
export function createDefense(opt = {}) {
  const P = { ...DEFENSE, ...opt }; let D = swing({ h: P.dip, minMs: 350 }), buf = [];
  return { params: P, reset() { buf = []; D.reset(); }, push(B, busy) {
    const out = []; if (!B || B.floor || !B.headOk || B.quality.core === 'lost') { D.reset(); buf = []; return out; }
    buf.push([B.t, B.headX - B.hipX, B.hipX]); while (buf[0][0] < B.t - 3500) buf.shift(); const d = D.push(B.headDrop, B.t); if (!d || !d.complete || d.end - d.start > P.maxMs * 1.6) return out; d.start = Math.max(d.start, d.peak - 700);
    if (d.size >= P.duck) { if (!busy(d.start - 100, d.end, false)) out.push({ move: 'DUCK', ...d }); return out; }
    if (busy(d.start - 500, d.end)) return out;
    const med = (a, k) => { const b = a.map(q => q[k]).sort((x, y) => x - y); return b[b.length >> 1]; }, before = buf.filter(q => q[0] < d.start - 100 && q[0] > d.start - 1200), base = before.length > 3 ? before : buf, h0 = med(base, 1), x0 = med(base.slice(-8), 2);
    let dx = 0, hip = 0; for (const q of buf) if (q[0] >= d.start - 100) { if (Math.abs(q[1] - h0) > Math.abs(dx)) dx = q[1] - h0; if (Math.abs(q[2] - x0) > Math.abs(hip)) hip = q[2] - x0; }
    if (hip > P.pull && Math.abs(dx) < Math.max(0.2, hip)) out.push({ move: 'PULL_BACK', ...d }); else if (Math.abs(dx) >= P.slip) out.push({ move: 'SLIP', role: dx < 0 ? 'lead' : 'rear', ...d, shift: dx });
    return out;
  } };
}
