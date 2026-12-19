// The app's half of the Pad Work result contract (public/pad-work, embedded by PracticePadWork.jsx).
// The embedded page sends COUNTS ONLY when a round ends ({ type: 'padwork_result', v: 1, ... } by postMessage to
// its own origin). The app never takes XP from the page: it checks where the message came from and what it
// holds, then works the award out itself from the active seconds. No camera picture ever leaves the page.
// Source of truth for the page side: game-prototype/padwork-avatar/tools/result_event.py on the prototype branch.

export const MAX_ROUND_SEC = 60;            // the page's round length; raise it if the page ever runs longer rounds
export const MAX_AGE_MS = 10 * 60 * 1000;   // a result older than this, or from the future, is refused
export const DAILY_CAP = 3;                 // Pad Work rounds that earn XP in a day; later rounds still count as practice
export const MIN_SECONDS = 30;              // a round stopped before this earns no XP
const MODES = new Set(['pad_work', 'defense', 'boxing_combo', 'kick_checks']);
const DIFFS = new Set(['easy', 'normal', 'hard']);
const int = (n) => Number.isInteger(n) && n >= 0;

// Checks origin, source and shape. Answers { ok, reasons, result }: result is a clean copy with the accuracy worked out here.
export function validateResult(event, { expectedOrigin, expectedSource, seenIds = new Set(), now = Date.now() } = {}) {
  const reasons = [];
  if (!event || event.origin !== expectedOrigin) reasons.push('origin');
  if (expectedSource && event?.source !== expectedSource) reasons.push('source');
  const d = event?.data;
  if (!d || typeof d !== 'object' || d.type !== 'padwork_result' || d.v !== 1) reasons.push('shape');
  if (reasons.length) return { ok: false, reasons };
  if (typeof d.id !== 'string' || d.id.length < 8 || d.id.length > 80) reasons.push('id');
  else if (seenIds.has(d.id)) reasons.push('duplicate');
  if (!MODES.has(d.mode)) reasons.push('mode');
  if (!DIFFS.has(d.difficulty)) reasons.push('difficulty');
  if (d.input !== 'camera' && d.input !== 'touch') reasons.push('input');
  for (const k of ['activeSeconds', 'strikesCalled', 'strikesLanded', 'roundsCompleted', 'roundsPlanned']) if (!int(d[k])) reasons.push(k);
  if (!reasons.length) {
    if (d.strikesLanded > d.strikesCalled) reasons.push('landed>called');
    if (d.roundsCompleted > d.roundsPlanned) reasons.push('rounds');
    if (d.activeSeconds > MAX_ROUND_SEC * Math.max(1, d.roundsPlanned)) reasons.push('activeSeconds');
    if (d.strikesCalled > d.activeSeconds * 3 + 3) reasons.push('implausible-rate'); // no pace calls more than 3 cues a second
    const end = Date.parse(d.endedAt);
    if (!Number.isFinite(end) || end > now + 5000 || now - end > MAX_AGE_MS) reasons.push('timestamp');
  }
  if (reasons.length) return { ok: false, reasons };
  const accuracy = d.strikesCalled ? +(d.strikesLanded / d.strikesCalled).toFixed(3) : 0;
  return {
    ok: true, reasons: [],
    result: {
      id: d.id, mode: d.mode, difficulty: d.difficulty, input: d.input, activeSeconds: d.activeSeconds, endedEarly: !!d.endedEarly,
      roundsCompleted: d.roundsCompleted, strikesCalled: d.strikesCalled, strikesLanded: d.strikesLanded, accuracy, endedAt: d.endedAt,
    },
  };
}

// What a round earns: a drill's own XP (xpFor(tier), data/practiceRound.js) for a full minute, in proportion for a
// shorter one, nothing under MIN_SECONDS, and nothing past DAILY_CAP rounds in a day. Touch and camera earn the
// same, and so does every pace: neither proves more effort.
export function computeAward(result, { tier = 0, xpFor, awardsToday = 0, dailyCap = DAILY_CAP, minSeconds = MIN_SECONDS } = {}) {
  const capped = awardsToday >= dailyCap;
  const tooShort = result.activeSeconds < minSeconds;
  const base = xpFor ? xpFor(tier) : 30 + 20 * tier;
  const xp = capped || tooShort ? 0 : Math.round(base * Math.min(1, result.activeSeconds / MAX_ROUND_SEC));
  return { xp, capped, tooShort };
}

// The day's count of rounds that earned XP, kept on the phone.
export const AWARDS_KEY = 'tm_padwork_awards';
const dayOf = (now) => new Date(now).toISOString().slice(0, 10);
export function awardsToday(now = Date.now()) {
  try { const v = JSON.parse(localStorage.getItem(AWARDS_KEY) || 'null'); return v && v.day === dayOf(now) ? v.n | 0 : 0; } catch { return 0; }
}
export function noteAward(now = Date.now()) {
  try { localStorage.setItem(AWARDS_KEY, JSON.stringify({ day: dayOf(now), n: awardsToday(now) + 1 })); } catch { /* storage */ }
}

// The page for a discipline: kick checks for the disciplines that kick, pad work for the rest.
export const PAD_WORK_BASE = '/pad-work';
// The trainer follows the profile: a profile that says female gets the female trainer, everyone else the male one.
export const padWorkTrainer = (sex) => (String(sex || 'male').toLowerCase() === 'female' ? 'female' : 'male');
export function padWorkSrc(discipline, sex) {
  const page = discipline === 'Kickboxing' || discipline === 'Muay Thai' ? `${PAD_WORK_BASE}/kickboxing/index.html` : `${PAD_WORK_BASE}/index.html`;
  return padWorkTrainer(sex) === 'female' ? `${page}?trainer=female` : page;
}
