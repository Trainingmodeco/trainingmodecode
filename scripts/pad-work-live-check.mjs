#!/usr/bin/env node
// pad-work-live-check: Practice Mode's PAD WORK (PracticePadWork.jsx + public/pad-work), driven through the real app on dist/.
//   - held for everyone: with no owner preview, Practice shows no PAD WORK entry;
//   - owner preview: the entry opens the pad holder page in a frame of the same origin; a TOUCH round is played by
//     tapping the lit mitt, stopped after 30 seconds, and the app logs a Practice session with XP it worked out itself;
//   - one page for every discipline: Kickboxing, Muay Thai and MMA open it with ?discipline=, a punches-and-kicks
//     sub-line, a camera button next to touch (camera rounds in every discipline since 2026-12-21), kick pads in the
//     touch round; Back returns to the Ladder;
//   - the result card's hand-offs (padwork_next): COMBO COACH opens Combo Coach, BACK TO PRACTICE the Ladder;
//   - mid-round, the back arrow and the phone's Back ask "End this round?"; END ROUND ends it as the page's STOP does;
//   - the discipline tabs (Practice Mode's own): each opens a fresh frame on its discipline, saves the pick, logs
//     nothing; mid-round they are locked and a tap changes nothing;
//   - the Practice order's hand-offs (drill end SHADOWBOX, Shadowbox's PAD WORK) show only in the owner preview;
//   - the frame asks for nothing outside /pad-work/ and nothing from another site, and no page throws.
// The camera round needs a person in front of a camera: it is checked on the prototype branch with real footage
// (game-prototype/padwork-avatar/verify-camera-live.mjs) and, before release, on real phones.
//
//   npm run -s build:web && node scripts/pad-work-live-check.mjs [--shots <dir>] [--only <regex>] [--dpr 2]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SHOTS = opt('shots', null);
const DPR = Number(opt('dpr', 1)) || 1;   // --dpr 2: screenshots at the phone's density
const ONLY = opt('only', null) ? new RegExp(opt('only'), 'i') : null;   // --only <regex>: run the checks whose name matches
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
  if (ONLY && !ONLY.test(name)) return;
  let line;
  try { const note = await fn(); pass++; line = `  ok   ${name}${note ? `  (${note})` : ''}`; }
  catch (e) { fail++; line = `  FAIL ${name}  ${String(e.message).slice(0, 300)}`; }
  console.log(line);
};
const S = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPractice({ owner, female = false, size = [390, 844] }) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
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
    if (src !== '/pad-work/index.html?discipline=boxing&bottom=16') throw new Error(`frame src ${src}`);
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
    // BACK TO PRACTICE on the result card: the page posts padwork_next { to: 'back' } and the app goes back.
    if (await p.locator('[data-testid="pad-work-confirm"]').count()) throw new Error('the End-this-round prompt shows on the result card');
    await f.locator('#tmBack').click({ timeout: 4000 });
    await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 6000 });
    return `${line}; ${taps} taps`;
  } finally { await c.close(); }
});

for (const [tab, key] of [['Kickboxing', 'kickboxing'], ['Muay Thai', 'muay-thai'], ['MMA', 'mma']]) {
  await check(`owner preview: ${tab} opens the one Pad Work page with its discipline (punches and kicks, camera or touch), and the app shell is not replaced`, async () => {
    const { c, p, errors, outside, foreign } = await openPractice({ owner: true });
    try {
      await p.getByRole('tab', { name: new RegExp(`^${tab}$`, 'i') }).click({ timeout: 4000 });
      await S(500);
      await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
      const frame = p.locator('[data-testid="pad-work-frame"]');
      await frame.waitFor({ timeout: 6000 });
      const src = await frame.getAttribute('src');
      if (src !== `/pad-work/index.html?discipline=${key}&bottom=16`) throw new Error(`frame src ${src}`);
      const sub = await p.locator('[data-testid="pad-work-line"]').innerText();
      if (!/punch/i.test(sub) || !/kick/i.test(sub) || /check/i.test(sub)) throw new Error(`sub-line: "${sub}"`);
      const f = p.frameLocator('[data-testid="pad-work-frame"]');
      await f.locator('#touch').waitFor({ timeout: 10000 });
      if (!(await f.locator('#camera').isVisible())) throw new Error('no camera button in a kick discipline');
      if (await f.locator('[data-drill]').first().isVisible().catch(() => false)) throw new Error('drill tabs show in the app copy');
      const inside = await (await frame.elementHandle()).contentFrame();
      const s = await inside.evaluate('({ key: TMDisc.key, drill, kicks: BOX_SEQUENCES.flat().filter((n) => / KICK|TEEP|KNEE|ELBOW/.test(n)).length })');
      if (s.key !== key || s.drill !== 'combo' || s.kicks < 5) throw new Error(`page round ${JSON.stringify(s)}`);
      await shot(p, `pad-4-${key}-menu`);
      await f.locator('#touch').click({ timeout: 4000 });
      let kick = '';
      const t0 = Date.now();
      while (Date.now() - t0 < 20000 && !kick) {
        const n = await inside.evaluate('active && !active.contacts ? active.name : ""');
        if (/KICK|TEEP|KNEE|ELBOW|SUPERMAN|BACKFIST/.test(n)) kick = n;
        else { await f.locator('#target:not([hidden])').click({ timeout: 300, force: true }).catch(() => {}); await S(200); }
      }
      if (!kick) throw new Error('no kick-side pad called in 20 seconds');
      await S(400);
      await shot(p, `pad-5-${key}-round`);
      await f.locator('#stop').click({ timeout: 4000 });
      await S(800);
      if (outside.length) throw new Error(`the frame asked outside /pad-work/: ${[...new Set(outside)].slice(0, 4).join(', ')}`);
      if (foreign.length) throw new Error(`the frame asked another site: ${foreign.slice(0, 3).join(', ')}`);
      if (errors.length) throw new Error(errors.join(' | '));
      return `${src}; "${sub}"; first kick-side cue ${kick}`;
    } finally { await c.close(); }
  });
}

await check('the trainer follows the profile: male by default, female when the profile says female', async () => {
  const seen = {};
  for (const female of [false, true]) {
    const { c, p, errors } = await openPractice({ owner: true, female });
    try {
      await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
      const frame = p.locator('[data-testid="pad-work-frame"]');
      await frame.waitFor({ timeout: 6000 });
      const src = await frame.getAttribute('src');
      const want = female ? '/pad-work/index.html?discipline=boxing&trainer=female&bottom=16' : '/pad-work/index.html?discipline=boxing&bottom=16';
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

// Opens PAD WORK from the Ladder and starts a touch round; answers once the round is running.
async function startTouchRound(p) {
  await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
  const f = p.frameLocator('[data-testid="pad-work-frame"]');
  await f.locator('#touch').waitFor({ timeout: 10000 });
  await f.locator('#touch').click({ timeout: 4000 });
  // Past the countdown and the warm-up: the page's STOP ends only a scored round early (in the warm-up it goes back to
  // the menu, logging nothing), and so does END ROUND, which presses it.
  const inside = await (await p.locator('[data-testid="pad-work-frame"]').elementHandle()).contentFrame();
  const t0 = Date.now();
  while (Date.now() - t0 < 30000 && !(await inside.evaluate("state==='round'&&!warming&&!warmStep").catch(() => false))) await S(250);
  if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('the round did not start');
  return f;
}

await check('owner preview: the discipline tabs switch the round (a fresh frame, the pick saved, nothing logged) and lock mid-round (360x740, 390x844)', async () => {
  const notes = [];
  for (const size of [[360, 740], [390, 844]]) {
    const { c, p, errors } = await openPractice({ owner: true, size });
    const tag = `${size[0]}x${size[1]}`;
    try {
      await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
      const frame = p.locator('[data-testid="pad-work-frame"]');
      const tabs = p.locator('[data-testid="pad-work-tabs"] [role="tab"]');
      await p.frameLocator('[data-testid="pad-work-frame"]').locator('#touch').waitFor({ timeout: 10000 });
      const labels = await tabs.allInnerTexts();
      if (labels.join('|') !== 'BOXING|KICKBOXING|MUAY THAI|MMA') throw new Error(`tabs ${labels.join('|')}`);
      const sel = async () => (await p.locator('[data-testid="pad-work-tabs"] [role="tab"][aria-selected="true"]').innerText()).trim();
      if ((await sel()) !== 'BOXING') throw new Error(`opens on ${await sel()}, the profile has none (Boxing)`);
      const before = await sessions(p);
      const hist = await p.evaluate(() => history.length);
      await shot(p, `pad-tabs-${tag}-boxing`);
      for (const [label, key] of [['KICKBOXING', 'kickboxing'], ['MUAY THAI', 'muay-thai'], ['MMA', 'mma'], ['BOXING', 'boxing']]) {
        await tabs.filter({ hasText: new RegExp(`^${label}$`) }).click({ timeout: 4000 });
        const t0 = Date.now();
        while (Date.now() - t0 < 4000 && !(await frame.getAttribute('src')).includes(`discipline=${key}&`)) await S(100);
        const src = await frame.getAttribute('src');
        if (!src.includes(`discipline=${key}&`) || !src.endsWith('bottom=16')) throw new Error(`${label}: frame src ${src}`);
        if ((await sel()) !== label) throw new Error(`${label}: the selected tab reads ${await sel()}`);
        await p.frameLocator('[data-testid="pad-work-frame"]').locator('#touch').waitFor({ timeout: 10000 });
        const inside = await (await frame.elementHandle()).contentFrame();
        const k = await inside.evaluate('TMDisc.key');
        if (k !== key) throw new Error(`${label}: the page runs ${k}`);
        const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('tm_user_profile') || '{}').discipline);
        const want = { BOXING: 'Boxing', KICKBOXING: 'Kickboxing', 'MUAY THAI': 'Muay Thai', MMA: 'MMA' }[label];
        if (saved !== want) throw new Error(`${label}: the profile keeps ${saved}`);
        const line = await p.locator('[data-testid="pad-work-line"]').innerText();
        if ((key === 'boxing') === /kick/i.test(line)) throw new Error(`${label}: line "${line}"`);
        await S(500);
        if (key !== 'boxing') await shot(p, `pad-tabs-${tag}-${key}`);
      }
      const after = await sessions(p);
      if (after.rows.length !== before.rows.length || after.xp !== before.xp) throw new Error(`switching logged ${after.rows.length - before.rows.length} rows, ${after.xp - before.xp} XP`);
      if ((await p.evaluate(() => history.length)) !== hist) throw new Error('switching added history entries (the phone Back would step through frames)');
      const m = await p.evaluate(() => ({ scroll: document.scrollingElement.scrollHeight - innerHeight, frameBottom: Math.round(document.querySelector('[data-testid="pad-work-frame"]').getBoundingClientRect().bottom) }));
      if (m.scroll > 0) throw new Error(`the app document scrolls by ${m.scroll}px`);
      // Mid-round the tabs are locked: a tap (forced past the lock) changes nothing and the round keeps running.
      const f = p.frameLocator('[data-testid="pad-work-frame"]');
      await f.locator('#touch').click({ timeout: 4000 });
      const t0 = Date.now();
      while (Date.now() - t0 < 6000 && (await f.locator('html').getAttribute('data-phase')) !== 'round') await S(150);
      if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('the round did not start');
      await S(3500);
      if ((await p.locator('[data-testid="pad-work-tabs"]').getAttribute('aria-disabled')) !== 'true') throw new Error('the tabs are not locked mid-round');
      await shot(p, `pad-tabs-${tag}-round-locked`);
      const srcBefore = await frame.getAttribute('src');
      await tabs.filter({ hasText: /^MMA$/ }).click({ force: true, timeout: 2000 }).catch(() => {});
      await tabs.filter({ hasText: /^MMA$/ }).dispatchEvent('click');
      await S(600);
      if ((await frame.getAttribute('src')) !== srcBefore) throw new Error('a tab mid-round changed the frame');
      if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('a tab mid-round ended the round');
      if ((await sel()) !== 'BOXING') throw new Error('a tab mid-round changed the pick');
      await f.locator('#stop').click({ timeout: 4000 });
      const t1 = Date.now();
      while (Date.now() - t1 < 4000 && (await p.locator('[data-testid="pad-work-tabs"]').getAttribute('aria-disabled')) === 'true') await S(150);
      if ((await p.locator('[data-testid="pad-work-tabs"]').getAttribute('aria-disabled')) === 'true') throw new Error('the tabs stay locked after the round');
      if (errors.length) throw new Error(errors.join(' | '));
      notes.push(`${tag}: frame bottom ${m.frameBottom}, no scroll`);
    } finally { await c.close(); }
  }
  return notes.join('; ');
});

await check('the frame ends above the tab bar and the page does not scroll (the five audit sizes)', async () => {
  const notes = [];
  for (const [w, h] of [[360, 640], [394, 716], [360, 740], [390, 844], [430, 932]]) {
    const { c, p, errors } = await openPractice({ owner: true });
    try {
      await p.setViewportSize({ width: w, height: h });
      await S(400);
      await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
      const f = p.frameLocator('[data-testid="pad-work-frame"]');
      await f.locator('#touch').waitFor({ timeout: 10000 });
      await S(600);
      const m = await p.evaluate(() => {
        const fr = document.querySelector('[data-testid="pad-work-frame"]').getBoundingClientRect();
        // The app's tab bar: the lowest fixed bar holding the HOME tab.
        const tabs = [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).position === 'fixed' && /HOME/.test(e.textContent || '') && e.getBoundingClientRect().height < 140 && e.getBoundingClientRect().bottom >= innerHeight - 2);
        const bar = tabs.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height).pop();
        const beta = [...document.querySelectorAll('button, a, div')].filter((e) => /^\s*BETA\s*$/.test(e.textContent || '') && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 60).map((e) => e.getBoundingClientRect().top);
        return { frameBottom: Math.round(fr.bottom), barTop: bar ? Math.round(bar.getBoundingClientRect().top) : null, betaTop: beta.length ? Math.round(Math.min(...beta)) : null,
          scroll: document.scrollingElement.scrollHeight - innerHeight };
      });
      if (m.barTop == null) throw new Error('no tab bar found');
      if (m.frameBottom > m.barTop) throw new Error(`frame ends at ${m.frameBottom}, under the tab bar at ${m.barTop}`);
      if (m.betaTop != null && m.frameBottom > m.betaTop) throw new Error(`frame ends at ${m.frameBottom}, under the BETA chip at ${m.betaTop}`);
      if (m.scroll > 0) throw new Error(`the app document scrolls by ${m.scroll}px`);
      const inner = await f.locator('html').evaluate(() => ({ bottom: getComputedStyle(document.documentElement).getPropertyValue('--padwork-bottom').trim(), over: document.scrollingElement.scrollHeight - innerHeight }));
      if (!/^16px$/.test(inner.bottom)) throw new Error(`the page keeps --padwork-bottom ${inner.bottom}`);
      // The page's menu fits its frame with the discipline tabs above it (on 360x640 the header gives the room back).
      if (inner.over > 0) throw new Error(`the page's menu scrolls by ${inner.over}px inside the frame`);
      if (errors.length) throw new Error(errors.join(' | '));
      notes.push(`${w}x${h}: frame ${m.frameBottom} <= bar ${m.barTop}, beta ${m.betaTop}, page bottom ${inner.bottom}, inner overflow ${inner.over}`);
    } finally { await c.close(); }
  }
  return notes.join('; ');
});

await check('mid-round the back arrow and the phone Back ask "End this round?"; END ROUND ends it like STOP and logs it', async () => {
  const { c, p, errors } = await openPractice({ owner: true });
  try {
    const before = await sessions(p);
    const f = await startTouchRound(p);
    const box = p.locator('[data-testid="pad-work-confirm"]');
    await p.getByRole('button', { name: 'Back to Practice Mode' }).click({ timeout: 4000 });
    await box.waitFor({ timeout: 3000 });
    if (!/END THIS ROUND\?/.test(await box.innerText())) throw new Error('prompt text');
    await shot(p, 'pad-6-end-prompt');
    await p.locator('[data-testid="pad-work-confirm-cancel"]').click();
    await S(300);
    if (await box.count()) throw new Error('CANCEL left the prompt up');
    if ((await f.locator('html').getAttribute('data-phase')) !== 'round') throw new Error('CANCEL did not keep the round');
    await p.goBack();
    await box.waitFor({ timeout: 3000 });
    if (!(await p.locator('[data-testid="pad-work-frame"]').count())) throw new Error('the phone Back left Pad Work');
    await p.locator('[data-testid="pad-work-confirm-end"]').click();
    const t0 = Date.now();
    while (Date.now() - t0 < 5000 && (await f.locator('html').getAttribute('data-phase')) !== 'result') await S(200);
    if ((await f.locator('html').getAttribute('data-phase')) !== 'result') throw new Error('END ROUND did not end the round');
    await S(800);
    const after = await sessions(p);
    if (after.rows.length !== before.rows.length + 1) throw new Error(`Practice rows ${before.rows.length} -> ${after.rows.length}`);
    const row = after.rows.at(-1);
    if (row.xpEarned !== 0) throw new Error(`an early end under 30 s earned ${row.xpEarned} XP`);
    // On the result card the back arrow leaves with no prompt.
    await p.getByRole('button', { name: 'Back to Practice Mode' }).click({ timeout: 4000 });
    await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 6000 });
    if (errors.length) throw new Error(errors.join(' | '));
    return `logged ${JSON.stringify({ done: row.completed ?? row.roundsCompleted ?? row.done, xp: row.xpEarned })}`;
  } finally { await c.close(); }
});

await check('the intro asks nothing: the back arrow leaves at once', async () => {
  const { c, p } = await openPractice({ owner: true });
  try {
    await p.locator('[data-testid="pad-work-entry"]').click({ timeout: 4000 });
    await p.frameLocator('[data-testid="pad-work-frame"]').locator('#touch').waitFor({ timeout: 10000 });
    await p.getByRole('button', { name: 'Back to Practice Mode' }).click({ timeout: 4000 });
    await p.locator('[data-testid="practice-ladder"]').waitFor({ timeout: 4000 });
  } finally { await c.close(); }
});

await check('padwork_next combo opens Combo Coach; a bad payload does nothing', async () => {
  const { c, p, errors } = await openPractice({ owner: true });
  try {
    const f = await startTouchRound(p);
    await f.locator('#stop').click({ timeout: 4000 });
    await f.locator('#tmCombo').waitFor({ timeout: 5000 });
    await shot(p, 'pad-7-result-handoffs');
    const inside = await (await p.locator('[data-testid="pad-work-frame"]').elementHandle()).contentFrame();
    await inside.evaluate(() => { parent.postMessage({ v: 1, type: 'padwork_next', to: 'shadowbox' }, location.origin); parent.postMessage({ v: 1, type: 'padwork_next', to: 'nowhere' }, location.origin); parent.postMessage({ v: 2, type: 'padwork_next', to: 'combo' }, location.origin); });
    await p.evaluate(() => window.postMessage({ v: 1, type: 'padwork_next', to: 'combo' }, location.origin));   // not from the frame
    await S(800);
    if (!(await p.locator('[data-testid="pad-work-frame"]').count())) throw new Error('a bad or foreign padwork_next moved the app');
    await f.locator('#tmCombo').click({ timeout: 4000 });
    await p.locator('[data-guide="cc-start"]').first().waitFor({ timeout: 6000 });
    if (errors.length) throw new Error(errors.join(' | '));
  } finally { await c.close(); }
});

await check('Practice order hand-offs: Shadowbox shows NEXT: PAD WORK in the owner preview only, and it opens Pad Work', async () => {
  const seen = {};
  for (const owner of [false, true]) {
    const { c, p, errors } = await openPractice({ owner });
    try {
      await p.locator('[data-testid="shadow-entry"]').click({ timeout: 4000 });
      await p.locator('[data-testid="shadow-view"]').waitFor({ timeout: 4000 });
      const n = await p.locator('[data-testid="shadow-pad-work"]').count();
      seen[owner ? 'owner' : 'everyone'] = n;
      if (owner !== (n === 1)) throw new Error(`NEXT: PAD WORK count ${n} with owner preview ${owner}`);
      if (owner) {
        await shot(p, 'pad-8-shadowbox-handoff');
        await p.locator('[data-testid="shadow-pad-work"]').click();
        await p.locator('[data-testid="pad-work-frame"]').waitFor({ timeout: 4000 });
      }
      if (errors.length) throw new Error(errors.join(' | '));
    } finally { await c.close(); }
  }
  return JSON.stringify(seen);
});

await check('Practice order hand-offs: the drill end shows SHADOWBOX in the owner preview only, and it opens Shadowbox', async () => {
  const seen = {};
  for (const owner of [false, true]) {
    const { c, p, errors } = await openPractice({ owner });
    try {
      await p.clock.install();
      await p.locator('[data-testid="pm-drill"]').click({ timeout: 4000 });
      await p.locator('[data-testid="practice-drill"]').waitFor({ timeout: 4000 });
      for (let i = 0; i < 40 && (await p.locator('[data-testid="drill-done"]').count()) === 0; i++) { await p.clock.runFor(5000); await S(60); }
      await p.locator('[data-testid="drill-done"]').waitFor({ timeout: 3000 });
      const n = await p.locator('[data-testid="drill-shadowbox"]').count();
      seen[owner ? 'owner' : 'everyone'] = n;
      if (owner !== (n === 1)) throw new Error(`SHADOWBOX count ${n} with owner preview ${owner}`);
      if (owner) {
        await shot(p, 'pad-9-drill-end-handoff');
        await p.locator('[data-testid="drill-shadowbox"]').click();
        await p.locator('[data-testid="shadow-view"]').waitFor({ timeout: 4000 });
      }
      if (errors.length) throw new Error(errors.join(' | '));
    } finally { await c.close(); }
  }
  return JSON.stringify(seen);
});

await browser.close(); server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
