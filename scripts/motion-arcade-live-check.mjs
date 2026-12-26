#!/usr/bin/env node
// motion-arcade-live-check: the Motion Arcade (V17) driven through the real app on dist/.
//   - held for everyone: no PAD WORK tab in Practice and no NIGHT SHIFT chip on the Fit hub without the owner preview;
//   - owner preview, Pad Work (V17 page): a TOUCH round is played, the app logs a Practice row with its own XP and the
//     page's result card shows that XP; every discipline opens the one page with its ?discipline=;
//   - owner preview, Night Shift: the chip opens the game in a frame with the profile's coach; a TOUCH TEST logs
//     nothing; a camera round's result (sent through the page's bridge) is logged as one Fit Mode row with the app's
//     XP, and the page shows it; a forged or repeated message changes nothing;
//   - mid-round, the app's back arrow asks "End this round?" in both games;
//   - the frames ask for nothing outside /pad-work/ and nothing from another site, and no page throws.
// A camera round needs a person in front of a camera: recognition is NOT checked here (real phones, before release).
//
//   npm run -s build:web && node scripts/motion-arcade-live-check.mjs [--shots <dir>] [--only <regex>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SHOTS = opt('shots', null);
const ONLY = opt('only', null) ? new RegExp(opt('only'), 'i') : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
for (const f of ['index.html', 'pad-work/padwork/index.html', 'pad-work/night/index.html']) {
  if (!fs.existsSync(path.join(ROOT, f))) { console.error(`dist/${f} missing: npm run -s build:web`); process.exit(2); }
}
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, u);
  if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isDirectory() && fs.existsSync(path.join(f, 'index.html'))) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const ORIGIN = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

const seed = () => {
  if (window.top !== window) return;
  const owner = location.search.includes('__owner');
  if (localStorage.getItem('__smoke')) return;
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'CHECK', sex: location.search.includes('__female') ? 'female' : 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'NORMAL', discipline: 'Boxing' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  localStorage.setItem('tm_tapfx_off', '1');
  localStorage.setItem('tm_boot_glitch_off', '1');
  if (owner) localStorage.setItem('tm_owner_preview', '1');
  localStorage.setItem('__smoke', '1');
};

let pass = 0, fail = 0;
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  try { const note = await fn(); pass++; console.log(`  ok   ${name}${note ? `  (${note})` : ''}`); }
  catch (e) { fail++; console.log(`  FAIL ${name}  ${String(e.message).slice(0, 400)}`); }
};
const S = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };

// Is the control inside the game's frame without scrolling?
async function onScreen(p, testid, selector) {
  const frame = await (await p.locator(`[data-testid="${testid}"]`).elementHandle()).contentFrame();
  return frame.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }, selector);
}

async function openApp({ owner, female = false, size = [390, 844] }) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.addInitScript(seed);
  const p = await c.newPage();
  const errors = [], outside = [], foreign = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
  p.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    const fromFrame = r.frame() !== p.mainFrame();
    if (fromFrame && u.origin !== ORIGIN) foreign.push(r.url());
    else if (fromFrame && !u.pathname.startsWith('/pad-work/')) outside.push(u.pathname);
  });
  await p.goto(`${ORIGIN}/${owner ? `?__owner=1${female ? '&__female=1' : ''}` : female ? '?__female=1' : ''}`, { waitUntil: 'networkidle' });
  await S(4500);
  await p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  return { c, p, errors, outside, foreign };
}
async function toHub(p, label) {
  // The two mode cards overlap on a slant: Fit is tapped on its left, Fight on its right. The first tap may only bring
  // the card forward ("TAP TO GO"), so tap again if the home screen is still showing.
  const btn = p.locator(`button[aria-label="${label}"]`);
  for (let i = 0; i < 2 && await btn.count(); i++) {
    const b = await btn.boundingBox();
    await btn.click({ position: { x: label === 'FIT MODE' ? 48 : Math.max(8, b.width - 24), y: Math.min(120, b.height / 2) }, timeout: 5000 });
    await S(1500);
  }
  await p.getByRole('button', { name: 'GOT IT' }).click({ timeout: 1200 }).catch(() => {});
}
async function toPractice(p) {
  await toHub(p, 'FIGHT MODE');
  await p.locator('[data-guide="fh-practice"]').first().click({ timeout: 5000 });
  await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 8000 });
}
const stats = (p) => p.evaluate(() => { try { const v = JSON.parse(localStorage.getItem('tm_user_stats')); return { xp: v.xp, rows: v.sessions }; } catch { return { xp: 0, rows: [] }; } });
const clean = ({ errors, outside, foreign }) => {
  if (outside.length) throw new Error(`a frame asked outside /pad-work/: ${[...new Set(outside)].slice(0, 4).join(', ')}`);
  if (foreign.length) throw new Error(`a frame asked another site: ${foreign.slice(0, 3).join(', ')}`);
  if (errors.length) throw new Error(errors.join(' | '));
};

await check('held: no PAD WORK tab and no NIGHT SHIFT chip without the owner preview', async () => {
  const a = await openApp({ owner: false });
  try {
    await toHub(a.p, 'FIT MODE');
    if (await a.p.locator('[data-testid="night-shift-entry"]').count()) throw new Error('the NIGHT SHIFT chip shows for everyone');
    await a.p.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' }); await S(3500);
    await a.p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
    await toPractice(a.p);
    if (await a.p.locator('[data-testid="pad-work-entry"]').count()) throw new Error('the PAD WORK tab shows for everyone');
    if (a.errors.length) throw new Error(a.errors.join(' | '));
  } finally { await a.c.close(); }
});

await check('owner preview, Pad Work: a touch round is played, the app logs it with its own XP and the card shows it', async () => {
  const a = await openApp({ owner: true });
  const { p } = a;
  try {
    await toPractice(p);
    await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
    const frame = p.locator('[data-testid="pad-work-frame"]');
    await frame.waitFor({ timeout: 6000 });
    const src = await frame.getAttribute('src');
    if (!/^\/pad-work\/padwork\/index\.html\?discipline=boxing&bottom=16(&combo=0)?&difficulty=easy&next=3$/.test(src)) throw new Error(`frame src ${src}`);
    const f = p.frameLocator('[data-testid="pad-work-frame"]');
    await f.locator('#touch').waitFor({ timeout: 15000 });
    await S(1500);
    if (!(await onScreen(p, 'pad-work-frame', '#camera'))) throw new Error('START CAMERA ROUND is off screen when the menu opens');
    const pad = await (await p.locator('[data-testid="pad-work-frame"]').elementHandle()).contentFrame();
    const left = await pad.evaluate((list) => list.filter((s) => document.querySelector(s)?.getClientRects().length), ['#poseMenu', 'label.gymPick', '#sound', '#comboControls .tmSeg', '#cameraHelp']);
    if (left.length) throw new Error('Pad Work still shows ' + left.join(' '));
    if (!/Easy .* Normal unlocks at athlete level 3\./.test(await f.locator('#tmLevel').innerText())) throw new Error('Pad Work does not say the level');
    await S(1500);
    await shot(p, 'pad-1-menu');
    if (await f.locator('#trainerSelect').isVisible()) throw new Error('the trainer picker shows in the app');
    const before = await stats(p);
    await f.locator('#touch').scrollIntoViewIfNeeded();
    await f.locator('#touch').click({ timeout: 4000 });
    let taps = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 50000) {
      const hit = await f.locator('#target:not([hidden])').click({ timeout: 400, force: true }).then(() => true).catch(() => false);
      if (hit) taps++;
      await S(220);
      if (taps === 4) await shot(p, 'pad-2-round');
    }
    // Mid-round the app's back arrow asks first, and END ROUND ends the round as the page's own STOP does.
    await p.getByRole('button', { name: /^Back to (Fight|Practice) Mode$/ }).click({ timeout: 4000 });
    await p.locator('[data-testid="pad-work-confirm"]').waitFor({ timeout: 3000 });
    await p.locator('[data-testid="pad-work-confirm-end"]').click({ timeout: 3000 });
    await S(4500);   // the fail / exit animation may play before the card
    await shot(p, 'pad-3-result');
    const line = await p.locator('[data-testid="pad-work-line"]').innerText();
    const m = /^\+(\d+) XP · (\d+) of (\d+) landed/.exec(line);
    if (!m) throw new Error(`no award line: "${line}" after ${taps} taps`);
    const note = await f.locator('#awardNote').innerText().catch(() => '');
    if (!new RegExp(`\\+${m[1]} XP added`).test(note)) throw new Error(`card note: "${note}"`);
    const after = await stats(p);
    const row = after.rows.at(-1);
    if (after.rows.length !== before.rows.length + 1 || row.type !== 'Practice' || row.lessonTitle !== 'Pad Work' || row.xpEarned !== +m[1] || after.xp - before.xp !== +m[1]) throw new Error(`row ${JSON.stringify(row)} xp ${before.xp} -> ${after.xp}`);
    clean(a);
    return `${line}; ${taps} taps`;
  } finally { await a.c.close(); }
});

await check('owner preview, Pad Work: every discipline opens the one page with its own round', async () => {
  const a = await openApp({ owner: true });
  const { p } = a;
  try {
    await toPractice(p);
    await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
    const seen = [];
    for (const [tab, key] of [['Kickboxing', 'kickboxing'], ['Muay Thai', 'muay-thai'], ['MMA', 'mma'], ['Boxing', 'boxing']]) {
      await p.locator('[data-testid="pad-work-tabs"]').getByRole('tab', { name: new RegExp(`^${tab}$`, 'i') }).click({ timeout: 4000 });
      await S(900);
      const src = await p.locator('[data-testid="pad-work-frame"]').getAttribute('src');
      if (!src.startsWith(`/pad-work/padwork/index.html?discipline=${key}&`)) throw new Error(`${tab}: frame src ${src}`);
      const f = p.frameLocator('[data-testid="pad-work-frame"]');
      await f.locator('#touch').waitFor({ timeout: 15000 });
      await S(1200);
      const disc = await f.locator('html').getAttribute('data-disc').catch(() => null);
      seen.push(`${key}:${disc || await f.locator('#drillBlurb').innerText().then((t) => t.slice(0, 18)).catch(() => '?')}`);
      if (key === 'muay-thai') await shot(p, 'pad-4-muay-thai');
    }
    clean(a);
    return seen.join(' ');
  } finally { await a.c.close(); }
});

await check('owner preview, Night Shift: the chip opens the game with the profile\'s coach; a touch test logs nothing; a camera round is logged with the app\'s XP', async () => {
  const a = await openApp({ owner: true, female: true });
  const { p } = a;
  try {
    await toHub(p, 'FIT MODE');
    await shot(p, 'night-0-hub');
    await p.locator('[data-testid="night-shift-entry"]').click({ timeout: 4000 });
    const frame = p.locator('[data-testid="night-shift-frame"]');
    await frame.waitFor({ timeout: 6000 });
    const src = await frame.getAttribute('src');
    if (src !== '/pad-work/night/index.html?embed=app&coach=f&bottom=16&level=0&next=3') throw new Error(`frame src ${src}`);
    const f = p.frameLocator('[data-testid="night-shift-frame"]');
    await f.locator('#start').waitFor({ timeout: 15000 });
    await S(1500);
    if (!(await onScreen(p, 'night-shift-frame', '#start'))) throw new Error('Start camera is off screen when the game opens');
    await S(1500);
    await shot(p, 'night-1-menu');
    const before = await stats(p);
    const night = await (await p.locator('[data-testid="night-shift-frame"]').elementHandle()).contentFrame();
    const shown = await night.evaluate(() => [...document.querySelectorAll('button,select,input')].filter((e) => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && !e.closest('details:not([open])')).map((e) => e.id || e.className));
    if (shown.join() !== 'start,touch') throw new Error('the menu shows more than its two buttons: ' + shown.join());
    if (!/Your level: Foundation\. Intermediate unlocks at athlete level 3\./.test(await f.locator('#tmLevel').innerText())) throw new Error('Night Shift does not say the level');
    // The background is alive: two looks at the same canvas a moment apart differ.
    const sky = () => night.evaluate(() => document.getElementById('sky').toDataURL().slice(-4000));
    const one = await sky(); await S(400);
    if (one === await sky()) throw new Error('the background stands still');
    // The touch test plays the whole game without a camera, and logs nothing.
    await f.locator('#touch').click();
    await S(2500);
    if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('the page does not report a running round');
    if (!/^SET 1 OF 6/.test(await f.locator('#cardTop').innerText())) throw new Error('no first set');
    await shot(p, 'night-2-touch');
    await S(3500);
    await shot(p, 'night-2-set');
    // Mid-round the app's back arrow asks first; KEEP GOING stays, END ROUND presses the game's own End round.
    await p.getByRole('button', { name: 'Back to Fit Mode' }).click({ timeout: 4000 });
    await p.locator('[data-testid="night-shift-confirm"]').waitFor({ timeout: 3000 });
    await p.locator('[data-testid="night-shift-confirm-cancel"]').click({ timeout: 3000 });
    if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('KEEP GOING left the round');
    await p.getByRole('button', { name: 'Back to Fit Mode' }).click({ timeout: 4000 });
    await p.locator('[data-testid="night-shift-confirm-end"]').click({ timeout: 3000 });
    await S(900);
    if ((await f.locator('html').getAttribute('data-phase')) === 'round') throw new Error('END ROUND did not end the round');
    if (!(await p.locator('[data-testid="night-shift-frame"]').count())) throw new Error('END ROUND left the screen');
    if ((await stats(p)).rows.length !== before.rows.length) throw new Error('a touch test was logged');
    // A camera round, as the game reports it at its end (recognition itself needs a person and a camera).
    const frameHandle = await (await frame.elementHandle()).contentFrame();
    // An instant "round" first: six reps in no time is not a workout, and the app must refuse it.
    await frameHandle.evaluate(() => {
      window.TMNightHost.started('camera');
      window.TMNightHost.result({ mode: 'camera', level: 0, reps: 6, onTempo: 6, best: 6, points: 900, missed: 0, stars: 1, ending: 'ROUND CLEAR' });
    });
    await S(700);
    if ((await stats(p)).rows.length !== before.rows.length) throw new Error('six reps in zero seconds were logged');
    await frameHandle.evaluate(() => window.TMNightHost.started('camera'));
    await S(8000);
    await frameHandle.evaluate(() => {
      window.TMNightHost.result({ mode: 'camera', level: 0, reps: 6, onTempo: 5, best: 3, points: 900, missed: 1, stars: 1, ending: 'ROUND CLEAR' });
    });
    await S(900);
    const line = await p.locator('[data-testid="night-shift-line"]').innerText();
    if (line !== '+15 XP · 6 reps') throw new Error(`award line: "${line}"`);
    const mid = await stats(p);
    const row = mid.rows.at(-1);
    if (mid.rows.length !== before.rows.length + 1 || row.type !== 'Fit Mode' || row.from !== 'nightShift' || row.xpEarned !== 15 || mid.xp - before.xp !== 15) throw new Error(`row ${JSON.stringify(row)} xp ${before.xp} -> ${mid.xp}`);
    const note = await frameHandle.evaluate(() => document.getElementById('tmAward')?.textContent || '');
    if (note !== '+15 XP added to Fit Mode.') throw new Error(`page note: "${note}"`);
    await shot(p, 'night-3-logged');
    // Forged: the app's own window claims a result, and the frame's last result is sent again.
    await p.evaluate(() => window.postMessage({ v: 1, type: 'nightshift_result', id: 'forged-12345', game: 'chamber', move: 'MIX', level: 'foundation', input: 'camera', reps: 30, onTempo: 0, excluded: 0, activeSeconds: 30, endedAt: new Date().toISOString() }, location.origin));
    await frameHandle.evaluate(() => window.parent.postMessage(window.TMLastNightResult, location.origin));
    await S(600);
    const end = await stats(p);
    if (end.rows.length !== mid.rows.length || end.xp !== mid.xp) throw new Error('a forged or repeated result was logged');
    clean(a);
    return line;
  } finally { await a.c.close(); }
});

// The offline copy, through the games' own downloader: it asks first on mobile data, saves only the open game, and both
// games then PLAY with the network off (a menu that merely appears is not enough: a missing file leaves it loading).
await check('offline: asks on mobile data, saves one game at a time, and both games play with no network', async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { const n = new EventTarget(); n.type = 'cellular'; n.effectiveType = '4g'; n.saveData = false; Object.defineProperty(Navigator.prototype, 'connection', { get: () => n, configurable: true }); });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
  const saved = () => p.evaluate(async () => {
    const names = []; let ready = false;
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) { const u = new URL(r.url).pathname; if (u === '/__tm_pack_ready__') ready = true; else names.push(u); }
    return { ready, names, label: document.querySelector('.offlinePack summary')?.innerText || '' };
  });
  const download = async (done) => {
    await p.locator('.offlinePack summary').evaluate((el) => el.click());
    await p.locator('.offlinePack .now').click({ timeout: 8000 });
    for (let i = 0; i < 60; i++) { await S(1000); if (done(await saved())) return; }
    throw new Error('the download did not finish');
  };
  const phase = () => p.evaluate(() => document.documentElement.dataset.phase);
  try {
    await p.goto(`${ORIGIN}/pad-work/padwork/index.html?embed=app&discipline=boxing`);
    await S(4000);
    let s = await saved();
    if (s.names.length || !/Not saved for offline \(\d+ MB\)/.test(s.label)) throw new Error(`before asking: ${s.names.length} files, "${s.label}"`);
    const asked = s.label;
    await download((x) => x.ready);
    s = await saved();
    if (s.names.filter((n) => n.endsWith('.task')).length !== 1 || s.names.filter((n) => n.endsWith('.wasm')).length !== 1 || s.names.some((n) => /poses\/(punch|thai|check)\./.test(n))) throw new Error('saved more than boxing needs');
    await c.setOffline(true);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => document.getElementById('touch') && !document.getElementById('touch').disabled, null, { timeout: 15000 });
    await p.locator('#touch').evaluate((el) => el.click());
    await S(6000);
    if ((await phase()) !== 'round') throw new Error(`offline touch round: phase ${await phase()}`);
    await c.setOffline(false);
    await p.goto(`${ORIGIN}/pad-work/night/index.html?embed=app&coach=f`);
    await S(3000);
    await download((x) => x.ready && /Offline ready/.test(x.label));
    await c.setOffline(true);
    await p.reload({ waitUntil: 'load' });
    await S(2500);
    await p.locator('#touch').evaluate((el) => el.click());
    await S(3000);
    // The coach is drawn from its picture: an empty canvas means the art was not saved.
    const drawn = await p.evaluate(() => ['coach', 'dancer'].every((id) => { const e = document.getElementById(id); return e.getContext('2d').getImageData(0, 0, e.width, e.height).data.some((v) => v > 0); }));
    if ((await phase()) !== 'round' || !drawn) throw new Error('the offline Night Shift touch test did not run with its coach and dancer');
    if (errors.length) throw new Error(errors.join(' | '));
    return asked;
  } finally { await c.close(); }
});

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
