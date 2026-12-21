// Real Chromium: one Pad Work round per discipline (tools/discipline.py, DISCIPLINES.md).
// Checks: ?discipline= picks boxing / kickboxing / muay-thai / mma; per-discipline pools (no kicks in boxing, no head
// movement in the kick disciplines, counter punches in all four, every strike of the app's list in the kick decks, about
// 60% kicks/knees/elbows); embed mode has no drill tabs and no picker, standalone has the picker; the camera button only
// for boxing; side logic, heights and hit-testing of every kick-side pad in both stances, both trainers, 360x740 and
// 390x844; a full touch round in the app's frame per discipline: one result, mode pad_work, the right discipline, the app's
// validator accepts it, the same prototype XP rule; tap targets 44 px or more; menu and round fit 360x740 and 390x844
// with no scroll. Usage: node verify-kicks.mjs [dist-dir] [--shots <dir>]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { validateResult } from './app-integration/padwork-result.js';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), si = args.indexOf('--shots'), shots = si >= 0 ? path.resolve(args.splice(si, 2)[1]) : null;
const dist = path.resolve(args[0] || new URL('./dist', import.meta.url).pathname);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json' };
const HOST = (src) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe id="f" src="${src}" style="width:100vw;height:100vh;border:0;display:block"></iframe><script>window.got=[];addEventListener("message",e=>got.push({origin:e.origin,data:e.data,fromFrame:e.source===document.getElementById("f").contentWindow}))</script>`;
const fetched = [];
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); fetched.push(decodeURIComponent(u.pathname));
  if (u.pathname === '/__host.html') { r.writeHead(200, { 'content-type': 'text/html' }).end(HOST(u.searchParams.get('src'))); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
}).listen(0);
const origin = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const errs = [];
async function open(route, { w = 390, h = 844 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tm-pad-intro-off', '1'); } catch {} });  // no trainer STARTER / FAIL here (verify-intro.mjs)
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(route + ' ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(origin + route); await page.clock.runFor(1500); return page;
}
async function framed(src, { w = 390, h = 844 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tm-pad-intro-off', '1'); } catch {} });  // no trainer STARTER / FAIL here (verify-intro.mjs)
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('framed ' + src + ' ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(`${origin}/__host.html?src=${encodeURIComponent(src)}`); await page.clock.runFor(1500);
  return { page, fr: page.frames().find((x) => x !== page.mainFrame()) };
}
const shown = (fr, sel) => fr.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 2 && r.height > 2; }), sel);
const small = (fr) => fr.evaluate(() => [...document.querySelectorAll('button, summary, select, a, label:has(input)')]
  .filter((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return e.id !== 'target' && c.display !== 'none' && c.visibility !== 'hidden' && r.width > 2 && r.height > 2 && !e.closest('[hidden]'); })
  .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.id || e.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; })
  .filter((x) => x.w < 44 || x.h < 44));
const scroll = (fr) => fr.evaluate(() => ({ sh: document.scrollingElement.scrollHeight, ih: innerHeight, sw: document.scrollingElement.scrollWidth, iw: innerWidth }));
const DISCS = { boxing: 'Boxing', kickboxing: 'Kickboxing', 'muay-thai': 'Muay Thai', mma: 'MMA' };
const PUNCHES = ['JAB', 'CROSS', 'HOOK', 'REAR HOOK', 'LEAD UPPERCUT', 'REAR UPPERCUT', 'BODY'];
const HEAD_MOVES = ['slip', 'duck', 'cover'];
// The app's lists (components/training-mode/data/customCombos.js DISCIPLINE_STRIKES), as kick-side cue names.
const KB = ['LEAD TEEP', 'REAR TEEP', 'LEAD LOW KICK', 'REAR LOW KICK', 'LEAD BODY KICK', 'REAR BODY KICK', 'LEAD HIGH KICK', 'REAR HIGH KICK', 'SWITCH KICK', 'HOOK KICK'];
// Kickboxing also gets the lead/rear knee (the owner, 2026-12-19), not on the app's Kickboxing list.
const LISTS = { kickboxing: [...KB, 'LEAD KNEE', 'REAR KNEE'], 'muay-thai': [...KB, 'LEAD KNEE', 'REAR KNEE', 'LEAD ELBOW', 'REAR ELBOW', 'FLYING KNEE'],
  mma: [...KB, 'LEAD KNEE', 'REAR KNEE', 'LEAD ELBOW', 'REAR ELBOW', 'SUPERMAN PUNCH', 'SPINNING BACKFIST', 'SPINNING BACK ELBOW', 'QUESTION MARK KICK'] };

// 1. Pools, defence and counters per discipline; embed: no tabs, no picker; camera only for boxing.
for (const [key, label] of Object.entries(DISCS)) {
  const { page, fr } = await framed(`/?discipline=${key}`);
  const s = await fr.evaluate(() => ({ key: TMDisc.key, label: TMDisc.label, drill, seq: BOX_SEQUENCES.map((x) => x.slice()), def: DEF.map((x) => x.name), counters: DEF.map((x) => COUNTERS[x.name]),
    strikes: Object.keys(TMDisc.strikes), cam: !document.getElementById('camera').hidden, mode: document.getElementById('drillTitle').textContent }));
  say(s.key === key && s.label === label && s.drill === 'combo' && s.mode === 'PAD WORK', `${key}: one PAD WORK round (${s.label})`);
  const flat = s.seq.flat(), kicks = flat.filter((n) => s.strikes.includes(n) && !/SUPERMAN|BACKFIST/.test(n));
  if (key === 'boxing') {
    say(flat.every((n) => PUNCHES.includes(n)) && PUNCHES.every((n) => flat.includes(n)), 'boxing: punches only on the pads (jab, cross, both hooks, both uppercuts, body)');
    say(HEAD_MOVES.every((m) => s.def.includes(m)) && s.def.includes('block') && !s.def.includes('check'), 'boxing: head movement (slips, duck, covers) and the shell block, no kick checks: ' + [...new Set(s.def)].join(','));
  } else {
    say(LISTS[key].every((n) => flat.includes(n)) && flat.every((n) => PUNCHES.includes(n) || LISTS[key].includes(n)), `${key}: every strike of the app's ${label} list${key === 'kickboxing' ? ' (plus the lead/rear knee)' : ''} is in the deck, nothing outside it`);
    const share = kicks.length / flat.length;
    say(share >= 0.55 && share <= 0.65, `${key}: ${Math.round(share * 100)}% kicks/knees/elbows, ${100 - Math.round(share * 100)}% punches on the pads (${flat.length} cues a deck)`);
    say(!s.def.some((m) => HEAD_MOVES.includes(m)) && s.def.includes('block') && s.def.includes('check'), `${key}: no head movement; shell block and kick checks only: ${[...new Set(s.def)].join(',')}`);
  }
  say(s.counters.every((c) => PUNCHES.includes(c)), `${key}: every defensive exchange is followed by a counter punch (${[...new Set(s.counters)].join(', ')})`);
  say(s.cam === (key === 'boxing') && (await shown(fr, '#camera')) === (key === 'boxing'), `${key}: camera button ${key === 'boxing' ? 'offered' : 'hidden (touch only: the camera does not score kicks)'}`);
  say(!(await shown(fr, '[data-drill]')) && !(await shown(fr, '#tmDisc')), `${key} embed: no drill tab strip, no discipline picker`);
  await page.context().close();
}
{ // no discipline given: boxing on the pad page, kickboxing on the old kick route; ?kicks= does nothing any more
  for (const [r, want] of [['/', 'boxing'], ['/kickboxing/', 'kickboxing'], ['/?kicks=1', 'boxing'], ['/kickboxing/?discipline=muay-thai', 'muay-thai'], ['/?discipline=Muay%20Thai', 'muay-thai'], ['/?discipline=MMA', 'mma']]) {
    const { page, fr } = await framed(r); const k = await fr.evaluate(() => TMDisc.key + ' ' + drill);
    say(k === want + ' combo', `framed ${r}: ${k}`); await page.context().close();
  }
}
{ // standalone: a discipline picker in place of the tabs; the old single drills only by address
  const page = await open('/');
  say(await shown(page.mainFrame(), '#tmDisc') && !(await shown(page.mainFrame(), '[data-drill]')), 'standalone: discipline picker shown, drill tabs gone');
  await page.click('[data-disc=muay-thai]');
  say(await page.evaluate(() => TMDisc.key === 'muay-thai' && drill === 'combo' && document.getElementById('camera').hidden && BOX_SEQUENCES.flat().includes('FLYING KNEE')), 'standalone: the picker switches the round to Muay Thai (camera hidden)');
  await page.click('[data-disc=boxing]');
  say(await page.evaluate(() => TMDisc.key === 'boxing' && !document.getElementById('camera').hidden && !BOX_SEQUENCES.flat().includes('FLYING KNEE') && DEF.some((x) => x.name === 'slip')), 'standalone: back to Boxing restores the boxing deck, head movement and the camera button');
  const pick = await page.evaluate(() => [...document.querySelectorAll('#tmDisc button')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  say(pick.length === 4 && pick.every(([w, h]) => w >= 44 && h >= 44), 'standalone: the four picker buttons are 44 px or more ' + JSON.stringify(pick));
  await page.context().close();
  for (const [r, d] of [['/?drill=defense', 'defense'], ['/defense/', 'defense'], ['/?drill=kickcheck', 'kickcheck'], ['/?drill=pads', 'pads']]) {
    const p = await open(r); say(await p.evaluate(() => drill) === d, `standalone demo ${r}: ${d} drill`); await p.context().close();
  }
  const { page: p2, fr } = await framed('/?drill=defense&discipline=kickboxing');
  say(await fr.evaluate(() => drill === 'combo' && TMDisc.key === 'kickboxing'), 'embed ignores ?drill= (always the discipline round)'); await p2.context().close();
}

// 2. Kick-side pads: side logic, heights and hit-testing, both trainers, both stances, both phone sizes.
const ORTHO = { 'LEAD LOW KICK': 'L', 'REAR LOW KICK': 'R', 'LEAD BODY KICK': 'L', 'REAR BODY KICK': 'R', 'LEAD HIGH KICK': 'L', 'REAR HIGH KICK': 'R',
  'SWITCH KICK': 'L', 'HOOK KICK': 'R', 'QUESTION MARK KICK': 'L', 'LEAD ELBOW': 'L', 'REAR ELBOW': 'R', 'SPINNING BACKFIST': 'L', 'SPINNING BACK ELBOW': 'L',
  'LEAD TEEP': 'C', 'REAR TEEP': 'C', 'LEAD KNEE': 'C', 'REAR KNEE': 'C', 'SUPERMAN PUNCH': 'R' };
// SUPERMAN PUNCH: the Thai-pad holder takes it on the JAB_CROSS hold in front of the punching (rear) hand, so it sits on
// that hand's side, not in the middle as the old face mitt did (tools/thai_clips.py).
const NAMES = Object.keys(ORTHO);
for (const who of ['male', 'female']) for (const stance of ['orthodox', 'southpaw']) for (const vp of [{ w: 360, h: 740 }, { w: 390, h: 844 }]) {
  const page = await open(`/?embed=app&discipline=mma&trainer=${who}`, vp);
  await page.evaluate((s) => setStance(s), stance);
  await page.click('#touch'); await page.clock.runFor(3600);
  const fails = []; let hits = 0;
  const ys = {};
  for (const name of NAMES) {
    await page.evaluate((n) => { active = null; reaction = null; group = null; newCall(performance.now(), n); }, name);
    await page.clock.runFor(400); // let the holder strip rise and the pad settle
    const s = await page.evaluate(() => { const t = document.getElementById('target'), r = t.getBoundingClientRect(), g = geometry(), a = document.getElementById('arena').getBoundingClientRect();
      return { shown: !t.hidden, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, axis: a.x + g.x + g.w / 2, top: a.y + g.y, h: g.h, hand: document.getElementById('cueHand').textContent, hitsBefore: out.hit }; });
    if (!s.shown) { fails.push(name + ': no target'); continue; }
    if (s.w < 44) fails.push(name + ': target ' + Math.round(s.w) + ' px');
    let want = ORTHO[name]; if (stance === 'southpaw' && want !== 'C') want = want === 'L' ? 'R' : 'L';
    const off = (s.x - s.axis) / s.h, got = Math.abs(off) < .07 ? 'C' : off < 0 ? 'L' : 'R';  // the Thai TEEP / KNEE pads sit up to .06 off the axis
    if (got !== want) fails.push(`${name}: side ${got}, want ${want} (off ${off.toFixed(2)})`);
    const leadLeg = stance === 'southpaw' ? 'RIGHT' : 'LEFT', rearLeg = leadLeg === 'LEFT' ? 'RIGHT' : 'LEFT';
    const limbSide = /^LEAD|SWITCH|HOOK KICK|QUESTION/.test(name) ? leadLeg : rearLeg;
    if (!s.hand.startsWith(limbSide)) fails.push(`${name}: hand line "${s.hand}" should start ${limbSide}`);
    ys[name] = (s.y - s.top) / s.h;
    if (want !== 'C') { const mx = 2 * s.axis - s.x; const far = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id || '', [mx, s.y]); if (far === 'target') fails.push(name + ': far side takes the tap'); }
    const at = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id || '', [s.x, s.y]);
    if (at !== 'target') fails.push(name + ': pad centre is covered by ' + at);
    const clash = await page.evaluate(() => { const a = document.getElementById('target').getBoundingClientRect(); return [...document.querySelectorAll('#stop')].filter((e) => !e.hidden).some((e) => { const b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); });
    if (clash) fails.push(name + ': the pad overlaps END ROUND');
    await page.mouse.click(s.x, s.y); await page.clock.runFor(30);
    const after = await page.evaluate(() => out.hit);
    if (after !== s.hitsBefore + 1) fails.push(name + ': tap did not score'); else hits++;
  }
  const low = ['LEAD LOW KICK', 'REAR LOW KICK'].map((n) => ys[n]), body = ['LEAD BODY KICK', 'REAR BODY KICK'].map((n) => ys[n]), high = ['LEAD HIGH KICK', 'REAR HIGH KICK'].map((n) => ys[n]);
  // the Thai pads: LOW on the outside of the thigh (.55-.62 of the frame), BODY at the ribs (.30-.32), HIGH beside the head (.17-.20)
  const heights = Math.min(...low) > .5 && Math.max(...body) < .45 && Math.min(...body) > .25 && Math.max(...high) < .25 && Math.min(...low) > Math.max(...body) && Math.min(...body) > Math.max(...high);
  if (!heights) fails.push('heights low ' + low.map((v) => v.toFixed(2)) + ' body ' + body.map((v) => v.toFixed(2)) + ' high ' + high.map((v) => v.toFixed(2)));
  say(!fails.length, `${who} ${stance} ${vp.w}x${vp.h}: ${hits}/${NAMES.length} pads on the right side, at the right height, 44 px or more, tap scores, far side misses${fails.length ? ' :: ' + fails.join('; ') : ''}`);
  await page.context().close();
}

// 2b. The holder in each kick discipline: the Thai-pad hold loops in the discipline's colour (Kickboxing blue, Muay Thai
// gold, MMA black with white piping), only the selected trainer's set is fetched, never a red-mitt strip or a red frame;
// every state's strip plays and its pad is under the touch target. Boxing keeps the red-mitt strips.
const THEME = { kickboxing: ['-kickboxing', (r, g, b) => b > 120 && b > r + 50 && b > g + 20], 'muay-thai': ['', (r, g, b) => r > 160 && g > 95 && b < 90 && r > b + 80],
  mma: ['-mma', (r, g, b) => (Math.max(r, g, b) - Math.min(r, g, b) < 30 && Math.max(r, g, b) < 110) || Math.min(r, g, b) > 195] };
const STATE_OF = { 'REAR LOW KICK': 'low', 'LEAD BODY KICK': 'body', 'REAR HIGH KICK': 'high', 'LEAD TEEP': 'teep', 'REAR KNEE': 'knee', JAB: 'jab-cross', HOOK: 'hook', 'LEAD UPPERCUT': 'uppercut', 'FLYING KNEE': 'knee', 'SPINNING BACKFIST': 'hook', 'SUPERMAN PUNCH': 'jab-cross' };
const sample = (fr, pt, frac) => fr.evaluate(([px, py, rr, f]) => { const g = geometry(), d = c.width / rect.w; const q = px === null ? null : { x: px, y: py, r: rr };
  const box = q ? [q.x - q.r * f, q.y - q.r * f, q.x + q.r * f, q.y + q.r * f] : [g.x, g.y, g.x + g.w, g.y + g.h];
  const [x0, y0, x1, y1] = box.map((v) => Math.round(v * d)), im = ctx.getImageData(Math.max(0, x0), Math.max(0, y0), Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data, px2 = [];
  for (let k = 0; k < im.length; k += 4) if (im[k + 3] > 0) px2.push([im[k], im[k + 1], im[k + 2]]); return px2; }, [pt?.x ?? null, pt?.y ?? null, pt?.r ?? null, frac]);
for (const key of ['kickboxing', 'muay-thai', 'mma']) for (const who of ['male', 'female']) {
  const [suf, isTheme] = THEME[key]; const from = fetched.length;
  const page = await open(`/?embed=app&discipline=${key}&trainer=${who}`);
  await page.click('#touch'); await page.clock.runFor(1200);
  for (let i = 0; i < 40 && (await page.evaluate(() => TMThaiClips.loaded().length)) < 18; i++) { await page.waitForTimeout(100); await page.clock.runFor(100); }
  await page.evaluate(() => { active = null; reaction = null; group = null; next = Infinity; }); await page.clock.runFor(300);
  const fails = [];
  // READY: the colour of the pads (no target ring over them)
  const ready = await page.evaluate(() => { const g = geometry(), q = TMThaiClips.data.pts[avatar].ready; return { x: g.x + g.w * q[0], y: g.y + g.h * q[1], r: g.h * .06, st: TMThaiClips.state() }; });
  const rp = await sample(page, ready, 1), share = rp.filter(([r, g, b]) => isTheme(r, g, b)).length / Math.max(1, rp.length);
  const gold = rp.filter(([r, g, b]) => THEME['muay-thai'][1](r, g, b)).length / Math.max(1, rp.length);
  if (ready.st !== 'ready' || share < .3 || (key !== 'muay-thai' && gold > .03)) fails.push(`READY pads ${Math.round(share * 100)}% ${key} colour, ${Math.round(gold * 100)}% gold, state ${ready.st}`);
  const loops = new Set();
  for (const [name, st] of Object.entries(STATE_OF)) {
    if (!(await page.evaluate((n) => BOX_SEQUENCES.flat().includes(n) || ['JAB', 'HOOK', 'LEAD UPPERCUT'].includes(n), name))) continue;
    await page.evaluate((n) => { active = null; reaction = null; group = null; newCall(performance.now(), n); next = Infinity; active.until = Infinity; }, name);  // held while it is measured
    await page.clock.runFor(400);
    const s = await page.evaluate(() => active && ({ st: TMThaiClips.state(), t: padTarget(geometry(), active.pad) }));
    if (!s) { fails.push(name + ': the cue ended before it was checked'); continue; }
    if (s.st.replace('~', '') !== st) fails.push(`${name}: state ${s.st}, want ${st}`);
    // the pad's face under the ring (a forearm or strap can lie across the middle: KNEE, HOOK edge-on)
    // the ring's fill (#a855f7 at 0x2d alpha) is taken off before the colour test
    const untint = (v, k) => Math.max(0, Math.min(255, (v - 0.176 * [168, 85, 247][k]) / 0.824));
    const tp = (await sample(page, s.t, .8)).map((p) => p.map(untint)), onPad = tp.filter(([r, g, b]) => isTheme(r, g, b)).length / Math.max(1, tp.length);
    if (onPad < .12) fails.push(`${name}: the target is not on a ${key} pad (${Math.round(onPad * 100)}%)`);
    const all = await sample(page, null, 1), red = all.filter(([r, g, b]) => r > 180 && g < 90 && b < 90).length;
    if (red > 30) fails.push(`${name}: ${red} red px on the holder`);
    const a = await page.evaluate(() => ctx.getImageData(0, 0, c.width, c.height).data.reduce((x, v, i) => (i % 97 ? x : x + v), 0)); await page.clock.runFor(250);
    const b2 = await page.evaluate(() => ctx.getImageData(0, 0, c.width, c.height).data.reduce((x, v, i) => (i % 97 ? x : x + v), 0)); if (a !== b2) loops.add(st);
  }
  const got = fetched.slice(from).filter((p) => /\/moves\/(thai|anim)\//.test(p));
  const want = (p) => new RegExp(`/moves/thai/${who}-[a-z-]+${suf.replace('-', '\\-')}\\.webp$`).test(p) && (suf || !/-(kickboxing|mma)\.webp$/.test(p));
  const strays = got.filter((p) => !want(p));
  if (strays.length) fails.push('fetched outside the selected set: ' + [...new Set(strays)].slice(0, 4).join(' '));
  if (new Set(got).size !== 9) fails.push(`fetched ${new Set(got).size} Thai strips, want the 9 of ${who}${suf || ' (gold)'}`);
  if (loops.size < 6) fails.push('strips that animate: ' + [...loops].join(','));
  say(!fails.length, `${key} ${who}: Thai-pad hold loops in the ${key} colour, the 9 strips of this trainer only, no red, targets on the pads, ${loops.size} states animate${fails.length ? ' :: ' + fails.join('; ') : ''}`);
  await page.context().close();
}
{ const from = fetched.length; const page = await open('/?embed=app&discipline=boxing'); await page.click('#touch'); await page.clock.runFor(4000);
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(50); await page.clock.runFor(100); }
  const got = fetched.slice(from); const thai = await page.evaluate(() => TMThaiClips.on());
  say(got.some((p) => p.includes('/moves/anim/')) && !got.some((p) => p.includes('/moves/thai/')) && !thai, 'boxing: the red-mitt strips as before, no Thai-pad strip fetched');
  await page.context().close(); }

// 3. A full touch round per discipline in the app's frame, at both phone sizes: cues seen, one result, fit, tap targets.
const RESULT_KEYS = ['v', 'type', 'id', 'feature', 'mode', 'discipline', 'difficulty', 'input', 'roundsPlanned', 'roundsCompleted', 'activeSeconds', 'endedEarly', 'strikesCalled', 'strikesLanded', 'accuracy', 'cleanRounds', 'cameraVerified', 'prototypeXp', 'startedAt', 'endedAt'].sort().join();
const moveFor = () => (!active ? null : active.name === 'slip' ? screenSide(active.side) : active.name === 'cover' ? 'cover-' + screenSide(active.side) : active.name === 'check' ? 'check-' + handName(active.checkLeg).toLowerCase() : active.name);
for (const [key, label] of Object.entries(DISCS)) for (const vp of [{ w: 360, h: 740 }, { w: 390, h: 844 }]) {
  const { page, fr } = await framed(`/?discipline=${key}&bottom=16`, vp);
  const menu = await scroll(fr), menuTiny = await small(fr);
  await fr.click('#touch');
  const seen = { pads: new Set(), def: new Set(), counters: 0, cues: new Set() }; let roundScroll = { sh: 0, ih: 1e9, sw: 0, iw: 1e9 }; const roundTiny = [];
  for (let i = 0; i < 400 && !(await page.evaluate(() => got.some((m) => m.data?.type === 'padwork_result'))); i++) {
    const s = await fr.evaluate(() => active && { n: active.name, def: !!active.contacts, c: !!active.counter, cue: document.getElementById('cue').textContent });
    if (s) { if (s.def) seen.def.add(s.n); else seen.pads.add(s.n); if (s.c) seen.counters++; seen.cues.add(s.cue); }
    if (s?.def) {
      const m = await fr.evaluate(moveFor);
      if (m && await shown(fr, `[data-move="${m}"]`)) { roundTiny.push(...(await small(fr))); await fr.click(`[data-move="${m}"]`, { timeout: 300 }).catch(() => {}); }
    } else if (s && await shown(fr, '#target')) { await fr.locator('#target').click({ timeout: 300, force: true }).catch(() => {}); }
    if (i % 20 === 5) { const r = await scroll(fr); roundScroll = { sh: Math.max(roundScroll.sh, r.sh), ih: Math.min(roundScroll.ih, r.ih), sw: Math.max(roundScroll.sw, r.sw), iw: Math.min(roundScroll.iw, r.iw) }; }
    await page.clock.runFor(250);
  }
  await page.clock.runFor(500);
  const msgs = await page.evaluate(() => got.filter((m) => m.data?.type === 'padwork_result'));
  const m = msgs[0]?.data;
  const v = m && validateResult({ origin, source: 'f', data: m }, { expectedOrigin: origin, expectedSource: 'f', now: Date.parse(m.endedAt) + 1000 });
  const tag = `${key} round ${vp.w}x${vp.h}`;
  say(msgs.length === 1 && m.mode === 'pad_work' && m.discipline === label && m.input === 'touch' && msgs[0].fromFrame, `${tag}: one result, mode pad_work, discipline ${m?.discipline}, touch`);
  say(!!v?.ok && Object.keys(m).sort().join() === RESULT_KEYS, `${tag}: the app's validator accepts it, same fields as before ${v?.ok ? '' : JSON.stringify(v?.reasons)}`);
  const xp = await fr.evaluate(() => ({ hit: out.hit, best: out.best }));
  say(m && m.strikesLanded === xp.hit && m.prototypeXp === xp.hit * 5 + xp.best * 2 && m.strikesLanded > 10, `${tag}: ${m?.strikesLanded}/${m?.strikesCalled} landed, prototype XP ${m?.prototypeXp} by the old rule (hits*5 + best streak*2)`);
  const BOX_MALE = ['OVERHAND', 'LEAD BODY HOOK'];   // the male Boxing trainer's extra punches (tools/boxing_holds.py)
  const pads = [...seen.pads], kickCues = pads.filter((n) => !PUNCHES.includes(n) && !(key === 'boxing' && BOX_MALE.includes(n))), headCue = [...seen.cues].some((c) => /SLIP|DUCK|COVER/.test(c));
  if (key === 'boxing') say(!kickCues.length && [...seen.def].some((d) => HEAD_MOVES.includes(d)) && headCue, `${tag}: punches only (${pads.length} kinds${pads.some((x) => BOX_MALE.includes(x)) ? ', with the male overhand / lead body hook' : ''}), head movement seen (${[...seen.def].join(',')})`);
  else say(kickCues.length >= 5 && pads.some((n) => PUNCHES.includes(n)) && ![...seen.def].some((d) => HEAD_MOVES.includes(d)) && !headCue, `${tag}: punches and ${kickCues.length} kinds of kick-side strikes, defence ${[...seen.def].join(',')}, no head movement cue`);
  say(seen.counters > 0, `${tag}: counter punches called (${seen.counters} samples)`);
  say(menu.sh <= menu.ih && menu.sw <= menu.iw && roundScroll.sh <= roundScroll.ih && roundScroll.sw <= roundScroll.iw, `${tag}: menu and round fit with no scroll (menu ${menu.sh}/${menu.ih}, round ${roundScroll.sh}/${roundScroll.ih})`);
  const tiny = [...menuTiny, ...roundTiny]; say(!tiny.length, `${tag}: tap targets 44 px or more (menu and defence buttons) ${JSON.stringify(tiny.slice(0, 4))}`);
  const card = await fr.evaluate(() => ({ mode: document.getElementById('resultMode').textContent, rows: [...document.querySelectorAll('#metrics span')].map((s) => s.firstChild.textContent) }));
  say(card.mode.includes(label.toUpperCase()) && (key === 'boxing' ? card.rows.includes('DUCKS / BLOCKS') : card.rows.includes('BLOCKS / CHECKS') && !card.rows.includes('DUCKS / BLOCKS')), `${tag}: result card "${card.mode}" with ${key === 'boxing' ? 'slips/ducks/covers' : 'blocks/checks'}`);
  await page.context().close();
}

// 4. Screenshots for the owner: menu, attack cues and a defence cue per discipline, both trainers, both phone sizes.
if (shots) {
  fs.mkdirSync(shots, { recursive: true });
  const SHOW = { boxing: ['HOOK'], kickboxing: ['REAR LOW KICK', 'LEAD BODY KICK', 'REAR HIGH KICK', 'REAR KNEE'], 'muay-thai': ['LEAD TEEP', 'REAR KNEE', 'REAR ELBOW'], mma: ['SUPERMAN PUNCH', 'QUESTION MARK KICK'] };
  for (const key of Object.keys(DISCS)) for (const vp of [{ w: 360, h: 740 }, { w: 390, h: 844 }]) for (const who of ['male', 'female']) {
    const { page, fr } = await framed(`/?discipline=${key}&trainer=${who}&bottom=16`, vp);
    const base = `${key}-${who}-${vp.w}x${vp.h}`;
    await page.screenshot({ path: path.join(shots, `${base}-menu.png`) });
    await fr.click('#touch'); await page.clock.runFor(3600);
    for (const n of SHOW[key]) {
      await fr.evaluate((x) => { active = null; reaction = null; group = { id: 0, moves: [x], step: 0, clean: true }; newCall(performance.now(), x); }, n); await page.clock.runFor(450);
      await page.screenshot({ path: path.join(shots, `${base}-${n.toLowerCase().replace(/ /g, '-')}.png`) });
    }
    await fr.evaluate(() => { active = null; reaction = null; group = null; defenseCue(performance.now(), DEF.find((d) => d.name === (TMDisc.kicks ? 'check' : 'slip'))); }); await page.clock.runFor(900);
    await page.screenshot({ path: path.join(shots, `${base}-defence.png`) });
    await page.context().close();
  }
  console.log('screenshots in ' + shots);
}
say(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); srv.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS - one Pad Work round per discipline: pools, defence, counters, camera, pads, result, fit');
process.exit(bad ? 1 : 0);
