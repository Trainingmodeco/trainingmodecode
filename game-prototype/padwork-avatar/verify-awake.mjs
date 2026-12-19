// Screen stays on: the page holds a screen wake lock while it is open, and takes it again after the browser releases it.
// With a dist-dir argument that holds a /pad-work/ app copy, it also checks that the trainer picker is gone there.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const ROOT = path.resolve(process.argv[2] || new URL('./dist', import.meta.url).pathname), BASE = process.argv[3] || '';
const T = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => { let f = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).listen(0);
const O = `http://localhost:${server.address().port}${BASE}`;
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
// The headless shell refuses wake locks; the full Chromium build (channel 'chromium') behaves like the phone browser here.
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: 'chromium', args: ['--no-sandbox'] });
try {
  for (const route of ['/index.html', '/kickboxing/index.html']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await c.newPage();
    // Headless Chromium denies the wake lock unless it is granted; Chrome on a phone grants it to a visible page by itself.
    await (await c.newCDPSession(p)).send('Browser.grantPermissions', { origin: new URL(O).origin, permissions: ['wakeLockScreen'] });
    await p.addInitScript(() => { const o = WakeLock.prototype.request; WakeLock.prototype.request = async function (t) { const l = await o.call(this, t); (window.__locks ||= []).push(l); return l; }; });
    await p.goto(O + route, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
    let s = await p.evaluate(() => window.__tmAwake());
    assert.equal(s.supported, true, 'this browser has no wake lock API'); assert.equal(s.held, true, `${route}: no wake lock on open (${s.last})`);
    await p.click('#touch'); await p.waitForTimeout(5000);   // a round with nobody touching the screen
    s = await p.evaluate(() => window.__tmAwake()); assert.equal(s.held, true, `${route}: lock lost during the round`);
    // The browser releases the lock when the tab is hidden; the page must take it back when it returns.
    // The browser releases the lock when the page is hidden. Headless Chromium cannot hide a page, so the test releases the
    // lock the way the browser would (the sentinel's release event) and then fires the "visible again" event.
    await p.evaluate(() => window.__locks.at(-1).release()); await p.waitForTimeout(200);
    s = await p.evaluate(() => window.__tmAwake()); assert.equal(s.held, false, 'the page did not notice the lock was released');
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(400);
    s = await p.evaluate(() => window.__tmAwake()); assert.equal(s.held, true, `${route}: lock not taken back when the page became visible again`);
    assert.ok(s.tries >= 2, 'expected a second request');
    if (BASE) {
      const seen = await p.evaluate(() => ({ picker: !!document.querySelector('#trainerSelect:not([hidden])'), field: [...document.querySelectorAll('.tmField')].filter(e => e.offsetParent && /TRAINER/.test(e.textContent)).length, text: document.body.innerText }));
      assert.equal(seen.picker, false, 'trainer picker still shown'); assert.equal(seen.field, 0, 'TRAINER row still shown'); assert.ok(!/Pick your trainer|Both trainers/.test(seen.text), 'trainer wording left in the app copy');
    }
    console.log(`${route}: lock held on open and through a hands-off round, and taken back after a release (${s.tries} request(s))`);
    await c.close();
  }
  console.log('PASS - the screen is kept on while Pad Work is open');
} finally { await b.close(); server.close(); }
