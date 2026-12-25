// The app's half of the Night Shift result contract (public/pad-work/night, embedded by FitNightShift.jsx).
// Night Shift is Fit Mode's camera rep game from the Motion Arcade: squats, lunges and push-ups counted on the phone.
// The page sends COUNTS ONLY when a camera round ends ({ type: 'nightshift_result', v: 1, ... } by postMessage to its
// own origin). The app never takes XP or points from the page: it checks where the message came from and what it
// holds, then works the award out itself. No camera picture ever leaves the page.
// Page side: scripts/motion-arcade/night-host.mjs (packaged as night/host.mjs by scripts/package-motion-arcade.mjs).
import { XP_PER_FIT_EXERCISE } from './userStats';

export const NIGHT_BASE = '/pad-work/night';
// game -> the most reps a round can hold (0: no limit of its own; the checks below still bound it).
export const NIGHT_GAMES = { tempo: 6, practice: 0, rush: 0, survival: 12, circuit: 9, boss: 8 };
export const NIGHT_MOVES = new Set(['SQUAT', 'LUNGE', 'PUSHUP']);
export const NIGHT_LEVELS = new Set(['foundation', 'intermediate', 'advanced']);
export const NIGHT_MAX_SECONDS = 20 * 60;       // no round runs longer; a longer claim is refused
export const NIGHT_MAX_AGE_MS = 10 * 60 * 1000; // a result older than this, or from the future, is refused
export const NIGHT_MAX_FREE_REPS = 200;         // Practice has no rep limit of its own
export const NIGHT_MIN_REPS = 5;                // a round with fewer counted reps earns no XP
export const NIGHT_DAILY_CAP = 3;               // Night Shift rounds that earn XP in a day; later rounds are still logged
const int = (n) => Number.isInteger(n) && n >= 0;

// Checks origin, source and shape. Answers { ok, reasons, result }: result is a clean copy of the counts.
export function validateNightResult(event, { expectedOrigin, expectedSource, seenIds = new Set(), now = Date.now() } = {}) {
  const reasons = [];
  if (!event || event.origin !== expectedOrigin) reasons.push('origin');
  if (expectedSource && event?.source !== expectedSource) reasons.push('source');
  const d = event?.data;
  if (!d || typeof d !== 'object' || d.type !== 'nightshift_result' || d.v !== 1) reasons.push('shape');
  if (reasons.length) return { ok: false, reasons };
  if (typeof d.id !== 'string' || d.id.length < 8 || d.id.length > 80) reasons.push('id');
  else if (seenIds.has(d.id)) reasons.push('duplicate');
  if (!Object.hasOwn(NIGHT_GAMES, d.game)) reasons.push('game');
  if (!NIGHT_MOVES.has(d.move)) reasons.push('move');
  if (!NIGHT_LEVELS.has(d.level)) reasons.push('level');
  if (d.input !== 'camera') reasons.push('input'); // a preview is never a result
  for (const k of ['reps', 'onTempo', 'activeSeconds', 'excluded']) if (!int(d[k])) reasons.push(k);
  if (!reasons.length) {
    const limit = NIGHT_GAMES[d.game];
    if (d.onTempo > d.reps) reasons.push('onTempo>reps');
    if (limit ? d.reps > limit : d.reps > NIGHT_MAX_FREE_REPS) reasons.push('reps>limit');
    if (d.activeSeconds > NIGHT_MAX_SECONDS) reasons.push('activeSeconds');
    if (d.reps > d.activeSeconds + 2) reasons.push('implausible-rate'); // nobody does more than a counted rep a second
    const end = Date.parse(d.endedAt);
    if (!Number.isFinite(end) || end > now + 5000 || now - end > NIGHT_MAX_AGE_MS) reasons.push('timestamp');
  }
  if (reasons.length) return { ok: false, reasons };
  return {
    ok: true, reasons: [],
    result: {
      id: d.id, game: d.game, move: d.move, level: d.level, reps: d.reps, onTempo: d.onTempo, excluded: d.excluded,
      activeSeconds: d.activeSeconds, endedEarly: !!d.endedEarly, failed: !!d.failed, endedAt: d.endedAt,
    },
  };
}

// What a round earns: one Fit Mode exercise's XP (XP_PER_FIT_EXERCISE) for a round with at least NIGHT_MIN_REPS
// counted reps, nothing under that, and nothing past NIGHT_DAILY_CAP rounds in a day. The game's own points, rank and
// tempo hits never change the XP: they are the camera's estimate of timing, not proof of more work.
export function computeNightAward(result, { awardsToday = 0, dailyCap = NIGHT_DAILY_CAP, minReps = NIGHT_MIN_REPS, xp = XP_PER_FIT_EXERCISE } = {}) {
  const capped = awardsToday >= dailyCap;
  const tooShort = result.reps < minReps;
  return { xp: capped || tooShort ? 0 : xp, capped, tooShort };
}

// The day's count of rounds that earned XP, kept on the phone.
export const NIGHT_AWARDS_KEY = 'tm_nightshift_awards';
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export function nightAwardsToday(now = Date.now()) {
  try { const v = JSON.parse(localStorage.getItem(NIGHT_AWARDS_KEY) || 'null'); return v && v.day === dayOf(now) ? v.n | 0 : 0; } catch { return 0; }
}
export function noteNightAward(now = Date.now()) {
  try { localStorage.setItem(NIGHT_AWARDS_KEY, JSON.stringify({ day: dayOf(now), n: nightAwardsToday(now) + 1 })); } catch { /* storage */ }
}

// The coach follows the profile: a profile that says female gets the female coach, everyone else the male one.
export const nightCoach = (sex) => (String(sex || 'male').toLowerCase() === 'female' ? 'f' : 'm');
export const NIGHT_BOTTOM = 16;
// `level` is data/gameLevel's answer for the Fit side: the tempo level, and the athlete level that opens the next one.
export const nightSrc = (sex, level) => `${NIGHT_BASE}/index.html?embed=app&coach=${nightCoach(sex)}&bottom=${NIGHT_BOTTOM}`
  + (level ? `&level=${level.index}${level.nextAt ? `&next=${level.nextAt}` : ''}` : '');
