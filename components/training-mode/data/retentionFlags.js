// The retention features' switches (docs/retention/BUILD-SPEC.md). Read once per
// mount (a useState initialiser), never in a render body. The owner preview
// (tm_owner_preview=1, data/concepts) turns every one on, as it always has.
//
// RELEASE SCHEDULE (the owner, 2026-12-13; RETENTION-PLAN.md holds the same
// table). Each batch ships in the app update that turns it on, never switched
// on remotely or by date (Google's reviewers must see a feature in the release
// that enables it): flip its keys in FOR_EVERYONE by hand for that release.
//   JAN 2027        weeks (weekly streak + Today's Bout), favorites
//   SPRING 2027     the 1UPs (the streak freezes, today part of weeks),
//   (may slip to    path (path + stars), nearMiss, power (POWER / RUSTY /
//    2028)          REVIVE); the score board is scheduled here but scores is
//                   already on (see below)
//   AUG-OCT 2027    simplify.surpriseRush (Rush mode's Surprise bursts),
//   (by Halloween)  ghostStakes + ghostSounds, Coach's Tapes (its own owner-only
//                   flag, data/tapes)
//   2028, by quarter  phase 2 (not built yet): squads, weekly leagues, the season
//                   reward track, the notifications pass (RETENTION-PLAN.md)
//
//   weeks    — weekly streak + daily mission (Today's Bout) + freezes (1UPs).
//              Held: JAN 2027
//   path     — the path + stars. Held: SPRING 2027
//   nearMiss — near-miss retry. Held: SPRING 2027
//   power    — POWER, RUSTY and REVIVE (the fighter drains while away). Held:
//              SPRING 2027
//   fitCard  — the Fit WORKOUT CARD on Quick Mission, program days, YOUR
//              WORKOUTS (docs/fit-challenge/BUILD-NOTES.md). ON FOR EVERYONE
//              since 2026-12-13: the simplified Quick Mission and Programs
//              screens are built on it
//   scores   — the game-over world score board (tickets at START, the submit
//              at FINISH, the end screen's HIGH SCORES card, Profile's row).
//              ON FOR EVERYONE since 2026-12-09 and kept on: athletes who
//              joined have a public name on the board, and Profile's row is
//              their only way to change it or LEAVE BOARDS
//   favorites — Home's three shortcut tiles follow what the athlete trained
//              most last week (data/favorites), picked once a week; on the
//              simplified Home that row is YOUR GO-TOS (after 14 days and 6
//              sessions). Held: JAN 2027 (until then no shortcut row on the
//              simplified Home)
//   ghostStakes — a ghost challenge has stakes (data/ghostChallenges STAKES):
//              taking the fight pays even on a loss, declining costs a little.
//              Held: AUG-OCT 2027
//   ghostSounds — the ghost challenge's approved sounds (data/ghostSounds).
//              Held: AUG-OCT 2027
//   tapFx    — the tap effects inside Fit and Fight and on Home (data/tapFx,
//              shared/TapFx). ON FOR EVERYONE since 2026-12-08. Reduced motion
//              opens at about 150 ms. `tm_tapfx_off` = '1' (the test scripts)
//              makes every one of those taps open at once, no DOM, no timers
//   simplify — the simplified Training Mode. ON FOR EVERYONE since
//              2026-12-13. Read through simplifyOn(sub). Sub-keys: onboarding,
//              home, fightRounds, fightHub, fitHub, qm, builder, cardio,
//              arcade, capsule (shared/OpenCapsule), surpriseRush
//              (data/surpriseRush: one burst call per coach-on Fight Rounds
//              session, Settings' "Surprise bursts" row). surpriseRush is held
//              for everyone (HELD_SUBS) until AUG-OCT 2027; the owner preview
//              still has it.
// `tm_preview_off` (a comma list) holds a switch, or `simplify.<sub>`, off
// inside the owner preview; it never turns one on, and it no longer holds an
// everyone-on switch. Two debug / test holds, never reached from a screen:
//   `tm_classic_ui` = '1' — the app as every user had it until 2026-12-13:
//              the simplified app off, and fitCard back to owner preview only
//              (the held switches already are). The production smoke test's
//              classic checks run this way. It shows nothing new.
//   `tm_preview_off=simplify.<sub>` — one part of the simplified app held
//              off, inside the owner preview only.
import { isOwnerPreview } from './concepts';

const FOR_EVERYONE = { weeks: false, path: false, nearMiss: false, power: false, fitCard: true, scores: true, favorites: false, ghostStakes: false, ghostSounds: false, tapFx: true, simplify: true };
// The switches on for everyone since 2026-12-13 that the classic app did not
// have: under `tm_classic_ui` they keep their old rule (owner preview only), so
// the classic screens stay as they were.
const CLASSIC_OWNER_ONLY = ['fitCard'];
// Parts of the simplified app held for everyone until their release (header);
// the owner preview still has them.
const HELD_SUBS = ['surpriseRush'];

// `tm_preview_off` (a comma list of keys) holds one switch off inside the
// owner preview (the smoke test keeps the old Quick Mission page under the
// preview this way, 'fitCard', with `tm_classic_ui`). It never turns a switch on.
function heldOff(key) {
  try { return String(localStorage.getItem('tm_preview_off') || '').split(',').map((k) => k.trim()).includes(key); } catch { return false; }
}

// The classic screens, for the test scripts (and a debugging owner): not a
// setting, no screen writes it. It hides nothing: the app as every user had it
// before 2026-12-13 (see the header).
const CLASSIC_UI_KEY = 'tm_classic_ui';
function classicUi() {
  try { return localStorage.getItem(CLASSIC_UI_KEY) === '1'; } catch { return false; }
}

export const retentionOn = (key) => (classicUi() && CLASSIC_OWNER_ONLY.includes(key)
  ? isOwnerPreview() && !heldOff(key)
  : !!FOR_EVERYONE[key] || (isOwnerPreview() && !heldOff(key)));

// One part of the simplified app: the `simplify` switch (on for everyone)
// unless the classic screens are asked for (`tm_classic_ui=1`); a part held
// until its release (HELD_SUBS) only in the owner preview; and inside the owner
// preview a part can be held off (`tm_preview_off=simplify.home`). No sub-key:
// the switch alone.
export const simplifyOn = (sub) => retentionOn('simplify') && !classicUi()
  && (!sub || (isOwnerPreview() ? !heldOff('simplify.' + sub) : !HELD_SUBS.includes(sub)));
