// Pad Work inside the Training Mode app (packaged as padwork/tailor.mjs by scripts/package-motion-arcade.mjs).
// The owner's cut (2026-12-25): the menu keeps the coach, the athlete's level, the stance and the start buttons.
//   - No move preview, gym picker or sound switch. Sound is on from the first tap, the gym is drawn at random.
//   - No difficulty pick: the app sends it (?difficulty=, from the athlete's XP; data/gameLevel.js).
//   - Camera help shows only when something is wrong with the camera.
// Hands-free and the recorded coach (2026-12-26):
//   - Every spoken line plays from the app's recorded bank (lines.mjs), in the app's Coach Voice (?voice=).
//   - After a camera round the camera stays on for 45 s: a raised hand (raise.mjs) starts the next round.
// Only the embedded page is changed; nothing here runs when the page is not inside the app.
// The embedded page's own names (its classic scripts share them with this module). The imports are the packaged names.
/* eslint-disable no-unused-vars, import/no-unresolved */
/* global state:writable, mode, sound, audio, v, tracker, cameraSession, warming, warmDone:writable, warmStep:writable, active:writable, reaction:writable, out:writable,
   lastVideo:writable, detectAt:writable, setup, results, resetPose, hideGuide, setCue, setHand */
import { PAD_LINES, clipKey, phrases } from './lines.mjs'
import { createRaise } from './raise.mjs'

const d = document.documentElement
const q = new URLSearchParams(location.search)
const $ = (id) => document.getElementById(id)

if (d.getAttribute('data-embed') === 'app') {
  const css = document.createElement('style')
  css.dataset.tm = 'pad-tailor'
  css.textContent = ['#poseMenu', 'label.gymPick', '#drillBlurb', '#tmSoundField', '#sound', '#comboControls .tmSeg', '#comboControls .tmLabel em', '#cameraHelp:not([open]):not([data-issue])']
    .map((s) => `html[data-embed] ${s}`).join(',') + '{display:none!important}'
    + '#tmLevel{font:600 15px/1.45 Barlow,system-ui,sans-serif;color:#fff}'
  document.head.append(css)

  // The level the app sent. A level this phone stored from the old picker never wins.
  const difficulty = ['easy', 'normal', 'hard'].includes(q.get('difficulty')) ? q.get('difficulty') : 'easy'
  window.setComboTier?.(difficulty)
  const box = $('comboControls')
  if (box) {
    const label = box.querySelector('.tmLabel')
    if (label) label.textContent = 'YOUR LEVEL'
    const line = document.createElement('p')
    line.id = 'tmLevel'
    const now = { easy: 'Easy · 2 to 3 strikes a combo.', normal: 'Normal · 2 to 4 strikes a combo.', hard: 'Hard · 2 to 6 strikes a combo.' }[difficulty]
    const nextAt = Number(q.get('next'))
    const then = difficulty === 'hard' ? 'Top level.' : nextAt > 1 ? `${difficulty === 'easy' ? 'Normal' : 'Hard'} unlocks at athlete level ${nextAt}.` : ''
    line.textContent = `${now} ${then}`.trim()
    box.querySelector('.tmSeg')?.after(line)
  }

  // A new gym each time the menu comes up.
  const picker = $('venueChoice')
  const roll = () => {
    if (!picker) return
    picker.value = ['merged', 'ring', 'cage'][Math.floor(Math.random() * 3)]
    picker.dispatchEvent(new Event('change'))
  }
  let phase = d.getAttribute('data-phase')
  new MutationObserver(() => {
    const now = d.getAttribute('data-phase')
    if (now === 'setup' && phase !== 'setup') roll()
    phase = now
  }).observe(d, { attributes: true, attributeFilter: ['data-phase'] })
  roll()

  // Sound on with the tap that starts a round (a browser only lets audio start from a tap).
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#touch,#camera,#again')) return
    if ($('coachAudio')) $('coachAudio').checked = true
    window.setSound?.(true)
  }, true)

  // The recorded coach (the app's Coach Voice; the trainer's when it was not sent). The phone's speech engine only
  // speaks if no clip can load at all.
  const voice = (q.get('voice') ?? q.get('trainer')) === 'female' ? 'f' : 'm'
  const clips = new Map()
  const load = (phrase) => {
    if (!clips.has(phrase)) {
      clips.set(phrase, fetch(new URL(`./voice/${voice}/${clipKey(phrase)}.mp3`, import.meta.url))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((bytes) => audio.decodeAudioData(bytes))
        .catch(() => { clips.delete(phrase); return null }))
    }
    return clips.get(phrase)
  }
  let line = 0, playing = []
  const hush = () => {
    line++
    for (const source of playing) { try { source.stop() } catch { /* already over */ } }
    playing = []
  }
  const engine = window.say
  window.say = async (text) => {
    if (!sound) return
    if (!audio) return engine(text)
    hush()
    const mine = line, asked = performance.now(), wanted = phrases(text)
    const buffers = await Promise.all(wanted.map(load))
    // A newer line, or one so late that its moment has passed, is not said.
    if (mine !== line || !sound || performance.now() - asked > 1500) return
    if (wanted.length && buffers.every((b) => !b)) return engine(text)
    let at = audio.currentTime
    for (const buffer of buffers.filter(Boolean)) {
      const source = audio.createBufferSource()
      source.buffer = buffer
      source.connect(audio.destination)
      source.start(at)
      at += buffer.duration + 0.04
      playing.push(source)
    }
  }
  const baseSound = window.setSound
  window.setSound = (on) => {
    baseSound(on)
    if (on && audio) PAD_LINES.forEach(load)
    else hush()
  }
  // The camera countdown is read aloud: the athlete is across the room from it.
  const baseCue = window.setCue
  let counted = ''
  window.setCue = (text, aloud = false) => {
    baseCue(text, aloud)
    const n = state === 'count' && mode === 'camera' && /^[123]$/.test(text) ? text : ''
    if (n && n !== counted) window.say(n)
    counted = n
  }

  // Raise a hand to go again.
  const KEEP_MS = 45000
  const style = document.createElement('style')
  style.dataset.tm = 'pad-raise'
  style.textContent = 'html[data-embed] #tmRaise{position:sticky;top:6px;z-index:30;overflow:hidden;display:grid!important;grid-template-columns:1fr auto!important;gap:2px 10px;align-items:center;margin:0 0 10px;padding:9px 12px 11px;border:1px solid #F2BE45;border-radius:12px;background:#171a33;box-shadow:0 8px 20px rgba(0,0,0,.55);text-align:left}'
    + 'html[data-embed] #tmRaise[hidden],html[data-embed] #tmRaise button[hidden]{display:none}'
    + '#tmRaise strong{grid-column:1!important;font:800 13px/1.3 Orbitron,system-ui,sans-serif;letter-spacing:.06em;color:#F2BE45}'
    + '#tmRaise span{grid-column:1!important;font:500 13px/1.3 Barlow,system-ui,sans-serif;color:#A9B4D6}'
    + 'html[data-embed] #tmRaise button{grid-column:2!important;grid-row:1/3!important;width:auto!important;min-height:36px;margin:0;padding:6px 10px;border:1px solid rgba(255,255,255,.3);border-radius:8px;background:transparent;color:#fff;font:700 11px Orbitron,system-ui,sans-serif}'
    + '#tmRaise i{position:absolute;left:0;bottom:0;height:4px;width:0;background:#F2BE45}'
  document.head.append(style)
  const bar = document.createElement('div')
  bar.id = 'tmRaise'
  bar.hidden = true
  bar.setAttribute('role', 'status')
  const [title, hint, button, fill] = ['strong', 'span', 'button', 'i'].map((tag) => bar.appendChild(document.createElement(tag)))
  button.type = 'button'
  button.textContent = 'CAMERA OFF'
  $('result')?.prepend(bar)
  const show = (heading, text, live) => {
    title.textContent = heading
    hint.textContent = text
    button.hidden = !live
    fill.style.width = '0'
    bar.hidden = false
  }

  let watching = 0
  const endWatch = () => { clearInterval(watching); watching = 0 }
  const realStop = window.stopCamera
  const stop = () => { endWatch(); hush(); realStop() }
  window.stopCamera = stop
  const off = () => { stop(); show('CAMERA OFF', 'Tap GO AGAIN for another round.', false) }
  button.onclick = off

  const again = () => {
    endWatch(); hush()
    bar.hidden = true
    setup.hidden = results.hidden = true
    active = reaction = out = null
    warming = warmStep = false
    warmDone = true
    state = 'frame'
    resetPose()
    lastVideo = detectAt = -1
    $('stop').textContent = 'END ROUND'
    $('stop').hidden = false
    $('poseHud').hidden = false
    setCue(''); setHand('')
    scrollTo(0, 0)
  }

  const watch = () => {
    endWatch()
    const raise = createRaise()
    let until = 0, frame = -1
    show('RAISE A HAND TO GO AGAIN', 'Camera stays on for 45 seconds.', true)
    watching = setInterval(() => {
      if (state !== 'result' || !cameraSession || !tracker) return endWatch()
      if (d.hasAttribute('data-tm-anim') || window.TMIntro?.busy()) return // the end-of-round animation is playing
      const now = performance.now()
      if (!until) { until = now + KEEP_MS; window.say('Great work. Raise your hand to go again.') }
      if (now > until) return off()
      if (v.readyState < 2 || v.currentTime === frame) return
      frame = v.currentTime
      let landmarks
      try { landmarks = tracker.detectForVideo(v, now).landmarks?.[0] } catch { return off() }
      const held = raise(landmarks, now)
      fill.style.width = `${Math.round(held * 100)}%`
      if (held >= 1) again()
    }, 120)
  }

  const baseFinish = window.finish
  window.finish = (early = false) => {
    bar.hidden = true
    const keep = !early && mode === 'camera' && state === 'round' && !warming && !!cameraSession && !!tracker
    if (!keep) return baseFinish(early)
    // The round ends as it always does, except that the camera stays on.
    window.stopCamera = () => { hush(); hideGuide(); for (const id of ['recenter', 'defenseKeys', 'defenseFlash']) $(id).hidden = true }
    try { baseFinish(early) } finally { window.stopCamera = stop }
    if (state === 'result') watch()
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && watching) off() }, { capture: true })

  // Said before the camera is allowed.
  const note = document.createElement('p')
  note.textContent = 'After a camera round the camera stays on for up to 45 seconds, so you can raise a hand to go again. CAMERA OFF ends it sooner.'
  $('coachAudio')?.closest('label')?.before(note)
}
