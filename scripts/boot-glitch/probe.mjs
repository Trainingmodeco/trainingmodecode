// The boot glitch in the BUILT app (run `npm run build:web` first), measured
// by numbers at 360, 390 and 430 px wide, with the CPU slowed 4x:
//   - it shows at open and is gone by 1.2 s (plus one frame of slack)
//   - the frames while it runs (longest gap between frames, long tasks)
//   - the splash does not scroll
//   - a tap during it removes it at once and enters the app
//   - reduced motion: never shown; a quick re-open: skipped
// `--shots <dir>` also saves frames at fixed times (paused, so exact) for the
// review artifact. Usage:
//   node scripts/boot-glitch/probe.mjs [--shots dir] [--rate 4]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist');
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('dist/index.html missing: run build:web first'); process.exit(1); }
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('--shots', null);
const RATE = Number(arg('--rate', 4));

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=3600' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();

let fail = 0;
const check = (name, ok, extra = '') => { if (!ok) fail++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  (${extra})` : ''}`); };

// Watches from document start: when the overlay appears and goes, frame gaps
// while it is up, long tasks.
const watch = () => {
  const w = (window.__boot = { seen: null, gone: null, gaps: [], long: [] });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) w.long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch { /* none */ }
  // The splash itself: when it first appears and when it hands over (a
  // MutationObserver, so even a one-frame splash is seen).
  const mo = new MutationObserver(() => {
    const here = !!document.querySelector('[data-splash]');
    if (here && w.sp0 == null) w.sp0 = performance.now();
    if (!here && w.sp0 != null && w.sp1 == null) w.sp1 = performance.now();
  });
  mo.observe(document, { childList: true, subtree: true });
  let last = 0;
  const tick = (t) => {
    const el = document.querySelector('[data-boot-glitch]');
    if (el && w.seen == null) {
      w.seen = t;
      // The splash is already there to tap in the same frame.
      w.tappableAtSeen = !!document.querySelector('[data-splash]');
      // The effect's own clock: every animation it runs, and when each ends.
      w.ends = document.getAnimations().filter((a) => /^tmb-/.test(a.animationName || '')).map((a) => a.effect.getComputedTiming().endTime);
    }
    if (!el && w.seen != null && w.gone == null) w.gone = t;
    if (w.seen != null && w.gone == null && last) w.gaps.push(t - last);
    last = t;
    if (w.gone == null || t - w.gone < 200) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

async function open(size, { reduced = false, keep = null, off = false } = {}) {
  const ctx = keep || await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await page.addInitScript(watch);
  if (off) await page.addInitScript(() => { try { localStorage.setItem('tm_boot_glitch_off', '1'); } catch { /* none */ } });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  return { ctx, page };
}

for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
  console.log(`\n${size.width} x ${size.height}, CPU ${RATE}x slower`);
  const { ctx, page } = await open(size);
  await page.waitForFunction(() => window.__boot.gone != null, null, { timeout: 15000 }).catch(() => {});
  const b = await page.evaluate(() => window.__boot);
  const up = b.gone != null && b.seen != null ? b.gone - b.seen : null;
  check('it showed at open', b.seen != null);
  check('the splash is there to tap in the frame the boot first shows (it never stands in the way)', b.tappableAtSeen === true);
  // The app goes in by itself: the splash is gone, and Home (or the welcome pages) is up.
  await page.waitForFunction(() => !document.querySelector('[data-splash]'), null, { timeout: 12000 }).catch(() => {});
  check('after the hold the app goes in by itself (no tap)', !(await page.$('[data-splash]')));
  check('every animation of it ends by 1.2 s', b.ends?.length >= 10 && Math.max(...b.ends) <= 1200, `${b.ends?.length} animations, last ends at ${Math.max(...(b.ends || [0]))} ms`);
  // The element goes on a timer, which waits for the main thread: the app's
  // own start-up work can hold it a frame or two past 1.2 s (nothing shows by
  // then: every layer has faded out).
  check('its element is gone by 1.2 s plus 150 ms', up != null && up <= 1350, up == null ? 'never went' : `${Math.round(up)} ms`);
  const worst = Math.max(0, ...b.gaps);
  console.log(`       main-thread frames meanwhile: ${b.gaps.length}, longest gap ${Math.round(worst)} ms; long tasks ${b.long.join(', ') || 'none'} ms`);
  const scroll = await page.evaluate(() => { const s = document.scrollingElement; return { h: s.scrollHeight, v: window.innerHeight, w: s.scrollWidth, vw: window.innerWidth }; });
  check('the splash does not scroll', scroll.h <= scroll.v && scroll.w <= scroll.vw, `${scroll.w}x${scroll.h} in ${scroll.vw}x${scroll.v}`);

  // How long until the splash has handed over, with the boot and with it held
  // off (medians of 5). Information, plus one bound: the boot's 1.2 s and the
  // 1.5 s hold (data/bootGlitch HOLD_MS) and the hand-over's cover point, nothing more.
  const cost = async (off) => {
    const o = await open(size, { off });
    await o.page.waitForFunction(() => window.__boot.sp1 != null, null, { timeout: 15000 }).catch(() => {});
    const t = await o.page.evaluate(() => window.__boot.sp1);
    await o.ctx.close();
    return t ?? Infinity;
  };
  const runs = { on: [], off: [] };
  for (let i = 0; i < 5; i++) { runs.on.push(await cost(false)); runs.off.push(await cost(true)); }
  const med = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
  const on = med(runs.on), off = med(runs.off);
  console.log(`       app up after the splash: ${Math.round(on)} ms with the boot, ${Math.round(off)} ms with it held off (medians of 5)`);
  check('the boot, the 1.5 s hold and the hand-over up to its cover add at most 2.97 s (plus 250 ms of timer slack)', on - off <= 3220, `${Math.round(on - off)} ms`);

  // The hand-over: it shows after the hold, the app is under it by its cover
  // point, and it is gone by its end (640 ms), with Home or the welcome pages up.
  const h = await open(size);
  await h.page.waitForSelector('[data-boot-hand]', { state: 'attached', timeout: 12000 });
  const hs = await h.page.evaluate(() => performance.now());
  await h.page.waitForFunction(() => !document.querySelector('[data-boot-hand]'), null, { timeout: 3000 }).catch(() => {});
  const he = await h.page.evaluate(() => performance.now());
  check('the hand-over ends by 640 ms (plus 150 ms of timer slack)', !(await h.page.$('[data-boot-hand]')) && he - hs <= 790, `${Math.round(he - hs)} ms`);
  check('the app is up when it ends', !(await h.page.$('[data-splash]')));
  await h.ctx.close();

  // A quick re-open in the same browser: the art is in memory.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const again = await page.evaluate(() => window.__boot.seen);
  check('a quick re-open skips it and goes straight in', again == null && !(await page.$('[data-splash]')), `boot seen ${again}, splash still up ${!!(await page.$('[data-splash]'))}`);
  await ctx.close();

  // A tap during it: gone at once, and the app enters.
  const t = await open(size);
  await t.page.waitForSelector('[data-boot-glitch]', { timeout: 10000 });
  await t.page.waitForTimeout(150);
  const before = await t.page.evaluate(() => performance.now());
  await t.page.mouse.click(size.width / 2, size.height / 2);
  await t.page.waitForFunction(() => !document.querySelector('[data-boot-glitch]'), null, { timeout: 2000 }).catch(() => {});
  const after = await t.page.evaluate(() => performance.now());
  check('a tap removes it at once', !(await t.page.$('[data-boot-glitch]')) && after - before < 400, `${Math.round(after - before)} ms`);
  await t.page.waitForFunction(() => !document.querySelector('[data-splash]'), null, { timeout: 8000 }).catch(() => {});
  check('and the app enters', !(await t.page.$('[data-splash]')));
  await t.ctx.close();

  const r = await open(size, { reduced: true });
  await r.page.waitForFunction(() => window.__boot.sp1 != null, null, { timeout: 10000 }).catch(() => {});
  const rm = await r.page.evaluate(() => window.__boot);
  check('reduced motion: never shown, and the splash hands over at once', rm.seen == null && rm.sp1 != null, `splash gone at ${Math.round(rm.sp1 || 0)} ms`);
  await r.ctx.close();

  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    for (const ms of [60, 220, 340, 470, 600, 720, 900, 1100, 1400]) {
      const ctx2 = await browser.newContext({ viewport: size, deviceScaleFactor: 2 });
      const p2 = await ctx2.newPage();
      // The page clock frozen, so the overlay's own timer cannot take it away
      // while the shot loads (the 1400 ms shot lets it run: the settled splash).
      if (ms <= 1200) await p2.clock.install();
      // Every animation paused at `ms` from its start, from the first frame.
      await p2.addInitScript((ms) => {
        document.addEventListener('DOMContentLoaded', () => {
          const s = document.createElement('style');
          s.textContent = `*{animation-play-state:paused!important;animation-delay:-${ms}ms!important}`;
          document.head.append(s);
        });
      }, ms);
      await p2.goto(BASE, { waitUntil: 'load' });
      await p2.evaluate(() => document.fonts.ready);
      await p2.waitForTimeout(400);
      if (ms > 1200) await p2.evaluate(() => {}); // the overlay is gone by its timer; the settled splash
      else if (!(await p2.$('[data-boot-glitch]'))) console.log(`       (shot at ${ms} ms: overlay already gone)`);
      await p2.screenshot({ path: path.join(SHOTS, `${size.width}-${String(ms).padStart(4, '0')}.png`) });
      await ctx2.close();
    }
  }
}

await browser.close();
server.close();
console.log(fail ? `\n${fail} check(s) failed` : '\nall checks passed');
process.exit(fail ? 1 : 0);
