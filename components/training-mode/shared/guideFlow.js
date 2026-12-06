// How a guide moves forward (shared by ScreenGuide.jsx and scripts/test-guide-flow.mjs).
// From step i, NEXT goes to the next step that is not a look-inside (`detour`)
// step; a tap on a `tap: 'in'` step (enter) goes into the look-inside steps that
// follow it, and NEXT inside them walks on through them and back out.
// null: there is no step after this one (the last step).
export const forwardIndex = (steps, i, enter = false) => {
  let j = i + 1;
  if (!enter && !steps[i]?.detour) while (steps[j]?.detour) j += 1;
  return j < steps.length ? j : null;
};

// How a guide enters a page (App.jsx onStep). A guide moves the app with a plain
// screen switch, so it must first undo what the real way in undoes (the go*
// actions in App.jsx), or the page opens on whatever an earlier visit left:
//   clear  entry state the real action sets back to null. A Cardio entry left by
//          Home's START ({ setup, autoStart }) made the CARDIO page start a run
//          on its own (review, 2026-12-06).
//   disc   the page is built for a discipline: use the athlete's own (the one
//          the Fight hub's tabs show), as the hub's tile would.
export const GUIDE_PAGE_ENTRY = {
  cardio_mode: { clear: ['cardioEntry', 'resumeData'] },
  cc_setup: { clear: ['ccPreset'] },
  setup: { clear: ['ghostLaunch'], disc: true },
  combo_setup: { disc: true },
  just_train: { disc: true },
  practice: { disc: true },
};
export const guidePageEntry = (screen) => GUIDE_PAGE_ENTRY[screen] || {};

// The screen a hub's "?" leaves the athlete on when it closes, at any step and
// by GOT IT or the close button: the hub it was opened from.
export const hubGuideCloseScreen = (tour) => tour?.from || null;
