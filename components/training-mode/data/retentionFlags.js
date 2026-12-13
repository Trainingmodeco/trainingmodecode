// The retention features' switches (docs/retention/BUILD-SPEC.md). Every one
// is ON FOR EVERYONE since 2026-12-13 (the owner's go: what the owner preview
// showed is what ships), scores and tapFx earlier. Read once per mount (a
// useState initialiser), never in a render body.
//   weeks    — weekly streak + daily mission + freezes. ON FOR EVERYONE since
//              2026-12-13 (the owner's go)
//   path     — the path + stars. ON FOR EVERYONE since 2026-12-13 (the owner's go)
//   nearMiss — near-miss retry. ON FOR EVERYONE since 2026-12-13 (the owner's go)
//   power    — POWER, RUSTY and REVIVE (the fighter drains while away). ON FOR
//              EVERYONE since 2026-12-13 (the owner's go)
//   fitCard  — the Fit WORKOUT CARD on Quick Mission, program days, YOUR
//              WORKOUTS (docs/fit-challenge/BUILD-NOTES.md). ON FOR EVERYONE
//              since 2026-12-13 (the owner's go)
//   scores   — the game-over world score board (tickets at START, the submit
//              at FINISH, the end screen's HIGH SCORES card, Profile's row)
//   favorites — Home's three shortcut tiles follow what the athlete trained
//              most last week (data/favorites), picked once a week. ON FOR
//              EVERYONE since 2026-12-13 (the owner's go)
//   ghostStakes — a ghost challenge has stakes (data/ghostChallenges STAKES):
//              taking the fight pays even on a loss, declining costs a little.
//              ON FOR EVERYONE since 2026-12-13 (the owner's go)
//   ghostSounds — the ghost challenge's approved sounds (data/ghostSounds):
//              the pop-up appearing, FIGHT, DECLINE / NOT NOW and a ghost
//              defeated. ON FOR EVERYONE since 2026-12-13 (the owner's go)
//   tapFx    — the tap effects inside Fit and Fight and on Home (data/tapFx,
//              shared/TapFx): a row glows and holds, the Arcade and the
//              concept cards pixelate and flash, then the screen opens. ON FOR
//              EVERYONE since 2026-12-08 (the owner's go). Reduced motion
//              opens at about 150 ms. `tm_tapfx_off` = '1' (the test scripts)
//              makes every one of those taps open at once, no DOM, no timers
//   simplify — the simplified Training Mode. ON FOR EVERYONE since
//              2026-12-13 (the owner's go). Read through simplifyOn(sub).
//              Sub-keys: onboarding, home, fightRounds, fightHub, fitHub, qm,
//              builder, cardio, arcade, capsule (shared/OpenCapsule: the
//              Arcade, Home's notices, MORE PROGRAMS, Quick Mission's MORE and
//              the big STARTs open as a capsule), surpriseRush
//              (data/surpriseRush: one burst call per coach-on Fight Rounds
//              session, Settings' "Surprise bursts" row).
// Like tapFx, `tm_preview_off` no longer holds an everyone-on switch off.
// Two debug / test holds remain, never reached from a screen:
//   `tm_classic_ui` = '1' — the app as every user had it until 2026-12-13:
//              the simplified app off, and each switch flipped that day back
//              to its old rule (owner preview only, `tm_preview_off` holds it
//              off inside the preview). The production smoke test's classic
//              checks run this way. It shows nothing new: only screens every
//              user saw until that day, or the owner's preview.
//   `tm_preview_off=simplify.<sub>` — one part of the simplified app held
//              off, inside the owner preview only.
import { isOwnerPreview } from './concepts';

const FOR_EVERYONE = { weeks: true, path: true, nearMiss: true, power: true, fitCard: true, scores: true, favorites: true, ghostStakes: true, ghostSounds: true, tapFx: true, simplify: true };
// The switches flipped for everyone on 2026-12-13: under `tm_classic_ui` they keep
// their old rule (owner preview only), so the classic screens stay as they were.
const FLIPPED_2026_12_13 = ['weeks', 'path', 'nearMiss', 'power', 'fitCard', 'favorites', 'ghostStakes', 'ghostSounds'];

// `tm_preview_off` (a comma list of keys) holds one switch off inside the
// owner preview. With every switch on for everyone it only matters under
// `tm_classic_ui` (the smoke test keeps the old Quick Mission page under the
// preview this way, 'fitCard') and for simplify's parts. It never turns a
// switch on.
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

export const retentionOn = (key) => (classicUi() && FLIPPED_2026_12_13.includes(key)
  ? isOwnerPreview() && !heldOff(key)
  : !!FOR_EVERYONE[key] || (isOwnerPreview() && !heldOff(key)));

// One part of the simplified app: the `simplify` switch (on for everyone)
// unless the classic screens are asked for (`tm_classic_ui=1`), or, inside the
// owner preview, that part is held off (`tm_preview_off=simplify.home`). No
// sub-key: the switch alone.
export const simplifyOn = (sub) => retentionOn('simplify') && !classicUi()
  && (!sub || !(isOwnerPreview() && heldOff('simplify.' + sub)));
