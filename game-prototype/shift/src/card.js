// The fighter card: what the app's training history turns into. Pure: no storage, no clock, no page.
// The app builds it (buildCard) and sends it. The game checks it (readCard) and never sees the history itself.
// Stats come from lifetime XP, so training only ever adds and a week off takes nothing away.
import { MOVES } from './moves.js';

export const CARD = { v: 1, floor: 15, cap: 100, pivot: 400, full: 20000 };
export const STATS = { power: 'Power', speed: 'Speed', stamina: 'Stamina', technique: 'Technique', grit: 'Grit' };
export const EFFECTS = { power: 'Hit harder', speed: 'Longer combos that hurt more', stamina: 'Bigger gas tank and a second wind', technique: 'Faster super, a little more reach', grit: 'Recover faster, take less damage' };
// session type in the app's history -> what it trains. Bonus rows (Mission of the Day and so on) are left out: they are paid on top of a session that already counts.
export const FEEDS = {
  'Fit Mode': { power: 1 }, 'Combo Coach': { speed: 1 }, Cardio: { stamina: 1 }, 'Fight Focus': { technique: 1 }, Practice: { technique: 1 }, 'Start Here': { technique: 1 },
  'Quick Mission': { grit: 1 }, 'Training Camp': { grit: .5 }, 'Combat Conditioning': { power: .5, stamina: .5 },
};
const NAMES = { 'Fit Mode': 'Workouts', 'Start Here': 'First lessons' }, SOURCES = new Set(Object.keys(FEEDS).map(t => NAMES[t] || t));
// the app's lesson ids (data/practiceMoves.js) -> strikes in this game. A learned strike hits 10% harder.
export const LESSONS = {
  'shared:jab': ['jab', 'airJab'], 'shared:cross': ['cross', 'airCross'], 'shared:lead-hook': ['hook'], 'shared:rear-uppercut': ['uppercut'], 'boxing:body-jab': ['bodyJab'], 'boxing:overhand': ['overhand'], 'mma:overhand': ['overhand'],
  'kickboxing:rear-roundhouse-kick': ['kick'], 'muay-thai:rear-roundhouse-kick': ['kick'], 'mma:rear-roundhouse-kick': ['kick'], 'kickboxing:low-kick': ['lowKick'], 'mma:low-kick': ['lowKick'], 'kickboxing:lead-side-kick': ['sideKick'],
  'kickboxing:lead-teep': ['teep'], 'muay-thai:lead-teep': ['teep'], 'mma:lead-teep': ['teep'], 'kickboxing:spinning-back-kick': ['spin'], 'muay-thai:lead-hook-elbow': ['elbow'], 'muay-thai:lead-uppercut-elbow': ['upElbow'],
  'muay-thai:rear-knee': ['knee'], 'kickboxing:rear-knee': ['knee'], 'mma:rear-knee': ['knee'], 'mma:basic-shoot-entry': ['shoot'],
};
export const LEARNED = 1.1;
// The special moves have to be earned. Each kind of training opens one, the spinning back kick has its own lesson, and the superman punch wants all five.
// Set EARN to false to have everything open from the start. instead: the strike that comes out until then.
export const EARN = true, OPENS = 30;
export const SPECIALS = {
  kick2: { stat: 'speed', how: 'Combo Coach', instead: 'kick' }, dive: { stat: 'power', how: 'Workouts', instead: 'kick' }, scissor: { stat: 'stamina', how: 'Cardio', instead: 'lowKick' },
  backfist: { stat: 'technique', how: 'Fight Focus or Practice', instead: 'jab' }, flyKnee: { stat: 'grit', how: 'Quick Mission', instead: 'lowKick' },
  spin: { lesson: 'spin', how: 'The Spinning Back Kick lesson in Practice', instead: 'kick' }, superman: { all: true, how: 'All five kinds of training', instead: 'cross' },
};
export const INSTEAD = { ...Object.fromEntries(Object.entries(SPECIALS).map(([m, r]) => [m, r.instead])), airDive: 'airKick' };

const num = v => (Number.isFinite(+v) && +v > 0 ? +v : 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const statFor = xp => Math.round(CARD.floor + (CARD.cap - CARD.floor) * Math.min(1, Math.log1p(num(xp) / CARD.pivot) / Math.log1p(CARD.full / CARD.pivot)));
export const shareOf = stat => (stat - CARD.floor) / (CARD.cap - CARD.floor); // 0 new, 1 fully trained

// App side. sessions: the rows of tm_user_stats. learned: the ids from getLearned().
export function buildCard({ sessions = [], learned = [] } = {}) {
  const xp = Object.fromEntries(Object.keys(STATS).map(k => [k, 0])), from = Object.fromEntries(Object.keys(STATS).map(k => [k, {}]));
  for (const row of Array.isArray(sessions) ? sessions : []) {
    const feeds = Object.hasOwn(FEEDS, row?.type) ? FEEDS[row.type] : null, got = num(row?.xpEarned); if (!feeds || !got) continue;
    for (const [k, w] of Object.entries(feeds)) { const name = NAMES[row.type] || row.type; xp[k] += got * w; from[k][name] = (from[k][name] || 0) + got * w; }
  }
  return { type: 'shift_card', v: CARD.v, stats: Object.fromEntries(Object.entries(xp).map(([k, v]) => [k, statFor(v)])),
    from: Object.fromEntries(Object.entries(from).map(([k, o]) => [k, Object.entries(o).sort((a, b) => b[1] - a[1]).map(([name, v]) => ({ name, xp: Math.round(v) }))])),
    learned: [...new Set(learned.flatMap(id => (Object.hasOwn(LESSONS, id) ? LESSONS[id] : [])))] };
}
// Game side. Anything odd becomes the lowest value or is dropped; not a card at all: null.
export function readCard(d) {
  if (!d || typeof d !== 'object' || d.type !== 'shift_card' || d.v !== CARD.v || !d.stats || typeof d.stats !== 'object') return null;
  const stats = Object.fromEntries(Object.keys(STATS).map(k => [k, clamp(Math.round(num(d.stats[k])), CARD.floor, CARD.cap)]));
  const from = Object.fromEntries(Object.keys(STATS).map(k => [k, (Array.isArray(d.from?.[k]) ? d.from[k] : []).filter(o => SOURCES.has(o?.name) && num(o.xp)).slice(0, 4).map(o => ({ name: o.name, xp: Math.round(num(o.xp)) }))]));
  return { stats, from, learned: [...new Set(Array.isArray(d.learned) ? d.learned : [])].filter(m => typeof m === 'string' && Object.hasOwn(MOVES, m)) };
}
export function isOpen(card, move) {
  const r = SPECIALS[move]; if (!r || !card || !EARN) return true;
  return r.lesson ? card.learned.includes(r.lesson) : r.all ? Object.values(card.stats).every(v => v >= OPENS) : card.stats[r.stat] >= OPENS;
}
export const lockedFor = card => { const shut = Object.keys(SPECIALS).filter(m => !isOpen(card, m)); return shut.includes('dive') ? [...shut, 'airDive'] : shut; };

// Made-up athletes, for the prototype and the tests.
const rows = o => Object.entries(o).map(([type, xpEarned]) => ({ type, xpEarned })), basics = ['shared:jab', 'shared:cross', 'shared:lead-hook', 'kickboxing:rear-roundhouse-kick'];
export const SAMPLES = {
  new: { name: 'First day', card: buildCard() },
  month: { name: 'About 20 sessions', card: buildCard({ sessions: rows({ 'Fit Mode': 600, 'Combo Coach': 600, Cardio: 300, 'Fight Focus': 700, Practice: 200, 'Quick Mission': 600 }), learned: basics }) },
  half: { name: 'About 6 months', card: buildCard({ sessions: rows({ 'Fit Mode': 4000, 'Combo Coach': 3000, Cardio: 2000, 'Fight Focus': 3000, Practice: 1000, 'Quick Mission': 2400, 'Training Camp': 1200 }), learned: [...basics, 'shared:rear-uppercut', 'kickboxing:low-kick', 'kickboxing:spinning-back-kick', 'muay-thai:lead-hook-elbow'] }) },
  runner: { name: 'Only cardio', card: buildCard({ sessions: rows({ Cardio: 8000 }) }) },
};
