// The boot glitch's two mosaic frames (public/static/boot-mosaic-13.png and
// -7.png): the splash at 390 x 844 (splash.html here, a static copy of
// SplashScreen's layout), cut into 13 px and 7 px blocks and tinted with the
// Training Arcade's palette (data/tapFxSettings.json `arcade`: dark..pixc, the
// same tint maths as data/tapFx.js tintPixels at p = 1 and 0.7). Made once,
// ahead of time, so the phone draws nothing: it shows two small pictures.
// Run again only if the splash's look changes:
//   node scripts/boot-glitch/make-mosaic.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = fileURLToPath(new URL('.', import.meta.url));
const out = fileURLToPath(new URL('../../public/static/', import.meta.url));
const ARCADE = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../components/training-mode/data/tapFxSettings.json', import.meta.url)), 'utf8')).arcade;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await p.goto(`file://${here}splash.html`);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
// The wordmark's middle in the picture: data/bootGlitch.js MOSAIC.markY.
const markY = await p.evaluate(() => { const el = [...document.querySelectorAll('div')].find((d) => d.textContent.trim() === 'TRAININGMODE'); const r = el.getBoundingClientRect(); return +(r.top + r.height / 2).toFixed(1); });
const shot = await p.screenshot();
const frames = await p.evaluate(async ({ b64, pixc, dark }) => {
  const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const Y = hex(pixc), D = hex(dark), lerp = (a, c, t) => a + (c - a) * t, cl = (v) => Math.max(0, Math.min(1, v));
  const res = {};
  for (const [name, bs, prog] of [['13', 13, 1], ['7', 7, 0.7]]) {
    const cw = Math.ceil(390 / bs), ch = Math.ceil(844 / bs);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'medium';
    x.drawImage(img, 0, 0, 390, 844, 0, 0, cw, ch);
    const id = x.getImageData(0, 0, cw, ch), d = id.data, tint = cl(Math.pow(prog, 1.05) * 1.1);
    for (let i = 0; i < d.length; i += 4) {
      const k = Math.pow(cl(((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255) * 1.25), 0.85);
      for (let j = 0; j < 3; j++) d[i + j] = lerp(d[i + j], lerp(D[j], Y[j], k), tint);
    }
    x.putImageData(id, 0, 0); res[name] = c.toDataURL('image/png').split(',')[1];
  }
  return res;
}, { b64: shot.toString('base64'), pixc: ARCADE.pixc, dark: ARCADE.dark });
for (const [k, v] of Object.entries(frames)) fs.writeFileSync(`${out}boot-mosaic-${k}.png`, Buffer.from(v, 'base64'));
await b.close();
console.log(`wrote public/static/boot-mosaic-13.png and boot-mosaic-7.png; the wordmark's middle is at y ${markY} (MOSAIC.markY in data/bootGlitch.js)`);
