// Pad Work inside the Training Mode app (packaged as padwork/tailor.mjs by scripts/package-motion-arcade.mjs).
// The owner's cut (2026-12-25): the menu keeps the coach, the athlete's level, the stance and the start buttons.
//   - No move preview, gym picker or sound switch. Sound is on from the first tap, the gym is drawn at random.
//   - No difficulty pick: the app sends it (?difficulty=, from the athlete's XP; data/gameLevel.js).
//   - Camera help shows only when something is wrong with the camera.
// Only the embedded page is changed; nothing here runs when the page is not inside the app.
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
}
