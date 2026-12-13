// The retention features' switches (docs/retention/BUILD-SPEC.md). Each is off
// for everyone until the App Store launch, and on for the owner's phone (the
// owner preview, data/concepts). Read once per mount (a useState initialiser),
// never in a render body: the preview flag can change while a screen is up.
//   weeks    — weekly streak + daily mission + freezes
//   path     — the path + stars
//   nearMiss — near-miss retry
//   power    — POWER, RUSTY and REVIVE (the fighter drains while away)
//   fitCard  — the Fit WORKOUT CARD on Quick Mission, program days, YOUR
//              WORKOUTS (docs/fit-challenge/BUILD-NOTES.md). Off: Fit Mode
//              is exactly as before.
//   scores   — the game-over world score board (tickets at START, the submit
//              at FINISH, the end screen's HIGH SCORES card, Profile's row);
//              off: no ticket, no network call, nothing new on any screen
//   favorites — Home's three shortcut tiles follow what the athlete trained
//              most last week (data/favorites), picked once a week. Off: the
//              row is QUICK MISSION, JUST TRAIN, COMBAT CONDITIONING as before
//   ghostStakes — a ghost challenge has stakes (data/ghostChallenges STAKES):
//              taking the fight pays even on a loss, declining costs a little.
//              Off: the reveal, the bonus and NOT NOW exactly as before
//   ghostSounds — the ghost challenge's approved sounds (data/ghostSounds):
//              the pop-up appearing, FIGHT, DECLINE / NOT NOW and a ghost
//              defeated. Off: silent, and none of the files is fetched
//   tapFx    — the tap effects inside Fit and Fight and on Home (data/tapFx,
//              shared/TapFx): a row glows and holds, the Arcade and the
//              concept cards pixelate and flash, then the screen opens. ON FOR
//              EVERYONE since 2026-12-08 (the owner's go). Reduced motion
//              opens at about 150 ms. `tm_tapfx_off` = '1' (the test scripts)
//              makes every one of those taps open at once, no DOM, no timers
//   simplify — the simplified Training Mode (owner only while it is built).
//              Read through simplifyOn(sub); each part can be held off on its
//              own with `tm_preview_off=simplify.<sub>`. Sub-keys: onboarding,
//              home, fightRounds, fightHub, fitHub, qm, builder, cardio, arcade,
//              capsule (shared/OpenCapsule: the Arcade, Home's notices, MORE PROGRAMS,
//              Quick Mission's MORE and the big STARTs open as a capsule),
//              surpriseRush (data/surpriseRush: one burst call per coach-on
//              Fight Rounds session, Settings' "Surprise bursts" row). Off:
//              every screen exactly as before
import { isOwnerPreview } from './concepts';

const FOR_EVERYONE = { weeks: false, path: false, nearMiss: false, power: false, fitCard: false, scores: true, favorites: false, ghostStakes: false, ghostSounds: false, tapFx: true, simplify: false };

// `tm_preview_off` (a comma list of keys) holds one switch off inside the
// owner preview: the smoke test keeps the old Quick Mission page under the
// preview this way ('fitCard'), and the owner could too. It never turns a
// switch on.
function heldOff(key) {
  try { return String(localStorage.getItem('tm_preview_off') || '').split(',').map((k) => k.trim()).includes(key); } catch { return false; }
}

export const retentionOn = (key) => !!FOR_EVERYONE[key] || (isOwnerPreview() && !heldOff(key));

// One part of the simplified app: the `simplify` switch, unless that part is
// held off (`tm_preview_off=simplify.home`). No sub-key: the switch alone.
export const simplifyOn = (sub) => retentionOn('simplify') && (!sub || !heldOff('simplify.' + sub));
