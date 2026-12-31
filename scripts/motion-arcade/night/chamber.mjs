// Night Shift's rules: the tempo styles, the random round, the timing track and the scoring. No page, camera or sound
// here, so scripts/test-motion-arcade.mjs runs it as it is.
// A round is six sets. The three movements come round in blocks of two sets, each set with its own tempo style, drawn
// at random from the ten below (owner, 2026-12-26). Level sets how long a set lasts and how close the timing must be.
export const MOVES = {
  SQUAT: { name: 'SQUATS', art: 'squat', say: 'squats', place: 'Stand where the phone sees you head to feet, turned slightly to one side.' },
  LUNGE: { name: 'LUNGES', art: 'lunge', say: 'lunges', place: 'Turn side-on. Keep both knees in view and leave room to step.' },
  PUSHUP: { name: 'PUSH-UPS', art: 'pushup', say: 'pushups', place: 'Phone low, side-on. Show your shoulders, elbows, hands and hips.' },
}
// [lower, hold, lift] in seconds. The music is 120 beats a minute, so every whole second lands on a beat.
export const STYLES = [
  { id: 'steady', name: 'STEADY', hint: 'Even all the way', say: 'rhythm', plan: [2, 0, 2] },
  { id: 'slow', name: 'SLOW & SLOW', hint: 'Slow down, slow up', say: 'slow', plan: [4, 0, 4] },
  { id: 'pop', name: 'SLOW DROP, FAST UP', hint: 'Fight it down, pop up', say: 'descent', plan: [4, 0, 1] },
  { id: 'climb', name: 'FAST DROP, SLOW UP', hint: 'Drop in, grind up', say: 'everyrep', plan: [1, 0, 4] },
  { id: 'freeze', name: 'DEEP FREEZE', hint: 'Hold the bottom', say: 'low', plan: [2, 3, 2] },
  { id: 'gravity', name: 'HEAVY GRAVITY', hint: 'Five seconds down', say: 'control', plan: [5, 0, 2] },
  { id: 'explode', name: 'PAUSE & EXPLODE', hint: 'Stop, then drive', say: 'explode', plan: [2, 2, 1] },
  { id: 'tension', name: 'UNDER TENSION', hint: 'Never let it rest', say: 'tension', plan: [3, 2, 3] },
  { id: 'speed', name: 'DOUBLE TIME', hint: 'One down, one up', say: 'keep', plan: [1, 0, 1] },
  { id: 'blitz', name: 'REP BLITZ', hint: 'As many as you can', say: 'many', plan: null },
]
export const LEVELS = [
  { name: 'Foundation', tolerance: .85, work: 20, blitz: 20, goal: 8 },
  { name: 'Intermediate', tolerance: .6, work: 26, blitz: 25, goal: 11 },
  { name: 'Advanced', tolerance: .42, work: 32, blitz: 30, goal: 15 },
]
export const SETS = 6
export const TOP = .5 // the breath at the top of each rep, one beat

const shuffle = (list, rng) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
export function makeSet(move, style, level) {
  const l = LEVELS[level]
  if (!style.plan) return { move, style, reps: [], length: l.blitz, goal: l.goal }
  const [lower, hold, lift] = style.plan, len = lower + hold + lift + TOP
  const n = Math.max(3, Math.min(14, Math.round(l.work / len)))
  const reps = Array.from({ length: n }, (_, i) => ({ start: i * len, end: (i + 1) * len, plan: style.plan }))
  return { move, style, reps, length: n * len, goal: n }
}
// Push-ups come first or last, never between the standing moves: the phone is moved once in a round, not twice.
export function makeRound(level = 0, rng = Math.random) {
  const standing = shuffle(['SQUAT', 'LUNGE'], rng)
  const moves = rng() < .35 ? ['PUSHUP', ...standing] : [...standing, 'PUSHUP']
  let styles = shuffle(STYLES, rng).slice(0, SETS)
  // The first set is never the all-out one: the camera has only just learned the athlete's range.
  if (styles[0].id === 'blitz') styles = [styles[1], styles[0], ...styles.slice(2)]
  return styles.map((style, i) => makeSet(moves[Math.floor(i / 2)], style, level))
}

// Nearly a straight line, only rounded at the ends: the counter times a rep from its middle part, so a soft start and
// finish would make a player who follows the dancer exactly look too quick.
const ease = (x) => x - .2 * Math.sin(2 * Math.PI * x) / (2 * Math.PI)
// Where the rep should be at `t` seconds into the set: depth 0 (top) to 1 (bottom), the phase and what is left of it.
export function trackAt(set, t) {
  if (!set.reps.length || t < 0) return { depth: 0, phase: -1, left: 0, rep: 0 }
  const len = set.reps[0].end, rep = Math.min(set.reps.length - 1, Math.floor(t / len))
  const x = t - set.reps[rep].start, [a, b, c] = set.reps[rep].plan
  if (x < a) return { depth: ease(x / a), phase: 0, left: a - x, rep }
  if (x < a + b) return { depth: 1, phase: 1, left: a + b - x, rep }
  if (x < a + b + c) return { depth: 1 - ease((x - a - b) / c), phase: 2, left: a + b + c - x, rep }
  return { depth: 0, phase: 3, left: 0, rep }
}

// A counted rep against its tempo. Being quicker than a one-second phase is fine: "fast" has no lower limit.
// Long phases get a little more room, as they are harder to time.
export function judge(timing, plan, tolerance, offBeat = 0) {
  const parts = plan.map((target, k) => {
    const delta = timing[k] - target, room = tolerance + target * .06
    return { target, delta, ok: Number.isFinite(delta) && delta <= room && (delta >= -room || (k !== 1 && target <= 1)) }
  })
  const hits = parts.filter((p) => p.ok).length, onTempo = hits === 3, inTime = Math.abs(offBeat) <= 1.1
  const rating = onTempo && inTime ? 'PERFECT' : onTempo || (hits === 2 && inTime) ? 'GREAT' : 'GOOD'
  let tip = ''
  if (!onTempo) {
    const k = parts.map((p, i) => ({ i, d: p.ok ? 0 : Math.abs(p.delta) })).sort((x, y) => y.d - x.d)[0].i
    const slow = parts[k].delta > 0
    tip = k === 1 ? (slow ? 'SHORTER HOLD' : 'HOLD LONGER') : (slow ? 'FASTER ' : 'SLOWER ') + (k ? 'UP' : 'DOWN')
  } else if (!inTime) tip = offBeat > 0 ? 'A BIT LATE' : 'A BIT EARLY'
  return { rating, tip, onTempo, parts }
}

export const multiplier = (streak) => (streak >= 14 ? 4 : streak >= 8 ? 3 : streak >= 4 ? 2 : 1)
const BASE = { PERFECT: 200, GREAT: 150, GOOD: 100, BLITZ: 120 }
const SHARE = { PERFECT: 1, GREAT: .75, GOOD: .45, BLITZ: 1 }
export function scorer(round) {
  const s = { points: 0, reps: 0, onTempo: 0, streak: 0, best: 0, missed: 0, counts: { PERFECT: 0, GREAT: 0, GOOD: 0, BLITZ: 0 }, share: round.map(() => 0) }
  return {
    get state() { return s },
    rep(set, rating, onTempo) {
      s.reps++; s.counts[rating]++
      // A counted rep off the tempo keeps the points but not the streak.
      s.streak = rating === 'GOOD' ? 0 : s.streak + 1
      s.best = Math.max(s.best, s.streak)
      if (onTempo) s.onTempo++
      const won = BASE[rating] * multiplier(s.streak)
      s.points += won
      s.share[set] = Math.min(1, s.share[set] + SHARE[rating] / round[set].goal)
      return won
    },
    // More reps than the dancer did: still a rep, but no points and no stars.
    extra() { s.reps++; s.counts.GOOD++; s.streak = 0 },
    miss() { s.missed++; s.streak = 0 },
    // Five stars for the whole round; a set not reached counts as nothing.
    stars() { const x = s.share.reduce((a, b) => a + b, 0) / round.length; return [.12, .32, .52, .7, .86].filter((v) => x >= v).length },
    progress() { return s.share.reduce((a, b) => a + b, 0) / round.length },
  }
}
