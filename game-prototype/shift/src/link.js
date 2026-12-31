// The line to the app. Only open when the app has put the game in a frame on its own site (?embed=app).
// app -> game: shift_card, shift_award. game -> app: shift_ready, shift_result. Nothing else is said, and the game reads no app storage.
import { readCard } from './card.js';
export function createLink({ onCard, onAward, win = globalThis }) {
  const on = win.parent !== win && new URLSearchParams(win.location.search).get('embed') === 'app', home = win.location.origin;
  if (on) win.addEventListener('message', e => {
    if (e.source !== win.parent || e.origin !== home) return; const d = e.data;
    if (d?.type === 'shift_card') { const card = readCard(d); if (card) onCard(card); }
    if (d?.type === 'shift_award' && d.v === 1 && typeof d.id === 'string' && Number.isInteger(d.xp) && d.xp >= 0) onAward({ id: d.id, xp: d.xp, capped: !!d.capped });
  });
  const send = m => { if (on) win.parent.postMessage(m, home); };
  return { on, ready: () => send({ type: 'shift_ready', v: 1 }), result: send };
}
