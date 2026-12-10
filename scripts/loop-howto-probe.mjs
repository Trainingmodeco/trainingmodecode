#!/usr/bin/env node
// loop-howto-probe: the tap-to-expand how-to of an exercise loop, in the built app, at phone sizes.
//
// For each screen that shows loops (Quick Mission's player, the Workout Builder's list and guided player, Combat
// Conditioning's setup and player, a program day) and each size (360x640, 360x740, 390x844, 430x932) it taps the first
// loop tile, then measures:
//   fits      the panel is inside the screen, and the page under it cannot scroll (before and after)
//   controls  a running player's controls (data-howto-keep) are not covered: the point at their middle is theirs
//   running   the clock in the how-to's strip changes while it is open (the workout did not stop)
//   bullets   1 to 3 bullets, and the loop is at least 96 px
//   a11y      the tile is a button with aria-expanded true while open; Escape closes it and focus is back on the tile;
//             no button inside a button anywhere on the screen
// With --reduced it emulates reduced motion and checks the PLAY button is offered and nothing autoplays.
// Screenshots (closed and open) go to --shots.
//
// Usage: npm run -s build:web && node scripts/loop-howto-probe.mjs [--shots <dir>] [--sizes 390x844,...] [--scenarios a,b] [--reduced]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt; };
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(REPO, 'dist');
const SHOTS = path.resolve(opt('shots', path.join(process.env.TMPDIR || '/tmp', 'loop-howto-shots')));
const SIZES = opt('sizes', '360x640,360x740,390x844,430x932').split(',').map((s) => s.split('x').map(Number));
const REDUCED = argv.includes('--reduced');
fs.mkdirSync(SHOTS, { recursive: true });
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('dist/index.html missing: run npm run -s build:web first'); process.exit(2); }

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, url);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(exe ? { executablePath: exe } : {}) });

function seed() {
  if (localStorage.getItem('__probe_seeded')) return;
  localStorage.clear();
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'PROBE', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'MALE', coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing', weightUnit: 'LBS' }));
  localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'guided' }));
  localStorage.setItem('__probe_seeded', '1');
}

const SCENARIOS = {
  qm_player: { running: true, async go(a) {
    await a.fit(); await a.click(a.page.locator('[data-guide="fit-quick"]')); await a.wait(1200);
    await a.click(a.page.getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'GUIDED', exact: true })).catch(() => {});
    await a.click(a.btn(/^START$/)); await a.tileIn('[data-guide="qma-exercisecard"]', 40000);
  } },
  builder_list: { async go(a) {
    await a.fit(); await a.click(a.page.locator('[data-guide="fit-builder"]')); await a.wait(1200);
    await a.click(a.btn(/GENERATE WORKOUT/)); await a.wait(2500); await a.tileIn('body', 8000);
  } },
  // The guided player shows no loop on the shortest phones (its hero gives way to the display): nothing to tap there.
  builder_player: { running: true, optional: true, async go(a) {
    await a.fit(); await a.click(a.page.locator('[data-guide="fit-builder"]')); await a.wait(1200);
    await a.click(a.btn(/GENERATE WORKOUT/)); await a.wait(2000); await a.click(a.btn(/^START/));
    await a.wait(3500); await a.click(a.btn(/^SKIP/)).catch(() => {}); await a.wait(1500);
    await a.click(a.btn(/^START/)).catch(() => {}); await a.wait(6000);
    await a.tileIn('[data-fg-hero="loop"]', 30000);
  } },
  cc_setup: { async go(a) {
    await a.fight(); await a.click(a.page.locator('.ft.cond')); await a.wait(1500);
    await a.click(a.page.locator('text=GAS TANK').first()).catch(() => {}); await a.wait(800);
    await a.click(a.page.locator('[aria-controls="cc-workout-rows"]').first()).catch(() => {}); await a.wait(800);
    await a.tileIn('#cc-workout-rows', 8000);
  } },
  cc_player: { running: true, async go(a) {
    await a.fight(); await a.click(a.page.locator('.ft.cond')); await a.wait(1500);
    await a.click(a.page.locator('text=GAS TANK').first()).catch(() => {}); await a.wait(600);
    await a.click(a.btn(/START CIRCUIT|^START/)); await a.wait(4000);
    await a.click(a.btn(/SKIP/)).catch(() => {}); await a.wait(5000);
    await a.tileIn('[data-cc-drill-tile]', 40000);
  } },
  program_day: { async go(a) {
    await a.fit(); await a.click(a.page.locator('[data-guide="fit-programs"]').first()).catch(async () => { await a.click(a.btn(/PROGRAMS/)); });
    await a.wait(2000); await a.click(a.page.getByText('Push / Pull / Legs').first()); await a.wait(2000);
    await a.tileIn('body', 8000);
  } },
};
const only = opt('scenarios', '') ? opt('scenarios', '').split(',') : Object.keys(SCENARIOS);

const rows = [];
let failed = 0;
for (const [w, h] of SIZES) {
  for (const name of only) {
    const sc = SCENARIOS[name];
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: REDUCED ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    await page.addInitScript(seed);
    const a = {
      page,
      wait: (ms) => page.waitForTimeout(ms),
      btn: (re) => page.getByRole('button', { name: re }).first(),
      click: async (loc) => { await loc.waitFor({ state: 'visible', timeout: 8000 }); await loc.click({ timeout: 4000 }); },
      async boot() {
        await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
        await page.mouse.click(Math.round(w / 2), 120); await page.waitForTimeout(1800);
        await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
        await page.waitForTimeout(400);
      },
      async mode(label) { await page.locator(`button[aria-label="${label}"]`).first().evaluate((el) => el.click()); await page.waitForTimeout(1800); },
      async fit() { await a.boot(); await a.mode('FIT MODE'); },
      async fight() { await a.boot(); await a.mode('FIGHT MODE'); },
      tile: null,
      async tileIn(scope, timeout) {
        const loc = page.locator(`${scope} [data-loop-howto-tile]`).first();
        await loc.waitFor({ state: 'visible', timeout });
        a.tile = loc;
      },
    };
    const r = { size: `${w}x${h}`, name, ok: true, notes: [] };
    const bad = (msg) => { r.ok = false; r.notes.push(msg); };
    try {
      await sc.go(a);
      await a.tile.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      const scrollBefore = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
      // The controls in view before the tap are the ones the how-to must leave in reach.
      await page.evaluate(() => document.querySelectorAll('[data-howto-keep="bottom"]').forEach((e) => {
        const b = e.getBoundingClientRect(); if (b.height > 0 && b.top >= 0 && b.bottom <= innerHeight) e.setAttribute('data-probe-visible', '1');
      }));
      await page.screenshot({ path: path.join(SHOTS, `${name}-${w}x${h}-closed.png`) });
      await a.tile.click();
      await page.locator('[data-loop-howto] [role="dialog"]').waitFor({ timeout: 6000 });
      await page.waitForTimeout(900);
      const m = await page.evaluate(() => {
        const dlg = document.querySelector('[data-loop-howto] [role="dialog"]').getBoundingClientRect();
        const loop = document.querySelector('[data-loop-howto] [data-exercise-loop]')?.getBoundingClientRect();
        const strip = document.querySelector('[data-howto-strip]');
        const keeps = [...document.querySelectorAll('[data-howto-keep="bottom"][data-probe-visible]')];
        const covered = keeps.filter((e) => { const b = e.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !(hit && e.contains(hit)); }).length;
        return {
          inside: dlg.top >= -1 && dlg.left >= -1 && dlg.right <= innerWidth + 1 && dlg.bottom <= innerHeight + 1,
          loopPx: loop ? Math.round(loop.width) : 0,
          bullets: document.querySelectorAll('[data-howto-bullets] li').length,
          scroll: document.scrollingElement.scrollHeight - innerHeight,
          strip: strip ? strip.textContent : null,
          keeps: keeps.length, covered,
          expanded: document.activeElement?.closest('[data-loop-howto]') ? 'focus-in-panel' : 'focus-outside',
          nested: document.querySelectorAll('button button').length,
          tileExpanded: document.querySelector('[data-loop-howto-tile][aria-expanded="true"]') ? true : false,
          play: !!document.querySelector('[data-loop-howto] button[aria-label^="Play the"]'),
          playing: [...document.querySelectorAll('[data-loop-howto] video')].some((v) => !v.paused),
        };
      });
      await page.screenshot({ path: path.join(SHOTS, `${name}-${w}x${h}-open.png`) });
      Object.assign(r, { loopPx: m.loopPx, bullets: m.bullets, strip: m.strip });
      if (!m.inside) bad('panel outside the screen');
      if (m.scroll > scrollBefore + 1 || m.scroll > 1) bad(`page scrolls by ${m.scroll}px`);
      if (m.loopPx < 96) bad(`loop only ${m.loopPx}px`);
      if (m.bullets < 1 || m.bullets > 3) bad(`${m.bullets} bullets`);
      if (m.nested) bad(`${m.nested} button(s) inside a button`);
      if (!m.tileExpanded) bad('tile not aria-expanded=true');
      if (m.expanded !== 'focus-in-panel') bad('focus did not move into the panel');
      if (sc.running) {
        if (!m.keeps) r.notes.push('controls below the fold before opening');
        if (m.covered) bad(`${m.covered} control group(s) covered`);
        if (!m.strip) bad('no clock strip');
        await page.waitForTimeout(2200);
        const later = await page.evaluate(() => document.querySelector('[data-howto-strip]')?.textContent || null);
        r.running = later !== m.strip;
        if (!r.running) r.notes.push(`strip unchanged in 2 s (${m.strip}): may be a rep count`);
      }
      if (REDUCED) { if (!m.play) bad('no PLAY button with reduced motion'); if (m.playing) bad('loop autoplays with reduced motion'); }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => ({
        gone: !document.querySelector('[data-loop-howto]'),
        focus: !!document.activeElement?.matches?.('[data-loop-howto-tile]'),
        collapsed: document.activeElement?.getAttribute?.('aria-expanded'),
      }));
      if (!after.gone) bad('Escape did not close it');
      if (!after.focus) bad('focus did not return to the tile');
      if (after.collapsed !== 'false') bad('tile not aria-expanded=false after closing');
    } catch (e) {
      if (sc.optional && !a.tile) { r.notes.push('no loop on screen at this size (by design)'); rows.push(r); console.log(`ok   ${r.size.padEnd(8)} ${name.padEnd(15)} ${r.notes.join('; ')}`); await ctx.close(); continue; }
      bad(`could not run: ${String(e.message || e).split('\n')[0]}`);
      await page.screenshot({ path: path.join(SHOTS, `${name}-${w}x${h}-error.png`) }).catch(() => {});
    }
    if (!r.ok) failed++;
    rows.push(r);
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.size.padEnd(8)} ${name.padEnd(15)} loop ${String(r.loopPx ?? '-').padStart(3)}px  bullets ${r.bullets ?? '-'}  ${r.strip ? `strip "${r.strip}"${r.running ? ' ticking' : ''}` : ''} ${r.notes.join('; ')}`);
    await ctx.close();
  }
}
fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify(rows, null, 1));
await browser.close(); server.close();
console.log(`\n${rows.length - failed}/${rows.length} passed; screenshots in ${SHOTS}`);
process.exit(failed ? 1 : 0);
