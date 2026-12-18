// App-side half of the Pad Work result contract. Pure ES module, no dependencies, safe to drop into the app (components/training-mode/data/).
// The page sends COUNTS ONLY. The app never trusts the page for XP: it validates, then recomputes from activeSeconds / difficulty / outcome.
// NOT wired into the app (the live app is out of scope for this prototype); see README.md for the 3-step hookup.

export const MAX_ROUND_SEC = 60;            // the prototype's round length (RULE.round); raise it if the app plans longer rounds
export const MAX_AGE_MS = 10 * 60 * 1000;   // reject results older than this or from the future
const MODES = new Set(['pad_work', 'defense', 'boxing_combo', 'kick_checks']);
const DIFFS = new Set(['easy', 'normal', 'hard']);
const int = (n) => Number.isInteger(n) && n >= 0;

/** Check origin + source + shape. Returns { ok, reasons[], result } where result is a clean copy with recomputed accuracy. */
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
    if (d.strikesCalled > d.activeSeconds * 3 + 3) reasons.push('implausible-rate'); // no pace in the prototype calls >3 cues a second
    const end = Date.parse(d.endedAt);
    if (!Number.isFinite(end) || end > now + 5000 || now - end > MAX_AGE_MS) reasons.push('timestamp');
  }
  if (reasons.length) return { ok: false, reasons };
  const accuracy = d.strikesCalled ? +(d.strikesLanded / d.strikesCalled).toFixed(3) : 0; // never trust the sent accuracy
  return { ok: true, reasons: [], result: { id: d.id, mode: d.mode, difficulty: d.difficulty, input: d.input, activeSeconds: d.activeSeconds, endedEarly: !!d.endedEarly,
    roundsCompleted: d.roundsCompleted, strikesCalled: d.strikesCalled, strikesLanded: d.strikesLanded, accuracy, endedAt: d.endedAt } };
}

/**
 * What the athlete earns. PROPOSAL, not app policy: pass the app's own xpFor(tier) (data/practiceRound.js) and tune the knobs.
 * Pad Work adds practice minutes always; XP only for a round that really ran (>= minSeconds) and only up to dailyCap awards.
 * Difficulty and camera do not change XP here (easy/hard is a skill choice, not an effort proof); change `bonus` if you want that.
 */
export function computeAward(result, { tier = 0, xpFor, awardsToday = 0, dailyCap = 3, minSeconds = 30, bonus = () => 1 } = {}) {
  const minutes = Math.floor(result.activeSeconds / 60 * 10) / 10;   // fractional practice minutes, 0.1 resolution
  const earned = awardsToday < dailyCap && result.activeSeconds >= minSeconds;
  const base = xpFor ? xpFor(tier) : 30 + 20 * tier;
  const xp = earned ? Math.round(base * Math.min(1, result.activeSeconds / MAX_ROUND_SEC) * bonus(result)) : 0;
  return { practiceMinutes: minutes, xp, capped: awardsToday >= dailyCap, tooShort: result.activeSeconds < minSeconds };
}

/** Browser glue: listen to the iframe, validate, recompute, hand the clean award to onAward. Returns an unsubscribe function. */
export function listenForPadworkResults({ iframe, expectedOrigin = location.origin, getTier, xpFor, getAwardsToday, onAward, onReject }) {
  const seenIds = new Set();
  const handler = (event) => {
    const v = validateResult(event, { expectedOrigin, expectedSource: iframe.contentWindow, seenIds });
    if (!v.ok) { onReject?.(v.reasons); return; }
    seenIds.add(v.result.id);
    onAward(v.result, computeAward(v.result, { tier: getTier?.() ?? 0, xpFor, awardsToday: getAwardsToday?.() ?? 0 }));
  };
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}
