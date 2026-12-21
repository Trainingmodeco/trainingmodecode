// Real Chromium: the trainer STARTER / FAIL / FAIL_CAMERA animations (tools/intro_fail.py, INTRO-FAIL-ANIMATIONS.md).
// Checks: STARTER once per session on START of a touch round, before the count-in, skippable, never under reduced motion;
// FAIL on the plan's rules (stopped early after 5-30 s, or 6+ calls under 40% accuracy) and not otherwise; FAIL_CAMERA on
// the 3rd fail in a row, once per session, with the crack, flash and thud; Boxing: the male trainer's red-mitt clips
// (STARTER, FAIL, FAIL_CAMERA with the mitt at the glass), the female trainer walks off without a throw and never cracks it; the padwork_result message goes out once, before the animation, and the app's validator accepts it;
// <html data-phase> stays "result"; the page never scrolls at 360x640; skip ends the fail at once; the result card comes
// back. Usage: node verify-intro.mjs [dist-dir]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { validateResult } from './app-integration/padwork-result.js';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2] || new URL('./dist', import.meta.url).pathname);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json' };
const HOST = (src) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe id="f" src="${src}" style="width:100vw;height:100vh;border:0;display:block"></iframe><script>window.got=[];addEventListener("message",e=>got.push({t:performance.now(),origin:e.origin,data:e.data}))</script>`;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/__host.html') { r.writeHead(200, { 'content-type': 'text/html' }).end(HOST(u.searchParams.get('src'))); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
}).listen(0);
const origin = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = [];
async function open(disc, { w = 390, h = 844, store = {}, reduced = false, trainer = 'male' } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript((s) => { if (window.top === window && location.pathname !== '/__host.html') return; for (const [k, v] of Object.entries(s)) try { if (sessionStorage.getItem('__seeded') !== '1') sessionStorage.setItem(k, v); } catch {} try { sessionStorage.setItem('__seeded', '1'); } catch {} }, store);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(disc + ' ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(`${origin}/__host.html?src=${encodeURIComponent(`/?discipline=${disc}&trainer=${trainer}`)}`); await page.clock.runFor(1500);
  const fr = page.frames().find((x) => x !== page.mainFrame());
  await fr.evaluate(() => { window.__tones = []; const t = tone; tone = function (...a) { __tones.push(a); return t.apply(this, a); }; });
  return { page, fr, ctx };
}
const st = (fr) => fr.evaluate(() => ({ state, busy: TMIntro.busy(), anim: document.documentElement.getAttribute('data-tm-anim'), phase: document.documentElement.getAttribute('data-phase'),
  skip: !!document.getElementById('tmIntroSkip'), cap: document.getElementById('tmIntroCap')?.textContent || '', crack: !!document.querySelector('#tmIntro svg'), result: !document.getElementById('result').hidden && getComputedStyle(document.getElementById('result')).display !== 'none',
  scroll: document.scrollingElement.scrollHeight - innerHeight }));

// 1. STARTER: on START, before the count-in, once per session; skip; reduced motion
{ const { page, fr } = await open('muay-thai');
  await fr.click('#touch'); await page.clock.runFor(200);
  const a = await st(fr); say(a.state === 'intro' && a.busy && a.skip && a.cap === 'Tap to skip', `STARTER plays on START before the count-in (state ${a.state}, "${a.cap}")`);
  const clip = await fr.evaluate(() => TMIntro.clip(avatar, 'starter'));
  for (let i = 0; i < 40 && (await st(fr)).state === 'intro'; i++) await page.clock.runFor(200);
  const b2 = await st(fr);
  say(clip && b2.state === 'count' && !b2.busy, `then the count-in (state ${b2.state}); the STARTER was the video-reference clip: ${clip}`);
  await page.clock.runFor(3200); say((await st(fr)).state === 'round', 'then the round');
  await fr.click('#stop'); await page.clock.runFor(300); await fr.evaluate(() => showSetup()); await page.clock.runFor(200);
  await fr.click('#touch'); await page.clock.runFor(200); const c = await st(fr);
  say(c.state === 'count' && !c.busy, 'STARTER only once a session: the next START goes straight to the count-in');
  await page.context().close(); }
{ const { page, fr } = await open('kickboxing');
  await fr.click('#touch'); await page.clock.runFor(600); await fr.click('#tmIntroSkip'); await page.clock.runFor(50);
  const a = await st(fr); say(a.state === 'count' && !a.busy && !a.skip, 'tap skips the STARTER to the count-in');
  await page.context().close(); }
{ const { page, fr } = await open('muay-thai', { reduced: true });
  await fr.click('#touch'); await page.clock.runFor(200); const a = await st(fr);
  say(a.state === 'count' && !a.busy, 'reduced motion: no STARTER'); await page.context().close(); }

// 2. FAIL rules, in the page (the same rule the round end uses)
{ const { page, fr } = await open('muay-thai', { store: { 'tm-pad-starter-seen': '1' } });
  await fr.click('#touch'); await page.clock.runFor(3300);
  const rule = await fr.evaluate(() => { const r = [];
    for (const [hit, miss] of [[10, 2], [1, 8], [2, 3]]) { state = 'round'; warming = warmStep = false; out.hit = hit; out.miss = miss; document.documentElement.removeAttribute('data-tm-anim');
      TMIntro.cfg.CAMERA_CHANCE = 0; finish(false); r.push(TMIntro.busy()); if (TMIntro.busy()) document.getElementById('tmIntroSkip').click(); showSetup(); begin('touch'); }
    return r; });
  say(rule[0] === false && rule[1] === true && rule[2] === false, `FAIL on 6+ calls under 40%: 10/12 no, 1/9 yes, 2/5 (under 6 calls) no ${JSON.stringify(rule)}`);
  await page.context().close(); }
for (const [sec, want] of [[3, false], [8, true]]) {
  const { page, fr } = await open('muay-thai', { store: { 'tm-pad-starter-seen': '1' } });
  await fr.evaluate(() => { TMIntro.cfg.CAMERA_CHANCE = 0; });
  await fr.click('#touch'); await page.clock.runFor(3300); await page.clock.runFor(sec * 1000);
  await fr.click('#stop'); await page.clock.runFor(100);
  const a = await st(fr), msgs = await page.evaluate(() => got.filter((m) => m.data?.type === 'padwork_result'));
  say(a.busy === want && (a.anim === 'fail') === want, `stopped after ${sec} s: ${want ? 'FAIL plays' : 'no FAIL (under 5 s: backed out)'}`);
  if (want) {
    const v = msgs[0] && validateResult({ origin, source: 'f', data: msgs[0].data }, { expectedOrigin: origin, expectedSource: 'f', now: Date.parse(msgs[0].data.endedAt) + 1000 });
    say(msgs.length === 1 && v?.ok && a.phase === 'result' && !a.result, `FAIL: one padwork_result, sent before the animation, valid; data-phase ${a.phase}; the card waits`);
    let maxScroll = a.scroll; for (let i = 0; i < 20; i++) { await page.clock.runFor(400); maxScroll = Math.max(maxScroll, (await st(fr)).scroll); }
    const e = await st(fr), n = (await page.evaluate(() => got.filter((m) => m.data?.type === 'padwork_result').length));
    say(!e.busy && !e.anim && e.result && e.phase === 'result' && n === 1 && maxScroll <= 0, `FAIL ends on the result card, no second message, never scrolls (${maxScroll})`);
  }
  await page.context().close();
}

// 3. FAIL_CAMERA: the 3rd fail in a row, once a session; skip; Boxing never
{ const { page, fr } = await open('muay-thai', { w: 360, h: 640, store: { 'tm-pad-starter-seen': '1', 'tm-pad-fails-in-row': '2' } });
  await fr.evaluate(() => { TMIntro.cfg.CAMERA_CHANCE = 0; });
  await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const a = await st(fr); await page.clock.runFor(2600); const c = await st(fr);
  const thud = await fr.evaluate(() => __tones.some((t) => t[0] === 70 && t[3] === 'triangle') && __tones.some((t) => t[0] === 1800 && t[3] === 'square'));
  say(a.anim === 'fail-camera' && c.crack && thud && c.scroll <= 0, `3rd fail in a row: FAIL_CAMERA, the glass cracks with the thud and tick, no scroll at 360x640`);
  await page.clock.runFor(5000); const d = await st(fr); say(!d.busy && d.result && !d.crack, 'FAIL_CAMERA ends on the result card, the crack gone');
  await fr.evaluate(() => { showSetup(); }); await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const e = await st(fr); say(e.anim === 'fail', 'FAIL_CAMERA only once a session: the next fail is a plain FAIL');
  await fr.click('#tmIntroSkip'); await page.clock.runFor(50); const f = await st(fr);
  say(!f.busy && f.result && !f.anim, 'tap skips the FAIL straight to the result card');
  await page.context().close(); }
// Boxing (2026-12-21): the male trainer has his own red-mitt STARTER / FAIL clips and breaks the glass with a thrown mitt;
// the female trainer keeps the still versions (no throw, never FAIL_CAMERA) until the owner approves the male clips.
{ const { page, fr } = await open('boxing');
  await fr.click('#touch'); await page.clock.runFor(200);
  const clip = await fr.evaluate(() => TMIntro.clip(avatar, 'starter')), a = await st(fr);
  for (let i = 0; i < 40 && (await st(fr)).state === 'intro'; i++) await page.clock.runFor(200);
  const b2 = await st(fr);
  say(a.state === 'intro' && clip && b2.state === 'count', `Boxing male: STARTER is the red-mitt video clip (${clip}), then the count-in (${b2.state})`);
  await page.context().close(); }
{ const { page, fr } = await open('boxing', { store: { 'tm-pad-starter-seen': '1', 'tm-pad-fails-in-row': '2' } });
  await fr.evaluate(() => { TMIntro.cfg.CAMERA_CHANCE = 0; });
  await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const a = await st(fr), clip = await fr.evaluate(() => TMIntro.clip(avatar, 'fail-camera')); await page.clock.runFor(2600); const c = await st(fr);
  const thud = await fr.evaluate(() => __tones.some((t) => t[0] === 70 && t[3] === 'triangle'));
  say(a.anim === 'fail-camera' && clip && c.crack && thud && c.scroll <= 0, `Boxing male: 3rd fail in a row is FAIL_CAMERA from the red-mitt clip (${clip}): the mitt cracks the glass with the thud`);
  await page.clock.runFor(5000); const d = await st(fr); say(!d.busy && d.result && !d.crack, 'Boxing male FAIL_CAMERA ends on the result card, the crack gone');
  await fr.evaluate(() => { showSetup(); }); await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const e = await st(fr), fc = await fr.evaluate(() => TMIntro.clip(avatar, 'fail')); say(e.anim === 'fail' && fc, `Boxing male: the next fail is the plain FAIL clip (${fc})`);
  await page.context().close(); }
{ const { page, fr } = await open('boxing', { trainer: 'female', store: { 'tm-pad-starter-seen': '1', 'tm-pad-fails-in-row': '2' } });
  await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const a = await st(fr); await page.clock.runFor(1800); const c = await st(fr);
  say(a.anim === 'fail' && !c.crack, 'Boxing female: still-based FAIL without a throw, never FAIL_CAMERA'); await page.context().close(); }
{ const { page, fr } = await open('boxing', { reduced: true });
  await fr.click('#touch'); await page.clock.runFor(200); const a = await st(fr);
  say(a.state === 'count' && !a.busy, 'Boxing, reduced motion: no STARTER'); await page.context().close(); }
{ const { page, fr } = await open('mma', { reduced: true, store: { 'tm-pad-starter-seen': '1', 'tm-pad-fails-in-row': '2' } });
  await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(100);
  const a = await st(fr); await page.clock.runFor(200); const c = await st(fr);
  const rg = await fr.evaluate(() => { const sh = document.getElementById('tmGlassSheen'), gl = document.getElementById('tmGlassGloss'); return { sweep: !!sh && getComputedStyle(sh).display !== 'none', gloss: !!gl && +getComputedStyle(gl).opacity > 0.5 }; });
  await page.clock.runFor(2000); const d = await st(fr);
  say(a.anim === 'fail-camera' && c.crack && !rg.sweep && rg.gloss && d.result && !d.busy, 'reduced motion: FAIL_CAMERA as three still frames with the crack and a still gloss at once (no sheen sweep), then the card');
  await page.context().close(); }
// 4. The trainer stands clear of END ROUND (owner: "too low for the get ready portions"): STARTER, count-in, a cue, FAIL,
// one foot line, the head inside the arena, at 390x844, 360x640 and 412x915.
for (const [w, h] of [[390, 844], [360, 640], [412, 915]]) {
  const { page, fr } = await open('muay-thai', { w, h, store: { 'tm-pad-fails-in-row': '0' } });
  const feet = () => fr.evaluate(() => { const g = geometry(), a = document.getElementById('arena').getBoundingClientRect(), s = document.getElementById('stop').getBoundingClientRect();
    return { foot: Math.round(g.y + g.h * 554 / 560), head: Math.round(g.y), stopTop: Math.round(s.top - a.top), shown: !document.getElementById('stop').hidden,
    drawn: (() => { const c = document.querySelector('#tmIntro canvas'); if (!c) return null; const r = c.getBoundingClientRect(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      if (Math.abs(c.width / r.width - c.height / r.height) > 0.01) return -1; let lo = -1; for (let y = c.height - 1; y >= 0 && lo < 0; y--) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 40) { lo = y; break; }
      return lo < 0 ? null : Math.round(r.top - a.top + (lo + 1) * r.height / c.height); })(), cap: (() => { const c = document.getElementById('tmIntroCap'); return c && c.isConnected && c.offsetParent ? Math.round(c.getBoundingClientRect().top - a.top) : null; })() }; });
  await fr.click('#touch'); await page.clock.runFor(1000); const s1 = await feet();
  for (let i = 0; i < 40 && (await st(fr)).state === 'intro'; i++) await page.clock.runFor(200);
  const s2 = await feet(); await page.clock.runFor(3200);
  await fr.evaluate(() => { active = null; reaction = null; group = null; newCall(performance.now(), 'REAR HIGH KICK'); next = Infinity; active.until = Infinity; }); await page.clock.runFor(300); const s3 = await feet();
  await fr.evaluate(() => { TMIntro.cfg.CAMERA_CHANCE = 0; active = null; }); await page.clock.runFor(5000); await fr.click('#stop'); await page.clock.runFor(800); const s4 = await feet();
  const all = [s1, s2, s3, s4], same = new Set(all.map((x) => x.foot)).size === 1;
  say(same && s1.shown && s1.cap != null && s1.foot <= s1.cap - 4 && s1.drawn > 0 && s1.drawn <= s1.stopTop - 4 && all.every((x) => x.foot <= s1.stopTop - 4 && x.head >= 0), `${w}x${h}: one foot line ${s1.foot} px (STARTER pixels end at ${s1.drawn}) above END ROUND (top ${s1.stopTop}) and Tap to skip (top ${s1.cap}) in the STARTER, count-in, a cue and the FAIL (END ROUND hidden there); head at ${Math.min(...all.map((x) => x.head))} or lower down`);
  await page.context().close();
}
// 5. The crack is on the glass, between the viewer and the trainer (owner: "the crack should be in front of the avatar"):
// above the trainer's canvas in every kick discipline for both trainers and in Boxing for the male trainer, and the white
// lines show over the body.
for (const [trainer, disc] of [...['male', 'female'].flatMap((tr) => ['muay-thai', 'kickboxing', 'mma'].map((d) => [tr, d])), ['male', 'boxing']]) {
  const { page, fr } = await open(disc, { trainer, store: { 'tm-pad-starter-seen': '1', 'tm-pad-fails-in-row': '2' } });
  await fr.evaluate(() => { TMIntro.cfg.CAMERA_CHANCE = 0; });
  await fr.click('#touch'); await page.clock.runFor(3300 + 8000); await fr.click('#stop'); await page.clock.runFor(disc === 'boxing' ? 2800 : 3000); await page.waitForTimeout(400);   // the Boxing clip walks off sooner
  const z = await fr.evaluate(() => { const L = document.getElementById('tmIntro'), c = L?.querySelector('canvas'), g = document.getElementById('tmGlass'), v = g?.querySelector('svg'), f = document.getElementById('tmIntroFlash');
    if (!c || !v || g.parentElement !== L) return null; const sh = document.getElementById('tmGlassSheen'), gl = document.getElementById('tmGlassGloss'); const n = (e) => +getComputedStyle(e).zIndex || 0;
    // white crack points that lie over the trainer's drawn pixels, in page coordinates
    const r = c.getBoundingClientRect(), k = c.width / r.width, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, fe = window.frameElement?.getBoundingClientRect() || { left: 0, top: 0 };
    const vr = v.getBoundingClientRect(), vb = v.viewBox.baseVal, pts = [];
    for (const p of v.querySelectorAll('path[stroke="#fff"]')) { const len = p.getTotalLength(); for (let l = 0; l < len && pts.length < 40; l += 3) { const q = p.getPointAtLength(l), x = vr.left + (q.x - vb.x) * vr.width / vb.width, y = vr.top + (q.y - vb.y) * vr.height / vb.height;
      const cx = Math.round((x - r.left) * k), cy = Math.round((y - r.top) * k); if (cx < 2 || cy < 2 || cx >= c.width - 2 || cy >= c.height - 2) continue;
      let solid = true; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (d[((cy + dy) * c.width + cx + dx) * 4 + 3] < 250) solid = false; if (solid) pts.push([fe.left + x, fe.top + y]); } }
    return { canvas: n(c), svg: n(g), flash: n(f), pts, sheen: !!sh && sh.parentElement === g && getComputedStyle(sh).display !== 'none', gloss: !!gl && +getComputedStyle(gl).opacity > 0.5, facets: v.querySelectorAll('.tmShard').length }; });
  let white = 0, tested = 0;
  if (z && z.pts.length) { const url = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
    ({ white, tested } = await page.evaluate(async ([url, pts]) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); let white = 0; for (const [px, py] of pts) { const d = x.getImageData(Math.round(px), Math.round(py), 1, 1).data; if (d[0] > 200 && d[1] > 200 && d[2] > 200) white++; } return { white, tested: pts.length }; }, [url, z.pts])); }
  say(z && z.svg > z.canvas && z.flash > z.svg && z.sheen && z.gloss && z.facets === 12 && tested >= 5 && white >= tested * 0.6, `${trainer} ${disc} FAIL_CAMERA: the glass (crack, ${z?.facets} lit facets, sheen ${z?.sheen}, gloss ${z?.gloss}) is in front of the trainer (z ${z?.canvas} < ${z?.svg} < flash ${z?.flash}); ${white}/${tested} crack points over the body show white`);
  await page.context().close();
}
say(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); srv.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS - trainer STARTER / FAIL / FAIL_CAMERA');
process.exit(bad ? 1 : 0);
