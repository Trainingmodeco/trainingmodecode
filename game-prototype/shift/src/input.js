// Controller, touch, keyboard and body all end up as the same thing: { x, y, guard, press }.
// press is a PlayStation-style button (sq, x, o, tri) or, from the camera, the name of the strike itself.
// Motion Engine V3 event -> game command. Kept as data so new strikes only need a new line.
export const MOTION = [
  [/^STRIKE_JAB$/, 'jab'], [/^STRIKE_CROSS$/, 'cross'], [/^STRIKE_REAR_(HOOK|OVERHAND)$/, 'overhand'], [/^STRIKE_(REAR|LEAD)_UPPERCUT$/, 'uppercut'], [/^STRIKE_(REAR|LEAD)_UP_ELBOW$/, 'upElbow'],
  [/^STRIKE_(REAR|LEAD)_(ELBOW|DIAGONAL_ELBOW)$/, 'elbow'], [/^STRIKE_LEAD_(HOOK|OVERHAND)$/, 'hook'], [/^STRIKE_(LEAD|REAR)_TEEP$/, 'teep'], [/^STRIKE_(LEAD|REAR)_KNEE$/, 'knee'], [/^STRIKE_(LEAD|REAR)_SIDE_KICK$/, 'sideKick'], [/^STRIKE_(LEAD|REAR)_ROUNDHOUSE$/, 'kick'],
  [/^DEFENSE_DOUBLE_SHIELD$/, 'rush'], [/^DEFENSE_(LEAD|REAR)_(TEMPLE_BLOCK|PARRY)$/, 'guard'], [/^DEFENSE_(LEAD|REAR)_SHIN_CHECK$/, 'check'],
  [/^DEFENSE_SLIP_LEFT$/, 'left'], [/^DEFENSE_SLIP_RIGHT$/, 'right'], [/^DEFENSE_(DUCK|PULL_BACK)$/, 'duck'], [/^FOOTWORK_ADVANCE$/, 'forward'], [/^FOOTWORK_RETREAT$/, 'away'],
];
export function createMotionInput({ guardTicks = 34, stepTicks = 16, leanTicks = 5, minConfidence = .5 } = {}) {
  let press = null, guard = 0, walk = 0, dir = 0, lean = 0, leanT = 0; const LEAN = { left: -1, right: 1, duck: 2 }, HEIGHT = { LOW: 'lowKick', HEAD: 'highKick' };
  return {
    feed(e) {
      if (e.type === 'TRACKING_LOST') { press = null; guard = walk = leanT = 0; return 'lost'; }
      if ((e.confidence ?? 1) < minConfidence) return null;
      let cmd = MOTION.find(([re]) => re.test(e.type))?.[1]; if (!cmd) return null; if (cmd === 'kick') cmd = HEIGHT[e.height] || cmd;
      if (cmd === 'guard') guard = guardTicks; else if (LEAN[cmd]) { lean = LEAN[cmd]; leanT = leanTicks; } else if (cmd === 'forward' || cmd === 'away') { walk = stepTicks; dir = cmd === 'forward' ? 1 : -1; } else press = cmd;
      return cmd;
    },
    lean(n) { if (n) { lean = n; leanT = leanTicks; } }, // straight from the body, frame by frame
    read(face = 1) { const r = { x: walk > 0 ? dir * face : 0, guard: guard > 0 && !press, press, lean: leanT > 0 ? lean : 0 }; press = null; guard--; walk--; leanT--; return r; },
  };
}
export const merge = (...all) => all.reduce((a, b) => ({ x: a.x || b.x, y: a.y || b.y || 0, guard: a.guard || b.guard, press: a.press || b.press, lean: a.lean || b.lean || 0 }), { x: 0, y: 0, guard: false, press: null, lean: 0 });
// Through your own eyes the stick means something else: up is a step in, down a step back, left and right lean.
export const throughEyes = (h, face = 1) => ({ ...h, x: h.y * face, y: 0, lean: h.x });

// Double tap: the stick leaves the middle twice the same way within 16 ticks.
export function createDoubleTap(window = 16) {
  let n = 0, was = 0, tap = { x: 0, n: -99 };
  return x => { n++; const edge = x && x !== was; was = x; if (!edge) return null; if (tap.x === x && n - tap.n <= window) { tap = { x: 0, n: -99 }; return x > 0 ? 'dash' : 'back'; } tap = { x, n }; return null; };
}
// Standard layout, so a DualShock 4 reads as: 0 cross, 1 circle, 2 square, 3 triangle, 4-7 L1 R1 L2 R2, 9 options, 12-15 pad.
export function readPad(g) {
  const b = g.buttons.map(v => v.pressed || v.value > .5), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  return { x: b[15] || ax > .45 ? 1 : b[14] || ax < -.45 ? -1 : 0, y: b[12] || ay < -.55 ? 1 : b[13] || ay > .45 ? -1 : 0, guard: !!(b[4] || b[5] || b[6] || b[7]), b };
}
const PAD = [['sq', 2], ['x', 0], ['o', 1], ['tri', 3], ['style', 8], ['style', 17]]; // share or the touchpad changes the style
const KEYS = { KeyJ: 'sq', KeyK: 'x', KeyL: 'o', KeyI: 'tri', KeyT: 'style', Space: 'guard' }, STRIKES = new Set(['sq', 'x', 'o', 'tri', 'style']);
const ARROWS = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1] };
export function createHands(root) { // controller + touch + keyboard
  const held = new Map(), stick = new Map(), pad = root.querySelector('[data-pad]'), all = () => Array(20).fill(true); let press = null, was = all(), menuWas = all(), doubled = createDoubleTap();
  const on = k => [...held.values()].includes(k), aim = () => [...stick.values()].reduce((a, v) => [a[0] || v[0], a[1] || v[1]], [0, 0]);
  const paint = () => { root.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', on(b.dataset.k))); const [x, y] = aim(); if (pad) pad.dataset.dir = `${x},${y}`; };
  const down = (id, k) => { held.set(id, k); if (STRIKES.has(k)) press = k; };
  const direction = e => { const r = pad.getBoundingClientRect(), dx = e.clientX - r.x - r.width / 2, dy = r.y + r.height / 2 - e.clientY; if (Math.hypot(dx, dy) < r.width * .11) return [0, 0]; const a = Math.abs(Math.atan2(dy, dx)) * 57.3, up = Math.abs(dy), flat = Math.min(a, 180 - a); return [flat < 68 ? Math.sign(dx) : 0, flat > 24 && up ? Math.sign(dy) : 0]; };
  root.addEventListener('pointerdown', e => { const t = e.target.closest?.('[data-k],[data-pad]'); if (!t) return; e.preventDefault(); if (t.dataset.k) { down(e.pointerId, t.dataset.k); } else { pad.setPointerCapture?.(e.pointerId); stick.set(e.pointerId, direction(e)); } paint(); });
  root.addEventListener('pointermove', e => { if (stick.has(e.pointerId)) { stick.set(e.pointerId, direction(e)); paint(); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { const a = held.delete(e.pointerId), b = stick.delete(e.pointerId); if (a || b) paint(); });
  addEventListener('keydown', e => { const k = KEYS[e.code], d = ARROWS[e.code]; if (!(k || d) || e.ctrlKey || e.metaKey) return; if (document.body.dataset.screen === 'fight') e.preventDefault(); else return; if (e.repeat) return; if (d) stick.set(e.code, d); else down(e.code, k); paint(); });
  addEventListener('keyup', e => { const a = held.delete(e.code), b = stick.delete(e.code); if (a || b) paint(); });
  addEventListener('blur', () => { held.clear(); stick.clear(); paint(); });
  root.addEventListener('contextmenu', e => e.preventDefault());
  const pads = () => [...(navigator.getGamepads?.() || [])].find(Boolean);
  return {
    clear() { held.clear(); stick.clear(); press = null; was = all(); menuWas = all(); doubled = createDoubleTap(); paint(); },
    menu() { const g = pads(); if (!g) { menuWas = all(); return null; } const { b } = readPad(g), hit = n => b[n] && !menuWas[n], r = { ok: hit(0), pause: hit(9), move: hit(15) || hit(13) ? 1 : hit(14) || hit(12) ? -1 : 0 }; menuWas = b; return r; },
    read(eyes = false) {
      let [x, y] = aim(), guard = on('guard'), p = press; press = null;
      const g = pads(); if (g) { const q = readPad(g); x ||= q.x; y ||= q.y; guard ||= q.guard; p ||= PAD.find(([, n]) => q.b[n] && !was[n])?.[0] ?? null; was = q.b; }
      const twice = doubled(eyes ? y : x); return { x, y, guard, press: p || twice, lean: 0 };
    },
  };
}
