// The guides' live examples (shared/guideDemos.js, shared/GuideDemo.jsx): the
// RUSTY / REVIVE pop-up and the ghost challenge, shown for real under the guide
// card. Checks:
//   1  switches off: no RUSTY / REVIVE steps; the ghost example is the classic
//      reveal (ghost challenges themselves have no switch)
//   2  switches on: the two beats right after Home's header step, the ghost
//      example with its stakes, in Home's guide and in the intro tour's Fight hub
//   3  the example is the female fighter, from one constant
//   4  every example step is short (title 4 words or fewer, body 16 or fewer)
//      and lands on the example's own anchor
//   5  each example rendered through the REAL component (RustyCard,
//      GhostChallenge) with spies on storage, analytics (window.plausible),
//      fetch, sendBeacon, XMLHttpRequest and the ghost change event: nothing
//      written, sent or emitted
//   6  (when dist/ and Chromium are there) the real app: Home's guide walked
//      through every example step with the same spies in the page, and no
//      request leaves the app's own server. PHOTO_DIR=<dir> also photographs
//      each example step at 360, 390 and 430 wide.
// Run with `npm run test:guide-demos`.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// ── the spies, installed before any app module loads ────────────────────────
const writes = [];
const sent = [];
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { writes.push(`setItem ${k}`); store.set(k, String(v)); },
  removeItem: (k) => { writes.push(`removeItem ${k}`); store.delete(k); },
  clear: () => { writes.push('clear'); store.clear(); },
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};
globalThis.localStorage = ls;
globalThis.sessionStorage = ls;
globalThis.window = {
  localStorage: ls, sessionStorage: ls, innerWidth: 390, innerHeight: 844,
  location: { origin: 'http://localhost', host: 'localhost', href: 'http://localhost/', search: '' },
  addEventListener() {}, removeEventListener() {},
  dispatchEvent(e) { sent.push(`event ${e?.type}`); return true; },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  plausible: (name) => { sent.push(`analytics ${name}`); },
};
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };
globalThis.fetch = async (u) => { sent.push(`fetch ${u}`); return { ok: false, json: async () => ({}) }; };
try { Object.defineProperty(globalThis, 'navigator', { value: { sendBeacon: (u) => { sent.push(`beacon ${u}`); return true; }, userAgent: 'node' }, configurable: true }); } catch { /* read-only */ }
globalThis.XMLHttpRequest = class { open(m, u) { sent.push(`xhr ${m} ${u}`); } send() {} setRequestHeader() {} };

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };

const G = await import('../components/training-mode/shared/screenGuides.js');
const D = await import('../components/training-mode/shared/guideDemos.js');

const words = (t) => String(t).replace(/[^\p{L}\p{N}'’+\-—:,.?!→ ]/gu, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const demos = (steps) => steps.filter((s) => s.demo).map((s) => s.demo);
const HOME_FORMS = (extra) => [
  G.homeGuide({ ...extra }), G.homeGuide({ weeks: true, ...extra }), G.homeGuide({ favorites: true, ...extra }), G.homeGuide({ weeks: true, favorites: true, ...extra }),
];

// ── 1 · switches off ────────────────────────────────────────────────────────
{
  const off = HOME_FORMS({});
  check('1 power off: no RUSTY or REVIVE example in any form of Home\'s guide', off.every((st) => !demos(st).some((k) => k === 'rusty' || k === 'revive')));
  check('1 power off: no step of Home\'s guide mentions rusty or revive', off.every((st) => st.every((s) => !/rust|reviv/i.test(`${s.title} ${s.body}`))));
  check('1 stakes off: Home\'s ghost example is the classic reveal, once', off.every((st) => demos(st).join() === 'ghost'));
  check('1 stakes off: no step talks of declining or losing XP', off.every((st) => st.every((s) => !/DECLINE|lose a little/i.test(s.body))));
  const tour = G.SCREEN_GUIDES.full_intro;
  check('1 the intro tour has no RUSTY or REVIVE example', [tour, G.SCREEN_GUIDES.full_intro_weeks].every((t) => !demos(t).some((k) => k === 'rusty' || k === 'revive')));
  check('1 stakes off: the intro tour shows the classic ghost on the Fight hub', demos(tour).join() === 'ghost' && tour.find((s) => s.demo === 'ghost').screen === 'fight_hub');
  check('1 the hubs\' own guides have no example', ['fit', 'fight'].every((h) => !demos(G.hubGuide(h, { fitConcept: true, fightConcept: true })).length));
}

// ── 2 · switches on ─────────────────────────────────────────────────────────
{
  const on = HOME_FORMS({ power: true, ghostStakes: true });
  check('2 power on: RUSTY then REVIVE, right after the header step, in every form', on.every((st) => {
    const i = st.findIndex((s) => s.target === 'home-level');
    return i >= 0 && st[i + 1]?.demo === 'rusty' && st[i + 2]?.demo === 'revive';
  }));
  check('2 stakes on: Home\'s ghost example is the stakes modal, once', on.every((st) => demos(st).filter((k) => k.startsWith('ghost')).join() === 'ghost_stakes'));
  check('2 stakes on: the ghost step says what FIGHT and DECLINE do', on.every((st) => st.some((s) => s.demo === 'ghost_stakes' && /FIGHT:/.test(s.body) && /DECLINE:/.test(s.body))));
  check('2 power on, stakes off: rusty example, classic ghost', demos(G.homeGuide({ power: true })).join() === 'rusty,revive,ghost');
  const tour = G.withGhostStakes(G.SCREEN_GUIDES.full_intro);
  check('2 stakes on: the intro tour\'s Fight hub shows the stakes modal', demos(tour).join() === 'ghost_stakes' && tour.find((s) => s.demo).screen === 'fight_hub');
  check('2 withGhostStakes changes only the ghost step', G.withGhostStakes(G.SCREEN_GUIDES.home).every((s, i) => s === G.SCREEN_GUIDES.home[i] || s.demo === 'ghost_stakes'));
  const all = [...on.flat(), ...tour, ...G.homeGuide({})];
  check('2 every example kind a step names is one GuideDemo draws', all.filter((s) => s.demo).every((s) => D.DEMO_KINDS.includes(s.demo)));
}

// ── 3 · the female example ──────────────────────────────────────────────────
check('3 GUIDE_DEMO_SEX is female', D.GUIDE_DEMO_SEX === 'female');
check('3 the example is female whatever the athlete\'s own sex', D.demoSex('male') === 'female' && D.demoSex(undefined) === 'female');

// ── 4 · short, and on the example's anchor ──────────────────────────────────
{
  const all = [...HOME_FORMS({ power: true }), ...HOME_FORMS({ power: true, ghostStakes: true }), G.SCREEN_GUIDES.full_intro, G.withGhostStakes(G.SCREEN_GUIDES.full_intro)].flat().filter((s) => s.demo);
  const long = all.filter((s) => words(s.title) > 4 || words(s.body) > 16).map((s) => `${s.title} (${words(s.title)}/${words(s.body)})`);
  check('4 every example step: title 4 words or fewer, body 16 or fewer', !long.length, [...new Set(long)].join('; '));
  check('4 every example step lights the example itself (guide-demo)', all.every((s) => s.target === 'guide-demo'));
  const src = fs.readFileSync(path.join(ROOT, 'components/training-mode/shared/GuideDemo.jsx'), 'utf8');
  check('4 GuideDemo exposes the guide-demo anchor and an EXAMPLE tag', /data-guide="guide-demo"/.test(src) && />EXAMPLE</.test(src));
}

// ── 5 · rendered through the real components, nothing written or sent ───────
{
  // Node cannot load JSX: compile it on the way in, as the bundler does.
  register('data:text/javascript,' + encodeURIComponent(`
    import { readFileSync } from 'node:fs';
    import { fileURLToPath } from 'node:url';
    import { createRequire } from 'node:module';
    const require = createRequire(${JSON.stringify(pathToFileURL(path.join(ROOT, 'package.json')).href)});
    const { transform } = require('sucrase');
    export async function load(url, context, next) {
      if (url.endsWith('.jsx')) {
        const src = readFileSync(fileURLToPath(url), 'utf8');
        const out = transform(src, { transforms: ['jsx'], jsxRuntime: 'automatic', production: true, filePath: fileURLToPath(url) }).code;
        return { format: 'module', source: out, shortCircuit: true };
      }
      return next(url, context);
    }`));
  const { createElement } = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { GuideDemoContent } = await import('../components/training-mode/shared/GuideDemo.jsx');
  store.set('tm_ghost_challenge_v1', JSON.stringify({ active: null, beaten: 2 }));
  store.set('trainingModeUserStats', JSON.stringify({ xp: 0 }));
  // The spies themselves: a write and an event are caught.
  localStorage.setItem('__probe', '1'); window.dispatchEvent(new Event('probe')); window.plausible('probe');
  check('5 the spies catch a storage write, an event and an analytics call', writes.includes('setItem __probe') && sent.includes('event probe') && sent.includes('analytics probe'));
  writes.length = 0; sent.length = 0;
  const html = {};
  for (const k of D.DEMO_KINDS) {
    try { html[k] = renderToString(createElement(GuideDemoContent, { kind: k, sex: 'male' })); } catch (e) { html[k] = `ERROR ${e.message}`; }
  }
  await new Promise((r) => setTimeout(r, 50));
  check('5 RUSTY renders the real card: the title, the days away, the female art', /data-retention="rusty-card"/.test(html.rusty) && />RUSTY</.test(html.rusty) && /34 days since/.test(html.rusty) && /rusty-female\.webp/.test(html.rusty), html.rusty.slice(0, 120));
  check('5 REVIVE renders the same card mid-comeback', /data-retention="rusty-card"/.test(html.revive) && />REVIVE</.test(html.revive) && /Shaking off the rust/.test(html.revive) && /revive-female\.webp/.test(html.revive), html.revive.slice(0, 120));
  check('5 the classic ghost reveal renders, female ghost, ACCEPT and NOT NOW', /BEAT YOUR GHOST/.test(html.ghost) && /ghost-female\.webp/.test(html.ghost) && /TAKE THE FIGHT/.test(html.ghost) && /NOT NOW/.test(html.ghost) && !/FIGHT THE GHOST/.test(html.ghost), html.ghost.slice(0, 120));
  check('5 the stakes modal renders with the real stakes numbers (a new athlete still sees the decline cost)',
    /FIGHT THE GHOST/.test(html.ghost_stakes) && /YOUR OWN GHOST/.test(html.ghost_stakes) && html.ghost_stakes.includes(`−${D.demoStakes().decline} XP`) && html.ghost_stakes.includes(`+${D.demoStakes().lose} XP`) && /ghost-female\.webp/.test(html.ghost_stakes), html.ghost_stakes.slice(0, 120));
  check('5 rendering every example wrote nothing to storage', !writes.length, writes.join(', '));
  check('5 rendering every example sent nothing (no analytics, fetch, beacon, request, ghost event)', !sent.length, sent.join(', '));
}

// ── 6 · the real app, in a browser (needs dist/ and Chromium) ───────────────
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium';
const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(path.join(DIST, 'index.html')) || !fs.existsSync(CHROME)) {
  console.log('  skip 6 the browser walk (no dist/ build or no Chromium here; run after npm run build:web)');
} else {
  const { chromium } = await import('playwright-core');
  const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, r));
  const BASE = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const PHOTO = process.env.PHOTO_DIR;
  if (PHOTO) fs.mkdirSync(PHOTO, { recursive: true });

  // Seeds a returning athlete (male, so the female example is the constant's
  // doing) and wraps storage, analytics, fetch and beacons; the wrappers log
  // only while window.__armed is set (the guide is open).
  const init = ({ preview, off }) => {
    if (!localStorage.getItem('__seeded')) {
      localStorage.setItem('trainingModeOnboardingComplete', 'true'); localStorage.setItem('trainingModeTourComplete', 'true');
      localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'ATHLETE', sex: 'male', age: '30', heightVal: '', heightUnit: 'FT/IN', weightVal: '', weightUnit: 'LBS', experience: 'intermediate' }));
      localStorage.setItem('tm_arcade_intro_seen', '{}'); localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
      localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
      if (preview) localStorage.setItem('tm_owner_preview', '1');
      // Every concept drop's pop-up already seen: it would open over Home.
      localStorage.setItem('tm_concepts_v1', JSON.stringify(Object.fromEntries(['shoto', 'ultra-ego', 'flow-state', 'one-hundred', 'warrior-queen', 'night-vigilante'].map((id) => [id, { popupSeen: true }]))));
      if (off) localStorage.setItem('tm_preview_off', off);
      localStorage.setItem('__seeded', '1');
    }
    window.__log = [];
    const log = (x) => { if (window.__armed) window.__log.push(x); };
    for (const m of ['setItem', 'removeItem', 'clear']) {
      const orig = Storage.prototype[m];
      // localStorage only: the page's boot script clears its own sessionStorage
      // marks 15 s after load (scripts/copy-public-assets.mjs), whatever is on screen.
      Storage.prototype[m] = function (...a) { if (this === window.localStorage) log(`${m} ${a[0] ?? ''}`); return orig.apply(this, a); };
    }
    const f = window.fetch; window.fetch = (...a) => { log(`fetch ${a[0]}`); return f.apply(window, a); };
    const b = navigator.sendBeacon?.bind(navigator); if (b) navigator.sendBeacon = (...a) => { log(`beacon ${a[0]}`); return b(...a); };
    Object.defineProperty(window, 'plausible', { configurable: true, get: () => (n) => log(`analytics ${n}`), set: () => {} });
  };

  const walk = async ({ W, H, preview, off, shoot }) => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.clock.install({ time: new Date('2026-12-05T12:00:00') });
    await ctx.addInitScript(init, { preview, off });
    const page = await ctx.newPage();
    const away = [];
    let armed = false;
    page.on('request', (r) => { if (armed && !r.url().startsWith(BASE) && !r.url().startsWith('data:')) away.push(r.url()); });
    await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /Enter Training Mode/ }).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(2000);
    // Any app pop-up first (a rusty spell, a concept drop): out of the way.
    await page.keyboard.press('Escape').catch(() => {});
    armed = true; await page.evaluate(() => { window.__armed = true; });
    // A notice can sit over the corner on open (the week or power notice): the
    // "?" is pressed directly.
    await page.waitForSelector('[data-guide="help-icon"]', { timeout: 6000 });
    await page.evaluate(() => document.querySelector('[data-guide="help-icon"]').click());
    await page.waitForTimeout(700);
    const seen = [];
    for (let n = 0; n < 20; n += 1) {
      const kind = await page.locator('[data-guide-demo]').first().getAttribute('data-guide-demo', { timeout: 300 }).catch(() => null);
      if (kind && !seen.includes(kind)) {
        seen.push(kind);
        await page.waitForTimeout(kind === 'revive' ? 900 : 1300);
        if (shoot && PHOTO) await page.screenshot({ path: path.join(PHOTO, `${kind}-${W}.png`) });
        // The guide card fully on screen, below the example, not over it.
        const box = await page.evaluate(() => {
          const ex = document.querySelector('[data-guide="guide-demo"]')?.getBoundingClientRect();
          const tip = document.querySelector('[data-step-target]')?.getBoundingClientRect();
          return ex && tip ? { exBottom: ex.bottom, exLeft: ex.left, exRight: ex.right, tipTop: tip.top, tipBottom: tip.bottom, vh: innerHeight, vw: innerWidth } : null;
        });
        check(`6 ${W}px ${kind}: the guide card is on screen, under the example, and the example fits the width`,
          box && box.tipTop >= box.exBottom && box.tipBottom <= box.vh && box.exLeft >= 0 && box.exRight <= box.vw, JSON.stringify(box));
      }
      const next = page.getByRole('button', { name: /^NEXT ›$/ });
      if (!(await next.count())) break;
      await next.first().click(); await page.waitForTimeout(350);
    }
    // Closing the guide takes the example with it.
    await page.getByRole('button', { name: /GOT IT|Close guide/ }).first().click().catch(() => {});
    await page.waitForTimeout(400);
    const left = await page.locator('[data-guide-demo]').count();
    const log = await page.evaluate(() => { window.__armed = false; return window.__log; });
    armed = false;
    await ctx.close();
    return { seen, log, away, left };
  };

  const widths = [[360, 740], [390, 844], [430, 932]];
  for (const [W, H] of widths) {
    const r = await walk({ W, H, preview: true, shoot: true });
    check(`6 ${W}px switches on: Home's guide shows RUSTY, REVIVE and the stakes ghost`, r.seen.join() === 'rusty,revive,ghost_stakes', r.seen.join());
    check(`6 ${W}px the walk wrote no storage and sent no analytics, fetch or beacon`, !r.log.length, r.log.join(', '));
    check(`6 ${W}px no request left the app's own server`, !r.away.length, r.away.join(', '));
    check(`6 ${W}px closing the guide removes the example`, r.left === 0);
  }
  const classic = await walk({ W: 390, H: 844, preview: true, off: 'ghostStakes', shoot: true });
  check('6 stakes held off: the classic ghost reveal, no stakes', classic.seen.join() === 'rusty,revive,ghost', classic.seen.join());
  const plain = await walk({ W: 390, H: 844, preview: false, shoot: false });
  check('6 switches off (no owner preview): no RUSTY or REVIVE, the classic ghost', plain.seen.join() === 'ghost', plain.seen.join());
  check('6 switches off: the walk wrote and sent nothing', !plain.log.length && !plain.away.length, [...plain.log, ...plain.away].join(', '));
  await browser.close(); server.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
