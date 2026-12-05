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
