// End-to-end test in real Chromium: 3-round touch workout, rest intervals, persistence, PB banner, app event.
// Usage: node e2e.mjs [shots-dir]      env: PW_MODULES (default /opt/node22/lib/node_modules/), CHROME (default below)
// Touch mode only: camera/pose tracking needs a real device and is tracked as a manual acceptance check.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const dist = new URL('./dist/', import.meta.url).pathname;
const shots = process.argv[2];
const types = { '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json' };

const server = http.createServer((q, r) => {
  const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
}).listen(0);
const url = `http://localhost:${server.address().port}/index.html`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const errors = [], foreign = [];

async function open() {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith('http://localhost') && !u.startsWith('data:')) foreign.push(u); });
  await page.clock.install({ time: new Date(2026, 11, 20, 12, 0, 0) });
  await page.goto(url);
  await page.evaluate(() => addEventListener('tm-padwork-result', e => { (window.__res ??= []).push(e.detail); }));
  return page;
}
const visible = async (page, sel) => (await page.$(sel))?.isVisible() ?? false;
const metric = async (page, label) => page.evaluate(l => [...document.querySelectorAll('#metrics span')].find(s => s.firstChild?.textContent === l)?.querySelector('b')?.textContent, label);

// play the current round to its end, tapping the lit mitt whenever one is up
async function playRound(page) {
  for (let i = 0; i < 600 && !(await visible(page, '#result')); i++) {
    if (await visible(page, '#target')) await page.click('#target', { timeout: 500 }).catch(() => {});
    await page.clock.runFor(250);
  }
  assert.ok(await visible(page, '#result'), 'round ended and results are showing');
}

// ===== session 1: 3-round workout =====
let page = await open();
assert.ok(await page.$('#workoutMode'), 'session layer injected its workout option');
assert.equal(await page.$eval('#privacy', d => d.open), false);
await page.check('#workoutMode');
await page.click('#touch');
await playRound(page);

assert.match(await page.textContent('#resultTitle'), /ROUND 1 OF 3 COMPLETE/);
assert.ok(await visible(page, '#restBox'), 'rest card shown after round 1');
assert.match(await page.textContent('#restText'), /NEXT: ROUND 2 OF 3/);
assert.equal(await visible(page, '#pbBanner'), true);
assert.match(await page.textContent('#pbBanner'), /FIRST RECORDED ROUND/);
if (shots) await page.screenshot({ path: path.join(shots, 'rest-after-round-1.png') });
assert.equal(await page.evaluate(() => (window.__res || []).length), 0, 'no app event until the workout is over');

await page.clock.runFor(31000);                      // rest runs out -> touch mode auto-starts round 2
assert.equal(await visible(page, '#result'), false, 'results hidden once round 2 starts');
await playRound(page);
assert.match(await page.textContent('#resultTitle'), /ROUND 2 OF 3 COMPLETE/);
await page.click('#restGo');                         // skip the rest by hand this time
await playRound(page);

assert.match(await page.textContent('#resultTitle'), /WORKOUT COMPLETE/);
assert.equal(await visible(page, '#restBox'), false, 'no rest card after the final round');
assert.equal(await metric(page, 'ROUNDS'), '3 / 3');
assert.equal(await metric(page, 'DAY STREAK'), '1');
assert.ok(Number(await metric(page, 'LIFETIME PUNCHES')) > 0);
assert.match(await page.textContent('#status') || await page.textContent('body'), /SAVED ON THIS DEVICE ONLY/);
const res = await page.evaluate(() => window.__res);
assert.equal(res.length, 1, 'exactly one app event for the whole workout');
assert.deepEqual([res[0].type, res[0].feature, res[0].mode, res[0].roundsPlanned, res[0].roundsCompleted], ['padwork_result', 'practice_mode', 'pad_work', 3, 3]);
assert.equal(res[0].cameraVerified, false, 'touch rounds are never camera-verified');
assert.equal(res[0].activeSeconds, 180);
const log1 = await page.evaluate(() => JSON.parse(localStorage.getItem('tm-padwork-log-v1')));
assert.equal(log1.length, 3, 'each round saved to the on-device log');
if (shots) await page.screenshot({ path: path.join(shots, 'workout-complete.png') });
await page.close();

// ===== session 2 (new page, same storage): persistence + early exit =====
page = await open();
await page.click('#touch');                          // single round, workout box unchecked
await page.clock.runFor(4000);                       // let the count-in finish and a cue appear
await page.click('#stop');                           // END ROUND early
assert.match(await page.textContent('#resultTitle'), /ROUND ENDED/);
assert.equal(await visible(page, '#restBox'), false, 'ending early never starts a rest');
const log2 = await page.evaluate(() => JSON.parse(localStorage.getItem('tm-padwork-log-v1')));
assert.ok(log2.length >= 3, 'history survived a reload');
await page.close();

assert.deepEqual(foreign, [], 'no requests left the device in touch mode');
assert.deepEqual(errors, [], 'no console or page errors');
console.log('PASS — real Chromium: workout option present, 3 rounds with rests (auto + manual start), PB banner, saved log survives reload, one app event with the right contract, early exit, no errors, zero external requests');
await browser.close();
server.close();
