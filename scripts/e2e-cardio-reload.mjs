// A Cardio Mode run that ran to its end leaves no paused copy behind (the autosaver stashes the live run;
// finishing used to leave that stash in storage, so a reload brought the finished Tabata back as a paused
// session at 3:59 / 4:00). Drives a real TABATA on the production build with a fake clock, finishes it, then
// checks storage and a reload. Needs dist/ (npm run build:web). CHROME_PATH picks the browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('e2e-cardio-reload: dist/index.html missing: run build:web first'); process.exit(1); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const launchOpts = { headless: true, args: ['--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH; else launchOpts.channel = 'chrome'; // as smoke-web.mjs
const browser = await chromium.launch(launchOpts);
const ctx = await browser.newContext({ viewport: { width: 412, height: 811 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  if (localStorage.getItem('__seeded')) return;
  localStorage.clear();
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'E2E', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'MALE', coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing' }));
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  localStorage.setItem('__seeded', '1');
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
const pausedKeys = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /paus/i.test(k)).map((k) => [k, (localStorage.getItem(k) || '').length]));
const fails = [];
try {
  await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
  await page.mouse.click(206, 120); await page.waitForTimeout(1800);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await page.locator('button[aria-label="FIT MODE"]').first().evaluate((el) => el.click()); await page.waitForTimeout(1800);
  await page.locator('[data-guide="fit-cardio"]').first().click({ timeout: 8000 }); await page.waitForTimeout(1800);
  await page.getByText('ROUNDS', { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(800);
  await page.getByText('TABATA', { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(800);
  await page.clock.install(); // the fake clock takes over from START: the run itself is four minutes
  await page.locator('[data-guide="cm-start"] button').first().click({ timeout: 8000 });
  // Run to just before the end: the autosaver (every 5 s) must have stashed the live run by now.
  for (let i = 0; i < 230; i++) { await page.clock.runFor(1000); if (i % 20 === 0) await page.waitForTimeout(50); }
  const during = await pausedKeys();
  if (!during.length) fails.push('the live run was never stashed (the test is not exercising the autosaver)');
  for (let i = 0; i < 60; i++) { await page.clock.runFor(1000); if (await page.getByRole('button', { name: /COMPLETE CARDIO/ }).count()) break; }
  await page.getByRole('button', { name: /COMPLETE CARDIO/ }).first().click({ timeout: 8000 });
  await page.getByRole('button', { name: /LOG CARDIO/ }).first().waitFor({ timeout: 10000 });
  await page.clock.runFor(12000); await page.waitForTimeout(300);
  const after = await pausedKeys();
  if (after.length) fails.push(`a paused copy of the finished run is still in storage: ${JSON.stringify(after)}`);
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
  const text = await page.evaluate(() => document.body.innerText);
  if (/3:59|PAUSED|RESUME/i.test(text)) fails.push('after a reload the finished run came back as a paused session: ' + text.replace(/\s+/g, ' ').slice(0, 160));
  const again = await pausedKeys();
  if (again.length) fails.push(`storage holds a paused session after the reload: ${JSON.stringify(again)}`);
} catch (e) { fails.push('could not drive the screen: ' + String(e.message).split('\n').slice(0, 3).join(' ')); await page.screenshot({ path: process.env.SHOT || '/tmp/e2e-cardio-fail.png' }).catch(() => {}); }
await browser.close(); server.close();
if (errors.length) fails.push('uncaught: ' + errors.join(' | '));
if (fails.length) { console.error('e2e-cardio-reload FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('e2e-cardio-reload: ok (a finished Cardio run leaves no paused copy; a reload does not bring it back)');
