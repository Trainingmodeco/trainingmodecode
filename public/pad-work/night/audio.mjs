// Night Shift's sound: a synth track made on the phone (no music files, nothing to license), short effects, and the
// app's own recorded coach clips (voice/<f|m>/<key>.mp3, copied from public/voice by the packager). The phone's speech
// engine is never used. Sound starts with the tap that starts a round, because a browser allows it only then.
export const BEAT = .5 // seconds: 120 beats a minute
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]] // Am F C G
const hz = (n) => 440 * 2 ** ((n - 69) / 12)

export function createAudio(voice = 'f', base = './voice/') {
  let ctx = null, music, fx, talk, timer = 0, step = 0, zero = 0, level = 1, noise, speaking = null, queue = []
  const clips = new Map()
  const load = async (key) => {
    if (!ctx) return null
    if (!clips.has(key)) {
      clips.set(key, fetch(`${base}${voice}/${key}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? ctx.decodeAudioData(b) : null)).catch(() => null))
    }
    return clips.get(key)
  }
  function tone(at, note, len, type, gain, out = music, slide = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(note, at)
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len)
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(gain, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + len)
    o.connect(g).connect(out); o.start(at); o.stop(at + len + .02)
  }
  function hiss(at, len, gain, freq, out = music, type = 'highpass') {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    n.buffer = noise; f.type = type; f.frequency.value = freq
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(.0001, at + len)
    n.connect(f).connect(g).connect(out); n.start(at, Math.random()); n.stop(at + len + .02)
  }
  // Eight half-beats to a bar.
  function play(n, at) {
    const s = n % 8, chord = CHORDS[Math.floor(n / 8) % 4], root = chord[0] - 24
    if (s % 2 === 0) tone(at, 150, .16, 'sine', .75, music, 42)
    if (level > 0 && (s === 2 || s === 6)) hiss(at, .13, .28, 1500)
    if (level > 0) hiss(at, s % 2 ? .07 : .03, s % 2 ? .12 : .05, 7000)
    if ([0, 2, 3, 5, 6].includes(s)) tone(at, hz(root + (s === 5 ? 12 : 0)), .2, 'sawtooth', .16)
    if (s === 0) for (const c of chord) tone(at, hz(c), 1.8, 'triangle', .045)
    if (level > 1) tone(at, hz(chord[n % 3] + 12), .16, 'square', .032)
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime
    while (zero + step * BEAT / 2 < now - .05) step++
    while (zero + step * BEAT / 2 < now + .4) { play(step, Math.max(now, zero + step * BEAT / 2)); step++ }
  }
  async function next() {
    if (speaking || !queue.length) return
    const { key, until } = queue.shift()
    speaking = key
    const buf = await load(key)
    if (!ctx || !buf || performance.now() > until) { speaking = null; next(); return }
    const n = ctx.createBufferSource()
    n.buffer = buf; n.connect(talk)
    const t = ctx.currentTime
    music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(.2, t, .04)
    n.onended = () => { speaking = null; if (ctx && !queue.length) music.gain.setTargetAtTime(.5, ctx.currentTime, .2); next() }
    n.start()
  }
  return {
    // Called from the tap. Safe where there is no Web Audio: the game is then silent, not broken.
    unlock() {
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)()
          const squash = ctx.createDynamicsCompressor()
          music = ctx.createGain(); fx = ctx.createGain(); talk = ctx.createGain()
          music.gain.value = .5; fx.gain.value = .6; talk.gain.value = 1.25
          for (const g of [music, fx, talk]) g.connect(squash)
          squash.connect(ctx.destination)
          noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
          const d = noise.getChannelData(0)
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        }
        ctx.resume()
      } catch { ctx = null }
      return !!ctx
    },
    preload(keys) { for (const k of keys) load(k) },
    // Beat 0 is at `at` (performance.now() time), so the page and the music share one clock.
    start(at) {
      if (!ctx) return
      zero = ctx.currentTime + (at - performance.now()) / 1000 - (ctx.outputLatency || 0); step = 0
      clearInterval(timer); timer = setInterval(schedule, 100)
    },
    stop() { clearInterval(timer); timer = 0; queue = [] },
    intensity(n) { level = n },
    // Lines wait their turn; a line that could not start within `wait` ms is dropped rather than said late.
    say(keys, { wait = 1500, now = false } = {}) {
      if (!ctx) return
      if (now) queue = []
      const until = performance.now() + wait
      for (const key of [].concat(keys)) queue.push({ key, until: until + queue.length * 900 })
      next()
    },
    get talking() { return !!speaking },
    tick(last) { if (ctx) tone(ctx.currentTime, last ? 1320 : 880, last ? .28 : .1, 'triangle', .5, fx) },
    // The click of a counted second, higher on the way up.
    click(up) { if (ctx) tone(ctx.currentTime, up ? 1900 : 1250, .045, 'square', .3, fx) },
    hit(rating) {
      if (!ctx) return
      const t = ctx.currentTime
      if (rating === 'MISS') { tone(t, 180, .22, 'sawtooth', .16, fx, 90); return }
      const up = rating === 'PERFECT' ? [76, 81, 88] : rating === 'GOOD' ? [69] : [76, 81]
      up.forEach((n, i) => tone(t + i * .06, hz(n), .2, 'triangle', .4, fx))
    },
    cheer() { if (ctx) [69, 73, 76, 81, 85, 88].forEach((n, i) => tone(ctx.currentTime + i * .09, hz(n), .5, 'triangle', .3, fx)) },
    thunder() { if (ctx && ctx.state === 'running') hiss(ctx.currentTime + .4, 1.9, .5, 150, fx, 'lowpass') },
    suspend() { ctx?.suspend() },
    resume() { ctx?.resume() },
  }
}
