// The button and pop-up sounds in the PRODUCTION build: taps real screens in headless Chrome and
// checks that each tap plays the right sound, once, and that each pop-up opens and closes with its own.
// Run: npm run e2e:app-sounds   (after npm run build:web; CHROME_PATH as in smoke-web.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('e2e-app-sounds: dist/index.html missing: run build:web first'); process.exit(1); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const launch = { headless: true, args: ['--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH; else launch.channel = 'chrome';
const browser = await chromium.launch(launch);

let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

async function open(seed = {}) {
  const now = Date.now();
  const base = {
    trainingModeOnboardingComplete: 'true', trainingModeTourComplete: 'true',
    tm_camp_parq: JSON.stringify({ done: true, anyYes: false, ts: now }),
    tm_practice_invite_v1: JSON.stringify({ introShownAt: new Date(now).toISOString(), weeklyShownAt: new Date(now).toISOString() }),
    tm_user_profile: JSON.stringify({ name: 'TRAINEE', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', callStyle: 'names', discipline: 'Boxing' }),
    tm_concepts_v1: JSON.stringify(Object.fromEntries(['shoto', 'destroyer', 'grappler', 'the-destroyer', 'shoto-path'].map((k) => [k, { popupSeen: true }]))),
    ...seed,
  };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route((u) => u.origin !== new URL(BASE).origin, (r) => r.abort());
  await ctx.addInitScript((b) => { window.__tmSoundLog = []; if (sessionStorage.getItem('__seeded')) return; sessionStorage.setItem('__seeded', '1'); for (const k in b) localStorage.setItem(k, b[k]); }, base);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.goto(BASE);
  await page.locator('.mc.fight').waitFor({ timeout: 20000 });
  await page.waitForTimeout(2200); // the boot screen, and the tap sounds' files
  await page.locator('button:visible', { hasText: /^GOT IT$/ }).first().click({ timeout: 700 }).catch(() => {});
  await page.waitForTimeout(300);
  const click = async (sel, hasText) => { const l = typeof sel === 'string' ? page.locator(sel, hasText ? { hasText } : {}) : sel; await l.first().evaluate((e) => e.click(), null, { timeout: 5000 }); };
  const button = (re) => page.locator('button:visible,[role=radio]:visible,[role=tab]:visible').filter({ hasText: re });
  const played = () => page.evaluate(() => window.__tmSoundLog.splice(0).filter((x) => x.play).map((x) => x.play));
  // Tap something and expect exactly these sounds, in order.
  const tap = async (what, target, want, wait = 1100) => {
    await played();
    try { await click(target); } catch (e) { check(false, `${what}: ${e.message.split('\n')[0]}`); return; }
    await page.waitForTimeout(wait);
    const got = await played();
    check(got.join() === want.join(), `${what}: ${got.join(' + ') || 'silent'}${got.join() === want.join() ? '' : ` (expected ${want.join(' + ') || 'silent'})`}`);
  };
  return { page, errors, click, button, tap, wait: (ms) => page.waitForTimeout(ms), named: (n) => page.locator(`[aria-label="${n}"]:visible`), close: () => ctx.close() };
}

const WALKS = {
  async timer(a) {
    await a.tap('Progress tab', a.page.locator('[data-guide="nav-tabs"] button', { hasText: /PROGRESS/i }), ['tick']);
    await a.tap('Home tab', a.page.locator('[data-guide="nav-tabs"] button', { hasText: /HOME/i }), ['tick']);
    await a.tap('Fight picture', a.page.locator('.mc.fight'), ['box-hub'], 1400);
    await a.tap('Fight START', a.button(/^START$/), ['box-startmenu']);
    await a.tap('Coach on', a.button(/^COACH ON$/), ['tab-coachon']);
    await a.tap('More options opens', a.button(/MORE OPTIONS/), ['more.open']);
    await a.tap('Numbers (small choice)', a.page.locator('[data-guide="fr-callstyle"] button', { hasText: /NUMBERS/i }), ['tick']);
    await a.tap('More options DONE', a.button(/DONE/), ['more.go']);
    await a.tap('Coach off', a.button(/^COACH OFF$/), ['tab-coachoff']);
    await a.tap('START TIMER', a.button(/START TIMER/), ['box-startgo'], 5500);
    await a.tap('Pause', a.named('PAUSE').or(a.button(/^PAUSE$/)).or(a.named('Pause')), ['tm-pause']);
    await a.tap('Resume', a.named('RESUME').or(a.button(/^RESUME$/)).or(a.named('Resume')), ['tm-play']);
    await a.tap('Stop opens Quit Session', a.named('End session'), ['end-session.open']);
    await a.tap('Quit Session CANCEL', a.button(/^CANCEL$/), ['end-session.close']);
    await a.tap('Stop again', a.named('End session'), ['end-session.open']);
    await a.tap('Quit Session END SESSION', a.button(/^END SESSION$/), ['end-session.go']);
  },
  async build(a) {
    await a.tap('Fit picture', a.page.locator('.mc.fit'), ['box-hub'], 1400);
    await a.tap('Build tab', a.button(/^BUILD$/), ['tab-fitsub']);
    await a.tap('New workout', a.button(/NEW WORKOUT/), ['select']);
    await a.tap('Builder CUSTOM folder', a.page.locator('[data-guide="wb-tabs-custom"]'), ['tab-fitsub']);
    await a.tap('Builder QUICK folder', a.page.locator('[data-guide="wb-tabs-quick"]'), ['tab-fitsub']);
    await a.tap('Chest', a.page.locator('[data-guide="wb-muscles"] button', { hasText: /CHEST/i }), ['tick']);
    await a.tap('Build workout', a.button(/^\W*BUILD WORKOUT/), ['box-startgo'], 1800);
    await a.click(a.button(/OPEN WORKOUT/)).catch(() => {});
    await a.wait(1000);
    await a.tap('Swap opens', a.named('Swap exercise'), ['swap.open']);
    await a.tap('Swap closes', a.named('Close'), ['swap.close']);
  },
  async camp(a) {
    await a.click('.mc.fight'); await a.wait(1300);
    await a.tap('Practice card', a.page.locator('[data-guide="fh-practice"]:visible'), ['select']);
    await a.tap('Drill it', a.button(/DRILL IT/i), ['box-startgo'], 1800);
  },
  async level(a) {
    await a.click('.mc.fight'); await a.wait(1300);
    await a.click('[data-guide="fh-camp"]:visible'); await a.wait(1500);
    await a.tap('Camp level opens', a.button(/BASICS/), ['select', 'level.open']);
    await a.tap('Camp START SESSION, then the readiness check', a.button(/START SESSION/), ['level.go', 'readiness.open'], 1500);
  },
  async cardio(a) {
    await a.click('.mc.fit'); await a.wait(1300);
    await a.click('[data-guide="fit-cardio"]'); await a.wait(1300);
    for (const m of ['rounds', 'run', 'machine']) await a.tap(`Cardio ${m} folder`, a.page.locator(`[data-guide="cm-method-${m}"]`), ['tab-fitsub']);
    await a.tap('START MACHINE', a.button(/START MACHINE/), ['box-startgo']);
  },
  async programs(a) {
    await a.click('.mc.fit'); await a.wait(1300);
    await a.click('[data-guide="fit-tabs-prog"]'); await a.wait(900);
    await a.click(a.button(/(SEE ALL|MORE) PROGRAMS/)); await a.wait(1200);
    await a.click(a.button(/MORE PROGRAMS/)).catch(() => {}); await a.wait(1200);
    await a.tap('Programs FIGHT folder', a.button(/^FIGHT · \d+$/), ['tab-fitsub']);
    await a.tap('Programs FIT folder', a.button(/^FIT · \d+$/), ['tab-fitsub']);
  },
  async settings(a) {
    const row = (t) => a.page.locator('[aria-label="Button sounds"] button', { hasText: t });
    const home = () => a.page.locator('[data-guide="nav-tabs"] button', { hasText: /HOME/i });
    const openSettings = async () => { await a.click('[data-guide="nav-tabs"] button', /PROFILE/i); await a.wait(900); await a.click('[data-guide="pr-settings"]'); await a.wait(900); };
    await openSettings();
    await a.tap('Button sounds OFF', row(/^OFF$/), ['tick']);
    await a.tap('With it off, a tap is silent', a.page.locator('button:visible', { hasText: /^KG$/ }), []);
    await a.tap('Saving keeps it off', a.button(/SAVE AUDIO SETTINGS/), []);
    await a.page.reload(); await a.page.locator('.mc.fight').waitFor({ timeout: 20000 }); await a.wait(2500);
    await a.tap('Still off after a restart', a.page.locator('.mc.fight'), []);
    await a.click(home()).catch(() => {}); await a.wait(900);
    await openSettings();
    await a.tap('Back ON plays a sample', row(/^ON$/), ['box-startmenu']);
    await a.tap('And taps sound again', a.page.locator('button:visible', { hasText: /^LBS$/ }), ['tick']);
  },
  async guide(a) {
    await a.tap('Guide opens', a.named('How this screen works'), ['guide.open']);
    await a.tap('Guide NEXT', a.button(/^\W*NEXT/), ['guide.go']);
    await a.tap('Guide closes', a.named('Close guide'), ['guide.close']);
  },
};
const only = process.argv.slice(2);
await Promise.all(Object.entries(WALKS).filter(([k]) => !only.length || only.includes(k)).map(async ([name, walk]) => {
  const a = await open();
  try { await walk(a); } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`); }
  check(!a.errors.length, `${name}: no page errors ${a.errors.join(' | ')}`);
  await a.close();
}));
// The volume the app saves is respected: at zero nothing plays.
if (!only.length) {
  const a = await open({ tm_audio_settings: JSON.stringify({ masterVolume: 0, sfxVolume: 1, voiceVolume: 1.5, musicVolume: 0.6, v: 99 }) });
  await a.tap('Volume at zero', a.page.locator('.mc.fight'), []);
  await a.close();
}
await browser.close();
server.close();
console.log(failed ? `app sounds: ${failed} FAILED` : 'app sounds: all passed');
process.exit(failed ? 1 : 0);
