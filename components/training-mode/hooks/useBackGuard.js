import { useEffect, useRef } from 'react';

// Android back during a session (owner, 2026-12-09): it used to leave the app (the session
// survives and resumes, but it felt like quitting). A player now holds one history entry; the back
// button or swipe pops it, the app puts it back and calls `onBack`, which opens the player's own
// "End session?" prompt (a second back closes it). One shared entry serves every player that is
// mounted: a hand-over from one player to the next keeps it, and the last one to leave removes it.
const subs = new Set();
let guarded = false;
let leaving = false;
let listening = false;

const hasHistory = () => typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function';

function ensureEntry() {
  if (guarded || !hasHistory()) return;
  try { window.history.pushState({ tmBackGuard: true }, ''); guarded = true; } catch { /* no history: nothing to guard */ }
}

function onPop() {
  if (leaving) { leaving = false; guarded = false; return; }
  if (!subs.size) { guarded = false; return; }
  guarded = false;
  ensureEntry();
  const top = [...subs].pop();
  try { top.current?.(); } catch { /* a prompt that fails to open must not break back */ }
}

export function backGuardCount() { return subs.size; }

// The guard without React, so it can be tested on a fake window: returns the function that lets go.
export function armBackGuard(ref) {
  if (!hasHistory()) return () => {};
  subs.add(ref);
  ensureEntry();
  if (!listening) { window.addEventListener('popstate', onPop); listening = true; }
  return () => {
    subs.delete(ref);
    setTimeout(() => {
      if (subs.size || !guarded) return;
      // Nobody took over: drop our entry so the athlete's back history is as it was.
      try {
        if (window.history.state?.tmBackGuard) { leaving = true; window.history.back(); } else { guarded = false; }
      } catch { leaving = false; }
    }, 0);
  };
}

export default function useBackGuard(onBack, enabled = true) {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => (enabled ? armBackGuard(ref) : undefined), [enabled]);
}
