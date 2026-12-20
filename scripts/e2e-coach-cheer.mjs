#!/usr/bin/env node
// e2e-coach-cheer: the end screen's cheer in the built app (dist/), headless Chromium at phone size.
// Per voice (FEMALE, MALE saved in the profile): Cardio Mode, ROUNDS, TABATA (real time, about
// four and a half minutes) played to the end twice in one phone, COMPLETE CARDIO each time. Checks:
//   - each summary plays exactly one cheer line, from recorded clips of the saved voice only
//     (the clip files that start in Web Audio after COMPLETE CARDIO), nothing by the phone engine;
//   - the two sessions' cheers differ (the walk is kept in localStorage);
//   - a session stopped with FINISH EARLY gets no cheer (--early adds that run).
//   npm run -s build:web
//   - --fight: FIGHT ROUNDS, one round (the shared end screen, MissionComplete): with the coach on
//     (Fight Focus) and with COACH OFF (Just Train, whose round calls and closing line still play),
//     one cheer as GOOD WORK settles, after the closing line and never the same words; with the
//     VOICE fader at zero, no cheer.
//   node scripts/e2e-coach-cheer.mjs [--dist dist] [--voices FEMALE,MALE] [--sessions 2] [--early] [--fight]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const VOICES = opt('voices', 'FEMALE,MALE').split(',').map((s) => s.trim().toUpperCase());
const SESSIONS = Math.max(0, Number(opt('sessions', 2)));
const EARLY = argv.includes('--early');
const FIGHT = argv.includes('--fight');
const { CHEER_LINES } = await import('../components/training-mode/data/coachCheer.js');
const cheerKeys = new Map(CHEER_LINES.map((l) => [l.toLowerCase().replace(/\.$/, ''), l]));
const manifests = Object.fromEntries(['female', 'male'].map((v) => [v, JSON.parse(fs.readFileSync(path.join(DIST, 'voice', v, 'manifest.json'), 'utf8')).clips]));
// clip file -> { voice, key }
const fileKey = new Map();
for (const v of ['female', 'male']) for (const [k, c] of Object.entries(manifests[v])) fileKey.set(`/voice/${v}/${c.file}`, { voice: v, key: k });

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, url);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(exe ? { executablePath: exe } : {}) });

function pageInit({ voice, walk, muted }) {
  const rec = { plays: [], speaks: [] };
  Object.defineProperty(window, '__cheer', { value: rec, configurable: true });
  window.__tmVoiceTrace = [];
  if (!localStorage.getItem('__seeded')) {
    localStorage.clear();
    localStorage.setItem('trainingModeOnboardingComplete', 'true');
    localStorage.setItem('trainingModeTourComplete', 'true');
    localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'E2E', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: voice, coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing' }));
    localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
    if (walk) localStorage.setItem('tm_cheer_v1', walk);
    if (muted) localStorage.setItem('tm_audio_settings', JSON.stringify({ masterVolume: 1, sfxVolume: 1, voiceVolume: 0, musicVolume: 0.6, v: 3 }));
    localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
    localStorage.setItem('__seeded', '1');
  }
  // A phone engine that records every utterance (none may be a coach line).
  const synth = { speak(u) { rec.speaks.push(String(u.text || '')); setTimeout(() => { try { u.onstart && u.onstart({}); u.onend && u.onend({}); } catch { /* app */ } }, 50); }, cancel() {}, pause() {}, resume() {}, getVoices: () => [{ name: 'English', lang: 'en-US', localService: true, default: true, voiceURI: 'en' }], speaking: false, pending: false, paused: false, addEventListener() {}, removeEventListener() {} };
  class Utter { constructor(t = '') { this.text = String(t); } addEventListener() {} removeEventListener() {} }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utter, configurable: true, writable: true });
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true });
  const abUrl = new WeakMap(); const bufUrl = new WeakMap();
  const origAB = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () { const ab = await origAB.call(this); try { if (/\/voice\//.test(this.url)) abUrl.set(ab, new URL(this.url).pathname); } catch { /* */ } return ab; };
  const AC = window.BaseAudioContext || window.AudioContext;
  const origDecode = AC.prototype.decodeAudioData;
  AC.prototype.decodeAudioData = function (ab, ok, bad) {
    const url = abUrl.get(ab);
    const p = origDecode.call(this, ab, (b) => { if (url) bufUrl.set(b, url); if (ok) ok(b); }, bad);
    if (p && p.then) p.then((b) => { if (url && b) bufUrl.set(b, url); }, () => {});
    return p;
  };
  const origStart = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { const url = this.buffer ? bufUrl.get(this.buffer) : null; if (url) rec.plays.push({ t: Date.now(), url }); return origStart.apply(this, a); };
}

// FIGHT ROUNDS, one round (the shared end screen, MissionComplete): 'fight' (Fight Focus, coach
// on), 'fight_off' (Just Train, COACH OFF) and 'fight_muted' (Fight Focus, VOICE fader at zero).
async function fightLeg(page, voice, kind, s) {
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
    await page.mouse.click(206, 120); await page.waitForTimeout(1800);
    await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await page.locator('button[aria-label="FIGHT MODE"]').first().evaluate((el) => el.click()); await page.waitForTimeout(1800);
    await page.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first().click({ timeout: 8000 }); await page.waitForTimeout(1200);
    const radio = (g, re) => page.getByRole('radiogroup', { name: g }).getByRole('radio', { name: re });
    if (kind === 'fight_off') await radio('Coach', /^COACH OFF$/).click({ timeout: 5000 });
    else { await radio('Coach', /^COACH ON$/).click({ timeout: 5000 }); await radio('What the coach does', /^Sets a focus each round$/).click({ timeout: 5000 }); }
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Decrease rounds' }).first().click({ timeout: 1500 }).catch(() => {});
    // Just Train holds a round to a minimum time (a shorter one ends VALIDATION FAILED): its round keeps its length.
    if (kind !== 'fight_off') for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Decrease round length' }).first().click({ timeout: 1500 }).catch(() => {});
    await page.getByRole('button', { name: kind === 'fight_off' ? /START TIMER/ : /START SESSION/ }).first().click({ timeout: 8000 });
    await page.waitForTimeout(3000);
    await page.getByRole('button', { name: /SKIP/ }).first().click({ timeout: 4000 }).catch(() => {});
    await page.getByText('GOOD WORK', { exact: true }).first().waitFor({ timeout: 8 * 60 * 1000 });
    const t0 = await page.evaluate(() => Date.now());
    await page.waitForTimeout(4500);
    const got = await page.evaluate((from) => ({
      plays: window.__cheer.plays.filter((p) => p.t >= from - 1500).map((p) => p.url),
      asks: (window.__tmVoiceTrace || []).filter((x) => x.at >= from - 1500 && x.type === 'ask').map((x) => x.text),
      speaks: window.__cheer.speaks.slice(),
    }), t0);
    s.plays = got.plays.map((u) => ({ url: u, ...(fileKey.get(u) || {}) }));
    s.asks = got.asks; s.engine = got.speaks.filter((x) => x.trim());
    s.cheers = s.plays.filter((p) => cheerKeys.has(p.key)).map((p) => cheerKeys.get(p.key));
    s.otherVoice = s.plays.filter((p) => p.voice && p.voice !== voice.toLowerCase()).length;
    if (process.env.CHEER_SHOTS) await page.screenshot({ path: path.join(process.env.CHEER_SHOTS, `cheer-${voice}-${kind}-end.png`) }).catch(() => {});
  } catch (e) { s.error = String(e.message).split('\n')[0].slice(0, 200); await page.screenshot({ path: path.join(process.env.CHEER_SHOTS || '/tmp', `cheer-${voice}-${kind}.png`) }).catch(() => {}); }
}

async function runVoice(voice) {
  const out = { voice, sessions: [], errors: [] };
  // One fresh phone per session (a reload would bring back the last session), carrying the
  // stored cheer walk over: the walk lives in localStorage, as on a phone between sessions.
  let walk = null; let ctx = null; let page = null;
  const fresh = async (muted = false) => {
    if (ctx) await ctx.close().catch(() => {});
    ctx = await browser.newContext({ viewport: { width: 412, height: 811 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(pageInit, { voice, walk, muted });
    page = await ctx.newPage();
    page.on('pageerror', (e) => out.errors.push(String(e.message).slice(0, 160)));
  };
  const plan = [...Array(SESSIONS)].map(() => 'full');
  if (EARLY) plan.push('early');
  if (FIGHT) plan.push('fight', 'fight_off', 'fight_muted');
  for (const kind of plan) {
    const s = { kind };
    await fresh(kind === 'fight_muted');
    if (kind.startsWith('fight')) { await fightLeg(page, voice, kind, s); out.sessions.push(s); console.log(`${voice} ${kind}: ${JSON.stringify(s)}`); continue; }
    try {
      await page.goto(BASE, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000);
      await page.mouse.click(206, 120); await page.waitForTimeout(1800);
      await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
      await page.locator('button[aria-label="FIT MODE"]').first().evaluate((el) => el.click()); await page.waitForTimeout(1800);
      await page.locator('[data-guide="fit-cardio"]').first().click({ timeout: 8000 }); await page.waitForTimeout(1800);
      // ROUNDS, format TABATA (20 s on, 10 s off, 8 rounds: four minutes), START.
      await page.getByText('ROUNDS', { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(800);
      if (process.env.CHEER_DEBUG) await page.screenshot({ path: path.join(process.env.CHEER_DEBUG, `${voice}-${kind}-rounds.png`) });
      await page.getByText('TABATA', { exact: true }).first().click({ timeout: 8000 }); await page.waitForTimeout(800);
      await page.locator('[data-guide="cm-start"] button').first().click({ timeout: 8000 });
      if (process.env.CHEER_DEBUG) for (const t of [3000, 12000, 30000]) { await page.waitForTimeout(t); await page.screenshot({ path: path.join(process.env.CHEER_DEBUG, `${voice}-${kind}-${t}.png`) }); }
      const btnRe = kind === 'early' ? /FINISH EARLY/ : /COMPLETE CARDIO/;
      if (kind === 'early') await page.waitForTimeout(20000);
      await page.getByRole('button', { name: btnRe }).first().waitFor({ timeout: 7 * 60 * 1000 });
      if (kind !== 'early') await page.waitForTimeout(2500); // the closing line ("Complete. Great work.") plays out
      const t0 = await page.evaluate(() => Date.now());
      await page.getByRole('button', { name: btnRe }).first().click();
      await page.getByRole('button', { name: /LOG CARDIO/ }).first().waitFor({ timeout: 10000 });
      await page.waitForTimeout(4000);
      const got = await page.evaluate((from) => ({
        plays: window.__cheer.plays.filter((p) => p.t >= from).map((p) => p.url),
        asks: (window.__tmVoiceTrace || []).filter((x) => x.at >= from && x.type === 'ask').map((x) => x.text),
        speaks: window.__cheer.speaks.slice(),
        walk: localStorage.getItem('tm_cheer_v1'),
      }), t0);
      s.plays = got.plays.map((u) => ({ url: u, ...(fileKey.get(u) || {}) }));
      s.asks = got.asks; s.engine = got.speaks.filter((x) => x.trim()); s.walk = got.walk; walk = got.walk;
      s.cheers = s.plays.filter((p) => cheerKeys.has(p.key)).map((p) => cheerKeys.get(p.key));
      s.otherVoice = s.plays.filter((p) => p.voice && p.voice !== voice.toLowerCase()).length;
    } catch (e) { s.error = String(e.message).split('\n')[0].slice(0, 200); await page.screenshot({ path: path.join(process.env.CHEER_SHOTS || '/tmp', `cheer-${voice}-${kind}.png`) }).catch(() => {}); }
    out.sessions.push(s);
    console.log(`${voice} ${kind}: ${JSON.stringify(s)}`);
  }
  if (ctx) await ctx.close();
  return out;
}

const results = await Promise.all(VOICES.map(runVoice));
await browser.close(); server.close();
let fail = 0;
const bad = (m) => { fail++; console.log(`FAIL ${m}`); };
for (const r of results) {
  const full = r.sessions.filter((s) => s.kind === 'full');
  for (const [i, s] of full.entries()) {
    if (s.error) { bad(`${r.voice} session ${i + 1}: ${s.error}`); continue; }
    if (s.asks.length !== 1 || !CHEER_LINES.some((l) => l.toLowerCase() === String(s.asks[0]).toLowerCase())) bad(`${r.voice} session ${i + 1}: asked ${JSON.stringify(s.asks)}`);
    if (s.plays.length !== 1 || s.cheers.length !== 1) bad(`${r.voice} session ${i + 1}: ${s.plays.length} clips played, ${s.cheers.length} cheers`);
    if (s.otherVoice) bad(`${r.voice} session ${i + 1}: ${s.otherVoice} clips of the other voice`);
    if (s.engine.length) bad(`${r.voice}: the phone engine said ${JSON.stringify(s.engine)}`);
  }
  for (let i = 1; i < full.length; i++) if (full[i].cheers?.[0] && full[i].cheers[0] === full[i - 1].cheers?.[0]) bad(`${r.voice}: sessions ${i} and ${i + 1} both said ${full[i].cheers[0]}`);
  for (const s of r.sessions.filter((x) => x.kind === 'fight' || x.kind === 'fight_off')) {
    // The session's own closing line ("Session complete. Good work.") may share a clip with the
    // pool: the cheer is the one line asked on its own, and it never repeats that closing line.
    const said = (s.asks || []).filter((a) => CHEER_LINES.some((l) => l.toLowerCase() === String(a).toLowerCase()));
    const key = said[0] ? String(said[0]).toLowerCase().replace(/\.$/, '') : null;
    const own = (s.plays || []).filter((p) => p.key === key).length;
    const echo = key && (s.asks || []).some((a) => a !== said[0] && String(a).toLowerCase().includes(key));
    if (s.error || said.length !== 1 || own !== 1 || echo || s.otherVoice || s.engine?.length) bad(`${r.voice} fight rounds: ${s.error || `cheers asked ${JSON.stringify(said)}, its clip played ${own}x, echo ${!!echo}, other voice ${s.otherVoice}, engine ${JSON.stringify(s.engine)}`}`);
  }
  for (const s of r.sessions.filter((x) => x.kind === 'fight_muted')) {
    const said = (s.asks || []).filter((a) => CHEER_LINES.some((l) => l.toLowerCase() === String(a).toLowerCase()));
    if (s.error || said.length) bad(`${r.voice} voice fader at zero: ${s.error || `cheer asked ${JSON.stringify(said)}`}`);
  }
  for (const s of r.sessions.filter((x) => x.kind === 'early')) if (s.error || s.cheers?.length || s.asks?.length) bad(`${r.voice} FINISH EARLY: ${s.error || `asked ${JSON.stringify(s.asks)}`}`);
  if (r.errors.length) console.log(`${r.voice} page errors: ${r.errors.join(' | ')}`);
}
console.log(fail ? `\n${fail} failure(s)` : '\ncoach cheer e2e: ok');
process.exit(fail ? 1 : 0);
