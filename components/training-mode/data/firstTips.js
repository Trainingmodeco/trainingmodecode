// The first-visit tips (switch simplify.onboarding): which screens have shown
// theirs. One tip per screen, once; Profile's INTRO GUIDE clears the list.
// The tip words live in shared/screenGuides.js (FIRST_TIPS).
const KEY = 'tm_first_tips_v1';

export function tipsSeen() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function markTipSeen(screen) {
  const seen = tipsSeen();
  if (seen.includes(screen)) return;
  try { localStorage.setItem(KEY, JSON.stringify([...seen, screen])); } catch { /* storage full: shown again next visit */ }
}

export function resetTips() {
  try { localStorage.removeItem(KEY); } catch { /* noop */ }
}
