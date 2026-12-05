// The guides' live examples (the owner, 2026-12-05: "show the Rusty and Ghost
// mode pop-up", "use female for the example"). A guide step with `demo` set
// shows the REAL pop-up component under the guide card, tagged EXAMPLE, through
// ScreenGuide's onStep (shared/GuideDemo.jsx). Pure display: nothing here or in
// GuideDemo writes storage, emits analytics, moves XP, starts a session or
// touches the network (scripts/test-guide-demos.mjs proves it with spies).
//
//   rusty         the RUSTY pop-up, dust drifting           (switch `power`)
//   revive        the same card mid-REVIVE, the dust blown off (switch `power`)
//   ghost         the classic ghost reveal                  (switch `ghostStakes` off)
//   ghost_stakes  the ghost challenge with its stakes       (switch `ghostStakes` on)
import { STAKES } from '../data/ghostChallenges';

// Whose fighter the examples show. The owner asked for the female fighter;
// set this to null to show the athlete's own avatar instead (GuideDemo then
// reads the profile's sex, the same way the real pop-ups do).
export const GUIDE_DEMO_SEX = 'female';

export const DEMO_KINDS = ['rusty', 'revive', 'ghost', 'ghost_stakes'];

// The example's rusty spell: a month and a bit.
export const DEMO_DAYS_AWAY = 34;

const DAY = 24 * 60 * 60 * 1000;

// An example ghost: one of your own Fight Focus sessions, nine days old,
// offered today (so the bonus is full). Never saved anywhere.
export const demoChallenge = (now = Date.now()) => ({
  id: 'guide-demo',
  kind: 'fight',
  from: 'self',
  offeredAt: now,
  ghost: {
    totalStrikes: 312,
    createdAt: now - 9 * DAY,
    source: { roundsConfig: { rounds: 3, roundSec: 180 }, difficulty: 'normal' },
  },
});

// The example's stakes, from the real numbers (data/ghostChallenges STAKES)
// rather than the athlete's own XP, so a brand-new athlete's example still
// shows what a decline costs. A win is the full bonus (50) plus the
// participation award.
export const demoStakes = () => ({ win: 50 + STAKES.participation, lose: STAKES.participation, decline: STAKES.declineCost });

// The example's sex: the constant above, else the athlete's own.
export const demoSex = (profileSex) => {
  const s = GUIDE_DEMO_SEX || profileSex;
  return String(s || 'male').toLowerCase() === 'female' ? 'female' : 'male';
};
