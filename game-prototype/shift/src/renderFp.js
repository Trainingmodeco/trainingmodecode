// The super: the face slides in over a starfield, then the fight is seen through the fighter's own eyes.
// Like render2d.js it only reads the fight state. Left side of the screen = left hand and left foot (jab, hook, teep).
import { POV, SUPER, LABELS } from './moves.js';
const H = 540, CELL = { w: 340, h: 352 }, FOE = { w: 420, h: 358 }; // limb cells: 0 straight arm, 1 raised arm, 2 leg. Drawn for the right side, mirrored for the left
const ease = k => 1 - (1 - k) ** 3, clip = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
// from -> hit: where the fist or toes are. x is from the middle of the screen, y down from the top, r is the lean (turns the elbow or knee outwards), z the size.
// by: a point the swing bends through. lift: how high he leaves the floor. turn: a full spin before the kick.
const SWING = {
  jab: { side: -1, cell: 0, from: [205, 330, .1, .8], hit: [10, 172, .42, 1.12] },
  cross: { side: 1, cell: 0, from: [215, 340, .1, .8], hit: [8, 176, .4, 1.24] },
  hook: { side: -1, cell: 0, from: [230, 330, .3, .85], by: [420, 150], hit: [34, 188, 1.12, 1.3] },
  uppercut: { side: 1, cell: 0, from: [190, 420, .1, .9], by: [40, 520], hit: [4, 138, .14, 1.38] },
  kick: { side: 1, cell: 2, from: [430, 520, .5, 1], by: [470, 150], hit: [66, 232, 1.08, 1.42] },
  teep: { side: -1, cell: 2, from: [70, 600, 0, 1], hit: [6, 300, .13, 1.12] },
  spin: { side: 1, cell: 2, from: [150, 640, .1, 1.1], hit: [0, 262, .1, 1.35], turn: true },
  superman: { side: 1, cell: 0, from: [260, 300, .3, .9], by: [230, 110], hit: [6, 180, .3, 1.7], lift: 95 },
  dive: { side: -1, cell: 2, from: [60, 620, 0, 1], hit: [4, 236, .1, 1.45], lift: 130 },
  airJab: { side: -1, cell: 0, from: [205, 300, .1, .8], hit: [10, 196, .36, 1.3], lift: 80 },
  airCross: { side: 1, cell: 0, from: [215, 300, .1, .8], hit: [8, 200, .36, 1.45], lift: 85 },
  airKick: { side: 1, cell: 2, from: [330, 600, .3, 1], by: [360, 220], hit: [22, 206, .66, 1.45], lift: 100 },
};
const pose = (m, move, t) => { // t may be a fraction in slow motion
  const w = SWING[move], out = t > m.at, k = out ? 1 - ease(clip((t - m.at - 3) / (m.len - m.at - 3))) : (v => v * v * (3 - 2 * v))(clip((t - (w.turn ? 12 : 0)) / (m.at - (w.turn ? 12 : 0)))), a = w.from, b = w.hit;
  const by = w.by && !out ? w.by : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = i => (1 - k) ** 2 * a[i] + 2 * k * (1 - k) * by[i] + k * k * b[i];
  return { x: q(0) * w.side, y: q(1), r: mix(a[2], b[2], k) * w.side, z: mix(a[3], b[3], k), k, lift: (w.lift || 0) * Math.sin(Math.PI * clip(t / (m.len + 2))), turn: w.turn ? clip((t - 2) / (m.at - 6)) : 0 };
};
const DROP = { far: 235, down: 6, up: 7 }; // the hands during a kick: how far they fall, and the ticks to fall and to snap back up
export function createPov(g, art, text) {
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches, back = null, pops = [], jolt = 0, burst = 99, wipe = 0, low = 0, seen = 0;
  const noise = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const stars = Array.from({ length: 90 }, (_, i) => ({ x: noise(i + 1), y: noise(i + 200), s: .6 + noise(i + 400) * 1.9, v: .4 + noise(i + 600) }));
  function room() { if (back) return back; const c = document.createElement('canvas'); c.width = 960; c.height = 540; const q = c.getContext('2d'), im = art.gym; q.filter = 'blur(3px) brightness(.62) saturate(1.1)'; q.drawImage(im, im.width * .12, im.height * .06, im.width * .76, im.height * .76, -8, -8, 976, 556); return back = c; }
  function sky(VW, tick, dir, a = 1) { // stars, speed lines and sparkles, all drawn here
    const t = still ? 0 : tick; g.save(); g.globalAlpha = a; const c = g.createLinearGradient(0, 0, VW, H); c.addColorStop(0, '#0b0326'); c.addColorStop(.5, '#2b0f6b'); c.addColorStop(1, '#0a0420'); g.fillStyle = c; g.fillRect(0, 0, VW, H);
    for (let n = 0; n < 26; n++) { const y = noise(n + 9) * H, len = 260 + noise(n + 70) * 520, w = 2 + noise(n + 31) * 13, x = ((noise(n + 5) * 1900 + t * (16 + noise(n + 90) * 26)) % (VW + 900)) - 700; g.globalAlpha = a * (.16 + noise(n + 44) * .34); g.fillStyle = ['#a855f7', '#fdc52f', '#ff5a2a', '#4aa8ff', '#ff4fb4'][n % 5]; const X = dir > 0 ? x : VW - x - len; g.beginPath(); g.moveTo(X, y); g.lineTo(X + len, y - w / 2); g.lineTo(X + len, y + w / 2); g.closePath(); g.fill(); }
    g.fillStyle = '#fff'; for (const [n, s] of stars.entries()) { const x = ((s.x * VW + dir * t * s.v * 3) % VW + VW) % VW, y = s.y * H, r = s.s * (still ? 1 : .8 + .4 * Math.sin(tick * .09 + n)); g.globalAlpha = a * .9; g.beginPath(); if (n % 6 === 0) { const R = r * 5; g.moveTo(x, y - R); g.quadraticCurveTo(x, y, x + R, y); g.quadraticCurveTo(x, y, x, y + R); g.quadraticCurveTo(x, y, x - R, y); g.quadraticCurveTo(x, y, x, y - R); } else g.arc(x, y, r, 0, 7); g.fill(); }
    g.restore();
  }
  function rays(VW, tick, x, y, col, a) { g.save(); g.fillStyle = col; const t = still ? 0 : Math.floor(tick / 3); for (let n = 0; n < 34; n++) { const an = n * .185 + noise(n + t) * .12, r = 250 + noise(n * 3 + t) * 130, w = .012 + noise(n * 7 + t) * .02; g.globalAlpha = a * (.4 + noise(n + 80) * .6); g.beginPath(); g.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r); g.lineTo(x + Math.cos(an - w) * 1200, y + Math.sin(an - w) * 1200); g.lineTo(x + Math.cos(an + w) * 1200, y + Math.sin(an + w) * 1200); g.closePath(); g.fill(); } g.restore(); }
  function limb(img, cell, side, p, VW, alpha = 1) {
    const cx = VW / 2 + p.x, lean = Math.abs(p.r), side0 = VW / 2 - p.x * Math.sign(p.r), half = 105 * p.z, gap = Math.min((H + 30 - p.y + half * Math.sin(lean)) / Math.cos(lean), (side0 + 30 + half * Math.cos(lean)) / Math.max(.01, Math.sin(lean))), long = Math.max(p.z, gap / CELL.h), wide = Math.max(p.z, long * .66); // always reaches out of the picture
    g.save(); g.globalAlpha = alpha; g.translate(cx, p.y); g.rotate(-p.r); g.scale(side * wide, long); const u = img.width / 3; g.drawImage(img, cell * u, 0, u, img.height, -CELL.w / 2, -8, CELL.w, CELL.h); g.restore();
  }
  // flames: rows of tongues from dark to bright, leaning away from the way the strike travels
  function fire(x, y, size, tick, front) {
    const t = still ? 0 : tick; g.save(); g.translate(x, y); const glow = g.createRadialGradient(0, 0, size * .2, 0, 0, size * 2.6); glow.addColorStop(0, 'rgba(255,190,60,.75)'); glow.addColorStop(.45, 'rgba(255,90,20,.32)'); glow.addColorStop(1, 'rgba(255,60,0,0)');
    if (!front) { g.globalCompositeOperation = 'lighter'; g.fillStyle = glow; g.fillRect(-size * 3, -size * 3, size * 6, size * 6); g.globalCompositeOperation = 'source-over'; }
    for (const [i, [col, k, n]] of (front ? [['#ff7a18', .62, 7], ['#ffd23f', .4, 6]] : [['#7a1206', 1.32, 13], ['#e8380d', 1.2, 13], ['#ff8a1c', .98, 12], ['#ffd23f', .72, 11], ['#fff4c2', .42, 8]]).entries()) {
      g.fillStyle = col; g.beginPath();
      for (let q = 0; q < n; q++) { const u = q / (n - 1) * 2 - 1, wob = Math.sin(t * .34 + q * 2.1 + i) * .16, tall = size * k * (1.5 + noise(q + Math.floor(t / 4) * 3 + i * 11) * .75) * (1 - .45 * Math.abs(u)), a = -1.571 + u * (front ? 1.2 : 2.1) + wob * .5, w = size * k * .4, bx = Math.cos(a) * size * .42 * (front ? 1.1 : 1), by = Math.sin(a) * size * .3 + (front ? size * .55 : 0), px = -Math.sin(a), py = Math.cos(a), tx = bx + Math.cos(a) * tall * .55 + wob * size, ty = by + Math.sin(a) * tall * .4 - tall * .55;
        g.moveTo(bx - px * w, by - py * w); g.quadraticCurveTo(bx - px * w * .9 + (tx - bx) * .5, by - py * w * .9 + (ty - by) * .5, tx, ty); g.quadraticCurveTo(bx + px * w * .9 + (tx - bx) * .4, by + py * w * .9 + (ty - by) * .4, bx + px * w, by + py * w); g.closePath(); }
      g.globalAlpha = front ? .72 : 1; g.fill();
    }
    g.globalAlpha = 1; for (let q = 0; q < 16; q++) { const life = (noise(q + 3) + t * (.012 + noise(q) * .014)) % 1; g.fillStyle = q % 2 ? '#ffd23f' : '#ff7a18'; g.globalAlpha = 1 - life; g.beginPath(); g.arc((noise(q + 50) * 2 - 1) * size * 1.5, size * .4 - life * size * 3, 2 + noise(q + 9) * 4, 0, 7); g.fill(); } g.restore();
  }
  const word = (t, x, y, size, col, pop) => { g.save(); g.translate(x, y); g.rotate(-.06); g.scale(pop, pop); text(t, 0, size * .34, size, col, 'center', 900); g.restore(); };
  return {
    reset() { pops = []; jolt = 0; burst = 99; wipe = 0; low = 0; back = null; },
    event(e) {
      if (e.type === 'pov-hit') { const w = SWING[e.move]; pops.push({ x: w.hit[0] * w.side, y: w.hit[1] + 12, t: 0, big: e.heavy, finish: e.finish }); jolt = e.finish ? 26 : e.heavy ? 11 : 5; if (e.finish) burst = 0; }
      if (e.type === 'pov-end') wipe = 14;
    },
    // under the fighters, while the face slides in
    charge(s, VW) { const S = s.super; sky(VW, s.tick, S.i ? -1 : 1, clip(S.t / 7) * .94); },
    face(s, VW) {
      const S = s.super, img = art.fighters[S.i].face; if (!img) return; const dir = S.i ? -1 : 1, t = S.t, inn = ease(clip((t - 4) / 13)), out = clip((t - 50) / 12), h = 520 * (1 + (still ? 0 : t * .0011) + out * out * .8), w = h * img.width / img.height, x = mix(-w * 1.05, VW * .02 - 26, inn) + (still ? 0 : t * .35);
      g.save(); if (dir < 0) { g.translate(VW, 0); g.scale(-1, 1); } g.shadowColor = '#ff4fb4'; g.shadowBlur = 34; g.drawImage(img, x, H + 6 - h, w, h); g.restore();
      if (out) { g.fillStyle = `rgba(20,4,48,${out * out})`; g.fillRect(0, 0, VW, H); }
    },
    draw(s, VW) {
      const S = s.super, me = art.fighters[S.i], foe = art.fighters[1 - S.i].front, h = S.hit, end = S.phase === 'finish', m = h && POV[h.move], p = h && pose(m, h.move, h.t), mid = VW / 2, tick = s.tick, after = end && h.landed ? S.t : 0;
      const q = still ? 0 : jolt; jolt = Math.max(0, jolt - .9); g.save(); g.translate(Math.sin(tick * 2.3) * q, Math.cos(tick * 2.9) * q * .6);
      const turn = still ? 0 : p?.turn || 0, lift = still ? 0 : p?.lift || 0, lunge = p ? p.k * .07 : 0;
      if (end) { sky(VW, tick, 1); rays(VW, tick, mid, 220, after ? '#fff4c2' : '#ffb347', after ? .5 : .28); }
      else { const pan = turn > 0 && turn < 1 ? turn * (VW + 300) : 0; for (const o of pan ? [pan, pan - VW - 300] : [0]) { g.save(); g.translate(o + mid, 0); if (o < 0) g.scale(-1, 1); g.drawImage(room(), -mid - 150, -60 + lift * .5, VW + 300, H + 120); g.restore(); } // the second copy is mirrored, so the spin has no seam
        if (pan) { g.fillStyle = 'rgba(12,3,30,.35)'; g.fillRect(-40, -40, VW + 80, H + 80); } else if (h && !h.landed && !still) rays(VW, tick, mid, 230, '#d9b3ff', .13); }
      // the opponent, front on
      const hurt = S.reactT < 17, cell = after ? 3 : end ? 5 : hurt ? S.react : 0, kick = hurt ? 1 - S.reactT / 17 : 0, side = S.react === 1 ? -1 : S.react === 2 ? 1 : 0, sway = still ? 0 : Math.sin(tick * .055), far = after ? 1 + ease(clip(after / SUPER.hold)) * 1.5 : 1;
      let size = 1.27 * (1 + lunge) * (1 - kick * .05) / far, fx = mid + side * kick * 34 + (hurt || end ? 0 : sway * 12) + (turn > 0 && turn < 1 ? turn * (VW + 300) : 0), fy = H + 14 + lift * .75 + (hurt ? 0 : Math.abs(sway) * 4) + (after ? (after / SUPER.hold) ** 2 * 190 - 30 * Math.sin(clip(after / 30) * 3.14) : 0);
      for (const o of turn > 0 && turn < 1 ? [0, -VW - 300] : [0]) { g.save(); g.translate(fx + o, fy); if (after) { g.translate(0, -FOE.h * size / 2); g.rotate(after * .012); g.translate(0, FOE.h * size / 2); } g.scale(size, size); if (hurt && S.reactT < 3) g.filter = 'brightness(1.4)'; const u = foe.width / 6; g.drawImage(foe, cell * u, 0, u, foe.height, -FOE.w / 2, -FOE.h, FOE.w, FOE.h); g.restore(); }
      // own hands: the resting one stays up, the striking limb comes over it
      const bob = still ? 0 : Math.sin(tick * .11) * 6, w = h && SWING[h.move], leg = w?.cell === 2, done = leg && h.t >= m.len, wide = Math.min(262, VW * .33);
      // a kick takes both hands down out of sight. They stay down until the leg is back, then come straight up
      const gone = tick - seen; seen = tick; if (gone < 0 || gone > 30) low = 0; else low = clip(low + (leg && !done ? gone / DROP.down : -gone / DROP.up)); const drop = low * low * (3 - 2 * low) * DROP.far;
      for (const sd of [-1, 1]) if (!h || leg || w.side !== sd) { limb(me.pov, 1, sd, { x: sd * (wide + drop * .12), y: 334 + bob * sd + drop + lift * .15, r: sd * .16, z: .84 }, VW); }
      if (h && !done) {
        if (!leg) p.y += drop * (1 - p.k); // a punch straight after a kick starts from where the hand is
        if (!still && !h.landed && !end) for (const b of [3, 1.6]) if (h.t > b) limb(me.pov, w.cell, w.side, pose(m, h.move, h.t - b), VW, .2);
        const hot = end, tipY = p.y + (leg ? 34 : 40) * p.z; if (hot) fire(mid + p.x, tipY, (leg ? 62 : 74) * p.z, tick, false); limb(me.pov, w.cell, w.side, p, VW); if (hot) fire(mid + p.x, tipY, (leg ? 62 : 74) * p.z, tick + 40, true);
      }
      pops = pops.filter(o => ++o.t < (o.finish ? 40 : 15)); for (const o of pops) { const k = o.t / (o.finish ? 40 : 15), r = (o.finish ? 430 : o.big ? 165 : 105) * ease(k); g.save(); g.translate(mid + o.x, o.y); g.globalAlpha = 1 - k; g.strokeStyle = o.finish ? '#ffd23f' : '#fff'; g.lineWidth = (o.finish ? 30 : 12) * (1 - k) + 2; g.beginPath(); g.arc(0, 0, r * .8, 0, 7); g.stroke(); g.strokeStyle = '#ffd84a'; g.lineWidth = o.big ? 11 : 7; g.beginPath(); for (let n = 0; n < 10; n++) { const a = n * .628 + .3; g.moveTo(Math.cos(a) * r * .5, Math.sin(a) * r * .5); g.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); } g.stroke(); g.restore(); }
      if (burst < 14) { g.globalAlpha = (still ? .35 : .8) * (1 - burst / 14); g.fillStyle = '#ffe9b0'; g.fillRect(-60, -60, VW + 120, H + 120); g.globalAlpha = 1; burst++; }
      g.restore();
      const v = g.createRadialGradient(mid, H * .5, H * .45, mid, H * .5, Math.max(VW, H) * .72); v.addColorStop(0, 'rgba(8,0,18,0)'); v.addColorStop(1, 'rgba(8,0,18,.72)'); g.fillStyle = v; g.fillRect(0, 0, VW, H);
    },
    words(s, VW) { // over the health bars
      const S = s.super, mid = VW / 2; if (S.phase === 'charge') return;
      if (S.phase === 'pov') {
        const beat = 24, n = SUPER.time - S.left, k = n % beat, last = S.left <= SUPER.call, pop = still ? 1 : 1 + .5 * (1 - clip(k / 6)); // under three flashes a second
        if (last) word('LAST STRIKE!', mid, 474, 62, '#ff7a18', still ? 1 : 1 + .06 * Math.sin(s.tick * .3)); else if (k < 17) word('STRIKE!', mid + (n < beat * 3 ? [-70, 70, 0][Math.floor(n / beat)] : 0), n < beat * 3 ? 318 : 480, n < beat * 3 ? 104 : 50, '#fdc52f', pop);
        const w = Math.min(330, VW * .34), left = clip(S.left / SUPER.time); g.fillStyle = '#0a0412'; g.fillRect(mid - w / 2 - 3, 74, w + 6, 13); g.fillStyle = last ? '#ff7a18' : '#fdc52f'; g.fillRect(mid - w / 2, 77, w * left, 7);
      }
      if (S.n) { text(`${S.n} ${S.n > 1 ? 'HITS' : 'HIT'}`, 24, 132, 44, '#fdc52f'); text(`${Math.round(S.sum)} damage`, 24, 160, 24, '#fff'); }
      if (S.hit) text(LABELS[S.hit.move], VW - 24, 132, 32, '#fff', 'right');
    },
    over(VW) { if (wipe > 0) { g.fillStyle = `rgba(20,4,48,${wipe / 14})`; g.fillRect(0, 0, VW, H); wipe--; } },
  };
}
