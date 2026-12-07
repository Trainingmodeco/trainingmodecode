// Ghost challenges (Simplify revamp, GhostChallenge.dc.html) — every so often
// one of your own past sessions comes back as a ghost and dares you to beat
// it. Built on the ghosts the app already records: a verified Fight Focus run
// (data/ghostBattles) or a measured run (data/runGhosts). Quick Mission and
// Build Workout record nothing a ghost could race, so Fit-side challenges are
// runs for now.
//
// One challenge is live at a time, and declining never removes it: it stays
// until beaten. The pressure is the bonus tapering — full for four days, half
// for three more, then pride only — never a block. At most one nudge a day.
//
// A friend's ghost arrives by link (?h=<code>) and becomes the live challenge,
// named, because they sent it. A stranger's ghost comes from the server's
// anonymous pool (data/ghostCloud) and is named the design's way:
// "A Warrior, LV 22". Fight challenges alternate between your own ghosts and
// strangers' when both are ready.
//
// Stakes (retention switch `ghostStakes`, owner 2026-12-05; off = all of the
// above exactly, numbers included). The numbers live in STAKES below:
//   - WIN: the bonus above PLUS a participation award.
//   - LOSE, or quit once the race has started: the participation award,
//     tapering like the bonus (40 for days 0-3, 20 for days 4-6, then 0).
//   - DECLINE: lose 10 XP, once per challenge, never below the XP floor of
//     the athlete's level (levels never drop) and never below 0. The ghost
//     still stays until beaten.
// The participation award is paid once per challenge (a loss, then a win,
// pays it once). A race is "started" only after real effort: a minute of
// fighting after the countdown, or round 1 done (FightFocusTimer), or a
// minute on the run clock (CardioMode). The VS screen, the START tap, the
// warm-up and the countdown are not a start. A started race nobody finished
// (the app closed) counts as a loss on the next open, once it is too old to
// resume (settleAbandoned), paid at the taper of the day it was raced.

import { getMyBestGhost, exportGhostCode, importGhostCode, importGhostObject } from './ghostBattles';
import { fetchHaunt, fetchStrangerGhost, cleanHauntCode, HAUNT_CODE_RE } from './ghostCloud';
import { bestRunGhosts } from './runGhosts';
import { addComboBonus, addBonusXp, loadStats, levelFloorXp } from './userStats';
import { trackEvent } from './analytics';
import { retentionOn } from './retentionFlags';

const KEY = 'tm_ghost_challenge_v1';
const DAY = 24 * 60 * 60 * 1000;
// Fight 3–4 a month and runs about twice (the design's Fit 1–3), spread out.
const EVERY = { fight: 8 * DAY, cardio: 14 * DAY };
// A ghost has to be at least this old to come back — last night's session
// "returning" this morning is not a challenge, it's a repeat.
const MIN_AGE = 2 * DAY;
// The Ghost Hunter trophy (data/fightTrophies) is the first mark; the count
// keeps going past it for the veteran marks.
export const GHOST_HUNTER_TROPHY = 5;
export const GHOST_HUNTER_TIERS = [GHOST_HUNTER_TROPHY, 10, 25, 50];
const DISCIPLINES = ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'];

// The stakes, in one place (owner 2026-12-05: decline costs "a small amount",
// taking the fight pays "a lot more, even if they fail").
export const STAKES = {
  participation: 40, // accept, then lose or quit after the start (full window)
  declineCost: 10,   // once per challenge, floor-guarded
  // A started race left this long with no result counts as a loss. The same
  // ages after which the app stops offering to resume it (App.jsx paused
  // sessions, data/liveRun).
  abandonAfter: { fight: 90 * 60 * 1000, cardio: 12 * 60 * 60 * 1000 },
  // Seconds of real racing before a race counts as started.
  startAfterSec: 60,
};
export const stakesOn = () => retentionOn('ghostStakes');

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') return { active: null, lastOffered: {}, beaten: 0, toast: null, ...s };
  } catch { /* fresh */ }
  return { active: null, lastOffered: {}, beaten: 0, toast: null };
}
// Screens already on show (Home, under the reveal) re-read on this event.
export const GHOST_CHANGE_EVENT = 'tm-ghost-change';
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ }
  try { window.dispatchEvent(new Event(GHOST_CHANGE_EVENT)); } catch { /* no window */ }
}

export const dayOf = (ch, now = Date.now()) => Math.max(0, Math.floor((now - ch.offeredAt) / DAY));

// 50 for days 0–3, 25 for days 4–6, then pride only.
export function bonusFor(ch, now = Date.now()) {
  const d = dayOf(ch, now);
  return d <= 3 ? 50 : d <= 6 ? 25 : 0;
}

// The participation award, tapering exactly like the bonus: full for days
// 0-3, half for 4-6, then none.
export function participationFor(ch, now = Date.now()) {
  const d = dayOf(ch, now);
  return d <= 3 ? STAKES.participation : d <= 6 ? Math.round(STAKES.participation / 2) : 0;
}

// What declining costs THIS athlete right now: nothing once charged for this
// challenge or once they raced it; never more than the XP above their level's
// floor (a decline never drops a level) and never below 0.
export function declineCostFor(ch, xp = loadStats().xp || 0) {
  if (!ch || !stakesOn() || ch.declineCharged || ch.startedAt) return 0;
  const have = Math.max(0, Math.floor(Number(xp) || 0));
  return Math.max(0, Math.min(STAKES.declineCost, have - levelFloorXp(have)));
}

// The three numbers the modal shows: a win, a loss, a decline.
export function stakesFor(ch, now = Date.now(), xp) {
  const part = ch?.participationPaid ? 0 : participationFor(ch, now);
  return { win: bonusFor(ch, now) + part, lose: part, decline: declineCostFor(ch, xp) };
}

// The reveal's kicker line.
export function bonusLine(ch, now = Date.now()) {
  const d = dayOf(ch, now);
  if (d <= 3) return 4 - d === 1 ? 'FULL BONUS · LAST DAY' : `FULL BONUS ${4 - d} MORE DAYS`;
  if (d <= 6) return 7 - d === 1 ? 'HALF BONUS · LAST DAY' : `HALF BONUS ${7 - d} MORE DAYS`;
  return 'FOR PRIDE ONLY';
}

export function ghostHunter() {
  const beaten = load().beaten || 0;
  const next = GHOST_HUNTER_TIERS.find(t => t > beaten) || beaten;
  return { beaten, next };
}

export function getActiveChallenge() {
  return load().active;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// Called on app open. Returns a NEW challenge to reveal, or null. A live
// challenge is never replaced by a scheduled one.
export function maybeOfferChallenge(discipline = 'Boxing', now = Date.now()) {
  const s = load();
  if (s.active) return null;
  const waited = (k) => now - (s.lastOffered[k] || 0);
  const options = [];

  // The current discipline's ghost first; any other discipline's otherwise,
  // so switching tabs never hides the ghosts you already made.
  const discs = [discipline, ...DISCIPLINES.filter(d => d !== discipline)];
  const fight = discs.map(d => ({ d, g: getMyBestGhost('fight_focus', d) }))
    .find(x => x.g && now - (x.g.createdAt || now) >= MIN_AGE);
  // A stranger's ghost, fetched ahead of time (prefetchStranger) because this
  // runs synchronously on app open. Used when you have no ghost of your own
  // ready, or in turn with yours.
  const stranger = s.stranger && now - s.stranger.fetchedAt < 3 * DAY ? s.stranger : null;
  if (waited('fight') >= EVERY.fight && (fight || stranger)) {
    const useStranger = stranger && (!fight || s.lastFightFrom === 'self');
    options.push(useStranger
      ? { kind: 'fight', from: 'stranger', ghost: stranger.ghost, level: stranger.level, disc: stranger.disc, wait: waited('fight') }
      : { kind: 'fight', ghost: fight.g, disc: fight.d, wait: waited('fight') });
  }
  const run = bestRunGhosts().filter(g => now - (g.createdAt || now) >= MIN_AGE).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (run && waited('cardio') >= EVERY.cardio) {
    options.push({ kind: 'cardio', run: { unit: run.unit, goal: run.goal, surface: run.surface, totalSec: run.totalSec, createdAt: run.createdAt, ghostId: run.ghostId }, wait: waited('cardio') });
  }
  if (!options.length) return null;
  // Whichever kind has waited longer goes first.
  const pick = options.sort((a, b) => b.wait - a.wait)[0];
  const { wait: _wait, ...rest } = pick;
  const ch = { id: newId(), from: 'self', offeredAt: now, ...rest };
  s.active = ch;
  s.lastOffered = { ...s.lastOffered, [ch.kind]: now };
  if (ch.kind === 'fight') s.lastFightFrom = ch.from;
  if (ch.from === 'stranger') s.stranger = null;
  save(s);
  trackEvent('ghost_challenge_offered', stakesOn() ? { kind: ch.kind, from: ch.from, ...stakesFor(ch, now) } : { kind: ch.kind });
  return ch;
}

// A haunt opened before the app was ready (first run, splash) is revealed on
// the next open, once.
export function unseenHaunt() {
  const ch = load().active;
  return ch && ch.from === 'friend' && ch.seen === false ? ch : null;
}
export function markChallengeSeen() {
  const s = load();
  if (s.active) { s.active = { ...s.active, seen: true }; save(s); }
}

// NOT NOW. The ghost stays; Home says so once. With stakes on, the first
// decline of a challenge costs declineCostFor(); later ones are free.
// Returns the XP taken (0 when none).
export function declineChallenge(now = Date.now()) {
  const s = load();
  if (!s.active) return 0;
  if (!stakesOn()) {
    s.active = { ...s.active, declinedAt: Date.now() };
    s.toast = 'declined';
    save(s);
    trackEvent('ghost_challenge_declined', { kind: s.active.kind });
    return 0;
  }
  const first = !s.active.declineCharged && !s.active.startedAt;
  const cost = first ? declineCostFor(s.active) : 0;
  const taken = cost ? -addBonusXp(-cost) : 0;
  s.active = { ...s.active, declinedAt: now, ...(first ? { declineCharged: true, declineCost: taken } : {}) };
  s.toast = 'declined';
  save(s);
  trackEvent('ghost_challenge_declined', { kind: s.active.kind, from: s.active.from, xp: -taken, first });
  return taken;
}

// FIGHT THE GHOST. Recorded once; the race itself starts later
// (markRaceStarted).
export function acceptChallenge(now = Date.now()) {
  if (!stakesOn()) return;
  const s = load();
  if (!s.active) return;
  const ch = s.active;
  s.active = { ...ch, acceptedAt: ch.acceptedAt || now };
  save(s);
  trackEvent('ghost_challenge_accepted', { kind: ch.kind, from: ch.from, ...stakesFor(ch, now) });
}

const sameRace = (ch, kind, match) => (kind === 'fight'
  ? !!(match?.ghostId && match.ghostId === ch.ghost?.ghostId)
  : !!(match && ch.run && match.unit === ch.run.unit && Number(match.goal) === Number(ch.run.goal) && (match.surface || 'gps') === (ch.run.surface || 'gps')));

// The race against THE challenge ghost has begun: STAKES.startAfterSec of
// real racing (see the header). Returns true when it was the challenge. A
// second call for a race already open (a resumed session) keeps its start.
export function markRaceStarted(kind, match, now = Date.now()) {
  if (!stakesOn()) return false;
  const s = load();
  const ch = s.active;
  if (!ch || ch.kind !== kind || !sameRace(ch, kind, match)) return false;
  if (ch.raceOpen && ch.startedAt) return true;
  s.active = { ...ch, startedAt: now, raceOpen: true };
  save(s);
  return true;
}

// Has real racing begun? A fight: a minute into round 1 after the countdown,
// or round 1 over (a rest, or a later round). A run: a minute on the run
// clock while it is running. FightFocusTimer and CardioMode call
// markRaceStarted the first time these turn true.
export function fightRaceBegun({ roundIdx = 0, phase, countdown, roundSec = 0, remaining = 0 } = {}) {
  return roundIdx > 0 || phase === 'rest'
    || (phase === 'round' && countdown === null && roundSec - remaining >= STAKES.startAfterSec);
}
export function runRaceBegun(st) {
  return !!st?.running && (Number(st.elapsedSec) || 0) >= STAKES.startAfterSec;
}

// Pay the participation award once per challenge, at the taper of `at` (the
// day the race was raced). Mutates ch.
function payParticipation(ch, at) {
  if (ch.participationPaid) return 0;
  const amount = participationFor(ch, at);
  ch.participationPaid = true;
  ch.participation = amount;
  return amount ? addBonusXp(amount) : 0;
}

// A started race that was never finished (the app was closed, the paused
// session was dropped) counts as a loss once it is too old to resume. Run on
// app open. Returns the XP paid, or 0.
export function settleAbandoned(now = Date.now()) {
  if (!stakesOn()) return 0;
  const s = load();
  const ch = s.active;
  if (!ch || !ch.raceOpen || !ch.startedAt) return 0;
  if (now - ch.startedAt < (STAKES.abandonAfter[ch.kind] || STAKES.abandonAfter.fight)) return 0;
  const next = { ...ch, raceOpen: false };
  // The taper of the day it was raced, not of the day the app reopened.
  const xp = payParticipation(next, ch.startedAt);
  s.active = next;
  // Home says what was paid, once (consumeGhostNudge).
  if (xp) { s.toast = 'raced'; s.toastXp = xp; }
  save(s);
  trackEvent('ghost_challenge_lost', { kind: ch.kind, from: ch.from, xp, abandoned: true });
  return xp;
}

// Home's toast slot. The decline line once, then at most one nudge a day:
// the last full-bonus day and the last half-bonus day.
export function consumeGhostNudge(now = Date.now()) {
  const s = load();
  if (s.toast === 'raced') {
    const xp = s.toastXp || 0;
    s.toast = null;
    s.toastXp = null;
    save(s);
    if (xp) return { text: `+${xp} XP · FOR RACING THE GHOST`, auto: true };
  }
  if (s.toast === 'declined') {
    s.toast = null;
    save(s);
    const cost = s.active?.declineCost && s.active.declinedAt && now - s.active.declinedAt < DAY ? s.active.declineCost : 0;
    return { text: cost ? `−${cost} XP · IT’LL WAIT.` : 'IT’LL WAIT. IT ALWAYS DOES.', auto: true };
  }
  const ch = s.active;
  if (!ch || !ch.declinedAt) return null;
  const d = dayOf(ch, now);
  const text = d === 3 ? 'STILL HAUNTED · BONUS XP DROPS TOMORROW' : d === 6 ? 'STILL HAUNTED · LAST DAY FOR BONUS XP' : null;
  if (!text || ch.nudgedDay === d) return null;
  s.active = { ...ch, nudgedDay: d };
  save(s);
  return { text, auto: false };
}

// A finished race. Only a win against THE challenge ghost settles it; a loss
// leaves it waiting. Returns { bonus, hunter } on a settle, else null.
// With stakes on: a win returns { bonus, participation, xp, hunter, stakes };
// a loss (or a quit) of a started race returns { lost, participation, xp,
// stakes }, paying the participation award once per challenge. opts.at is
// when the result was recorded: a result older than the race's start is not
// this race's (a fight quit before the bell leaves an older battle behind).
export function settleChallenge(kind, match, outcome, opts = {}, now = Date.now()) {
  const s = load();
  const ch = s.active;
  if (!stakesOn()) {
    if (!ch || ch.kind !== kind || outcome !== 'victory') return null;
    if (!sameRace(ch, kind, match)) return null;
    const bonus = bonusFor(ch);
    if (bonus) addComboBonus(bonus);
    s.active = null;
    s.beaten = (s.beaten || 0) + 1;
    save(s);
    trackEvent('ghost_challenge_beaten', { kind, bonus, from: ch.from });
    return { bonus, hunter: ghostHunter() };
  }
  if (!ch || ch.kind !== kind || !sameRace(ch, kind, match)) return null;
  const stale = opts.at && ch.startedAt && opts.at < ch.startedAt;
  const won = outcome === 'victory' && !stale;
  if (won) {
    const next = { ...ch };
    const participation = payParticipation(next, now);
    const bonus = bonusFor(ch, now);
    if (bonus) addComboBonus(bonus);
    s.active = null;
    s.beaten = (s.beaten || 0) + 1;
    save(s);
    trackEvent('ghost_challenge_won', { kind, from: ch.from, bonus, participation, xp: bonus + participation });
    return { bonus, participation, xp: bonus + participation, hunter: ghostHunter(), stakes: true };
  }
  // A loss counts only for a race that started (and has not already been
  // counted): reopening an old result never pays twice.
  if (!ch.raceOpen) return null;
  const next = { ...ch, raceOpen: false };
  const participation = payParticipation(next, now);
  s.active = next;
  save(s);
  trackEvent('ghost_challenge_lost', { kind, from: ch.from, xp: participation, quit: outcome !== 'defeat' && outcome !== 'tie' });
  return { lost: true, participation, xp: participation, stakes: true };
}

// ── Haunts: a friend's ghost by link ────────────────────────────────────────
export function hauntURL(ghost) {
  const code = exportGhostCode(ghost);
  if (!code || typeof window === 'undefined') return null;
  return `${window.location.origin}/?h=${encodeURIComponent(code)}`;
}

// Keep one stranger's ghost on hand for the next app open. Best-effort; a
// fresh one is fetched at most every 2 days.
export async function prefetchStranger(discipline = 'Boxing', now = Date.now()) {
  const s = load();
  if (s.stranger && now - s.stranger.fetchedAt < 2 * DAY) return;
  const got = await fetchStrangerGhost(discipline);
  if (!got) return;
  const fresh = load();
  fresh.stranger = { ...got, disc: discipline, fetchedAt: now };
  save(fresh);
}

// Reads ?h= — a 6-character code or a full TMG1 ghost — imports the ghost,
// clears the URL. Resolves to the ghost or null.
// The URL can come back (the dev router restores it), so a haunt already
// taken is never taken again — a reload must not reset its clock, or bring a
// beaten ghost back.
export async function hauntFromLocation() {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('h');
    if (!code) return null;
    params.delete('h');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + (window.location.hash || ''));
    const short = cleanHauntCode(code);
    const ghost = HAUNT_CODE_RE.test(short) ? importGhostObject(await fetchHaunt(short)) : importGhostCode(code);
    return ghost && !(load().hauntsTaken || []).includes(ghost.ghostId) ? ghost : null;
  } catch { return null; }
}

// An opened haunt becomes the live challenge, named after its sender.
export function takeHaunt(ghost, now = Date.now()) {
  const s = load();
  s.hauntsTaken = [...(s.hauntsTaken || []), ghost.ghostId].slice(-50);
  const disc = ghost?.source?.disciplineOrCampaign || 'Boxing';
  s.active = { id: newId(), kind: 'fight', from: 'friend', ghost, disc, offeredAt: now, seen: false };
  save(s);
  trackEvent('ghost_haunt_opened', {});
  if (stakesOn()) trackEvent('ghost_challenge_offered', { kind: 'fight', from: 'friend', ...stakesFor(s.active, now) });
  return s.active;
}
