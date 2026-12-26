// Night Shift's gym, always moving (owner, 2026-12-26): rain, lightning, the airship, neon that flickers, dust in the
// light, beams and a floor ring that pulse with the beat. Painted over gym.webp in the picture's own 1671x941 space.
// It never stops: a slow phone gets fewer frames and less rain, and a phone set to reduce motion keeps the soft
// movement without lightning flashes. The picture itself stays still, so the coach's feet stay planted on its floor.
export const W = 1671, H = 941, RING = [665, 769]
export function createStage(canvas, { onThunder = () => {} } = {}) {
  const c = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const dust = Array.from({ length: 34 }, (_, i) => ({ x: (i * 397) % W, y: (i * 211) % H, s: 1 + i % 3, v: 6 + i % 9 }))
  let last = -1, bolt = -10, next = 5, lite = false, dip = 0
  function size() {
    const w = Math.round(Math.min(1250, Math.max(420, canvas.clientWidth * (lite ? 1 : Math.min(2, devicePixelRatio || 1)))))
    if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * H / W) }
    return w / W
  }
  const light = (x, y, r, color, a) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color); g.addColorStop(1, 'transparent')
    c.globalAlpha = Math.max(0, Math.min(1, a)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  return {
    get frames() { return dip },
    slow() { lite = true },
    // t: seconds, beat: 0..1 through the current beat, color: the phase's color, power: 0 menu, 1 playing
    draw(t, beat, color, power) {
      if (t - last < (lite ? 1 / 15 : 1 / 30)) return
      last = t; dip++
      const k = size(), pulse = Math.exp(-beat * 4)
      c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H)
      // Through the windows only.
      c.save(); c.beginPath()
      for (const [x, w] of [[0, 183], [200, 147], [366, 89], [475, 30], [570, 55]]) {
        const y = Math.max(0, x * .31 - 28)
        c.rect(x, y, w, 307 - y); if (x >= 200) c.rect(x, 382, w, 141)
      }
      c.clip()
      light(340, 165, 190, 'rgba(255,63,91,1)', .34 + .16 * Math.sin(t * 1.4))
      // Lit windows in the towers going on and off.
      c.fillStyle = '#e9b8ff'
      for (let i = 0; i < 46; i++) if (Math.sin(t * (.35 + i % 5 * .13) + i * 2.1) > .55) { c.globalAlpha = .55; c.fillRect((i * 137) % 600, 150 + (i * 59) % 330, 4, 5) }
      c.globalAlpha = 1
      c.save(); c.translate((t * 26) % 900 - 130, 188 + 12 * Math.sin(t * .45))
      const g = c.createLinearGradient(0, -19, 0, 20);['#a08ecb', '#392a66', '#090923', '#66437f'].forEach((s, i) => g.addColorStop(i / 3, s))
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 68, 18, 0, 0, 7); c.fill(); c.fillRect(-22, 14, 36, 10); c.fillRect(-62, -23, 10, 44)
      c.fillStyle = '#e198ff'; for (let j = -42; j < 40; j += 9) c.fillRect(j, 5, 5, 2)
      c.fillStyle = Math.sin(t * 6) > 0 ? '#ff5668' : '#7c2338'; c.fillRect(62, 0, 5, 4); c.restore()
      if (!calm) {
        if (t >= next) { bolt = t; next = t + 11 + Math.random() * 10; onThunder() }
        const flash = Math.exp(-(t - bolt) * 4)
        if (flash > .02) { c.fillStyle = `rgba(200,202,255,${.34 * flash})`; c.fillRect(0, 0, 630, 540) }
      }
      c.strokeStyle = '#cbc6ff8c'; c.lineWidth = 2.6; c.beginPath()
      for (let j = 0, n = lite ? 90 : 210; j < n; j++) {
        const y = (j * 83 + t * (330 + j % 7 * 49)) % 560, x = (j * 137) % 650 - y * .06
        c.moveTo(x, y); c.lineTo(x - 2, y + 14 + j % 18)
      }
      c.stroke(); c.restore()
      c.save(); c.globalCompositeOperation = 'lighter'
      // The FIT MODE sign buzzes, the strip lights breathe, the hanging lamps sway their light.
      const buzz = Math.sin(t * 31) * Math.sin(t * 2.3) > .82 ? .1 : .3
      light(905, 165, 330, 'rgba(190,60,255,1)', buzz + .16 * pulse * power)
      light(690, 450, 90, 'rgba(200,80,255,1)', .22 + .14 * Math.sin(t * 1.7))
      light(1175, 440, 90, 'rgba(200,80,255,1)', .22 + .14 * Math.sin(t * 1.7 + 2))
      light(628 + 14 * Math.sin(t * .8), 60, 150, 'rgba(255,170,80,1)', .24)
      light(1575 + 14 * Math.sin(t * .8 + 1), 60, 150, 'rgba(255,170,80,1)', .24)
      // Two beams from the rig, wider and in the phase's color while a set runs.
      for (const s of [-1, 1]) {
        const a = s * .22 + .16 * Math.sin(t * .55 + s), x0 = RING[0] + s * 330, x1 = x0 - Math.sin(a) * 900
        const b = c.createLinearGradient(x0, 0, x1, 880)
        b.addColorStop(0, color); b.addColorStop(1, 'transparent')
        c.globalAlpha = (.07 + .1 * power + .1 * pulse * power); c.fillStyle = b
        c.beginPath(); c.moveTo(x0 - 14, 0); c.lineTo(x0 + 14, 0); c.lineTo(x1 + 170, 880); c.lineTo(x1 - 170, 880); c.fill()
      }
      // Dust, drifting up.
      c.fillStyle = '#f0c8ff'
      for (const d of dust) {
        const y = (d.y - t * d.v + H * 40) % H, x = d.x + 26 * Math.sin(t * .4 + d.y)
        c.globalAlpha = .16 + .16 * Math.sin(t + d.x); c.fillRect(x, y, d.s * 1.6, d.s * 1.6)
      }
      // The floor ring, plus a wave that runs out from it on every beat.
      light(RING[0], RING[1], 430, color, .13 + .12 * pulse * power)
      c.globalAlpha = 1; c.strokeStyle = color
      for (const r of [457, 380]) { c.globalAlpha = .25; c.lineWidth = 26 + 10 * pulse; ellipse(r); c.globalAlpha = .95; c.lineWidth = 9; ellipse(r) }
      if (power) { c.globalAlpha = .5 * (1 - beat); c.lineWidth = 7; ellipse(457 + 190 * beat) }
      c.restore()
      function ellipse(r) { c.beginPath(); c.ellipse(RING[0], RING[1], r, r * .159, 0, 0, 7); c.stroke() }
    },
  }
}
