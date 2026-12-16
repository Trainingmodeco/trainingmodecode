#!/usr/bin/env node
// voice-one-voice-probe: who says each coach line in a real session.
//
// The owner's rule: a session speaks in ONE voice, the recorded coach voice
// that was saved when it started. This probe runs the built app (dist/) in
// headless Chromium at phone size and records, for every line the coach is
// asked to say (voiceCoach.js traces each one into window.__tmVoiceTrace):
//   clips    said from the recorded bank, and which bank's files played
//            (/voice/female/ or /voice/male/, from the clip fetches and the
//            Web Audio sources that started)
//   engine   handed to the phone's speech engine (a phone-like fake engine is
//            installed before the app loads: en-US and en-GB voices, 'start'
//            then 'end' after a plausible time)
//   lost     not said at all (with the reason the app gave), and whether the
//            beep and the words chip fired for it
//   busy     skipped by design because the coach was talking (dropIfBusy)
//   cut      asked, then cut by a newer line or the end of the session
// It also counts every clip file that played from the OTHER voice's bank.
//
// The network: every /voice/**.mp3 response can be held back (--delays), as
// on a phone on mobile data with an empty cache. The service worker
// unregisters itself on localhost, so the network is all there is.
//
// Scenarios (each with FEMALE and with MALE saved, unless the name says the
// direction): just_train, fight_focus, combo_coach, combat_cond,
// quick_mission, build_workout, cardio_run, camp, arcade, practice, switch_f2m, switch_m2f (change
// the voice in Profile > Settings, then start Fight Focus without a reload).
//
// Usage:
//   npm run -s build:web
//   node scripts/voice-one-voice-probe.mjs [--dist dist] [--scenarios all|a,b]
//        [--voices FEMALE,MALE] [--delays 0,1500,4000] [--seconds 70]
//        [--parallel 4] [--out <json>] [--storage 'k=v;k=v']
// Prints one row per run and a total per delay; writes every line to --out.
// A run passes when, with the bank usable, no line reached the phone engine
// and no clip of the other voice played (exit code 1 otherwise).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const SECONDS = Math.max(10, Number(opt('seconds', 70)) || 70);
const PARALLEL = Math.max(1, Number(opt('parallel', 4)) || 4);
const VOICES = opt('voices', 'FEMALE,MALE').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const DELAYS = opt('delays', '0,1500,4000').split(',').map((s) => Math.max(0, Number(s) || 0));
// --storage 'k=v;k=v': more localStorage for every scenario (e.g. the owner
// preview and a demo hook: 'tm_owner_preview=1;tm_surprise_demo=1').
const STORAGE = Object.fromEntries(String(opt('storage', '')).split(';').map((kv) => kv.split('=')).filter(([k]) => k && k.trim()).map(([k, ...v]) => [k.trim(), v.join('=')]));
const OUT = path.resolve(opt('out', path.join(process.env.TMPDIR || '/tmp', 'voice-one-voice-probe.json')));

if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error(`${DIST}/index.html missing: run npm run -s build:web first`); process.exit(2); }

// ── Static SPA servers, one per delay ───────────────────────────────────────
// Headers as on Netlify (netlify.toml): a clip is cached for good, the
// manifest is revalidated. The delay is the server's own, so the browser's
// HTTP cache works as on a phone (request interception would turn it off).
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf' };
const servers = new Map(); // delayMs -> { server, base }
for (const delayMs of DELAYS) {
  if (servers.has(delayMs)) continue;
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let f = path.join(DIST, url);
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
    const headers = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' };
    if (url.startsWith('/voice/')) headers['Cache-Control'] = url.endsWith('/manifest.json') ? 'public, max-age=0, must-revalidate' : 'public, max-age=31536000, immutable';
    const send = () => { res.writeHead(200, headers); fs.createReadStream(f).pipe(res); };
    if (delayMs && /^\/voice\/.*\.mp3$/.test(url)) setTimeout(send, delayMs); else send();
  });
  await new Promise((r) => server.listen(0, r));
  servers.set(delayMs, { server, base: `http://localhost:${server.address().port}/` });
}
// Chromium: CHROME_PATH, else the one Playwright installed, else its default.
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(exe ? { executablePath: exe } : {}) });

// ── In the page, before the app: the fake phone engine and the clip tags ───
function pageInit({ voice }) {
  const now = () => Math.round(performance.now());
  const rec = { speaks: [], plays: [], fetches: [], captions: [] };
  Object.defineProperty(window, '__probe', { value: rec, configurable: true });
  window.__tmVoiceTrace = [];
  // A phone-like speech engine: a few English voices, start then end.
  const VOICE_LIST = [
    { name: 'English United States', lang: 'en-US', localService: true, default: true, voiceURI: 'en-us-x-sfg-local' },
    { name: 'English United Kingdom', lang: 'en-GB', localService: true, default: false, voiceURI: 'en-gb-x-gbb-local' },
    { name: 'Google UK English Male', lang: 'en-GB', localService: false, default: false, voiceURI: 'Google UK English Male' },
  ];
  class Utter {
    constructor(text = '') { this.text = String(text); this.lang = ''; this.voice = null; this.volume = 1; this.rate = 1; this.pitch = 1; this.onstart = this.onend = this.onerror = null; }
    addEventListener() {} removeEventListener() {}
  }
  let current = null; const queue = []; let timers = [];
  const ls = {}; let ready = false;
  const run = () => {
    if (current || !queue.length) return;
    const u = (current = queue.shift());
    const words = u.text.trim() ? u.text.trim().split(/\s+/).length : 0;
    const dur = words ? Math.max(400, words * 330) / (u.rate || 1) : 30;
    timers.push(setTimeout(() => {
      if (current !== u) return;
      try { u.onstart && u.onstart({ type: 'start', utterance: u }); } catch { /* app's */ }
      timers.push(setTimeout(() => { if (current !== u) return; current = null; try { u.onend && u.onend({ type: 'end', utterance: u }); } catch { /* app's */ } run(); }, dur));
    }, 120));
  };
  const synth = {
    speak(u) { rec.speaks.push({ t: now(), text: u.text, voice: u.voice ? u.voice.name : null, lang: u.lang }); queue.push(u); run(); },
    cancel() { const q = queue.splice(0); const u = current; current = null; timers.forEach(clearTimeout); timers = []; for (const x of [u, ...q]) if (x) { try { x.onerror && x.onerror({ type: 'error', error: 'canceled', utterance: x }); } catch { /* app's */ } } },
    pause() {}, resume() {},
    getVoices() { return ready ? VOICE_LIST.slice() : []; },
    get speaking() { return !!current; }, get pending() { return queue.length > 0; }, get paused() { return false; },
    onvoiceschanged: null,
    addEventListener(t, f) { (ls[t] = ls[t] || []).push(f); }, removeEventListener(t, f) { ls[t] = (ls[t] || []).filter((x) => x !== f); },
  };
  setTimeout(() => { ready = true; for (const f of ls.voiceschanged || []) { try { f({ type: 'voiceschanged' }); } catch { /* app's */ } } }, 60);
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utter, configurable: true, writable: true });
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  // Tag every decoded clip with its URL, and log each one that starts playing.
  const abUrl = new WeakMap(); const bufUrl = new WeakMap();
  const origAB = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () { const ab = await origAB.call(this); try { if (/\/voice\//.test(this.url)) { abUrl.set(ab, new URL(this.url).pathname); rec.fetches.push({ t: now(), url: new URL(this.url).pathname }); } } catch { /* ignore */ } return ab; };
  const AC = window.BaseAudioContext || window.AudioContext;
  const origDecode = AC.prototype.decodeAudioData;
  AC.prototype.decodeAudioData = function (ab, ok, bad) {
    const url = abUrl.get(ab);
    const p = origDecode.call(this, ab, (b) => { if (url) bufUrl.set(b, url); if (ok) ok(b); }, bad);
    if (p && p.then) p.then((b) => { if (url && b) bufUrl.set(b, url); }, () => {});
    return p;
  };
  const origStart = AudioBufferSourceNode.prototype.start;
  // Each clip source: when it is due to sound and when it stops (its own end,
  // or an earlier stop()), in page time, so two lines that sound at once show.
  const srcRec = new WeakMap();
  const ctxNow = (node) => { try { return node.context.currentTime; } catch { return 0; } };
  AudioBufferSourceNode.prototype.start = function (...a) {
    const url = this.buffer ? bufUrl.get(this.buffer) : null;
    if (url) {
      const lead = Math.max(0, ((Number(a[0]) || 0) - ctxNow(this)) * 1000);
      let rate = 1; try { rate = this.playbackRate.value || 1; } catch { /* default */ }
      const from = now() + lead;
      const r = { t: now(), url, from: Math.round(from), to: Math.round(from + (this.buffer.duration * 1000) / rate) };
      rec.plays.push(r); srcRec.set(this, r);
    }
    return origStart.apply(this, a);
  };
  const origStop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (...a) {
    const r = srcRec.get(this);
    if (r) { const at = now() + Math.max(0, ((Number(a[0]) || 0) - ctxNow(this)) * 1000); if (at > r.from + 30 && at < r.to - 30) r.midCut = true; if (at < r.to) r.to = Math.max(r.from, Math.round(at)); }
    return origStop.apply(this, a);
  };
  // Tones (beeps, bells made of oscillators): when each sounds.
  const origOsc = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (...a) { rec.tones = rec.tones || []; rec.tones.push({ from: Math.round(now() + Math.max(0, ((Number(a[0]) || 0) - ctxNow(this)) * 1000)) }); return origOsc.apply(this, a); };
  window.addEventListener('tm-coach-caption', (e) => rec.captions.push({ t: now(), text: e && e.detail && e.detail.text }));
}

function seed({ voice, extras }) {
  if (localStorage.getItem('__probe_seeded')) return;
  localStorage.clear();
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'PROBE', sex: 'male', age: '', heightVal: '', heightUnit: 'FT/IN', weightVal: '', weightUnit: 'LBS', experience: 'Some Training', goal: 'Train Like a Fighter', specialty: '', voiceCoach: voice, coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  // The simplified app (on for everyone since 2026-12-13): its first-visit tips already seen.
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  for (const [k, v] of Object.entries(extras || {})) localStorage.setItem(k, v);
  localStorage.setItem('__probe_seeded', '1');
}

// ── Scenarios ──────────────────────────────────────────────────────────────
const shorten = async (a, { rounds = 0, len = 4, rest = 9 } = {}) => {
  for (let i = 0; i < rounds; i++) await a.click(a.page.getByRole('button', { name: 'Decrease rounds' }).first(), null).catch(() => {});
  for (let i = 0; i < len; i++) await a.click(a.page.getByRole('button', { name: 'Decrease round length' }).first(), null).catch(() => {});
  for (let i = 0; i < rest; i++) await a.click(a.page.getByRole('button', { name: 'Decrease round rest' }).first(), null).catch(() => {});
};
const switchVoice = (to) => async (a) => {
  await a.boot();
  await a.click(a.page.getByRole('button', { name: /^PROFILE$/ }).first(), 'PROFILE tab');
  await a.wait(1200);
  await a.click(a.page.getByRole('button', { name: 'Settings' }).first(), 'Settings');
  await a.wait(900);
  await a.click(a.page.getByRole('button', { name: to, exact: true }).first(), `voice ${to}`);
  await a.wait(1500);
  await a.click(a.page.getByRole('button', { name: /^HOME$/ }).first(), 'HOME tab').catch(async () => { await a.page.goBack(); });
  await a.wait(1500);
  await a.mode('FIGHT MODE');
  await a.rounds('focus');
  await shorten(a);
  await a.click(a.btn(/START SESSION/), 'START SESSION');
  await a.wait(a.ms);
};
const SCENARIOS = {
  // The simplified app (on for everyone since 2026-12-13): Just Train, Fight Focus and Combo Coach
  // are FIGHT ROUNDS with the coach off, on with a round focus, and on with none.
  just_train: {
    async drive(a) { await a.fight(); await a.rounds('off'); await shorten(a, { rounds: 4, len: 9, rest: 9 }); await a.click(a.btn(/START TIMER/), 'START TIMER'); await a.wait(a.ms); },
  },
  fight_focus: {
    async drive(a) { await a.fight(); await a.rounds('focus'); await shorten(a); await a.click(a.btn(/START SESSION/), 'START SESSION'); await a.wait(a.ms); },
  },
  combo_coach: {
    async drive(a) { await a.fight(); await a.rounds('combos'); await shorten(a); await a.click(a.btn(/START COMBOS/), 'START COMBOS'); await a.wait(a.ms); },
  },
  combat_cond: {
    async drive(a) {
      await a.fight(); await a.click(a.page.locator('[data-guide="fh-conditioning"]'), 'COMBAT CONDITIONING'); await a.wait(1500);
      await a.click(a.page.locator('text=GAS TANK').first(), 'GAS TANK').catch(() => {}); await a.wait(600);
      // The warm-up speaks at its start, halfway and end only: 15 s of it, then SKIP to the circuit.
      await a.click(a.btn(/START CIRCUIT|^START/), 'START'); await a.wait(15000);
      await a.click(a.btn(/SKIP/), 'SKIP warm-up').catch(() => {});
      await a.wait(a.ms - 15000);
    },
  },
  quick_mission: {
    extras: { tm_qm_shelf_v1: JSON.stringify({ mode: 'guided' }) },
    async drive(a) {
      await a.fit(); await a.click(a.page.locator('[data-guide="fit-today"] button', { hasText: /^START$/ }).first(), 'Quick Mission'); await a.wait(1500);
      await a.click(a.page.getByRole('button', { name: 'GUIDED', exact: true }).first(), 'GUIDED').catch(() => {});
      await a.wait(300); await a.click(a.btn(/^START$/), 'START'); await a.wait(a.ms);
    },
  },
  build_workout: {
    async drive(a) {
      await a.fit(); await a.click(a.page.locator('[data-guide="fit-tabs-build"]'), 'BUILD'); await a.wait(600);
      await a.click(a.btn(/^NEW WORKOUT$/), 'NEW WORKOUT'); await a.wait(1200);
      await a.click(a.btn(/^BUILD WORKOUT$/), 'BUILD WORKOUT'); await a.wait(2000);
      await a.click(a.btn(/OPEN WORKOUT/), 'OPEN WORKOUT'); await a.wait(1500);
      await a.click(a.btn(/^START/), 'START');
      await a.page.getByText('WARM UP · WORKOUT').first().waitFor({ timeout: 8000 }).catch(() => {});
      await a.wait(3000);
      await a.click(a.btn(/^SKIP/), 'SKIP warm-up').catch(() => {}); await a.wait(1500);
      await a.click(a.btn(/^START/), 'START (guided)').catch(() => {});
      await a.wait(a.ms - 4500);
    },
  },
  cardio_run: {
    async drive(a) {
      await a.fit(); await a.click(a.page.locator('[data-guide="fit-cardio"]'), 'Cardio'); await a.wait(1800);
      await a.click(a.page.getByRole('radiogroup', { name: 'Activity' }).getByRole('radio', { name: /^RUN/ }), 'RUN').catch(() => {});
      await a.wait(400); await a.click(a.btn(/START RUN|^START/), 'START RUN'); await a.wait(a.ms);
    },
  },
  // Training Camp, level 1: readiness, gear, 20 s of the warm-up, SKIP, the session.
  camp: {
    async drive(a) {
      await a.fight(); await a.click(a.page.locator('[data-guide="fh-camp"]'), 'TRAINING CAMP'); await a.wait(1500);
      // Level 1: the path's node (switch path, on for everyone since 2026-12-13), else the classic BASICS row.
      const node = a.page.locator('[aria-label^="Level 1,"]').first();
      await a.click((await node.count()) ? node : a.btn(/BASICS/), 'level 1'); await a.wait(800);
      await a.click(a.btn(/START SESSION/), 'START SESSION'); await a.wait(1500);
      for (const q of ['SLEEP', 'ENERGY', 'SORENESS', 'STRESS', 'MOOD']) await a.click(a.page.getByRole('button', { name: `${q} 4`, exact: true }), null).catch(() => {});
      await a.click(a.page.getByRole('button', { name: 'NO', exact: true }), null).catch(() => {});
      await a.click(a.btn(/CHECK IN/), 'CHECK IN'); await a.wait(1500);
      await a.click(a.btn(/CONTINUE/), 'gear CONTINUE'); await a.wait(20000);
      await a.click(a.btn(/SKIP/), 'SKIP warm-up').catch(() => {});
      await a.wait(a.ms - 20000);
    },
  },
  // Training Arcade, Gravity Chamber stage 1 (Fit): 20 s of the warm-up, SKIP, the stage.
  arcade: {
    async drive(a) {
      await a.boot(); await a.click(a.btn(/Training Arcade/), 'Training Arcade'); await a.wait(2500);
      await a.page.getByRole('button', { name: /^Go to Gravity/i }).first().evaluate((el) => el.click()); await a.wait(1500);
      await a.click(a.page.locator('.saga-slide[style*="scale(1)"]'), 'saga'); await a.wait(2500);
      await a.click(a.btn(/START THE CLIMB/), 'START THE CLIMB'); await a.wait(1800);
      await a.click(a.btn(/ENTER STAGE/), 'ENTER STAGE'); await a.wait(2500);
      await a.click(a.page.getByRole('button', { name: /^▶ START$/ }), 'START'); await a.wait(20000);
      await a.click(a.btn(/SKIP/), 'SKIP warm-up').catch(() => {});
      await a.wait(a.ms - 20000);
    },
  },
  // Practice Mode from Home's START: the first move's DRILL IT (one minute).
  practice: {
    async drive(a) {
      await a.boot(); await a.click(a.page.getByRole('button', { name: 'START', exact: true }), 'Home START'); await a.wait(2500);
      await a.page.locator('button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => {});
      await a.wait(500);
      await a.click(a.btn(/DRILL IT/), 'DRILL IT'); await a.wait(a.ms);
    },
  },
  switch_f2m: { voices: ['FEMALE'], to: 'MALE', drive: switchVoice('MALE') },
  switch_m2f: { voices: ['MALE'], to: 'FEMALE', drive: switchVoice('FEMALE') },
};
const pick = opt('scenarios', 'all');
const names = pick === 'all' ? Object.keys(SCENARIOS) : pick.split(',').map((s) => s.trim()).filter((n) => SCENARIOS[n]);

async function runOne({ scenario, voice, delayMs }) {
  const spec = SCENARIOS[scenario];
  const expectVoice = (spec.to || voice).toLowerCase();
  const out = { scenario, voice, delayMs, expectVoice, taps: [], errors: [] };
  const ctx = await browser.newContext({ viewport: { width: 412, height: 811 }, isMobile: true, hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -74, accuracy: 8 } });
  await ctx.addInitScript(pageInit, { voice });
  await ctx.addInitScript(seed, { voice, extras: { ...(spec.extras || {}), ...STORAGE } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 200)));
  const t0 = Date.now();
  const BASE = servers.get(delayMs).base;
  const a = {
    page, ms: SECONDS * 1000,
    wait: (ms) => page.waitForTimeout(ms),
    btn: (re) => page.getByRole('button', { name: re }).first(),
    async click(loc, label) { await loc.click({ timeout: 5000 }); if (label) out.taps.push({ t: Date.now() - t0, label }); },
    async boot() {
      await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
      await page.mouse.click(206, 120); await page.waitForTimeout(1800);
      await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(400);
    },
    // The two mode cards overlap (a slanted cut), so they are clicked in the page.
    async mode(label) { await page.locator(`button[aria-label="${label}"]`).first().evaluate((el) => el.click()); out.taps.push({ t: Date.now() - t0, label }); await page.waitForTimeout(1800); },
    async fight() { await a.boot(); await a.mode('FIGHT MODE'); },
    async fit() { await a.boot(); await a.mode('FIT MODE'); },
    async tile(label) { await a.click(page.locator('.fb', { hasText: label }).first(), label); await page.waitForTimeout(1200); },
    // FIGHT ROUNDS from the Fight hub's top card: 'off', 'combos' (coach on, no focus) or 'focus'.
    async rounds(kind) {
      await a.click(page.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first(), 'FIGHT ROUNDS'); await page.waitForTimeout(1200);
      const radio = (g, re) => page.getByRole('radiogroup', { name: g }).getByRole('radio', { name: re });
      if (kind === 'off') { await a.click(radio('Coach', /^COACH OFF$/), 'COACH OFF'); return; }
      await a.click(radio('Coach', /^COACH ON$/), 'COACH ON');
      await a.click(radio('What the coach does', kind === 'focus' ? /^Sets a focus each round$/ : /^Calls the combos$/), kind === 'focus' ? 'Sets a focus each round' : 'Calls the combos');
    },
  };
  try { await spec.drive(a); } catch (e) {
    out.unreached = String(e.message).split('\n')[0].slice(0, 200);
    out.screenText = (await page.evaluate(() => document.body.innerText).catch(() => '')).slice(0, 300);
    if (process.env.PROBE_SHOTS) await page.screenshot({ path: path.join(process.env.PROBE_SHOTS, `${scenario}-${voice}-${delayMs}.png`) }).catch(() => {});
  }
  const got = await page.evaluate(() => ({
    trace: (window.__tmVoiceTrace || []).slice(),
    probe: window.__probe ? { speaks: window.__probe.speaks.slice(), plays: window.__probe.plays.slice(), fetches: window.__probe.fetches.slice(), captions: window.__probe.captions.slice(), tones: (window.__probe.tones || []).slice() } : null,
    misses: (() => { try { return JSON.parse(localStorage.getItem('tm_voice_misses') || '[]'); } catch { return []; } })(),
  })).catch(() => null);
  await ctx.close().catch(() => {});
  if (!got) { out.unreached = out.unreached || 'page gone'; return out; }
  return analyse(out, got);
}

function analyse(out, { trace, probe, misses }) {
  const other = out.expectVoice === 'female' ? 'male' : 'female';
  const asks = trace.filter((e) => e.type === 'ask' && e.text);
  // Each event closes the oldest open ask with the same words.
  const open = asks.map((e) => ({ text: e.text, at: e.at, voice: e.voice, outcome: null, how: null, lateMs: null }));
  const close = (ev, outcome, extra = {}) => {
    const line = open.find((l) => !l.outcome && l.text === ev.text && l.at <= ev.at + 5);
    if (line) { line.outcome = outcome; Object.assign(line, extra); }
  };
  for (const ev of trace) {
    if (ev.type === 'clips') close(ev, 'clips', { bank: ev.bank, lateMs: ev.at - (open.find((l) => !l.outcome && l.text === ev.text) || {}).at });
    else if (ev.type === 'engine' && !ev.attempt) close(ev, 'engine');
    else if (ev.type === 'lost' && ev.reason !== 'partial') close(ev, 'lost', { reason: ev.reason });
    else if (ev.type === 'lost' && ev.reason === 'partial') { const l = open.find((x) => x.outcome === 'clips' && x.text === ev.text); if (l) l.partial = true; }
    else if (ev.type === 'busy') close(ev, 'busy');
  }
  for (const l of open) if (!l.outcome) l.outcome = 'cut';
  const missReason = new Map(misses.map((m) => [m.line, m.reason]));
  for (const l of open) if (l.outcome === 'engine') l.reason = missReason.get(l.text) || '?';
  const plays = probe ? probe.plays : [];
  const beeps = trace.filter((e) => e.type === 'beep');
  const count = (o) => open.filter((l) => l.outcome === o).length;
  out.lines = open;
  out.n = {
    asked: open.length,
    clips: count('clips'),
    clipsFromOtherVoice: open.filter((l) => l.outcome === 'clips' && l.bank && l.bank !== out.expectVoice).length,
    engine: count('engine'),
    engineSpeaks: probe ? probe.speaks.filter((s) => s.text.trim()).length : 0,
    lost: count('lost'),
    busy: count('busy'),
    cut: count('cut'),
    partial: open.filter((l) => l.partial).length,
    late1s: open.filter((l) => l.outcome === 'clips' && l.lateMs > 1000).length,
    beeps: beeps.length,
    captions: probe ? probe.captions.length : 0,
    filesPlayed: plays.length,
    filesOtherVoice: plays.filter((p) => p.url.startsWith(`/voice/${other}/`)).length,
    fetchesOtherVoice: probe ? probe.fetches.filter((p) => p.url.startsWith(`/voice/${other}/`) && p.url.endsWith('.mp3')).length : 0,
  };
  out.engineLines = open.filter((l) => l.outcome === 'engine').map((l) => `${l.reason} · ${l.text}`);
  out.lostLines = open.filter((l) => l.outcome === 'lost').map((l) => `${l.reason} · ${l.text}`);
  out.beepLines = beeps.map((b) => b.text);
  // Two clip files sounding at once (more than 30 ms): two lines over each other.
  const ps = plays.filter((p) => Number.isFinite(p.from)).sort((x, y) => x.from - y.from);
  const overlaps = [];
  for (let i = 1; i < ps.length; i++) for (let j = 0; j < i; j++) { const ms = Math.min(ps[j].to, ps[i].to) - ps[i].from; if (ms > 30) overlaps.push({ a: ps[j].url, b: ps[i].url, ms, at: ps[i].from }); }
  out.overlaps = overlaps.slice(0, 20);
  out.n.overlaps = overlaps.length;
  // A clip stopped after it began and before its end: a word cut off (a newer
  // line, PAUSE, the end of the session).
  const midCuts = plays.filter((p) => p.midCut);
  out.n.midCuts = midCuts.length;
  out.midCutFiles = midCuts.map((p) => p.url).slice(0, 10);
  // Tones that start while a clip sounds (ducked by design; counted).
  const tones = (probe && probe.tones) || [];
  out.n.tonesUnderVoice = tones.filter((t) => ps.some((p) => t.from >= p.from && t.from < p.to)).length;
  // Count cadence: each run of number-only lines that were said (asked in order).
  const said = open.filter((l) => l.outcome === 'clips').map((l) => l.text.replace(/[.!]$/, ''));
  const counts = said.map((x) => (/^\d+$/.test(x) ? Number(x) : null));
  const cadence = [];
  for (let i = 1; i < counts.length; i++) {
    const a0 = counts[i - 1], b0 = counts[i];
    if (a0 === null || b0 === null) continue;
    if (b0 === a0 && b0 !== 1) cadence.push(`doubled ${a0}`); // a count-in's 1, then the set's 1, is two counts
    else if (Math.abs(b0 - a0) > 1 && b0 !== 1 && a0 !== 1 && Math.abs(b0 - a0) < 10) cadence.push(`skip ${a0}->${b0}`);
  }
  out.cadence = cadence;
  out.n.cadence = cadence.length;
  const lates = open.filter((l) => l.outcome === 'clips' && Number.isFinite(l.lateMs)).map((l) => l.lateMs).sort((x, y) => x - y);
  out.n.lateP50 = lates.length ? Math.round(lates[Math.floor(lates.length / 2)]) : 0;
  out.n.lateMax = lates.length ? Math.round(lates[lates.length - 1]) : 0;
  out.otherVoiceFiles = [...new Set(plays.filter((p) => p.url.startsWith(`/voice/${other}/`)).map((p) => p.url))].slice(0, 10);
  return out;
}

// ── Run, a few at a time ───────────────────────────────────────────────────
const jobs = [];
for (const delayMs of DELAYS) for (const scenario of names) for (const voice of (SCENARIOS[scenario].voices || VOICES)) jobs.push({ scenario, voice, delayMs });
const results = [];
let next = 0;
const worker = async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    let r;
    try { r = await runOne(job); } catch (e) { r = { ...job, unreached: String(e.message).split('\n')[0] }; }
    results.push(r);
    const n = r.n || {};
    console.log(`${String(job.delayMs).padStart(5)}ms ${job.scenario.padEnd(14)} ${job.voice.padEnd(6)} asked ${String(n.asked ?? '-').padStart(3)} clips ${String(n.clips ?? '-').padStart(3)} engine ${String(n.engine ?? '-').padStart(2)} lost ${String(n.lost ?? '-').padStart(2)} busy ${String(n.busy ?? '-').padStart(2)} cut ${String(n.cut ?? '-').padStart(2)} late>1s ${String(n.late1s ?? '-').padStart(2)} beeps ${String(n.beeps ?? '-').padStart(2)} otherVoiceFiles ${n.filesOtherVoice ?? '-'} overlaps ${n.overlaps ?? '-'} midCut ${n.midCuts ?? '-'} cadence ${n.cadence ?? '-'} late p50/max ${n.lateP50 ?? '-'}/${n.lateMax ?? '-'}${r.unreached ? `  UNREACHED: ${r.unreached}` : ''}`);
    try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify({ base: DIST, seconds: SECONDS, results }, null, 2)); } catch { /* keep going */ }
  }
};
await Promise.all(Array.from({ length: Math.min(PARALLEL, jobs.length) }, worker));
await browser.close();
for (const { server } of servers.values()) server.close();

console.log('\ntotals per delay (asked / recorded female / recorded male / phone engine / lost / busy / cut / beeped):');
let bad = 0;
for (const d of DELAYS) {
  const rs = results.filter((r) => r.delayMs === d && r.n);
  const sum = (f) => rs.reduce((s, r) => s + f(r), 0);
  const fem = sum((r) => r.lines.filter((l) => l.outcome === 'clips' && l.bank === 'female').length);
  const mal = sum((r) => r.lines.filter((l) => l.outcome === 'clips' && l.bank === 'male').length);
  console.log(`  ${d} ms: ${sum((r) => r.n.asked)} / ${fem} / ${mal} / ${sum((r) => r.n.engine)} / ${sum((r) => r.n.lost)} / ${sum((r) => r.n.busy)} / ${sum((r) => r.n.cut)} / ${sum((r) => r.n.beeps)}  (other-voice clip files: ${sum((r) => r.n.filesOtherVoice)})`);
  bad += sum((r) => r.n.engine + r.n.filesOtherVoice + r.n.clipsFromOtherVoice);
}
console.log(`json: ${OUT}`);
process.exit(bad ? 1 : 0);
