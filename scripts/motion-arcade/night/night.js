// Night Shift, the app's own game (owner, 2026-12-26), on the Motion Arcade's camera tracker. A see-through neon dancer
// in the middle, where the athlete is, shows the tempo; the coach stands full size on the right, moves with the set and
// reacts with Pad Work's portrait gestures; the ribbon at the bottom is the same track with the player's depth on it. The rules are in chamber.mjs, the sound in audio.mjs, the moving gym in stage.mjs.
import { MOVES, STYLES, LEVELS, SETS, makeRound, makeSet, trackAt, judge, scorer, multiplier } from './chamber.mjs?v=17'
import { createAudio, BEAT } from './audio.mjs?v=17'
import { createStage, W, H, RING } from './stage.mjs?v=17'
/* eslint-disable import/no-unresolved -- resolved in the package: these files are the arcade's own, next to this one there */
import { createRange, inspectFrame } from './range.mjs?v=15'
import { fitnessCamera } from './capture.mjs?v=17'
import { framing } from './framing.mjs?v=17'
import { portrait, palette, cues } from './coach.mjs?v=15'
import { cameraHelp, explain, startup } from '../camera.mjs?v=15'
/* eslint-enable import/no-unresolved */

const $ = (id) => document.getElementById(id)
const q = new URLSearchParams(location.search)
const level = ['0', '1', '2'].includes(q.get('level')) ? Number(q.get('level')) : 0
const who = q.get('coach') === 'f' ? 'f' : 'm'
const TOL = LEVELS[level].tolerance
const PHASES = [['LOWER', '#56d8ff', 'down'], ['HOLD', '#ffd268', 'hold'], ['LIFT', '#ff6fc1', 'up'], ['TOP', '#7ff5d0', '']]
const BLITZ = '#ff9d4d'
const main = $('game'), feed = $('feed'), video = feed.querySelector('video')
const audio = createAudio(who), help = cameraHelp($('cameraHelp')), face = portrait($('champ')), bust = portrait($('moodFace'))
// Slow tempos (a phase of 3 s or more) are counted out loud with a click: every second of lower, hold and lift.
const counted = (rep) => Math.max(rep.plan[0], rep.plan[1], rep.plan[2]) >= 3
// The coach's reactions: [portrait and pose in coach.mjs, the words under the portrait, the line's color].
const GESTURES = {
  ready: ['practice', 'SHOW ME ONE', '#9aefff'], perfect: ['perfect', 'ON TEMPO', '#76ffce'], nice: ['lift', 'NICE REP', '#ffd268'],
  streak: ['streak', 'ON FIRE', '#ffda59'], fast: ['fast', 'SLOW DOWN', '#ff9d8a'], slow: ['slow', 'PICK IT UP', '#ff9d8a'],
  short: ['partial', 'GO DEEPER', '#ff9d8a'], last: ['last', 'ONE MORE', '#ffda59'], lost: ['lost', 'PAUSED', '#9aefff'],
  back: ['recover', 'BACK IN VIEW', '#9aefff'], win: ['win', 'NICE SET', '#ffd268'],
}
const stage = createStage($('sky'), { onThunder: () => audio.thunder() })
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const text = (el, s) => { if (el.textContent !== s) el.textContent = s }

// ---- the round
let state = 'menu' // menu | opening | find | card | play | wait
let mode = '', cam = null, token = 0, round = [], score = null, at = 0, read = null, signal = null, kneeView = false
let t0 = 0, goAt = 0, slots = [], beat0 = performance.now(), count = -1, saidPhase = '', resumeRep = 0, waitWhy = '', setEnd = 0, misses = 0
let fit = null, fitKey = '', fitSince = 0, fitSaid = '', fitSaidAt = 0
let hint = '', hintUntil = 0, seenJoints = '', depth = 0, trail = [], foundAt = 0, mood = '', moodAt = 0, moodUntil = 0, beatNow = null
const align = (t) => beat0 + Math.ceil((t - beat0) / (BEAT * 1000)) * BEAT * 1000
const set = () => round[at]

function show(next) {
  state = next
  const on = next !== 'menu'
  document.body.classList.toggle('training', on)
  $('setup').hidden = on; $('end').hidden = !on
  $('hud').hidden = next === 'opening'
  $('sets').hidden = $('score').hidden = $('combo').hidden = !on || next === 'opening'
  feed.hidden = mode !== 'camera' || !on
  if (next !== 'play' && next !== 'wait' && next !== 'find') moodUntil = 0
  beatNow = null
  $('ribbon').hidden = !(next === 'card' || next === 'play' || (next === 'wait' && waitWhy === 'short'))
  $('help').hidden = !(next === 'opening' || next === 'find' || (next === 'wait' && waitWhy !== 'short'))
  $('card').hidden = next !== 'card'
  $('cue').hidden = !(next === 'card' || next === 'play' || (next === 'wait' && waitWhy === 'short'))
  $('drag').hidden = mode !== 'touch' || !['card', 'play'].includes(next) || at > 0
  $('joints').hidden = $('steady').hidden = mode !== 'camera' || next === 'opening'
  $('skip').hidden = next !== 'find'
  document.body.classList.toggle('lost', next === 'wait' && waitWhy !== 'short')
  layout()
}

async function start(kind) {
  const id = ++token
  mode = kind; round = makeRound(level); score = scorer(round); at = 0
  help.hide(); $('rate').style.opacity = 0
  audio.unlock()
  audio.preload(['get_ready', 'go', 'down', 'hold', 'up', 'last', 'next', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'squats', 'lunges', 'pushups', 'perfect', 'great'])
  beat0 = performance.now() + 250
  audio.intensity(0); audio.start(beat0)
  $('sets').replaceChildren(...round.map(() => { const i = document.createElement('i'); i.append(document.createElement('b')); return i }))
  hud()
  try { window.TMNightHost?.started(kind) } catch { /* outside the app */ }
  if (kind === 'touch') { find(); return }
  show('opening')
  text($('title'), ''); text($('helpTitle'), 'OPENING CAMERA'); text($('helpText'), 'Choose Allow when your phone asks. The video stays on this phone.')
  const failed = (code) => { if (id !== token) return; stop(); help.show(code); text($('demoHint'), explain(code)[0]) }
  try {
    const session = cam = fitnessCamera({
      video, canvas: $('bones'),
      onPhase: (p) => { if (id === token && state === 'opening' && startup[p]) { text($('helpTitle'), startup[p][0].toUpperCase()); text($('helpText'), startup[p][1]); layout() } },
      onFailure: failed,
      onFrame: (f) => { if (id === token && state !== 'opening') frame(f) },
    })
    await session.start()
    if (id !== token) { session.stop(); return }
    find()
  } catch (e) { failed(e.kind || 'camera') }
}

// A new movement: the camera learns this athlete's top and one full rep first. Not timed and not scored.
function find() {
  const m = MOVES[set().move]
  read = createRange(set().move); signal = { stage: 'setup', event: 'position', fraction: 0 }
  kneeView = false; hint = ''; hintUntil = 0; fit = null; fitSaid = ''; foundAt = performance.now(); trail = []; depth = 0
  audio.intensity(0)
  audio.say(at ? ['next', m.say] : [m.say, 'get_ready'], { now: true, wait: 2500 })
  if (mode === 'touch') { rehearse(); card(); return }
  cam.engine.selectExercise(set().move); cam.resetLevel(set().move !== 'PUSHUP')
  show('find'); gesture('ready', 2600)
}
// The touch test has no camera: teach the same counter a made-up top and one made-up full rep.
const finger = (d) => ({ y: .3 + .2 * d, size: .5, angle: 170 - 90 * d, split: .3 * d, top: d < .1 })
function rehearse() {
  const now = performance.now()
  for (let t = -4200; t <= -20; t += 30) {
    const x = (t + 3200) / 1000
    read.step(now + t, finger(x < 0 ? 0 : x < 1 ? x : x < 1.4 ? 1 : x < 2.4 ? 2.4 - x : 0))
  }
}

function card() {
  const { style, move } = set()
  goAt = align(performance.now() + 4700); t0 = goAt; count = -1; saidPhase = ''; misses = 0
  slots = set().reps.map(() => 0); trail = []; setEnd = 0; hint = ''
  text($('cardTop'), `SET ${at + 1} OF ${SETS} · ${MOVES[move].name}`)
  text($('cardName'), style.name); text($('cardHint'), style.hint)
  $('tempo').replaceChildren(...(style.plan ? style.plan.map((s, k) => [s, k]).filter(([s]) => s).map(([s, k]) => {
    const i = document.createElement('i'); i.style.setProperty('--c', PHASES[k][1]); i.textContent = `${['DOWN', 'HOLD', 'UP'][k]} ${s}s`; return i
  }) : [Object.assign(document.createElement('i'), { textContent: `${set().length} SECONDS`, style: `--c:${BLITZ}` })]))
  text($('title'), ''); $('title').append(MOVES[move].name, Object.assign(document.createElement('small'), { textContent: style.name }))
  audio.intensity(1); audio.say(style.say, { wait: 2600 })
  show('card')
}

// Tracking stopped, or a rep came up short: the track waits at the top instead of running away.
function wait(why, rep) {
  if (state !== 'play') return
  waitWhy = why; resumeRep = Math.max(0, rep); goAt = waitAt = performance.now(); topSince = 0
  if (why !== 'short') audio.say('paused', { now: true }); else cueText('TOP', '', mode === 'touch' ? 'LIFT YOUR FINGER TO GO ON' : 'HOLD THE TOP FOR A MOMENT')
  show('wait'); gesture(why === 'short' ? 'short' : 'lost', why === 'short' ? 2600 : Infinity)
}
function resume() {
  const s = set(), now = performance.now()
  if (s.reps.length && resumeRep >= s.reps.length) { next(); return }
  const held = goAt - t0
  goAt = align(now + (waitWhy === 'short' ? 900 : 1900))
  t0 = s.reps.length ? goAt - s.reps[resumeRep].start * 1000 : goAt - held
  count = -1; saidPhase = ''; trail = []
  if (waitWhy !== 'short') audio.say('get_ready', { now: true })
  show('play')
  if (waitWhy !== 'short') gesture('back')
}

function next() {
  if (at + 1 >= round.length) { finish('ROUND CLEAR'); return }
  const good = score.state.share[at]
  at++
  if (good >= .75) audio.say(good >= .95 ? 'perfect' : 'great', { wait: 900 })
  if (round[at].move === round[at - 1].move) card(); else find()
}
function stop() {
  token++; cam?.stop(); cam = null; audio.stop(); video.srcObject = null
  $('bones').getContext('2d').clearRect(0, 0, 9999, 9999); $('rate').style.opacity = 0
  text($('demoHint'), menuHint); show('menu')
}
function finish(why) {
  if (state === 'menu') return
  const s = score.state, kind = mode, stars = score.stars()
  stop()
  if (!s.reps && why !== 'ROUND CLEAR') return
  const clear = why === 'ROUND CLEAR'
  text($('clearTitle'), clear ? ['SHIFT DONE', 'SHIFT DONE', 'GOOD SHIFT', 'STRONG SHIFT', 'NIGHT BOSS', 'PERFECT NIGHT'][stars] : 'SHIFT ENDED')
  $('stars').setAttribute('aria-label', `${stars} of 5 stars`)
  $('stars').replaceChildren(...[0, 1, 2, 3, 4].map((i) => { const e = document.createElement('i'); if (i < stars) { e.className = 'on'; e.style.animationDelay = `${.25 + i * .22}s` } return e }))
  text($('big'), s.points.toLocaleString('en-US'))
  text($('bestLine'), kind === 'camera' ? best(s.points) : 'Touch test: not saved')
  $('tiles').replaceChildren(...[['REPS', s.reps], ['ON TEMPO', s.onTempo], ['BEST STREAK', s.best]].map(([k, v]) => {
    const e = document.createElement('div'), b = document.createElement('b'); b.textContent = v; e.append(b, k); return e
  }))
  $('result').showModal()
  try { window.TMNightHost?.result({ mode: kind, level, reps: s.reps, onTempo: s.onTempo, best: s.best, points: s.points, missed: s.missed, stars, ending: why }) } catch { /* outside the app */ }
  if (stars >= 3) audio.cheer()
  audio.say(clear ? 'good' : 'done', { now: true, wait: 3000 })
}
function best(points) {
  const key = `tm-night-best-${level}`
  let old = 0
  try { old = Number(localStorage.getItem(key)) || 0; if (points > old) localStorage.setItem(key, String(points)) } catch { /* private mode */ }
  return points > old ? (old ? `New best! It was ${old.toLocaleString('en-US')}` : 'Your first score to beat') : `Best at this level: ${old.toLocaleString('en-US')}`
}

// ---- counting
function frame(f) {
  const move = set().move
  const check = inspectFrame(f, move, kneeView)
  fit = framing(f.lm, move, f.aspect || .75)
  // Every body point in view, in the middle of the circle, before the top position is learned (as Pad Work asks).
  if (state === 'find' && read.stage === 'setup' && !fit.ok) check.sample = null
  else if (check.sample?.kneeView && !kneeView) {
    // Feet out of view: a knee view has its own scale, so it may only begin while a range is being learned.
    if (state === 'find' && read.stage === 'setup') { kneeView = true; read = createRange(move) } else check.sample = null
  }
  if (state !== 'play') joints(check, fit)
  feedRange(f.t, check.sample)
}
function joints(check, fit) {
  if (check.hint && performance.now() > hintUntil) hint = check.hint; else if (!check.hint && performance.now() > hintUntil) hint = ''
  const key = fit.parts.map((j) => j.name + j.seen).join()
  if (key === seenJoints) return
  seenJoints = key
  $('joints').replaceChildren(...fit.parts.map((j) => { const s = document.createElement('span'); s.className = j.seen ? 'seen' : ''; s.textContent = (j.seen ? '✓ ' : '') + j.name; return s }))
}
function feedRange(t, sample) {
  const r = read.step(t, sample)
  if (r.event === 'gap') return
  react(r, t)
}
function react(r, t) {
  signal = r; depth = r.calibrated ? Math.min(1.12, r.depth) : Math.min(1, r.practiceDrop * 2.2)
  const now = performance.now()
  if (r.event === 'baseline') { cam?.lockLevel(); if (state === 'find') audio.say('one', { now: true }) }
  if (r.event === 'moved') { cam?.resetLevel(set().move !== 'PUSHUP'); if (state === 'play' || state === 'wait' || state === 'card') find(); hint = 'The picture moved. Hold still to set your range again.'; hintUntil = now + 2500; return }
  if (r.event === 'calibrated' && state === 'find') { audio.hit('GREAT'); card(); return }
  if (r.event === 'restored' && state === 'wait') { resume(); return }
  // After a rep that was too shallow or too quick the counter is already 'ready' at the top, so it never says
  // 'restored'. Being at the top for a moment is enough: without this one short rep froze the round for good.
  if (state === 'wait' && r.stage === 'ready') {
    topSince = r.depth < .22 ? topSince || now : 0
    if (topSince && now - topSince > 380) { resume(); return }
  }
  if (r.event === 'lost' && state === 'play') { wait('lost', current()); return }
  if (state === 'find' && (r.event === 'partial' || r.event === 'timeout')) {
    hint = r.reason === 'joints' ? 'Keep your knees or elbows in view the whole way.' : r.reason === 'speed' ? 'A little slower, so the camera can follow.' : 'One full rep, all the way down and up.'
    hintUntil = now + 2600
  }
  if (state !== 'play' || now < goAt - 300) return
  if (r.event === 'partial' || r.event === 'timeout') {
    const k = current()
    if (slots[k] === 0) slots[k] = -1
    score.miss(); rate('MISS', r.reason === 'depth' ? 'GO DEEPER' : 'BACK TO THE TOP'); gesture('short')
    if (set().reps.length) wait('short', k + 1)
  }
  if (r.event === 'rep') rep(r.timing, t)
}
const current = () => (set().reps.length ? Math.max(0, trackAt(set(), (performance.now() - t0) / 1000).rep) : 0)
function rep(timing, t) {
  const s = set(), x = (t - t0) / 1000
  if (!s.reps.length) {
    score.rep(at, 'BLITZ', false); const n = ++count2; rate('BLITZ', '', 'GREAT!'); audio.hit('GREAT')
    if (n % 5 === 0) gesture(n % 10 ? 'nice' : 'streak')
    if (n <= 30) audio.say('n' + n, { now: true, wait: 400 })
    return
  }
  // The rep belongs to the beat it finished closest to. The counter reports it a little before the very top.
  const due = (r) => r.start + r.plan[0] + r.plan[1] + r.plan[2] * .78
  let k = 0
  s.reps.forEach((r, i) => { if (Math.abs(x - due(r)) < Math.abs(x - due(s.reps[k]))) k = i })
  if (slots[k] === 1) { score.extra(); rate('GOOD', 'FOLLOW THE DANCER'); audio.hit('GOOD'); hud(); return }
  slots[k] = 1; misses = 0
  const r = judge(timing, s.reps[k].plan, TOL, x - due(s.reps[k]))
  const won = score.rep(at, r.rating, r.onTempo)
  rate(r.rating, r.tip || `+${won}`); audio.hit(r.rating)
  const st = score.state.streak, secondLast = k === s.reps.length - 2
  gesture(r.tip.startsWith('SLOWER') ? 'fast' : r.tip.startsWith('FASTER') ? 'slow' : secondLast ? 'last'
    : st && st % 4 === 0 ? 'streak' : r.rating === 'PERFECT' ? 'perfect' : 'nice')
  audio.intensity(st >= 4 ? 2 : 1)
  // A counted set has the voice to itself: the count is what the athlete is moving to.
  if (!counted(s.reps[k])) {
    if (st && st % 6 === 0) audio.say(st % 12 ? 'perfect' : 'great', { wait: 500 })
    else if (secondLast) audio.say('last', { wait: 500 })
    else if (r.tip.startsWith('SLOWER')) audio.say('slow', { wait: 400 })
    else audio.say('n' + (k + 1), { wait: 300 })
  }
  hud()
}
let count2 = 0, rated = 0, topSince = 0, waitAt = 0
const COLORS = { PERFECT: '#ffd268', GREAT: '#7ff5d0', GOOD: '#9db8ff', MISS: '#ff8f8f', BLITZ: BLITZ }
function rate(kind, small, big) {
  const e = $('rate')
  e.replaceChildren(big || (kind === 'MISS' ? 'TOO SHORT' : kind + (kind === 'PERFECT' ? '!' : '')))
  if (small) e.append(Object.assign(document.createElement('small'), { textContent: small }))
  e.style.color = COLORS[kind]; rated = performance.now(); hud()
}
function gesture(name, ms = 1500) { mood = name; moodAt = performance.now(); moodUntil = moodAt + ms }
function drawMood(now) {
  const el = $('mood'), on = now < moodUntil && state !== 'menu' && state !== 'card'
  el.hidden = !on
  if (!on) return
  const [key, words, color] = GESTURES[mood]
  text($('moodText'), words); el.style.setProperty('--mood', color); el.classList.toggle('wide', mood === 'lost')
  bust(who, key, now - moodAt, calm)
}
function hud() {
  if (!score) return
  const s = score.state, m = multiplier(s.streak)
  text($('score'), s.points.toLocaleString('en-US'))
  $('sets').querySelectorAll('b').forEach((b, i) => { b.style.width = `${Math.round(s.share[i] * 100)}%` })
  $('combo').replaceChildren(s.streak > 1 ? `×${m}` : '', Object.assign(document.createElement('small'), { textContent: s.streak > 1 ? `${s.streak} STREAK` : '' }))
}

// ---- the clock: one step per screen refresh
let demo = null, demoAt = 0, last = performance.now(), slowFor = 0
const menuHint = 'Six sets of squats, lunges and push-ups. Every set gets a surprise tempo. Follow the dancer.'
function pickDemo(now) {
  const ids = Object.keys(MOVES), n = demo ? demo.n + 1 : 0, styles = STYLES.filter((s) => s.plan)
  demo = { n, set: makeSet(ids[n % 3], styles[(n * 4) % styles.length], 0) }; demoAt = now
  text($('title'), ''); $('title').append(demo.set.style.name, Object.assign(document.createElement('small'), { textContent: `${MOVES[demo.set.move].name} · ${demo.set.style.hint}` }))
}
function tick(now) {
  requestAnimationFrame(tick)
  const dt = now - last; last = now
  // Slow phone: fewer frames in the background, never a still one.
  slowFor = dt > 42 && dt < 400 ? slowFor + dt : Math.max(0, slowFor - dt * 2)
  if (slowFor > 2500) stage.slow()
  const beat = (((now - beat0) / 1000 / BEAT) % 1 + 1) % 1
  let goal = { depth: 0, phase: -1, left: 0, rep: 0 }, move = 'SQUAT', color = '#c65cff', power = 0, flip = false
  if (state === 'menu') {
    if (!demo || now - demoAt > demo.set.reps[1].end * 1000 + 300) pickDemo(now)
    move = demo.set.move; goal = trackAt(demo.set, (now - demoAt) / 1000)
    if (goal.phase >= 0 && goal.phase < 3) color = PHASES[goal.phase][1]
  } else if (state !== 'opening') {
    move = set().move
    if (mode === 'touch') touchStep(now)
    else if (read && now - Math.max(read.last, foundAt) > 700 && signal?.event !== 'lost') react(read.lost(), now)
    if (state === 'card' || state === 'play') { goal = play(now); color = goal.color; power = 1 } else if (state === 'find') goal = trackAt(practice[move], ((now - foundAt) / 1000) % practice[move].reps[0].end)
    // In full view and still not back at the learned top after 7 s: they moved. Learn the range again, never wait for ever.
    if (state === 'wait' && mode === 'camera' && now - waitAt > 7000 && now - read.last < 300 && fit?.ok && depth < .5) find()
    if (state === 'find' || state === 'wait') guide(now)
  }
  if (goal.rep % 2 && move === 'LUNGE') flip = true
  document.documentElement.style.setProperty('--phase', color)
  stage.draw(now / 1000, beat, color, power)
  drawDancer(move, goal.depth, flip, beat, color, state === 'wait' && waitWhy !== 'short' ? .45 : 1)
  drawCoach(move, now); drawMood(now)
  if (!$('ribbon').hidden) drawRibbon(now)
  const age = now - rated
  $('rate').style.opacity = state !== 'menu' && age < 1000 ? Math.min(1, (1000 - age) / 300) : 0
}
const practice = Object.fromEntries(Object.keys(MOVES).map((m) => [m, makeSet(m, STYLES[0], 0)]))

function play(now) {
  const s = set(), x = (now - t0) / 1000, lead = (goAt - now) / 1000, cue = $('cue')
  cue.classList.toggle('blitz', state === 'play' && !s.reps.length)
  if (state === 'card' && lead <= 0) {
    count2 = 0
    if (signal && signal.stage !== 'ready') { state = 'play'; goAt = now; wait('lost', 0); return { depth: 0, color: PHASES[3][1], rep: 0 } }
    show('play'); audio.say('go', { now: true })
  }
  if (lead > 0) {
    const n = Math.ceil(lead)
    if (n !== count && n <= 3) { audio.tick(false); cueText('GET READY', String(n)) } else if (n > 3) cueText('GET READY')
    count = n
    return { depth: 0, color: PHASES[3][1], rep: 0 }
  }
  if (!s.reps.length) {
    const left = Math.max(0, s.length - x)
    if (Math.ceil(left) !== count) { count = Math.ceil(left); if (count <= 3 && count > 0) audio.tick(false); if (count === Math.floor(s.length / 2)) audio.say('halfway', { wait: 400 }) }
    cueText('REPS', String(count2)); cue.style.setProperty('--left', `${100 * left / s.length}%`) // the number is the reps, the bar is the time
    if (left <= 0) { audio.tick(true); next() }
    return { depth: trackAt(practice[s.move], (x * 2.1) % practice[s.move].reps[0].end).depth, color: BLITZ, rep: Math.floor(x / 2.2) }
  }
  s.reps.forEach((r, i) => {
    if (slots[i] === 0 && x > r.end + .7) {
      slots[i] = -1; score.miss(); hud()
      if (++misses >= 2) { audio.say('keep', { wait: 400 }); misses = 0; rate('GOOD', 'MATCH THE DANCER', 'KEEP MOVING') }
    }
  })
  if (x >= s.length) {
    if (!setEnd) setEnd = now
    cueText('')
    if (slots.at(-1) !== 0 && now - setEnd > 700) { next(); return { depth: 0, color: PHASES[3][1], rep: 0 } }
    return { depth: 0, color: PHASES[3][1], rep: s.reps.length - 1 }
  }
  const g = trackAt(s, x), [name, color, say] = PHASES[g.phase]
  const len = s.reps[g.rep].plan[g.phase]
  beatNow = { phase: g.phase, done: len ? 1 - g.left / len : 1 }
  const second = Math.max(1, Math.min(len, Math.floor(len - g.left + 1e-6) + 1)), count3 = g.phase < 3 && counted(s.reps[g.rep]) ? second : 0
  if (g.phase === 3) cueText(name, '', `REP ${g.rep + 1} OF ${s.reps.length}`); else cueText(name, g.phase === 1 ? '' : String(second)) // a hold is not counted
  const key = g.rep + ':' + g.phase + ':' + count3
  if (key !== saidPhase) {
    saidPhase = key
    if (count3) {
      // 'Down, 1 ... 2 ... 3', then 'Up, 1 ... 5': a click on every second, higher on the way up.
      audio.click(g.phase === 2)
      if (g.phase !== 1) audio.say(count3 === 1 ? [say, 'n1'] : 'n' + count3, { now: true, wait: count3 === 1 ? 700 : 500 })
      else if (count3 === 1) audio.say(say, { now: true, wait: 500 })
    } else if (say && g.rep < resumeRep + 2) audio.say(say, { now: true, wait: 250 }) // the first two reps are called out
  }
  cue.style.opacity = 1
  return { ...g, color }
}
// A word, one number, a short note: never two numbers.
function cueText(word, number = '', note = '') {
  const c = $('cue'), key = [word, number, note].join('|')
  if (c.dataset.key === key) return
  c.dataset.key = key
  c.replaceChildren(...[['b', word], ['span', number], ['small', note]].filter(([, t]) => t !== '').map(([tag, t]) => Object.assign(document.createElement(tag), { textContent: t })))
}
function guide(now) {
  const m = MOVES[set().move], r = signal, lost = r.event === 'lost' || (state === 'find' && r.stage === 'setup' && r.fraction === 0)
  const step = r.stage === 'practice', seen = $('joints').childElementCount > 0 && !$('joints').querySelector('span:not(.seen)')
  // Camera setup, as in Pad Work: red or yellow until the athlete is whole and centred, green while the top is read.
  const setting = mode !== 'touch' && state === 'find' && r.stage === 'setup', adjust = setting && !!fit && !fit.ok
  const level = adjust ? fit.level : setting && fit ? 'green' : ''
  if ($('help').dataset.level !== level) { $('help').dataset.level = level; feed.dataset.level = level }
  const key = adjust ? fit.say : ''
  if (key !== fitKey) { fitKey = key; fitSince = now; if (!key) fitSaid = '' }
  if (key && key !== fitSaid && now - fitSince > 400 && now - fitSaidAt > 2600 && now - foundAt > 2800) { fitSaid = key; fitSaidAt = now; audio.say(key, { now: true }) }
  text($('helpTitle'), adjust ? fit.prompt : state === 'wait' ? 'PAUSED' : step ? 'NOW DO ONE FULL REP' : `${m.name}: HOLD THE TOP`)
  text($('helpText'), adjust ? fit.tip : hint && (lost || now < hintUntil) ? hint : state === 'wait' ? 'Hold the top for a moment. Your score is saved.' : step ? 'Down and up at your own speed. This one is not scored.' : seen ? (set().move === 'PUSHUP' ? 'Arms straight. Hold still for a second.' : 'Stand tall. Hold still for a second.') : m.place)
  text($('moodLine'), lost && !seen ? 'Step back into view.' : 'Hold the top for a moment.')
  $('steady').firstElementChild.style.width = `${Math.round(100 * (step ? Math.min(1, depth) : r.fraction || 0))}%`
  if (video.videoWidth && feed.dataset.ratio !== `${video.videoWidth}x${video.videoHeight}`) { feed.dataset.ratio = `${video.videoWidth}x${video.videoHeight}`; layout() }
}

// ---- touch test
let press = null, slide = 0
main.addEventListener('pointerdown', (e) => { if (mode === 'touch' && ['card', 'play', 'wait'].includes(state) && !e.target.closest('button')) press = { y: e.clientY - slide * reach(), id: e.pointerId, now: e.clientY } })
addEventListener('pointermove', (e) => { if (press?.id === e.pointerId) press.now = e.clientY })
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (press?.id === e.pointerId) press = null })
const reach = () => main.clientHeight * .26
let stepped = 0
function touchStep(now) {
  const want = press ? Math.max(0, Math.min(1.05, (press.now - press.y) / reach())) : 0
  slide += (want - slide) * (press ? .5 : .16)
  if (slide < .004) slide = 0
  if (read && now - stepped > 15) { stepped = now; feedRange(now, finger(slide)) }
}

// ---- pictures
const picture = (src) => { const i = new Image(); i.src = new URL(src, import.meta.url).href; return i }
const dancers = Object.fromEntries(Object.entries(MOVES).map(([k, m]) => [k, picture(`./dancer-${m.art}.webp`)]))
const CELLS = 14
// The coach's art keeps its own drawing; only the skin tone correction of the original game is applied, once.
function toned(img, w, h) {
  let out = null
  return () => {
    if (out || !img.complete || !img.naturalWidth) return out
    out = document.createElement('canvas'); out.width = w; out.height = h
    const c = out.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h)
    try { const d = c.getImageData(0, 0, w, h); palette(d.data, who); c.putImageData(d, 0, 0) } catch { /* keep it as drawn */ }
    return out
  }
}
const idle = toned(picture(`./${who}.webp`), 591, 665), poses = toned(picture(`./${who}-poses.webp`), 1152, 768)
const box = {}
function place(el, x, y, w, h) {
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` })
  if (el instanceof HTMLCanvasElement) { const k = Math.min(2, devicePixelRatio || 1); el.width = Math.round(w * k); el.height = Math.round(h * k); el.getContext('2d').setTransform(k, 0, 0, k, 0, 0) }
}
function layout() {
  const w = main.clientWidth, h = main.clientHeight
  if (!w || !h) return
  const menu = state === 'menu', touch = mode === 'touch', full = w - 8, ratio = W / H
  const big = !touch && (state === 'opening' || state === 'find' || (state === 'wait' && waitWhy !== 'short')), r = (video.videoWidth || 3) / (video.videoHeight || 4)
  const helpH = $('help').offsetHeight
  // The whole gym is always in view, as wide as the screen: never cropped. On a short screen the track under it gets
  // thinner and the word and number go side by side before the picture gives up any width.
  let top = 64, ph = full / ratio
  const spare = h - 62 - top - ph - (touch ? 20 : 0), ribbon = Math.max(56, Math.min(110, h * .18, spare - 112)), track = h - ribbon - 62
  if (menu) { const free = h - $('setup').offsetHeight - 70; ph = Math.min(ph, Math.max(90, free)); top = 62 + Math.max(0, (free - ph) / 2) }
  else if (big && h - 62 - helpH - 22 - top - ph < 140) ph = 0 // no room for both: the camera picture matters more while it is being set up
  else ph = Math.max(90, Math.min(ph, track - top - (touch ? 76 : 104))) // a camera round keeps room for the athlete's picture
  const pw = ph * ratio, under = top + ph
  $('panel').hidden = !ph; document.body.classList.toggle('nopanel', !ph)
  Object.assign($('panel').style, { left: `${(w - pw) / 2}px`, top: `${top}px`, width: `${pw}px`, height: `${ph}px` })
  $('hud').style.top = menu ? `${top - 62}px` : '0'
  // The dancer on the floor ring, where the athlete stands; the coach at the far right, at the arcade's size.
  const size = ph * .66
  place($('dancer'), pw * RING[0] / W - size / 2, ph * .885 - size, size, size)
  coachTall = ph * .89
  const room = coachTall * TALLEST
  place($('coach'), pw * .87 - room / 2, ph * .965 - room, room, room)
  place($('ghost'), pw * RING[0] / W - size / 2, ph * .885 - size, size, size)
  $('dancer').style.opacity = state === 'card' ? '0' : state === 'play' ? '.92' : '.78'
  place($('ribbon'), 0, track, w, ribbon)
  $('drag').style.top = `${track - 22}px`
  let side = 0
  if (big) {
    // The help card and the bottom buttons keep their room, the camera picture takes the rest.
    const fh = Math.max(110, Math.min((w - 24) / r, h - 62 - helpH - 20 - under)), fw = fh * r
    Object.assign(feed.style, { left: `${(w - fw) / 2}px`, top: `${under + 8}px`, width: `${fw}px`, height: `${fh}px` })
    $('help').style.top = `${under + fh + 14}px`
  } else {
    const fh = Math.min(track - under - 14, w * .42 / r), fw = fh * r
    Object.assign(feed.style, { left: '8px', top: `${under + 7}px`, width: `${fw}px`, height: `${fh}px` })
    $('help').style.top = `${under + 8}px`
    if (!touch) side = fw + 8
  }
  const room2 = track - under - (touch ? 20 : 0)
  Object.assign($('cue').style, { left: `${side}px`, top: `${under}px`, height: `${room2}px` })
  const row = room2 < 112
  $('cue').classList.toggle('row', row)
  $('cue').style.setProperty('--n', `${row ? Math.min(64, room2 - 6) : Math.min(128, room2 - 46)}px`)
  coachKey = '' // a resized canvas is an empty one
  Object.assign(box, { w, h, ribbon, pw })
}
new ResizeObserver(layout).observe(main); new ResizeObserver(() => { if (!$('help').hidden) layout() }).observe($('help')); new ResizeObserver(() => { if (state === 'menu') layout() }).observe($('setup'))
video.addEventListener('resize', layout)

function figure(el, move, d, flip, alpha) {
  const c = el.getContext('2d'), s = parseFloat(el.style.width) || 0, img = dancers[move]
  c.clearRect(0, 0, s, s)
  if (!img.naturalWidth || !s) return
  const cell = img.naturalHeight, x = Math.max(0, Math.min(1, d)) * (CELLS - 1), i = Math.min(CELLS - 2, Math.floor(x)), f = x - i
  c.save()
  if (flip) { c.translate(s, 0); c.scale(-1, 1) }
  // Two neighbouring frames add up to one full picture, so slow reps move smoothly.
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = (1 - f) * alpha; c.drawImage(img, i * cell, 0, cell, cell, 0, 0, s, s)
  if (f > .01) { c.globalAlpha = f * alpha; c.drawImage(img, (i + 1) * cell, 0, cell, cell, 0, 0, s, s) }
  c.restore()
}
// In a round the purple figure is the athlete: the camera (or the finger) moves it. The pale guide behind it keeps the
// tempo, so being in time looks like the two becoming one. Outside a round the purple figure shows the movement.
let mine = 0
function drawDancer(move, goal, flip, beat, color, alpha) {
  const own = state === 'play' || state === 'wait', el = $('dancer'), guide = $('ghost')
  mine = own ? mine + (Math.min(1, depth) - mine) * .45 : 0
  figure(el, move, own ? mine : goal, flip, alpha)
  // While the camera is set up the figure stands where the athlete stands: walk it onto the floor ring.
  el.style.translate = mode !== 'touch' && state === 'find' && fit ? `${Math.round(fit.offset * 34)}%` : ''
  guide.hidden = state !== 'play'
  if (state === 'play') figure(guide, move, goal, flip, 1)
  const timed = state === 'play' && set().reps.length > 0, close = !timed || Math.abs(mine - goal) < .2
  const glow = (calm ? 8 : 6 + 10 * Math.exp(-beat * 4)) * (close ? 1 : .4)
  el.style.filter = `brightness(${close ? 1.55 : 1.15}) drop-shadow(0 0 ${glow.toFixed(1)}px ${color})`
}
let coachKey = '', coachTall = 0
// The arcade's pose sheet: 0 kneeling and pointing, 1 kneeling and shouting, 2 squat, 3 lunge, 4 arm up, 5 thumbs up.
// Their sizes against the standing figure are the arcade's (it drew them 62, 64, 79, 73, 95 and 91 % of its stage).
const POSE_SIZE = [62, 64, 79, 73, 95, 91].map((n) => n / 89), TALLEST = 95 / 89
function bodyPose(key, push, low) {
  if (['lower', 'hold', 'practice', 'partial'].includes(key)) return low
  if (push && ['ready', 'perfect', 'lift', 'last', 'streak'].includes(key)) return key === 'ready' ? 2 : 1
  return cues[key][3]
}
// Which pose (-1: standing). The coach moves with the set; a reaction takes over for a moment.
function coachFrame(move, now) {
  if (state === 'menu' || state === 'opening') return -1
  const push = move === 'PUSHUP', low = push ? 0 : move === 'LUNGE' ? 3 : 2
  if (now < moodUntil && state !== 'card') {
    const key = GESTURES[mood][0]
    if (['partial', 'practice', 'lost', 'recover'].includes(key) || (['perfect', 'streak', 'last', 'win'].includes(key) && now - moodAt < 600)) return bodyPose(key, push, low)
  }
  if (state === 'card') return push ? 2 : -1
  if (state !== 'play') return push ? 1 : -1
  if (!beatNow) return depth > .5 ? low : push ? 1 : -1 // a blitz follows the athlete
  if (beatNow.phase === 2) return push ? 1 : 4
  if (beatNow.phase === 3) return push ? 1 : -1
  return beatNow.phase === 0 && beatNow.done < .16 ? (push ? 2 : -1) : low
}
// The standing figure blinks, as in the arcade (its eyelid positions, at half the size).
let shut = null
function blinked(img) {
  if (shut) return shut
  shut = document.createElement('canvas'); shut.width = img.width; shut.height = img.height
  const c = shut.getContext('2d'); c.drawImage(img, 0, 0)
  for (const [x, y, tilt] of who === 'm' ? [[601, 133, .31], [644, 141, -.22]] : [[575, 164, .29], [619, 170, -.26]]) {
    c.save(); c.translate(x / 2, y / 2); c.rotate(tilt); c.scale(.5, .5)
    c.fillStyle = who === 'm' ? '#a95030' : '#bd6d49'; c.beginPath(); c.ellipse(0, 0, 11, 4.8, 0, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#240f1a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-10, 0); c.quadraticCurveTo(0, 5, 10, 0); c.stroke(); c.restore()
  }
  return shut
}
function drawCoach(move, now) {
  const el = $('coach'), s = parseFloat(el.style.width) || 0, n = coachFrame(move, now)
  const lids = n < 0 && !calm && now % 3750 < 135
  let img = n < 0 ? idle() : poses()
  const key = `${n}:${s}:${lids}:${!!img}`
  if (!img || !s || key === coachKey) return
  coachKey = key
  const c = el.getContext('2d'); c.clearRect(0, 0, s, s)
  if (n < 0) {
    if (lids) img = blinked(img)
    const w = coachTall * 591 / 665
    c.drawImage(img, (s - w) / 2, s - coachTall, w, coachTall)
    return
  }
  const side = coachTall * POSE_SIZE[n]
  // A wide pose (the lunge reaches out) is moved in so the screen edge never cuts it.
  const reach = n === 3 ? (who === 'f' ? .43 : .38) : .31, mid = Math.min(s / 2, box.pw - side * reach - 2 - parseFloat(el.style.left))
  c.save(); c.translate(mid, s - side)
  if (n === 3 && who === 'f') c.scale(-1, 1) // she points towards the middle, as he does
  c.drawImage(img, n % 3 * 384, Math.floor(n / 3) * 384, 384, 384, -side / 2, 0, side, side)
  c.restore()
}
function drawRibbon(now) {
  const c = $('ribbon').getContext('2d'), { w, ribbon: h } = box, s = set(), x = (now - t0) / 1000, px = Math.min(82, w / 5), mid = w * .3
  const y = (d) => 12 + d * (h - 24)
  c.clearRect(0, 0, w, h)
  c.fillStyle = '#0a0414c4'; c.fillRect(0, 0, w, h)
  c.strokeStyle = '#ffffff1c'; c.lineWidth = 1
  for (const d of [0, 1]) { c.beginPath(); c.moveTo(0, y(d)); c.lineTo(w, y(d)); c.stroke() }
  const from = state === 'wait' ? resumeRep : 0, clock = state === 'wait' && s.reps.length ? s.reps[Math.min(from, s.reps.length - 1)].start - .5 : x
  c.lineCap = 'round'; c.lineJoin = 'round'
  if (s.reps.length) {
    for (const [i, r] of s.reps.entries()) {
      if ((r.end - clock) * px < -mid || (r.start - clock) * px > w - mid) continue
      let t = r.start
      r.plan.forEach((len, k) => {
        if (!len) return
        c.beginPath()
        for (let j = 0, n = k === 1 ? 1 : 14; j <= n; j++) { const at2 = t + len * j / n; c.lineTo(mid + (at2 - clock) * px, y(trackAt(s, Math.min(at2, t + len - .001)).depth)) }
        const done = slots[i], past = t + len < clock
        c.globalAlpha = past ? .35 : 1
        c.strokeStyle = PHASES[k][1] + '44'; c.lineWidth = 17; c.stroke()
        c.strokeStyle = done === -1 ? '#ff8f8f' : PHASES[k][1]; c.lineWidth = 5; c.stroke()
        t += len
      })
      c.globalAlpha = 1
    }
  }
  if (state === 'play') { trail.push([now, depth]); while (trail.length && now - trail[0][0] > 1500) trail.shift() }
  c.beginPath(); for (const [t, d] of trail) c.lineTo(mid - (now - t) / 1000 * px, y(d))
  c.strokeStyle = '#ffffffb0'; c.lineWidth = 2.5; c.stroke()
  c.strokeStyle = '#ffffff66'; c.lineWidth = 2; c.beginPath(); c.moveTo(mid, 4); c.lineTo(mid, h - 4); c.stroke()
  c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 12; c.beginPath(); c.arc(mid, y(Math.min(1.05, depth)), 9, 0, 7); c.fill(); c.shadowBlur = 0
  c.font = "700 12px 'Chakra Petch',sans-serif"; c.fillStyle = '#ffffffb8'; c.textAlign = 'left'
  c.fillText('YOU', mid + 14, y(Math.min(1, depth)) + (depth > .5 ? -8 : 18))
}

// ---- controls
const again = () => { $('result').close(); start(mode || 'touch') }
$('start').onclick = () => start('camera')
$('touch').onclick = () => start('touch')
$('end').onclick = () => finish('SESSION ENDED')
$('skip').onclick = () => {
  const move = set().move
  while (at < round.length && round[at].move === move) at++
  if (at >= round.length) { at = round.length - 1; finish('ROUND CLEAR') } else find()
}
$('again').onclick = again
$('back').onclick = () => $('result').close()
$('result').addEventListener('close', () => audio.stop())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (state === 'play') wait('lost', current()); audio.suspend() } else if (state !== 'menu') { beat0 = performance.now(); audio.resume(); audio.start(beat0) }
})
addEventListener('pagehide', () => { if (state !== 'menu') stop() })
text($('demoHint'), menuHint)
face(who, 'win', 9999, calm); setInterval(() => { if ($('result').open) face(who, 'win', performance.now() % 1600, calm) }, 150)
show('menu'); requestAnimationFrame(tick)
