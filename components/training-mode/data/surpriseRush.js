// SURPRISE RUSH (switch simplify.surpriseRush, held for everyone until AUG-OCT 2027; owner preview only):
// once in a coach-on Fight Rounds session the coach calls a burst, one line of
// the athlete's discipline (data/surpriseRushLines.js, one recorded take each),
// and the athlete throws a short flurry. Pure logic here (when, which line,
// once per session, the round guards); FightFocusTimer and ComboCoachActive
// only ask it. Tested by scripts/test-surprise-rush.mjs (npm run test:surprise-rush).
//
// The rules:
//   - at most ONE burst per session (`fired`, kept in the resume snapshot);
//   - coach-on rounds only: Fight Focus and Combo Coach, never Just Train
//     (coach off) nor a session with the voice off; not in a camp block, an
//     Arcade stage, the boss finale, a concept session or a ghost race (their
//     rounds are scripted or raced against a recording);
//   - never in the first 10 s of a round, and the call plus the flurry end
//     before the last 25% of the round or its last 20 s, whichever comes
//     first; a round too short for that gets none;
//   - never inside a Rush Mode surge (the planner keeps clear of the surge
//     windows, and the call waits while one runs), never over another line;
//   - the Settings switch "Surprise bursts" (profile.surpriseBursts, on unless
//     switched off) is read live at each check.
import { isRushAt } from '../shared/rushSchedule';
import { SURPRISE_RUSH_LINES } from './surpriseRushLines';
import { simplifyOn } from './retentionFlags';
import { isOwnerPreview } from './concepts';
import { loadProfile } from './userProfile';

// The feature switch (simplify.surpriseRush: held for everyone until its release,
// AUG-OCT 2027, data/retentionFlags HELD_SUBS; on in the owner preview, where
// `tm_preview_off=simplify.surpriseRush` holds it off). Off: no plan, no preload,
// no Settings row.
export const surpriseRushOn = () => simplifyOn('surpriseRush');
// The Settings switch "Surprise bursts": on unless the athlete switched it off.
export const SETTING_KEY = 'surpriseBursts';
export const burstsSettingOn = (profile) => (profile || loadProfile())?.[SETTING_KEY] !== false;
// Owner demo for filming: owner preview AND localStorage tm_surprise_demo = '1'
// puts the burst in round 1, BURST.demoAtSec in (the guards still hold).
export const DEMO_KEY = 'tm_surprise_demo';
// The key may instead hold one exact line of the athlete's pool: the demo then
// calls that line (to film a chosen call); any other value draws as usual.
export function surpriseDemoOn() {
  if (!isOwnerPreview()) return false;
  try { const v = localStorage.getItem(DEMO_KEY); return !!v && v !== '0'; } catch { return false; }
}
export function surpriseDemoLine() {
  if (!surpriseDemoOn()) return null;
  try { const v = localStorage.getItem(DEMO_KEY); return v && v !== '1' ? v : null; } catch { return null; }
}

export const BURST = {
  minStartSec: 10,     // never in a round's first 10 s
  endGuardSec: 20,     // never in its last 20 s...
  endGuardFrac: 0.25,  // ...nor its last quarter, whichever is longer
  lineSec: 3,          // room for the call itself
  flurrySec: 6,        // the flurry after the call: no other call over it
  slackSec: 6,         // the call may wait this long for the mic and still fit
  demoAtSec: 12,       // owner demo (tm_surprise_demo=1): round 1, 12 s in
};
const SPAN = BURST.lineSec + BURST.flurrySec;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newBurstSeed() {
  return (Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) >>> 0;
}

// The discipline's own pool (strikes of that discipline only), or null for a
// discipline that has none: no pool, no burst.
export function burstPool(discipline) {
  const s = String(discipline || '').trim().toLowerCase();
  if (!s) return null;
  const name = s.includes('muay') ? 'Muay Thai'
    : s.includes('kick') ? 'Kickboxing'
      : s === 'mma' || s.includes('mixed') ? 'MMA'
        : s.includes('box') ? 'Boxing' : null;
  return (name && SURPRISE_RUSH_LINES[name]) || null;
}

// The seconds into a round a burst may START at: [from, to], or null when the
// round is too short to fit one with its guards.
export function burstWindow(roundSec) {
  const R = Number(roundSec) || 0;
  if (R <= 0) return null;
  const cutoff = Math.min(R * (1 - BURST.endGuardFrac), R - BURST.endGuardSec);
  const from = BURST.minStartSec;
  const to = Math.floor(cutoff - SPAN);
  return to >= from ? { from, to } : null;
}

// A coach-on Fight Rounds session (see the rules above).
export function coachOnSession(cfg) {
  if (!cfg || cfg.voiceOn === false) return false;
  if (cfg.mode === 'Just Train') return false;
  if (Array.isArray(cfg.blockRounds) && cfg.blockRounds.length) return false;
  if (cfg.bossFinale || cfg.ghost || cfg.conceptId) return false;
  return true;
}

// The burst of one session, decided at START from its seed: null (no burst)
// or { roundIdx, atSec, latestSec, line }. Same seed, same plan.
//   roundSecs   — each round's length in seconds
//   rushMode / rushPattern — the session's Rush Mode, to keep clear of surges
//   demo        — the owner's demo hook: round 1, BURST.demoAtSec in
export function planSurpriseRush({ seed, discipline, roundSecs, cfg, enabled = true, rushMode = false, rushPattern = 'endRound', demo = false, demoLine = null } = {}) {
  if (!enabled || !coachOnSession(cfg)) return null;
  const pool = burstPool(discipline);
  if (!pool || !pool.length || !Array.isArray(roundSecs) || !roundSecs.length) return null;
  const rng = mulberry32((Number(seed) >>> 0) || 1);
  const clearOfRush = (i, R, t) => {
    if (!rushMode) return true;
    for (let s = t; s <= t + SPAN; s++) if (isRushAt(rushPattern || 'endRound', s, R - s, R, i)) return false;
    return true;
  };
  const options = [];
  roundSecs.forEach((R, i) => {
    const w = burstWindow(R);
    if (!w) return;
    const starts = [];
    for (let t = w.from; t <= w.to; t++) if (clearOfRush(i, R, t)) starts.push(t);
    if (starts.length) options.push({ i, w, starts });
  });
  if (!options.length) return null;
  const drawn = pool[Math.floor(rng() * pool.length)];
  // The demo may name its line; only a line of this pool (strikes of this discipline).
  const line = demo && demoLine && pool.includes(demoLine) ? demoLine : drawn;
  if (demo) {
    const first = options.find((o) => o.i === 0);
    if (first) {
      const at = first.starts.find((t) => t >= BURST.demoAtSec) ?? first.starts[first.starts.length - 1];
      return { roundIdx: 0, atSec: at, latestSec: Math.min(first.w.to, at + BURST.slackSec), line };
    }
  }
  const pick = options[Math.floor(rng() * options.length)];
  // Draw early enough in the window that a wait for the mic still fits.
  const drawable = pick.starts.filter((t) => t <= pick.w.to - BURST.slackSec);
  const from = drawable.length ? drawable : pick.starts;
  const atSec = from[Math.floor(rng() * from.length)];
  return { roundIdx: pick.i, atSec, latestSec: pick.w.to, line };
}

// What to do this second: 'fire' (say plan.line now), 'wait' (due, but the mic
// is taken or a surge runs: ask again), or 'no'.
//   state: { roundIdx, elapsedSec, inRound, fired, busy, rushActive, enabled }
export function burstDecision(plan, state = {}) {
  if (!plan || state.fired || state.enabled === false || !state.inRound) return 'no';
  if (state.roundIdx !== plan.roundIdx) return 'no';
  const e = Number(state.elapsedSec);
  if (!(e >= plan.atSec) || e > plan.latestSec) return 'no';
  if (state.busy || state.rushActive) return 'wait';
  return 'fire';
}

// The burst's hold, from the second it fires: the call and the flurry. While it
// runs no other line is said, and the round shows the Rush Mode look (the same
// RushOverlay card, embers, ring and labels as a real surge), driven by its own
// flag: Rush Mode's state, its strike window and its XP verdict are never touched.
export function burstHold(roundIdx, elapsedSec) {
  return { roundIdx, until: Number(elapsedSec) + BURST.lineSec + BURST.flurrySec, source: 'surprise' };
}
export function inBurstHold(hold, roundIdx, elapsedSec) {
  return !!hold && hold.roundIdx === roundIdx && Number(elapsedSec) < hold.until;
}
