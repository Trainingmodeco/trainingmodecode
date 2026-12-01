import { useRef } from 'react';
import { useScrollCue } from './ScrollCue';

// Shared by the Fit and Fight hubs. Each hub is exactly one screen tall and its
// stack of cards sizes itself to the room it has (flex, down to floors that
// still read and tap). Only on a very short phone do the floors not fit and the
// stack scrolls; these two helpers make that case honest.

// A fade on the stack's lower edge while there is more below it: the "this
// scrolls" hint. It disappears once the stack is scrolled to its end.
export const STACK_FADE = 'linear-gradient(to bottom, #000 calc(100% - 28px), transparent)';

// Returns the ref for the scrolling stack and the mask to put on it. `key` is
// anything that changes when the stack's children change (a card appearing),
// so the observers are attached to the new set. The measure is ScrollCue's
// (shared/ScrollCue useScrollCue), the one "more below" test in the app.
export function useScrollFade(key) {
  const ref = useRef(null);
  const { down } = useScrollCue(ref, key, { itemSelector: null });
  return { ref, fade: down ? STACK_FADE : 'none' };
}

// ScreenGuide's onStep for a hub: the spotlight sits on the real element, so on
// a short phone, where the stack scrolls, bring the step's target into view
// first (the stack, not the page, scrolls). Without it the ring can land on the
// header or under the tab bar.
export function scrollGuideTarget(_i, step) {
  if (!step?.target) return;
  try { document.querySelector(`[data-guide="${step.target}"]`)?.scrollIntoView({ block: 'nearest' }); } catch { /* noop */ }
}
