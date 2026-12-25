// Fit Mode > Night Shift inside the Training Mode app (packaged as night/host.mjs by scripts/package-motion-arcade.mjs).
// The game itself is untouched apart from two one-line hooks (TMNightHost.started / TMNightHost.result). This file:
//   - marks the page as embedded when the app shows it in a frame of the same origin (or ?embed=app),
//   - tells the app where the page is (<html data-phase="setup|round|result">), as Pad Work does,
//   - sends COUNTS ONLY when a camera round ends ({ v: 1, type: 'nightshift_result', ... } to its own origin),
//   - shows the XP the app answers with ({ v: 1, type: 'nightshift_award', id, xp, reason }).
// No camera picture, landmark or recording is sent anywhere. Previews (no camera) never send a result.
// eslint-disable-next-line import/no-unresolved -- resolved in the package: this file is copied next to the game's games.mjs
import { status } from './games.mjs'

const d = document.documentElement
const q = new URLSearchParams(location.search)
let framed = false
try { framed = window.parent !== window && window.parent.location.origin === location.origin } catch { /* another origin */ }
const embed = q.get('embed') !== 'off' && (q.get('embed') === 'app' || framed)
const LEVELS = ['foundation', 'intermediate', 'advanced']
const $ = (id) => document.getElementById(id)

if (embed) {
  d.setAttribute('data-embed', 'app')
  d.setAttribute('data-phase', 'setup')
  const bottom = Number(q.get('bottom'))
  const css = document.createElement('style')
  css.dataset.tm = 'night-embed'
  // The app has its own way home and its own install; the coach follows the athlete's profile.
  css.textContent = 'html[data-embed] a[href="/"],html[data-embed] .tmHubBack,html[data-embed] .offlinePack .install{display:none!important}'
    + 'html[data-embed][data-coach-set] label:has(#coach){display:none!important}'
    + '#tmAward{margin:10px 0 0;font:600 14px/1.4 system-ui,sans-serif;color:#ffd15f;text-align:center;min-height:1.4em}'
    // The owner's cut (2026-12-25): no preview, sample result, tempo pick or sound switches. The level comes from the
    // app (?level=, data/gameLevel.js), sound is on from the first tap, camera help shows only on trouble.
    + ['#demo', '#studio', '#sample', '#sound', '#fx', '#voice', 'label:has(#level)', '#autoOption', '#cameraHelp:not([open]):not([data-issue])']
      .map((s) => `html[data-embed] ${s}`).join(',') + '{display:none!important}'
    + '#tmLevel{margin:6px 0;font:600 15px/1.45 system-ui,sans-serif;color:#faf6ff}'
    + (q.has('bottom') && Number.isFinite(bottom) && bottom >= 0 && bottom <= 240 ? `html[data-embed] body{padding-bottom:${bottom}px}` : '')
  document.head.append(css)
  if (['m', 'f'].includes(q.get('coach'))) d.setAttribute('data-coach-set', '1')
}

// Where the page is, for the app's "End this round?" prompt.
const phase = () => {
  if (!embed) return
  const p = $('result')?.open ? 'result' : document.body.classList.contains('training') ? 'round' : 'setup'
  if (d.getAttribute('data-phase') !== p) d.setAttribute('data-phase', p)
}
addEventListener('DOMContentLoaded', () => {
  new MutationObserver(phase).observe(document.body, { attributes: true, attributeFilter: ['class'] })
  const dlg = $('result')
  if (dlg) {
    new MutationObserver(phase).observe(dlg, { attributes: true, attributeFilter: ['open'] })
    dlg.addEventListener('close', phase)
    const line = document.createElement('p')
    line.id = 'tmAward'
    line.setAttribute('role', 'status')
    dlg.append(line)
  }
  phase()
  if (!embed) return
  // Which tempo level is being played, and what opens next.
  const index = ['0', '1', '2'].includes(q.get('level')) ? Number(q.get('level')) : 0
  const pick = $('level')
  if (pick) {
    pick.selectedIndex = index
    pick.dispatchEvent(new Event('change'))
    const line = document.createElement('p')
    line.id = 'tmLevel'
    const name = ['Foundation', 'Intermediate', 'Advanced']
    const nextAt = Number(q.get('next'))
    line.textContent = `Your level: ${name[index]}. ` + (index === 2 ? 'Top level.' : nextAt > 1 ? `${name[index + 1]} unlocks at athlete level ${nextAt}.` : '')
    pick.closest('nav')?.after(line)
  }
})

// Sound on with the tap that starts a round (a browser only lets audio start from a tap). The button is the game's own
// switch, pressed only while it still reads "off". The spoken voice stays off: it is the phone's speech engine, and the
// app's coach lines play from recorded clips (CLAUDE.md), which Night Shift does not have yet.
if (embed) {
  addEventListener('click', (e) => {
    if (!e.target.closest?.('#start')) return
    if (/ off$/i.test($('sound')?.textContent || '')) $('sound').click()
  }, true)
}

// Nobody touches the screen during a camera round: keep it awake while this page is visible.
let lock = null
const awake = async () => {
  if (lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } catch { /* not allowed here */ }
}
for (const ev of ['pointerdown', 'visibilitychange', 'pageshow']) addEventListener(ev, awake, { passive: true })
addEventListener('pagehide', () => { try { lock?.release() } catch { /* gone */ } })
awake()

let startedAt = 0
let startedMode = ''
let waiting = null
let timer = 0
const note = (text) => { const n = $('tmAward'); if (n) n.textContent = text }

window.TMNightHost = {
  started(mode) { startedAt = Date.now(); startedMode = mode; note('') },
  result(r) {
    // Only a camera round is a result. A preview plays by itself and is never sent.
    if (!r || r.mode !== 'camera' || startedMode !== 'camera' || !Array.isArray(r.reps)) return
    const now = Date.now()
    const st = status(r.game, r.reps)
    const n = r.reps.length
    const seconds = Math.max(0, Math.round((now - (startedAt || now)) / 1000))
    const p = {
      v: 1, type: 'nightshift_result',
      id: globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(now) + '-' + Math.random().toString(36).slice(2),
      feature: 'fit_mode', mode: 'night_shift', game: r.game, move: r.move, level: LEVELS[r.level] || 'foundation', input: 'camera',
      reps: n, onTempo: st.hits | 0, bestStreak: st.best | 0, points: st.points | 0, grade: String(st.grade), excluded: r.partials | 0,
      outcome: String(r.ending || ''), failed: !!st.failed, endedEarly: r.ending === 'SESSION ENDED', activeSeconds: seconds,
      cameraVerified: true, startedAt: new Date(startedAt || now).toISOString(), endedAt: new Date(now).toISOString(),
    }
    window.TMLastNightResult = p
    try { window.dispatchEvent(new CustomEvent('tm-night-result', { detail: p })) } catch { /* old browser */ }
    if (!framed) return
    waiting = p.id
    note('Adding your XP…')
    clearTimeout(timer)
    timer = setTimeout(() => { if (waiting) { waiting = null; note('No XP was added for this round.') } }, 2500)
    try { window.parent.postMessage(p, location.origin) } catch { /* the app went away */ }
  },
}

addEventListener('message', (e) => {
  const m = e.data
  if (!framed || e.source !== window.parent || e.origin !== location.origin || !m || m.type !== 'nightshift_award' || m.v !== 1 || !waiting || m.id !== waiting) return
  clearTimeout(timer)
  waiting = null
  const xp = Number.isInteger(m.xp) && m.xp >= 0 && m.xp <= 1000 ? m.xp : 0
  const why = m.reason === 'capped' ? "Today's Night Shift XP is used up." : m.reason === 'short' ? 'A round needs 5 counted reps to earn XP.' : ''
  note(xp > 0 ? `+${xp} XP added to Fit Mode.` : `Logged. No XP this round. ${why}`.trim())
})
