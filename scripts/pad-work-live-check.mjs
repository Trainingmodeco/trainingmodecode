#!/usr/bin/env node
// pad-work-live-check: Practice Mode's PAD WORK (PracticePadWork.jsx + public/pad-work), driven through the real app on dist/.
//   - held for everyone: with no owner preview, Practice shows no PAD WORK entry;
//   - owner preview: the entry opens the pad holder page in a frame of the same origin; a TOUCH round is played by
//     tapping the lit mitt, stopped after 30 seconds, and the app logs a Practice session with XP it worked out itself;
//   - Kickboxing opens the kick-check page; Back returns to the Ladder;
//   - the frame asks for nothing outside /pad-work/ and nothing from another site, and no page throws.
// The camera round needs a person in front of a camera: it is checked on the prototype branch with real footage
// (game-prototype/padwork-avatar/verify-camera-live.mjs) and, before release, on real phones.
//
//   npm run -s build:web && node scripts/pad-work-live-check.mjs [--shots <dir>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SHOTS = opt('shots', null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('dist/index.html missing: npm run -s build:web'); process.exit(2); }
if (!fs.existsSync(path.join(ROOT, 'pad-work', 'index.html'))) { console.error('dist/pad-work/index.html missing'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const ORIGIN = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

const seed = () => {
  if (window.top !== window) return;   // the frame shares the storage: seed once, from the app
  const owner = location.search.includes('__owner');
  if (localStorage.getItem('__smoke')) return;
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'CHECK', sex: location.search.includes('__female') ? 'female' : 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'normal' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  localStorage.setItem('tm_tapfx_off', '1');
  localStorage.setItem('tm_boot_glitch_off', '1');
  if (owner) localStorage.setItem('tm_owner_preview', '1');
  localStorage.setItem('__smoke', '1');
};

let pass = 0, fail = 0;
const check = async (name, fn) => {
  let line;
  try { const note = await fn(); pass++; line = `  ok   ${name}${note ? `  (${note})` : ''}`; }
  catch (e) { fail++; line = `  FAIL ${name}  ${String(e.message).slice(0, 300)}`; }
  console.log(line);
};
const S = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPractice({ owner, female = false }) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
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
  await p.goto(`${ORIGIN}/${owner ? `?__owner=1${female ? '&__female=1' : ''}` : ''}`, { waitUntil: 'networkidle' });
  await S(4500);
  await p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  const fightBtn = p.locator('button[aria-label="FIGHT MODE"]');
  const b = await fightBtn.boundingBox();
  await fightBtn.click({ position: { x: Math.max(8, b.width - 24), y: Math.min(120, b.height / 2) }, timeout: 5000 });
  await S(1500);
  await p.getByRole('button', { name: 'GOT IT' }).click({ timeout: 1200 }).catch(() => {});
  // Both hub layouts (the live one and the owner-preview cards) mark the Practice card the same way.
  await p.locator('[data-guide="fh-practice"]').first().click({ timeout: 5000 });
  await S(1800);
  await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 8000 });
  return { c, p, errors, outside, foreign };
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const sessions = (p) => p.evaluate(() => {
  for (let i = 0; i < localStorage.length; i++) {
    try { const v = JSON.parse(localStorage.getItem(localStorage.key(i))); if (v && Array.isArray(v.sessions)) return { xp: v.xp, rows: v.sessions.filter((s) => s.lessonTitle === 'Pad Work') }; } catch { /* not JSON */ }
  }
  return { xp: 0, rows: [] };
});

await check('held: no PAD WORK entry without the owner preview', async () => {
  const { c, p, errors } = await openPractice({ owner: false });
  try {
    if (await p.locator('[data-testid="pad-work-entry"]').count()) throw new Error('the entry shows for everyone');
    if (errors.length) throw new Error(errors.join(' | '));
  } finally { await c.close(); }
});

await check('owner preview: PAD WORK opens the page, a touch round is played and the app logs it with its own XP', async () => {
  const { c, p, errors, outside, foreign } = await openPractice({ owner: true });
  try {
    await shot(p, 'pad-1-practice');
    await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
    await p.locator('[data-testid="pad-work-frame"]').waitFor({ timeout: 6000 });
    const src = await p.locator('[data-testid="pad-work-frame"]').getAttribute('src');
    if (src !== '/pad-work/index.html') throw new Error(`frame src ${src}`);
    const f = p.frameLocator('[data-testid="pad-work-frame"]');
    await f.locator('#touch').waitFor({ timeout: 10000 });
    if (await f.locator('#trainerSelect').isVisible()) throw new Error('the trainer picker shows in the app copy');
    if (await f.getByText('TRAINER', { exact: true }).isVisible().catch(() => false)) throw new Error('the TRAINER row shows in the app copy');
    const before = await sessions(p);
    await f.locator('#touch').click({ timeout: 4000 });
    let taps = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 44000) {   // countdown and warm-up come first, so play long enough for 30+ seconds of round
      const hit = await f.locator('#target:not([hidden])').click({ timeout: 400, force: true }).then(() => true).catch(() => false);
      if (hit) taps++;
      await S(250);
      if (taps === 3) await shot(p, 'pad-2-round');
    }
    await f.locator('#stop').click({ timeout: 4000 });
    await S(1200);
    await shot(p, 'pad-3-result');
    const line = await p.locator('[data-testid="pad-work-line"]').innerText();
    const m = /^\+(\d+) XP · (\d+) of (\d+) landed/.exec(line);
    if (!m) throw new Error(`no award line: "${line}"`);
    // The page's own result card must show the XP the app awarded, not the prototype's number.
    const card = await f.locator('#metrics').innerText();
    const cardXp = /SESSION XP\s*\n?\s*(\S+)/.exec(card)?.[1];
    if (cardXp !== m[1]) throw new Error(`the result card shows XP "${cardXp}", the app awarded ${m[1]}`);
    const note = await f.locator('#awardNote').innerText();
    if (!new RegExp(`\\+${m[1]} XP added`).test(note)) throw new Error(`card note: "${note}"`);
    await shot(p, 'pad-3-result');
    const after = await sessions(p);
    if (after.rows.length !== before.rows.length + 1) throw new Error(`Practice rows ${before.rows.length} -> ${after.rows.length}`);
    const row = after.rows.at(-1);
    if (row.type !== 'Practice' || row.xpEarned !== +m[1] || after.xp - before.xp !== +m[1]) throw new Error(`row ${JSON.stringify(row)} xp ${before.xp} -> ${after.xp}`);
    if (+m[1] < 15 || +m[1] > 30) throw new Error(`XP ${m[1]} outside 15..30 for 30 to 60 seconds at tier 0`);
    if (+m[2] < 3) throw new Error(`only ${m[2]} landed from ${taps} taps`);
    if (outside.length) throw new Error(`the frame asked outside /pad-work/: ${[...new Set(outside)].slice(0, 4).join(', ')}`);
    if (foreign.length) throw new Error(`the frame asked another site: ${foreign.slice(0, 3).join(', ')}`);
    if (errors.length) throw new Error(errors.join(' | '));
    await p.getByRole('button', { name: 'Back to Practice Mode' }).click({ timeout: 4000 });
    await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 6000 });
    return `${line}; ${taps} taps`;
  } finally { await c.close(); }
});

await check('owner preview: Kickboxing opens the kick-check page, and the app shell is not replaced', async () => {
  const { c, p, errors, outside, foreign } = await openPractice({ owner: true });
  try {
    await p.getByRole('tab', { name: /^Kickboxing$/i }).click({ timeout: 4000 });
    await S(500);
    await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
    const frame = p.locator('[data-testid="pad-work-frame"]');
    await frame.waitFor({ timeout: 6000 });
    const src = await frame.getAttribute('src');
    if (src !== '/pad-work/kickboxing/index.html') throw new Error(`frame src ${src}`);
    const f = p.frameLocator('[data-testid="pad-work-frame"]');
    await f.locator('#drillTitle').waitFor({ timeout: 10000 });
    const title = await f.locator('#drillTitle').innerText();
    if (!/KICK CHECKS/.test(title)) throw new Error(`drill title ${title}`);
    await shot(p, 'pad-4-kickboxing');
    await S(800);
    if (outside.length) throw new Error(`the frame asked outside /pad-work/: ${[...new Set(outside)].slice(0, 4).join(', ')}`);
    if (foreign.length) throw new Error(`the frame asked another site: ${foreign.slice(0, 3).join(', ')}`);
    if (errors.length) throw new Error(errors.join(' | '));
    return title;
  } finally { await c.close(); }
});

await check('the trainer follows the profile: male by default, female when the profile says female', async () => {
  const seen = {};
  for (const female of [false, true]) {
    const { c, p, errors } = await openPractice({ owner: true, female });
    try {
      await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
      const frame = p.locator('[data-testid="pad-work-frame"]');
      await frame.waitFor({ timeout: 6000 });
      const src = await frame.getAttribute('src');
      const want = female ? '/pad-work/index.html?trainer=female' : '/pad-work/index.html';
      if (src !== want) throw new Error(`frame src ${src}, wanted ${want}`);
      const f = p.frameLocator('[data-testid="pad-work-frame"]');
      await f.locator('#touch').waitFor({ timeout: 10000 });
      const inside = await (await frame.elementHandle()).contentFrame();
      const who = await inside.evaluate('avatar');   // the page's own trainer variable, read inside the frame
      if (who !== (female ? 'female' : 'male')) throw new Error(`the page shows the ${who} trainer for a ${female ? 'female' : 'male'} profile`);
      if (await f.locator('#trainerSelect').isVisible()) throw new Error('the trainer picker shows');
      await f.locator('#touch').click({ timeout: 4000 });
      await S(5200);
      await shot(p, female ? 'pad-5-female' : 'pad-5-male');
      if (errors.length) throw new Error(errors.join(' | '));
      seen[female ? 'female profile' : 'male profile'] = who;
    } finally { await c.close(); }
  }
  return JSON.stringify(seen);
});

await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
