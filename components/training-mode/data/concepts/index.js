// Concept drops — themed programs released on a two-month cadence, each with
// a Fit program, a Fight program and an Arcade gauntlet.
//
//   • The CURRENT drop is free for everyone during its window (start → end).
//   • It is FEATURED (Home's NEW CAMPAIGN banner, the Fit and Fight hubs' drop
//     cards, the app-open pop-up) from its start until `featuredEnd` (or `end`
//     when it has none). A drop still inside its window after that is a FREE
//     CATCH-UP: free and playable (the Arcade carousel and the vault list show
//     it), just no longer pushed.
//   • When the window ends it moves to the Concept Vault. Vault drops are Pro,
//     except that anyone who STARTED a drop during its window keeps it until
//     they finish.
//   • The limited reward (title + XP) can only be claimed inside the window.
//   • The owner can preview an unreleased drop: unlocking the private Strike
//     Lab sets OWNER_PREVIEW_KEY on that phone.
//
// This module is pure data + rules. Screens call it; it never renders.
import { FIT_MODE_EXERCISES } from '../../fit-mode/fitModeExerciseData';
import { isPro } from '../entitlements';
import { trackEvent } from '../analytics';
import { syncOwnerCookie } from '../ownerCookie';
import { loadRuns, runMeters } from '../runLog';
import { ULTRA_EGO, ULTRA_EGO_EXERCISES } from './ultraEgo';
import { SHOTO, SHOTO_EXERCISES } from './shoto';
import { NIGHT_VIGILANTE, NIGHT_VIGILANTE_EXERCISES } from './nightVigilante';
import { FLOW_STATE, FLOW_STATE_EXERCISES } from './flowState';
import { ONE_HUNDRED, ONE_HUNDRED_EXERCISES } from './oneHundred';
import { WARRIOR_QUEEN, WARRIOR_QUEEN_EXERCISES } from './warriorQueen';

const KEY = 'tm_concepts_v1';
export const OWNER_PREVIEW_KEY = 'tm_owner_preview';

// The release calendar. Dates are inclusive, local time.
// Keep it in date order: owner preview features the first upcoming drop.
// `end` closes the free window (access, the limited reward); `featuredEnd`, when
// set, stops the featuring earlier.
// Owner, 2026-11-30: SHOTO stops being featured after Nov 30 but stays free to
// Jan 25, 2027 — an 8-week catch-up with no new drop — and the rest of the
// calendar moves back by that much. Night Vigilante and Warrior Queen swapped
// so Night Vigilante still runs over Batman Day.
export const CONCEPT_SCHEDULE = [
  { concept: SHOTO, start: '2026-10-23', end: '2027-01-25', featuredEnd: '2026-11-30' }, // a week after the Street Fighter film (Oct 16)
  { concept: ULTRA_EGO, start: '2027-01-26', end: '2027-03-28' },
  { concept: FLOW_STATE, start: '2027-03-29', end: '2027-05-26' },
  { concept: ONE_HUNDRED, start: '2027-05-27', end: '2027-07-26' },
  // Over Batman Day (third Saturday of September: Sep 18, 2027).
  { concept: NIGHT_VIGILANTE, start: '2027-07-27', end: '2027-09-25' },
  { concept: WARRIOR_QUEEN, start: '2027-09-26', end: '2027-11-25' },
];

const EXTRA_EXERCISES = [...ULTRA_EGO_EXERCISES, ...SHOTO_EXERCISES, ...NIGHT_VIGILANTE_EXERCISES, ...FLOW_STATE_EXERCISES, ...ONE_HUNDRED_EXERCISES, ...WARRIOR_QUEEN_EXERCISES];

// ── time ────────────────────────────────────────────────────────────────────
const dayStart = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 0, 0, 0, 0).getTime(); };
const dayEnd = (iso) => dayStart(iso) + 24 * 3600 * 1000 - 1;
export function windowState(entry, now = Date.now()) {
  if (now < dayStart(entry.start)) return 'upcoming';
  if (now > dayEnd(entry.end)) return 'vault';
  return 'live';
}
export function daysLeft(entry, now = Date.now()) {
  return Math.max(0, Math.ceil((dayEnd(entry.end) - now) / (24 * 3600 * 1000)));
}
export function fmtEnd(entry) {
  const [y, m, d] = entry.end.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
}

// The owner's URL switch (2026-12-18): on a test host only, `?owner=1` turns the owner preview on
// and `?owner=0` turns it off, so the owner can see held-back features on a deploy-preview link
// (each site address keeps its own storage). Test hosts: Netlify deploy previews and branch deploys
// (`<name>--<site>.netlify.app`), localhost and 127.0.0.1. Never the live app: apptrainingmode.com
// and the site's own `<site>.netlify.app` (production) ignore it.
export function isTestHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || /^[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(h);
}
// true / false for a switch in this URL on a test host, null for none (or a live host).
export function ownerUrlSwitch(href) {
  try {
    const u = new URL(href);
    if (!isTestHost(u.hostname)) return null;
    const v = u.searchParams.get('owner');
    return v === '1' ? true : v === '0' ? false : null;
  } catch { return null; }
}
let ownerUrlRead = false;
function applyOwnerUrl() {
  if (ownerUrlRead) return;
  ownerUrlRead = true;
  try { const v = typeof window === 'undefined' ? null : ownerUrlSwitch(window.location.href); if (v !== null) setOwnerPreview(v); } catch { /* no window */ }
}

// The site lets /pad-work/ through only with the owner preview cookie (data/ownerCookie.js): mirror the flag into
// it once per load, and on every change.
let ownerCookieSynced = false;
function ownerPreview() {
  applyOwnerUrl();
  let on = false;
  try { on = localStorage.getItem(OWNER_PREVIEW_KEY) === '1'; } catch { on = false; }
  if (!ownerCookieSynced) { ownerCookieSynced = true; syncOwnerCookie(on); }
  return on;
}
export function setOwnerPreview(on) {
  try { if (on) localStorage.setItem(OWNER_PREVIEW_KEY, '1'); else localStorage.removeItem(OWNER_PREVIEW_KEY); } catch { /* storage */ }
  syncOwnerCookie(on);
}
export function isOwnerPreview() { return ownerPreview(); }

// Featured: live and not past its `featuredEnd` (the window's own end when it
// has none).
export function isFeatured(entry, now = Date.now()) {
  return windowState(entry, now) === 'live' && now <= dayEnd(entry.featuredEnd || entry.end);
}
// The drop to feature right now: the featured live one, or — for the owner
// only, when none is — the next upcoming one, so it can be checked before
// release.
export function featuredEntry(now = Date.now(), preview = ownerPreview()) {
  const live = CONCEPT_SCHEDULE.find(e => isFeatured(e, now));
  if (live) return live;
  if (!preview) return null;
  return CONCEPT_SCHEDULE.find(e => windowState(e, now) === 'upcoming') || null;
}
// Free catch-ups: inside their free window but no longer featured.
export function catchUpEntries(now = Date.now()) {
  return CONCEPT_SCHEDULE.filter(e => windowState(e, now) === 'live' && !isFeatured(e, now));
}
export function vaultEntries(now = Date.now()) {
  return CONCEPT_SCHEDULE.filter(e => windowState(e, now) === 'vault');
}
// Home's NEW CAMPAIGN banner: the featured drop, live, in its first 7 days
// (from its start date) and not touched yet — no Fit or Fight session counted
// and no Arcade stage cleared. The first finished workout, or day 8, ends it.
export const NEW_CAMPAIGN_DAYS = 7;
export function newCampaignEntry(now = Date.now(), progressOf = loadProgress) {
  const e = CONCEPT_SCHEDULE.find(x => isFeatured(x, now));
  const [y, m, d] = e ? e.start.split('-').map(Number) : [];
  if (!e || now >= new Date(y, m - 1, d + NEW_CAMPAIGN_DAYS).getTime()) return null;
  const p = progressOf(e.concept.id);
  return p.fitDone || p.fightDone || p.cleared.length ? null : e;
}
export function entryFor(id) {
  return CONCEPT_SCHEDULE.find(e => e.concept.id === id) || null;
}

// Home's one Arcade banner (owner, 2026-12-01: "anything related to training
// arcade goes into the Arcade banner"), in priority order:
//   'new'    NEW CAMPAIGN: the drop newCampaignEntry gives (first 7 days, untouched);
//   'soon'   COMING SOON: the next scheduled drop starts within
//            COMING_SOON_DAYS calendar days ("Starts Jan 26 · 6 days");
//   'arcade' TRAINING ARCADE (with the path's next-up line when there is one).
// COMING SOON first shows its announcement poster (comingSoonText below),
// then opens the drop's own page only for the owner preview (only the
// owner can play an unreleased drop: canPlay); for everyone else it opens the
// Training Arcade. Pure: the caller passes the entries.
export const COMING_SOON_DAYS = 14;
const startOfDay = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export function daysUntilStart(entry, now = Date.now()) {
  return Math.round((dayStart(entry.start) - startOfDay(now)) / (24 * 3600 * 1000));
}
export function fmtStart(entry) {
  const [y, m, d] = entry.start.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
export function arcadeBannerState({ now = Date.now(), preview = false, newEntry = null, upcoming = null } = {}) {
  if (newEntry) return { kind: 'new', entry: newEntry };
  if (upcoming && windowState(upcoming, now) === 'upcoming') {
    const days = daysUntilStart(upcoming, now);
    if (days >= 0 && days <= COMING_SOON_DAYS) {
      const date = fmtStart(upcoming);
      const line = days <= 0 ? 'Starts today' : days === 1 ? `Starts tomorrow · ${date}` : `Starts ${date} · ${days} days`;
      return { kind: 'soon', entry: upcoming, days, line, opens: preview ? 'concept' : 'arcade' };
    }
  }
  return { kind: 'arcade' };
}
// The COMING SOON poster (owner, 2026-12-01: shared/ComingSoonPoster over
// shared/AnnouncementPoster): the banner's tap opens it, and closing it opens
// what the banner opened before. Its words, from the schedule only:
//   date block  "DROPS" / "JAN 26" / "IN 6 DAYS" ("TOMORROW", "TODAY");
//   opens       "Opens Jan 26." ("Opens tomorrow, Jan 26.", "Opens today.");
//   reward      the drop's title to earn (the footer's bold word).
// null when the entry is not upcoming (a drop already live is never "soon").
export function comingSoonText(entry, now = Date.now()) {
  if (!entry || windowState(entry, now) !== 'upcoming') return null;
  const days = daysUntilStart(entry, now);
  if (days < 0) return null;
  const date = fmtStart(entry);
  const sub = days <= 0 ? 'TODAY' : days === 1 ? 'TOMORROW' : `IN ${days} DAYS`;
  const opens = days <= 0 ? 'Opens today.' : days === 1 ? `Opens tomorrow, ${date}.` : `Opens ${date}.`;
  return { days, date, dateBlock: { label: 'DROPS', big: date.toUpperCase(), sub }, opens, reward: entry.concept.reward?.title || null };
}
// The poster's three part tiles: real counts when the drop's data has them,
// else the generic words.
export function conceptPartsText(concept) {
  const fitDays = Array.isArray(concept?.fit?.days) ? concept.fit.days.filter(d => !d.rest).length : 0;
  const fightDays = Array.isArray(concept?.fight?.days) ? concept.fight.days.length : 0;
  const stages = Array.isArray(concept?.arcade?.stages) ? concept.arcade.stages.length : 0;
  return [
    { label: 'FIT', text: fitDays ? `${fitDays}-day physique` : 'Physique program' },
    { label: 'FIGHT', text: fightDays && concept.fight.discipline ? `${fightDays}-day ${concept.fight.discipline}` : 'Fight program' },
    { label: 'ARCADE', text: stages ? `${stages}-stage gauntlet` : 'Stage gauntlet' },
  ];
}
// Whether a tap on COMING SOON shows the poster first. Every tap for now
// (owner, 2026-12-01). The one place to change it: for once per drop, return
// !loadProgress(entry.concept.id).soonSeen here and mark it on close.
export function comingSoonPosterDue(entry) {
  return !!entry;
}

// The same, read from the schedule and the saved progress.
export function arcadeBannerFor(now = Date.now(), preview = ownerPreview(), progressOf = loadProgress) {
  return arcadeBannerState({
    now, preview,
    newEntry: newCampaignEntry(now, progressOf),
    upcoming: CONCEPT_SCHEDULE.find(e => windowState(e, now) === 'upcoming') || null,
  });
}

// ── progress ────────────────────────────────────────────────────────────────
function loadAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function saveAll(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage */ }
}
export function loadProgress(id) {
  const p = loadAll()[id] || {};
  return {
    fitDone: p.fitDone || 0, fightDone: p.fightDone || 0, cleared: Array.isArray(p.cleared) ? p.cleared : [],
    startedAt: p.startedAt || null, popupSeen: !!p.popupSeen, rewardClaimedAt: p.rewardClaimedAt || null,
    tier: p.tier || 'normal', home: !!p.home, clearedBy: p.clearedBy || {},
    rungs: p.rungs || {}, ladderHits: p.ladderHits || {}, pendingRun: p.pendingRun || null,
  };
}
function update(id, fn) {
  const all = loadAll();
  const cur = { ...loadProgress(id), ...(all[id] || {}) };
  all[id] = fn(cur) || cur;
  saveAll(all);
  return loadProgress(id);
}
export function setPrefs(id, prefs) { return update(id, p => ({ ...p, ...prefs })); }
export function markPopupSeen(id) { return update(id, p => ({ ...p, popupSeen: true })); }
function markStarted(id, now) { return update(id, p => (p.startedAt ? p : { ...p, startedAt: new Date(now).toISOString() })); }

// ── structure ───────────────────────────────────────────────────────────────
export function fitTrainingDays(concept) { return concept.fit.days.filter(d => !d.rest); }
export function fitTotal(concept) { return fitTrainingDays(concept).length * concept.fit.weeks; }
export function fightTotal(concept) { return concept.fight.days.length * (concept.fight.weeks || 1); }
export function bossIndex(concept) { return concept.arcade.stages.findIndex(s => s.boss); }

export function status(concept, progress = loadProgress(concept.id)) {
  const fitComplete = progress.fitDone >= fitTotal(concept);
  const fightComplete = progress.fightDone >= fightTotal(concept);
  const b = bossIndex(concept);
  const bossUnlocked = fitComplete || fightComplete;
  const arcadeComplete = b >= 0 ? progress.cleared.includes(b) : progress.cleared.length >= concept.arcade.stages.length;
  const trainDays = fitTrainingDays(concept);
  return {
    fitComplete, fightComplete, arcadeComplete, bossUnlocked,
    fitWeek: Math.min(concept.fit.weeks, Math.floor(progress.fitDone / trainDays.length) + 1),
    fitNext: fitComplete ? null : progress.fitDone % trainDays.length,
    fightNext: fightComplete ? null : progress.fightDone % concept.fight.days.length,
    fightWeek: Math.min(concept.fight.weeks || 1, Math.floor(progress.fightDone / concept.fight.days.length) + 1),
    partsDone: [fitComplete, fightComplete, arcadeComplete].filter(Boolean).length,
  };
}

// Who may play it: live → everyone; vault → Pro, or anyone who started it
// inside its window and has not finished.
export function canPlay(entry, now = Date.now(), progress = loadProgress(entry.concept.id), pro = isPro()) {
  const w = windowState(entry, now);
  if (w === 'live') return true;
  if (w === 'upcoming') return ownerPreview();
  if (pro) return true;
  if (!progress.startedAt) return false;
  const st = status(entry.concept, progress);
  return new Date(progress.startedAt).getTime() <= dayEnd(entry.end) && st.partsDone < 3;
}

export function rewardState(entry, now = Date.now(), progress = loadProgress(entry.concept.id)) {
  const st = status(entry.concept, progress);
  const all = st.partsDone === 3;
  if (progress.rewardClaimedAt) return 'claimed';
  if (!all) return 'locked';
  return windowState(entry, now) === 'live' || ownerPreview() ? 'ready' : 'expired';
}
export function claimReward(id, now = Date.now()) {
  return update(id, p => ({ ...p, rewardClaimedAt: new Date(now).toISOString() }));
}

// ── Fit ─────────────────────────────────────────────────────────────────────
// The Fit library wins over a concept's own row of the same name (it carries
// the real id and video); concept rows only fill the gaps.
const LIB = new Map([...EXTRA_EXERCISES, ...FIT_MODE_EXERCISES].map(e => [e.name.toLowerCase(), e]));
const WEIGHTED = new Set(['dumbbell', 'barbell', 'kettlebell', 'medball', 'sandbag']);
const TIER = {
  easy: { sets: -1, reps: 0.75 },
  normal: { sets: 0, reps: 1 },
  // HARD adds reps (and hold time), not sets, so a day keeps its length.
  hard: { sets: 0, reps: 1.3, secs: 1.1 },
};

export function scaleRow(row, tier = 'normal') {
  // A tier's own alternate (row.easy / row.hard) is already written for that
  // tier — use its numbers as they are.
  if (row.fixed) return { ...row, sets: Math.max(1, row.sets || 3) };
  const t = TIER[tier] || TIER.normal;
  const sets = Math.max(2, (row.sets || 3) + t.sets);
  const out = { ...row, sets };
  if (row.reps) out.reps = Math.max(4, Math.round(row.reps * t.reps));
  // Timed work grows less than reps on HARD, so the day stays near its length.
  if (row.seconds) out.seconds = Math.max(15, Math.round(row.seconds * (t.secs ?? t.reps) / 5) * 5);
  return out;
}

// One concept row → the exercise shape the Fit player runs.
export function toPlayerExercise(row, i) {
  const lib = LIB.get(row.name.toLowerCase()) || {};
  const weighted = WEIGHTED.has(row.equip);
  const primary = lib.primaryMuscle || 'Full Body';
  const note = row.note || lib.coachNote || '';
  return {
    id: lib.id || `concept_${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${i}`,
    name: row.name,
    primaryMuscle: primary,
    secondaryMuscles: lib.secondaryMuscles || [],
    sets: row.sets,
    reps: row.seconds ? `${row.seconds}s` : String(row.reps),
    durationSeconds: row.seconds || null,
    restSeconds: row.rest || 60,
    rest: `${row.rest || 60}s`,
    muscle: String(primary).toUpperCase(),
    equipment: weighted ? 'Weighted' : 'Bodyweight',
    difficulty: lib.difficulty || 'Normal',
    movementType: lib.movementType || 'Compound',
    trainingStyle: lib.trainingStyle || 'Strength',
    coachNote: note,
    voiceIntro: `${row.name}. ${note}`.trim(),
    voiceCountingType: lib.voiceCountingType || 'rep_count',
    voiceCadenceSeconds: lib.voiceCadenceSeconds || 2.5,
    tempo: lib.tempo || '',
    combatCarryover: lib.combatCarryover || '',
    videoUrl: lib.videoUrl || '',
    bodyMapRegion: lib.bodyMapRegion || primary,
  };
}

// ── Skill ladders ───────────────────────────────────────────────────────────
// A concept may define `ladders: { id: { title, rungs: [row…], start: { easy,
// normal, hard } } }`. A Fit row with `ladder: id` runs the athlete's current
// rung: their saved rung, else the tier's starting rung. Hitting a rung's
// target twice moves them up one (self-reported on the concept page).
function rungIndex(concept, id, tier, progress) {
  const l = concept.ladders?.[id];
  if (!l) return -1;
  const saved = progress?.rungs?.[id];
  const i = Number.isInteger(saved) ? saved : (l.start?.[tier] ?? l.start?.normal ?? 0);
  return Math.max(0, Math.min(l.rungs.length - 1, i));
}
export function rungTarget(r) {
  return `${r.sets} × ${r.seconds ? `${r.seconds} s` : r.reps}`;
}
export function ladderState(concept, { tier = 'normal', progress = loadProgress(concept.id) } = {}) {
  return Object.entries(concept.ladders || {}).map(([id, l]) => {
    const idx = rungIndex(concept, id, tier, progress);
    return { id, title: l.title, idx, total: l.rungs.length, rung: l.rungs[idx], next: l.rungs[idx + 1] || null, hits: progress.ladderHits?.[id] || 0, target: rungTarget(l.rungs[idx]) };
  });
}
const HITS_TO_MOVE_UP = 2;
export function ladderHit(concept, id, tier = 'normal') {
  return update(concept.id, p => {
    const idx = rungIndex(concept, id, tier, p);
    const hits = (p.ladderHits?.[id] || 0) + 1;
    const top = concept.ladders[id].rungs.length - 1;
    const up = hits >= HITS_TO_MOVE_UP && idx < top;
    return { ...p, rungs: { ...(p.rungs || {}), [id]: up ? idx + 1 : idx }, ladderHits: { ...(p.ladderHits || {}), [id]: up ? 0 : Math.min(hits, HITS_TO_MOVE_UP) } };
  });
}
export function ladderStep(concept, id, dir, tier = 'normal') {
  return update(concept.id, p => {
    const idx = rungIndex(concept, id, tier, p);
    const n = Math.max(0, Math.min(concept.ladders[id].rungs.length - 1, idx + (dir < 0 ? -1 : 1)));
    return { ...p, rungs: { ...(p.rungs || {}), [id]: n }, ladderHits: { ...(p.ladderHits || {}), [id]: 0 } };
  });
}

export function fitDayExercises(concept, dayIdx, { tier = 'normal', home = false, progress = loadProgress(concept.id) } = {}) {
  const day = fitTrainingDays(concept)[dayIdx];
  if (!day?.exercises) return [];
  return day.exercises.map((r, i) => {
    // A ladder row runs the athlete's rung; otherwise the tier alternate
    // (row.easy = beginner, row.hard = advanced); then the home version.
    const lad = r.ladder ? concept.ladders?.[r.ladder] : null;
    const alt = lad ? lad.rungs[rungIndex(concept, r.ladder, tier, progress)] : r[tier];
    let row = alt ? { ...r, ...alt, fixed: true } : r;
    if (home && row.home) row = { ...row, ...row.home, note: row.home.note || `Home version of ${row.name}.` };
    else if (home && WEIGHTED.has(row.equip) && row.swap) row = { ...row, name: row.swap, equip: 'bodyweight', note: `Home swap for ${row.name}.` };
    const ex = toPlayerExercise(scaleRow(row, tier), i);
    // A circuit (row.circuit) chains its rows in the Fit player.
    return r.circuit ? { ...ex, _chain: `concept-${r.circuit}` } : ex;
  });
}

// ── Run days ───────────────────────────────────────────────────────────────
// A Fit day may be a run: `{ run: { km | mi: { easy, normal, hard } } }`,
// each a number or a per-week array. It opens Cardio Mode with the distance
// set and counts once a logged run after the start covers 90% of it.
export function runTarget(concept, day, tier = 'normal', week = 1) {
  const unit = day.run.mi ? 'mi' : 'km';
  const t = (day.run[unit] || {})[tier] ?? (day.run[unit] || {}).normal;
  const v = Array.isArray(t) ? t[Math.min(t.length, Math.max(1, week)) - 1] : t;
  return { goal: Number(v) || 0, unit };
}
const M_PER = { km: 1000, mi: 1609.344 };
export function settleConceptRun(conceptId, runs = loadRuns()) {
  const p = loadProgress(conceptId);
  const pr = p.pendingRun;
  if (!pr || p.fitDone !== pr.seq) return p;
  const need = pr.goal * M_PER[pr.unit] * 0.9;
  const hit = runs.find(r => (r.at || 0) >= pr.at && runMeters(r) >= need);
  if (!hit) return p;
  return update(conceptId, q => ({ ...q, fitDone: q.fitDone === pr.seq ? q.fitDone + 1 : q.fitDone, pendingRun: null }));
}

// The cfg the Fit player takes (FitBuilderWorkout: savedExercises bypasses
// the generator). conceptSeq guards against double-counting on completion.
// `day` (a training-day index) replays a day already done at least once; it
// earns the session's XP but never moves the program (conceptReplay). Any
// other day — or none — runs the next one.
export function fitReplayable(concept, day, progress = loadProgress(concept.id)) {
  return day != null && day >= 0 && day < fitTrainingDays(concept).length && progress.fitDone > day;
}
export function fightReplayable(concept, day, progress = loadProgress(concept.id)) {
  return day != null && day >= 0 && day < concept.fight.days.length && progress.fightDone > day;
}

export function fitDayCfg(concept, { tier = 'normal', home = false, now = Date.now(), day = null } = {}) {
  const prog = loadProgress(concept.id);
  const st = status(concept, prog);
  const replay = day !== st.fitNext && fitReplayable(concept, day, prog);
  const idx = replay ? day : st.fitNext ?? 0;
  const seq = replay ? null : prog.fitDone;
  const tag = replay ? { conceptReplay: true } : {};
  const dayRow = fitTrainingDays(concept)[idx];
  markStarted(concept.id, now);
  if (dayRow?.run) {
    const t = runTarget(concept, dayRow, tier, st.fitWeek);
    // A replayed run is just a run: no pending target to settle.
    if (!replay) update(concept.id, p => ({ ...p, pendingRun: { seq: prog.fitDone, at: now, ...t } }));
    return { conceptRun: true, ...t, conceptId: concept.id, conceptKind: 'fit', conceptSeq: seq, ...tag, conceptDayLabel: dayRow.label, conceptTitle: `${concept.title} · ${dayRow.label}` };
  }
  const circuits = Object.fromEntries(Object.entries(dayRow?.circuits || {}).map(([k, v]) => [`concept-${k}`, Math.max(2, Math.min(5, v[tier] ?? v.normal ?? 3))]));
  return {
    chainRounds: circuits,
    muscleGroups: [], equipment: home ? 'Bodyweight' : 'Hybrid', difficulty: tier === 'hard' ? 'Hard' : tier === 'easy' ? 'Easy' : 'Normal',
    focus: 'Strength', duration: concept.fit.minutes, cardioAddon: null, addCardio: false,
    savedExercises: fitDayExercises(concept, idx, { tier, home }),
    conceptId: concept.id, conceptKind: 'fit', conceptSeq: seq, ...tag, conceptDayLabel: dayRow?.label || null,
    conceptTitle: `${concept.title} · ${dayRow?.label || 'DAY'}`,
  };
}

// ── Fight + Arcade (both run on the Fight Focus timer) ─────────────────────
const FIGHT_DIFF = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

export function fightDayCfg(concept, { tier = 'normal', now = Date.now(), day = null } = {}) {
  const prog = loadProgress(concept.id);
  const st = status(concept, prog);
  const replay = day !== st.fightNext && fightReplayable(concept, day, prog);
  const idx = replay ? day : Math.min(prog.fightDone, fightTotal(concept) - 1) % concept.fight.days.length;
  const dayRow = concept.fight.days[idx];
  const rest = dayRow.restSec ?? concept.fight.restSec;
  // A beginner tier (fight.easy) may run fewer, shorter rounds; the last
  // round (it carries the super) always stays.
  const easy = tier === 'easy' ? concept.fight.easy : null;
  const max = easy?.maxRounds;
  const rounds = max && dayRow.rounds.length > max ? [...dayRow.rounds.slice(0, max - 1), dayRow.rounds[dayRow.rounds.length - 1]] : dayRow.rounds;
  markStarted(concept.id, now);
  return {
    difficulty: FIGHT_DIFF[tier] || 'Normal', mode: 'Fight Focus',
    rounds: rounds.length, roundMin: easy?.roundMin ?? concept.fight.roundMin, restSec: rest,
    voiceOn: true, encouragement: 'normal', warmupMin: 3,
    rushMode: !!dayRow.rush, rushPattern: 'perMin10', rushMix: 'explosive',
    // Combos are called by the timer on a 7–11 s cadence (comma-separated words).
    blockRounds: rounds.map(r => {
      const combos = (tier === 'easy' && r.easyCombos) || r.combos;
      const sup = r.super && tier === 'easy' && r.super.easy ? { ...r.super, ...r.super.easy } : r.super;
      return {
        round_title: r.title, coach_prompt: r.prompt,
        ...(combos?.length ? { combos } : {}),
        // A super is a 30 s rush at the end of the round with its own calls.
        ...(sup ? { super: sup, rush: { pattern: 'end30' } } : {}),
        // Multiple opponents: the timer calls SWITCH / PIVOT on a cadence.
        ...(r.multi ? { multi: true } : {}),
      };
    }),
    archetypeName: `${concept.title} · ${dayRow.label}`,
    conceptId: concept.id, conceptKind: 'fight', conceptSeq: replay ? null : prog.fightDone,
    ...(replay ? { conceptReplay: true } : {}),
  };
}

// The gauntlet's three arcs: same 10-stage ladder, three ways to play it.
export const ARCS = [
  { id: 'fit', label: 'TRAINING ARC', sub: 'Fitness only' },
  { id: 'fight', label: 'TOURNAMENT ARC', sub: 'Striking, a little fitness' },
  { id: 'hybrid', label: 'FINAL ARC', sub: 'Fit × fight, both' },
];
export function arcStages(concept, arc = 'hybrid') {
  return (arc === 'fit' || arc === 'fight') && concept.arcade[arc] ? concept.arcade[arc] : concept.arcade.stages;
}
export function arcsCleared(progress, stageIdx) {
  const by = progress.clearedBy || {};
  return ARCS.filter(a => (by[a.id] || []).includes(stageIdx)).map(a => a.id);
}

// ── Arcade gate ────────────────────────────────────────────────────────────
// The gauntlet opens after the first week of either program (Fit or Fight).
// From there each stage needs more workouts: stage n opens at
// openAt + (n − 1) × perStage Fit + Fight sessions (concept.arcade.workoutsPerStage,
// default 1). The boss also needs one full program (Fit or Fight) finished.
export function arcadeGate(concept, progress = loadProgress(concept.id)) {
  const fitWeek = fitTrainingDays(concept).length;
  const fightWeek = concept.fight.days.length;
  const workouts = progress.fitDone + progress.fightDone;
  const open = progress.fitDone >= fitWeek || progress.fightDone >= fightWeek;
  const openAt = Math.min(fitWeek, fightWeek);
  const per = concept.arcade.workoutsPerStage || 1;
  const need = (i) => openAt + i * per;
  const st = status(concept, progress);
  const b = bossIndex(concept);
  let allowed = 0;
  if (open) {
    while (allowed < concept.arcade.stages.length && workouts >= need(allowed) && !(allowed === b && !st.bossUnlocked)) allowed++;
  }
  const nextIdx = allowed < concept.arcade.stages.length ? allowed : -1;
  const nextNote = !open ? `Finish week 1 of Fit or Fight`
    : nextIdx < 0 ? null
      : nextIdx === b && !st.bossUnlocked && workouts >= need(nextIdx) ? 'Boss opens when the Fit or Fight program is done'
        : `Stage ${nextIdx + 1} in ${need(nextIdx) - workouts} more workout${need(nextIdx) - workouts === 1 ? '' : 's'}`;
  return { open, workouts, openAt, per, need, allowed, nextIdx, nextNote };
}

export function stagePlayable(concept, stageIdx, progress = loadProgress(concept.id)) {
  return stageIdx < arcadeGate(concept, progress).allowed;
}

// A stage's stations for a tier: the beginner list when the stage has one.
export function stageItems(stage, tier = 'normal') {
  return (tier === 'easy' && stage.easyItems) || stage.items;
}

export function stageCfg(concept, stageIdx, { tier = null, now = Date.now(), arc = 'hybrid' } = {}) {
  const stage = arcStages(concept, arc)[stageIdx];
  const arcLabel = ARCS.find(a => a.id === arc)?.label || 'FINAL ARC';
  const { rounds, len, rest } = stage.plan;
  const t = tier || loadProgress(concept.id).tier || 'normal';
  const list = stageItems(stage, t).join(' · ');
  markStarted(concept.id, now);
  return {
    difficulty: FIGHT_DIFF[t] || 'Normal', mode: 'Fight Focus',
    rounds, roundMin: Math.max(1, Math.round(len / 60)), restSec: rest,
    voiceOn: true, encouragement: 'normal', warmupMin: 3, rushMode: false,
    blockRounds: Array.from({ length: rounds }, (_, i) => ({
      round_title: rounds > 1 ? `${stage.title} · ${i + 1}/${rounds}` : stage.title,
      coach_prompt: stage.boss ? `For time: ${list}. Tap finish when the last rep is done.` : `${list}. Finish the station, rest what is left.`,
      length_sec: len, rest_sec: rest,
      ...(stage.multi ? { multi: true } : {}),
    })),
    archetypeName: `${concept.title} · ${arcLabel} · ${stage.title}`,
    conceptId: concept.id, conceptKind: 'arcade', conceptStage: stageIdx, conceptArc: arc,
  };
}

// ── completion (called by the host after a session) ────────────────────────
// Fit counts at 75% of exercises; Fight at 75% of rounds; an Arcade stage
// only when every round is done.
export function recordConceptSession(cfg, done, total) {
  if (!cfg?.conceptId) return null;
  trackEvent('concept_session', { concept: cfg.conceptId, kind: cfg.conceptKind, done: Number(done) || 0, total: Number(total) || 0, ...(cfg.conceptReplay ? { replay: 1 } : {}) });
  // A replayed day already counted the first time.
  if (cfg.conceptReplay) return loadProgress(cfg.conceptId);
  const d = Number(done) || 0, t = Math.max(1, Number(total) || 1);
  if (cfg.conceptKind === 'fit' && d >= Math.ceil(t * 0.75)) {
    return update(cfg.conceptId, p => (p.fitDone === cfg.conceptSeq ? { ...p, fitDone: p.fitDone + 1 } : p));
  }
  if (cfg.conceptKind === 'fight' && d >= Math.ceil(t * 0.75)) {
    return update(cfg.conceptId, p => (p.fightDone === cfg.conceptSeq ? { ...p, fightDone: p.fightDone + 1 } : p));
  }
  if (cfg.conceptKind === 'arcade' && d >= t) {
    // A stage counts as cleared in any arc; each arc keeps its own marks.
    return update(cfg.conceptId, p => {
      const arc = cfg.conceptArc || 'hybrid';
      const by = { ...(p.clearedBy || {}) };
      by[arc] = (by[arc] || []).includes(cfg.conceptStage) ? by[arc] : [...(by[arc] || []), cfg.conceptStage];
      const cleared = p.cleared.includes(cfg.conceptStage) ? p.cleared : [...p.cleared, cfg.conceptStage];
      return { ...p, cleared, clearedBy: by };
    });
  }
  return loadProgress(cfg.conceptId);
}

// ── the app-open pop-up ────────────────────────────────────────────────────
// Once per drop per phone, only while it is featured.
export function duePopup(now = Date.now()) {
  const e = featuredEntry(now);
  if (!e) return null;
  return loadProgress(e.concept.id).popupSeen ? null : e;
}
