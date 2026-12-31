// Touch, keyboard, controller and body all end up as the same thing: { x, guard, press }.
// Motion Engine V3 event -> game command. Kept as data so new strikes only need a new line.
export const MOTION = [
  [/^STRIKE_JAB$/, 'jab'], [/^STRIKE_(CROSS|(LEAD|REAR)_(HOOK|UPPERCUT|OVERHAND|ELBOW|DIAGONAL_ELBOW|UP_ELBOW))$/, 'hook'], [/^STRIKE_(LEAD|REAR)_(ROUNDHOUSE|TEEP|KNEE|SIDE_KICK)$/, 'kick'],
  [/^DEFENSE_DOUBLE_SHIELD$/, 'rush'], [/^DEFENSE_(LEAD|REAR)_(TEMPLE_BLOCK|PARRY|SHIN_CHECK)$/, 'guard'],
  [/^DEFENSE_(SLIP_LEFT|SLIP_RIGHT|DUCK|PULL_BACK)$/, 'back'], [/^FOOTWORK_ADVANCE$/, 'forward'], [/^FOOTWORK_RETREAT$/, 'away'],
];
export function createMotionInput({ guardTicks = 34, stepTicks = 16, minConfidence = .5 } = {}) {
  let press = null, guard = 0, walk = 0, dir = 0;
  return {
    feed(e) {
      if (e.type === 'TRACKING_LOST') { press = null; guard = walk = 0; return 'lost'; }
      if ((e.confidence ?? 1) < minConfidence) return null;
      const cmd = MOTION.find(([re]) => re.test(e.type))?.[1]; if (!cmd) return null;
      if (cmd === 'guard') guard = guardTicks; else if (cmd === 'forward' || cmd === 'away') { walk = stepTicks; dir = cmd === 'forward' ? 1 : -1; } else press = cmd;
      return cmd;
    },
    read(face = 1) { const r = { x: walk > 0 ? dir * face : 0, guard: guard > 0 && !press, press }; press = null; guard--; walk--; return r; },
  };
}
export const merge = (...all) => all.reduce((a, b) => ({ x: a.x || b.x, guard: a.guard || b.guard, press: a.press || b.press }), { x: 0, guard: false, press: null });

const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'guard', ArrowDown: 'guard', KeyJ: 'jab', KeyZ: 'jab', KeyK: 'hook', KeyX: 'hook', KeyL: 'kick', KeyC: 'kick', KeyI: 'rush', KeyV: 'rush' }, STRIKES = new Set(['jab', 'hook', 'kick', 'rush']);
export function createHands(root) { // touch + keyboard + controller
  const held = new Map(); let press = null, tap = { k: '', at: 0 }, was = [];
  const down = (id, k) => {
    held.set(id, k); if (STRIKES.has(k)) press = k;
    if (k === 'left' || k === 'right') { const now = performance.now(); if (tap.k === k && now - tap.at < 260) { press = k === 'right' ? 'dash' : 'back'; tap = { k: '', at: 0 }; } else tap = { k, at: now }; }
  };
  const on = k => [...held.values()].includes(k);
  const paint = () => root.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', on(b.dataset.k)));
  const at = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]')?.dataset.k;
  root.addEventListener('pointerdown', e => { const k = at(e); if (!k) return; e.preventDefault(); down(e.pointerId, k); paint(); });
  root.addEventListener('pointermove', e => { const cur = held.get(e.pointerId); if (cur !== 'left' && cur !== 'right') return; const k = at(e); if (k !== cur && (k === 'left' || k === 'right')) { held.set(e.pointerId, k); paint(); } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (held.delete(e.pointerId)) paint(); });
  addEventListener('keydown', e => { const k = KEYS[e.code]; if (!k || e.repeat || e.ctrlKey || e.metaKey) return; if (document.body.dataset.screen === 'fight') e.preventDefault(); down(e.code, k); paint(); });
  addEventListener('keyup', e => { if (held.delete(e.code)) paint(); });
  addEventListener('blur', () => { held.clear(); paint(); });
  root.addEventListener('contextmenu', e => e.preventDefault());
  return {
    clear() { held.clear(); press = null; paint(); },
    read() {
      let x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), guard = on('guard'), p = press; press = null;
      const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
      if (g) { const b = g.buttons.map(v => v.pressed), hit = n => b[n] && !was[n]; if (b[15] || g.axes[0] > .4) x = 1; if (b[14] || g.axes[0] < -.4) x = -1; guard ||= b[4] || b[5]; p ||= hit(2) ? 'jab' : hit(3) ? 'hook' : hit(1) ? 'kick' : hit(7) ? 'rush' : hit(0) ? 'dash' : null; was = b; }
      return { x, guard, press: p };
    },
  };
}
