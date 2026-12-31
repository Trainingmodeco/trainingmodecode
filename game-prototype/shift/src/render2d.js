// Side view. Reads the fight state, never changes it. The super's first-person view is renderFp.js.
import { MOVES, CELL, LABELS, STYLES, cellAt } from './moves.js'; import { WORLD, RULES, GROUND } from './sim.js'; import { createPov } from './renderFp.js';
const H = 540, FLOOR = 484, SIZE = .8;
const HUD = '"Saira Extra Condensed","Arial Narrow",sans-serif';
// A fighter as one flat shape with a bright edge. Same strips, so a silhouette can do every move.
export function silhouette(set, fill = '#4b2f86', edge = '#d8c0ff') {
  const flat = (img, col) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const q = c.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); return c; };
  return Object.fromEntries(Object.entries(set).map(([k, img]) => { const inner = flat(img, fill), rim = flat(img, edge), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const q = c.getContext('2d'); for (let a = 0; a < 8; a++) q.drawImage(rim, Math.cos(a * .785) * 4, Math.sin(a * .785) * 4); q.drawImage(inner, 0, 0); inner.width = rim.width = 0; if (k === 'front' || k === 'atk') { q.globalAlpha = .3; q.drawImage(img, 0, 0); } return [k, c]; })); // up close, a little of the drawing shows through
}
export function createView(canvas, art) {
  const g = canvas.getContext('2d'); let VW = 960, scale = 1, cam = WORLD.w / 2, shake = 0, fx = [], trail = [], ghost = [100, 100], callout = null, move = null, banner = null, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rain = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97) % 340, y: (i * 61) % 330, v: 7 + i % 5 }));
  function resize() { const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); canvas.width = r.width * d; canvas.height = r.height * d; VW = Math.min(1080, H * r.width / Math.max(1, r.height)); VW = Math.max(690, VW); scale = canvas.width / VW; }
  addEventListener('resize', resize); new ResizeObserver(resize).observe(canvas); resize();

  const inside = f => f.face > 0 ? Math.max(0, 330 - f.x) : Math.min(0, WORLD.w - 330 - f.x); // a fallen fighter stays in the picture
  // which drawing, and how it leans, for each state. Feet stay planted.
  const STRIDE = 52; // how far one drawn step carries him: frames follow distance, so the feet do not skate
  const walkCell = f => { const ahead = f.vx * f.face >= 0, n = Math.floor((f.t * Math.abs(f.vx) / STRIDE) * 6) % 6; return ahead ? n : 5 - n; };
  function pose(f, tick, s, i) {
    const p = { strip: 'jab', cell: 0, x: 0, rot: 0, sx: 1, sy: 1 }, show = (strip, cell) => { p.strip = strip; p.cell = cell; };
    const over = s && (s.phase === 'over' || s.phase === 'match') && s.phaseT > 26 && s.last?.winner !== null;
    if (f.state === 'attack') Object.assign(p, cellAt(MOVES[f.move], f.t));
    else if (f.state === 'crouch' || f.state === 'land') show('jump', 0);
    else if (f.state === 'jump') show('jump', f.vy > 1 ? 1 : 2);
    else if (f.state === 'walk') show('step', walkCell(f));
    else if (f.state === 'guard') show('block', 0);
    else if (f.state === 'weave') show('box', f.t < 5 ? 0 : f.t < 15 ? 1 : f.t < 22 ? 2 : 0);
    else if (f.state === 'mount') { const g0 = f.ground; show('mma', g0.n && g0.last < 8 ? 5 : g0.last < 8 ? 3 : 4); }
    else if (f.state === 'off') show('dash-back', f.t < 6 ? 0 : f.t < 15 ? 1 : 2);
    else if (f.state === 'pinned') { const k = Math.min(1, f.t / 9), hit = s && s.freeze ? 5 : 0; show('react', f.t < 7 ? 3 : 4); p.x = -190 * k + (still ? 0 : hit * (tick % 2 ? 1 : -1)); }
    else if (f.state === 'parry') { f.caught === 'kick' || (!f.caught && f.checked) ? show('teep', 0) : show('block', 2); const k = f.caught ? Math.max(0, 1 - f.t / 8) : 0; p.x = 9 * k; p.rot = .05 * k; }
    else if (f.state === 'stumble') { const k = Math.min(1, f.stun / 26); if (f.stun > 9) show('react', 2); else show('step', 5 - Math.floor(f.t / 6) % 6); p.rot = -.06 * k; p.x = -8 * k; }
    else if (f.state === 'blockstun' && f.checked) { show('teep', 0); p.x = -Math.min(6, f.stun); }
    else if (f.state === 'blockstun') { show('block', f.stun > 4 ? 1 : 0); p.x = -Math.min(6, f.stun); }
    else if (f.state === 'dash') show('dash-forward', f.t < 4 ? 0 : f.t < 10 ? 1 : 2);
    else if (f.state === 'back') show('dash-back', f.t < 4 ? 0 : f.t < 11 ? 1 : 2);
    else if (f.state === 'hurt') { const k = Math.min(1, f.stun / 14); if (f.stun > 4) show('react', f.body ? 1 : f.stun > 24 ? 2 : 0); p.x = -10 * k; }
    else if (f.state === 'broken') { show('react', 2); p.rot = still ? 0 : Math.sin(tick * .16) * .05; }
    else if (f.state === 'down' || f.state === 'ko') { const k = Math.min(1, f.t / 14); show('react', f.t < 4 ? 2 : f.t < 14 || f.y > 0 ? 3 : 4); p.x = -190 * k; p.in = inside(f) * k; }
    else if (f.state === 'rise') { const k = 1 - Math.min(1, f.t / 18); if (f.t < 16) show('react', 5); p.x = -150 * k; p.in = inside(f) * k; }
    else if (over && f.state !== 'walk') show('pose', s.last.winner === i ? 0 : 1);
    else if (s && s.phase === 'intro' && s.phaseT < 44) show('pose', 2);
    else if (!still) p.sy = 1 - .006 * (1 + Math.sin(tick * .07)); // breathing: shoulders only, no bounce
    return p;
  }
  function body(set, f, p, alpha, white) {
    g.save(); g.globalAlpha = alpha; g.translate(f.x + p.x * f.face + (p.in || 0), FLOOR - (f.y || 0)); g.scale(f.face, 1); g.rotate(p.rot); g.scale(SIZE * p.sx, SIZE * p.sy);
    if (white) g.filter = 'brightness(2.4) saturate(.4)';
    const has = set[p.strip]; g.drawImage(has || set.jab, (has ? p.cell : 0) * CELL.w, 0, CELL.w, CELL.h, -CELL.x, -CELL.y, CELL.w, CELL.h); g.restore();
  }
  // speed streaks behind the fist or foot while a strike is out. Points are cell pixels from between the feet.
  const REACH = { 'jab:2': { x: 176, y: -248 }, 'lead-hook:2': { x: 128, y: -256, arc: 78 }, 'roundhouse:3': { x: 290, y: -236 }, 'cross:2': { x: 200, y: -246 }, 'uppercut:2': { x: 74, y: -300, up: true }, 'teep:1': { x: 200, y: -226 },
    'spinning-back-kick:2': { x: 220, y: -226 }, 'superman:1': { x: 190, y: -240 }, 'box:3': { x: 190, y: -228 }, 'box:4': { x: 186, y: -164 }, 'box:5': { x: 176, y: -286, arc: 74 }, 'kick:0': { x: 274, y: -100 }, 'kick:1': { x: 238, y: -290 }, 'kick:2': { x: 236, y: -174 },
    'kick:4': { x: 186, y: -226 }, 'kick:5': { x: 168, y: -184 }, 'muay:1': { x: 84, y: -246 }, 'muay:2': { x: 92, y: -286, up: true }, 'muay:4': { x: 130, y: -196 }, 'muay:5': { x: 120, y: -190 }, 'mma:2': { x: 208, y: -246, arc: 84 } };
  function streaks(f, p) {
    const r = REACH[p.strip + ':' + p.cell], live = f.state === 'attack' && r && MOVES[f.move].hits.some(h => f.t >= h.t && f.t < h.t + 7); if (!live) return;
    g.save(); g.translate(f.x, FLOOR - f.y); g.scale(f.face * SIZE, SIZE); g.lineCap = 'round';
    for (let n = 0; n < 9; n++) {
      g.strokeStyle = ['#ffd84a', '#ff9a2e', '#ff5a2a'][n % 3]; g.lineWidth = 2 + (n * 5) % 4; g.globalAlpha = .9 - n * .05; g.beginPath();
      if (r.arc) g.arc(r.x - 34, r.y, r.arc - n * 5, -1.35 + (n % 4) * .16, .55 - (n % 3) * .2); // the hook comes round
      else if (r.up) { const x = r.x + (n % 2 ? 1 : -1) * (24 + n * 3), len = 120 - (n * 37) % 70; g.moveTo(x, r.y + len); g.lineTo(x, r.y - 10 + n * 3); }
      else { const side = n % 2 ? 1 : -1, y = r.y + side * (27 + n * 3.2), len = 120 - (n * 37) % 70; g.moveTo(r.x - len, y); g.lineTo(r.x + 14 - n * 3, y); }
      g.stroke();
    }
    g.restore();
  }
  function room(s) {
    const bw = WORLD.w + 40, bh = bw * 941 / 1671, by = -62;
    g.drawImage(art.gym, -20, by, bw, bh);
    if (!still) { g.save(); g.beginPath(); g.rect(44, by + 25, 344, 320); g.clip(); g.strokeStyle = 'rgba(190,170,255,.28)'; g.lineWidth = 1.2; g.beginPath(); for (const d of rain) { const y = by + 20 + (d.y + s.tick * d.v) % 330; g.moveTo(44 + d.x, y); g.lineTo(41 + d.x, y + 13); } g.stroke(); g.restore(); }
    const glow = .1 + (still ? 0 : .05 * Math.sin(s.tick * .03)); g.fillStyle = `rgba(250,190,60,${glow})`; g.beginPath(); g.ellipse(WORLD.w / 2 - 110, by + bh * .816, 300, 52, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(8,0,18,.34)'; g.fillRect(-60, by, bw + 120, 460 - by);
    // ropes, and the red corner pad with the white tape X: the landmark every later view must keep
    g.lineCap = 'round'; for (const y of [268, 306, 344]) { g.strokeStyle = '#0b0610'; g.lineWidth = 8; g.beginPath(); g.moveTo(-40, y + 22); g.quadraticCurveTo(480, y + 6, 905, y); g.lineTo(1140, y + 26); g.stroke(); g.strokeStyle = '#d9d2e8'; g.lineWidth = 3.6; g.stroke(); }
    // the coordinator, ringside, already filming. Placeholder shape until there is a design.
    g.fillStyle = '#12091c'; g.strokeStyle = '#4a2a72'; g.lineWidth = 2; g.beginPath(); g.moveTo(748, 430); g.lineTo(752, 322); g.quadraticCurveTo(778, 298, 804, 322); g.lineTo(808, 430); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(780, 284, 21, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#1d1128'; g.fillRect(736, 298, 34, 20); g.strokeRect(736, 298, 34, 20); if (still || s.tick % 60 < 38) { g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(743, 304, 3, 0, 7); g.fill(); }
    g.fillStyle = '#17101f'; g.fillRect(897, 232, 18, 206); g.fillStyle = '#c3202c'; g.strokeStyle = '#0b0610'; g.lineWidth = 5; g.beginPath(); g.roundRect(882, 250, 48, 118, 9); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(889, 257, 7, 104); g.strokeStyle = '#f6f2ff'; g.lineWidth = 8; g.lineCap = 'butt'; g.beginPath(); g.moveTo(891, 286); g.lineTo(921, 332); g.moveTo(921, 286); g.lineTo(891, 332); g.stroke();
  }
  function bar(x, y, w, h, v, max, col, flip, back) { const k = Math.max(0, v / max) * w, b = Math.max(0, (back ?? v) / max) * w; g.fillStyle = '#0a0412'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = '#2a1a3e'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.fillRect(flip ? x + w - b : x, y, b, h); g.fillStyle = col; g.fillRect(flip ? x + w - k : x, y, k, h); }
  function text(t, x, y, size, col, align = 'left', weight = 800) { g.font = `italic ${weight} ${size}px ${HUD}`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size * .16); g.strokeStyle = '#0a0412'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
  function hud(s, names) {
    const sh = g.createLinearGradient(0, 0, 0, 150); sh.addColorStop(0, 'rgba(8,0,18,.94)'); sh.addColorStop(.55, 'rgba(8,0,18,.72)'); sh.addColorStop(1, 'rgba(8,0,18,0)'); g.fillStyle = sh; g.fillRect(0, 0, VW, 150);
    const w = VW / 2 - 66;
    s.f.forEach((f, i) => {
      ghost[i] = f.hp > ghost[i] ? f.hp : canStill(f) ? Math.max(f.hp, ghost[i] - .9) : ghost[i]; const x = i ? VW - 20 - w : 20, flip = !i, a = i ? 'right' : 'left', ex = i ? VW - 20 : 20;
      bar(x, 22, w, 20, f.hp, RULES.hp, f.hp > 25 ? '#fdc52f' : '#ff4438', flip, ghost[i]); text(names[i], ex, 68, 22, '#fff', a); if (i) text(STYLES[f.style].name, ex, 91, 17, '#d9b3ff', a);
      const sw = w * .46, sx = i ? VW - 20 - w : 20 + w - sw; bar(sx, 54, sw, 7, f.stam, f.stats.stam, f.gassed ? '#ff4438' : '#5fe0a0', flip);
      const mw = VW * .27, mx = i ? VW - 20 - mw : 20, full = f.meter >= 100; bar(mx, H - 22, mw, 9, f.meter, 100, full && s.tick % 16 < 8 ? '#fff' : '#a855f7', !!i); if (full) text('SUPER READY', ex, H - 30, 18, '#d9b3ff', a);
      if (f.combo > 1) text(`${f.combo} HITS`, i ? VW - 24 : 24, 132, 40, '#fdc52f', a);
    });
    if (s.practice) text('PRACTICE', VW / 2, 46, 22, '#fff', 'center');
    else text(String(Math.max(0, Math.ceil(s.clock / 60))), VW / 2, 56, 50, s.clock < 600 && s.phase === 'fight' ? '#ff5a4a' : '#fff', 'center');
  }
  // practice only: the last strike that landed, and what the whole string has done
  function readout() { if (!move) return; text(LABELS[move.name], 24, 176, 30, '#fff'); text(`${Math.round(move.sum)} damage`, 24, 204, 24, '#fdc52f'); }
  const said = () => { if (++banner.t > 40) banner = null; else text(banner.text, VW / 2, 222, 46, '#d9b3ff', 'center', 900); };
  function calls(s) {
    if (callout) { if (++callout.t > 46) callout = null; else text(callout.text, callout.i ? VW - 24 : 24, s.practice && !callout.i ? 236 : 172, 30, '#fff', callout.i ? 'right' : 'left'); }
    if (banner) said(); const big = (t, c) => text(t, VW / 2, 214, 96, c, 'center', 900);
    if (s.phase === 'intro') big('READY', '#fff'); else if (s.phase === 'fight' && s.phaseT < 34) big('FIGHT', '#fdc52f');
    else if (s.phase === 'over') big(s.last.how === 'KO' ? 'KNOCKOUT' : 'TIME', s.last.how === 'KO' ? '#ff4438' : '#fff');
  }
  const pov = createPov(g, art, text);
  const canStill = f => f.state !== 'hurt' && f.state !== 'attack';
  return {
    set stance(v) { pov.stance = v; },
    event(e, s) {
      pov.event(e, s); if (e.type === 'parry') { shake = 6; fx.push({ x: e.x, y: FLOOR - e.y, t: 0, big: true, col: '#fff' }, { x: e.x, y: FLOOR - e.y, t: 0, col: '#5fe0ff', guard: true }); callout = { t: 0, text: e.sprawl ? 'SPRAWL' : e.kick ? 'CHECKED' : 'PARRY', i: e.i }; }
      const said = e.type === 'slip' ? 'SLIPPED' : e.type === 'wind' ? 'SECOND WIND' : e.type === 'takedown' ? 'TAKEDOWN' : e.type === 'up' && e.escaped ? 'ESCAPED' : e.move === 'kick2' && e.type === 'swing' ? 'DOUBLE KICK' : null; if (said) callout = { t: 0, text: said, i: e.type === 'up' ? 1 - e.i : e.i };
      if (e.type === 'takedown') shake = 12; if (e.type === 'style' && !e.i) banner = { t: 0, text: STYLES[e.style].name };
      if (e.type === 'pov-end' && s.practice) move = { name: 'rush', sum: e.sum };
      if (e.type === 'hit') { shake = e.heavy ? 11 : 4; fx.push({ x: e.x, y: FLOOR - e.y, t: 0, big: e.heavy, col: '#ffd84a' }); if (s.practice && e.i === 0) move = { name: e.move, sum: e.dmg + (e.combo > 1 && move ? move.sum : 0) }; if (e.counter) callout = { t: 0, text: 'COUNTER', i: e.i }; }
      if (e.type === 'block') fx.push({ x: e.x, y: FLOOR - e.y, t: 0, col: '#9ec9ff', guard: true }); if (e.type === 'break') { shake = 9; fx.push({ x: e.x, y: FLOOR - e.y, t: 0, big: true, col: '#9ec9ff' }); callout = { t: 0, text: 'GUARD BREAK', i: e.i }; }
    },
    reset() { pov.reset(); fx = []; trail = []; ghost = [100, 100]; callout = move = banner = null; cam = WORLD.w / 2; },
    draw(s, names) {
      const mid = (s.f[0].x + s.f[1].x) / 2, half = VW / 2; cam += (Math.max(half, Math.min(WORLD.w - half, mid)) - cam) * .1; if (VW >= WORLD.w) cam = WORLD.w / 2;
      const q = still ? 0 : shake; shake = Math.max(0, shake - .8);
      g.setTransform(scale, 0, 0, canvas.height / H, 0, 0); g.fillStyle = '#080012'; g.fillRect(0, 0, VW, H);
      const S = s.super; if (S && S.phase !== 'charge') { pov.draw(s, VW); if (names) hud(s, names); pov.words(s, VW); if (s.fp && banner) said(); return; }
      if (s.fp) { pov.fight(s, VW); if (S) { pov.charge(s, VW); pov.face(s, VW); } pov.over(VW); if (!names) return; hud(s, names); if (!S) { pov.prompt(s, VW); calls(s); } return; }
      g.save(); g.translate(half - cam + Math.sin(s.tick * 2.1 + shake) * q, Math.cos(s.tick * 2.7 + shake) * q * .5); room(s); if (S) { g.save(); g.translate(cam - half, 0); pov.charge(s, VW); g.restore(); }
      for (const f of s.f) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); const flat = f.state === 'down' || f.state === 'ko' || f.state === 'pinned'; g.ellipse(flat ? f.x + inside(f) - f.face * 142 : f.x, FLOOR + 2, (flat ? 160 : 104) * (1 - Math.min(.5, f.y / 320)), 13, 0, 0, 7); g.fill(); }
      const order = ['attack', 'mount', 'off'].includes(s.f[0].state) ? [1, 0] : [0, 1];
      for (const i of order) { const f = s.f[i], p = pose(f, s.tick, s, i); if (!still && (f.state === 'dash' || f.state === 'back' || f.move === 'rush' || f.move === 'airDive' || MOVES[f.move]?.leap)) { if (s.tick % 3 === 0) trail.push({ i, f: { x: f.x, y: f.y, face: f.face }, p, a: .4 }); } }
      trail = trail.filter(t => (t.a -= .035) > 0); for (const t of trail) body(art.fighters[t.i], t.f, t.p, t.a);
      for (const i of order) { const f = s.f[i], p = pose(f, s.tick, s, i); if (S?.i === i) p.strip = 'uppercut', p.cell = 0; if (s.freeze && f.state === 'hurt') p.x += s.freeze % 2 ? 4 : -4; body(art.fighters[i], f, p, 1, s.freeze > 3 && (f.state === 'hurt' || f.state === 'ko')); streaks(f, p); }
      fx = fx.filter(e => ++e.t < 16); for (const e of fx) { const k = e.t / 16, r = (e.big ? 96 : 54) * (.35 + k); g.save(); g.translate(e.x, e.y); g.globalAlpha = 1 - k; g.strokeStyle = e.col; g.lineWidth = e.big ? 9 : 6; g.beginPath(); if (e.guard) g.arc(0, 0, r * .8, 0, 7); else for (let n = 0; n < 8; n++) { const a = n * .785 + .3; g.moveTo(Math.cos(a) * r * .45, Math.sin(a) * r * .45); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); if (!e.guard && e.t < 6) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * .3, 0, 7); g.fill(); } g.restore(); }
      g.restore(); if (S) pov.face(s, VW); pov.over(VW); if (!names) return; hud(s, names); if (S) return; if (s.practice) readout();
      const top = s.f.findIndex(f => f.state === 'mount'); if (top >= 0) text(top ? `KEEP PRESSING TO GET UP ${'●'.repeat(s.f[1].ground.esc)}${'○'.repeat(Math.max(0, GROUND.escape - s.f[1].ground.esc))}` : 'PRESS TO PUNCH', VW / 2, 218, 34, '#fdc52f', 'center');
      calls(s);
    },
  };
}
