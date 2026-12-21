// Camera-tracking harness, labelling aid: propose rep times in each clip from the raw landmarks (no filter, no detector
// code), one limb group at a time, for a person to check on the contact sheets (harness/sheet.py) before they go into
// harness/labels.json. Prints JSON: { clip: { limb: [[t, side, amount], ...] } }.
//   node harness/propose.mjs landmarks.json [clip-substring]
import fs from 'node:fs';
const [file, only] = process.argv.slice(2), data = JSON.parse(fs.readFileSync(file, 'utf8'));
const S = { L: { s: 11, w: 15, e: 13, h: 23, k: 25, a: 27 }, R: { s: 12, w: 16, e: 14, h: 24, k: 26, a: 28 } };
const med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
const out = {};
for (const c of data.clips) {
  if (only && !c.clip.includes(only)) continue;
  const asp = c.size[0] / c.size[1], F = c.frames;
  const sc = med(F.map(f => f.lm ? Math.hypot((f.lm[11][0] + f.lm[12][0] - f.lm[23][0] - f.lm[24][0]) * asp / 2, (f.lm[11][1] + f.lm[12][1] - f.lm[23][1] - f.lm[24][1]) / 2) : NaN));
  const sig = {}, res = {};
  for (const side of 'LR') {
    const I = S[side];
    sig['arm' + side] = F.map(f => f.lm ? Math.hypot((f.lm[I.w][0] - (f.lm[11][0] + f.lm[12][0]) / 2) * asp, f.lm[I.w][1] - (f.lm[11][1] + f.lm[12][1]) / 2) / sc : NaN);
    sig['elbow' + side] = F.map(f => f.lm ? Math.hypot((f.lm[I.e][0] - (f.lm[11][0] + f.lm[12][0]) / 2) * asp, f.lm[I.e][1] - (f.lm[11][1] + f.lm[12][1]) / 2) / sc : NaN);
    sig['leg' + side] = F.map(f => f.lm ? (((f.lm[23][1] + f.lm[24][1]) / 2 + 1) - Math.min(f.lm[I.a][1], f.lm[I.k][1]) - 1) / sc : NaN);
    sig['legX' + side] = F.map(f => f.lm ? Math.abs(f.lm[I.a][0] - (f.lm[23][0] + f.lm[24][0]) / 2) * asp / sc : NaN);
  }
  sig.head = F.map(f => f.lm ? Math.hypot((f.lm[0][0] - (f.lm[23][0] + f.lm[24][0]) / 2) * asp, f.lm[0][1] - (f.lm[23][1] + f.lm[24][1]) / 2) / sc : NaN);
  sig.headX = F.map(f => f.lm ? (f.lm[0][0] - (f.lm[23][0] + f.lm[24][0]) / 2) * asp / sc : NaN);
  for (const [k, s] of Object.entries(sig)) {
    const base = med(s), dev = s.map(v => Math.abs(v - base)), peaks = [];
    const thr = Math.max(.25, med(dev) * 3);
    for (let i = 2; i < s.length - 2; i++) {
      if (!(dev[i] > thr)) continue;
      let isMax = true; for (let j = Math.max(0, i - 9); j <= Math.min(s.length - 1, i + 9); j++) if (dev[j] > dev[i]) isMax = false;
      if (isMax && (!peaks.length || F[i].t - peaks.at(-1)[0] > 350)) peaks.push([F[i].t, k.slice(-1), +dev[i].toFixed(2)]);
    }
    res[k] = peaks;
  }
  out[c.clip] = { scale: +sc.toFixed(3), frames: F.length, ...res };
}
console.log(JSON.stringify(out, null, 0).replace(/\],"/g, '],\n"').replace(/\},"/g, '},\n\n"'));
