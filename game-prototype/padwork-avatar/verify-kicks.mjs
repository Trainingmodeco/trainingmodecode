// Real Chromium: Kick Pads (tools/kick_pads.py) behind ?kicks=1. Touch Test only.
// Checks: off by default (no tab, no globals, the kick page still opens on KICK CHECKS); on, the tab, the pools per
// discipline, side logic in both stances, target heights, hit-testing (the lit pad takes the tap, the far side does not),
// one result per round with a mode the app accepts and the same prototype XP rule; the camera button is hidden.
// Usage: node verify-kicks.mjs [dist-dir] [--shots <dir>]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { validateResult } from './app-integration/padwork-result.js';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), si = args.indexOf('--shots'), shots = si >= 0 ? path.resolve(args.splice(si, 2)[1]) : null;
const dist = path.resolve(args[0] || new URL('./dist', import.meta.url).pathname);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json' };
const HOST = (src) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe id="f" src="${src}" style="width:100vw;height:100vh;border:0;display:block"></iframe><script>window.got=[];addEventListener("message",e=>got.push({origin:e.origin,data:e.data,fromFrame:e.source===document.getElementById("f").contentWindow}))</script>`;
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
async function open(route, { w = 390, h = 844 } = {}) {
  const page = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true })).newPage();
  page.on('pageerror', (e) => errs.push(route + ' ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(origin + route); await page.clock.runFor(1500); return page;
}
const has = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && !e.hidden; }, sel);

// 1. Off by default: nothing changes.
for (const r of ['/kickboxing/', '/', '/kickboxing/?kicks=0', '/?kicks=1', '/kickboxing/?kicks=1&discipline=boxing']) {
  const page = await open(r);
  const s = await page.evaluate(() => ({ tab: !!document.querySelector('[data-drill=kickpads]'), g: typeof window.TMKicks, d: drill, flag: document.documentElement.getAttribute('data-kicks') }));
  say(!s.tab && s.g === 'undefined', `${r}: no KICK PADS tab, no TMKicks (drill ${s.d})`);
  if (r === '/kickboxing/') say(s.d === 'kickcheck' && s.flag === null, '/kickboxing/ without the flag still opens on KICK CHECKS');
  await page.context().close();
}

// 2. On: tab, title, camera hidden, pools per discipline.
const pools = {};
for (const [r, disc] of [['/kickboxing/?kicks=1', 'Kickboxing'], ['/kickboxing/?kicks=1&discipline=muay-thai', 'Muay Thai'], ['/?kicks=1&discipline=mma', 'MMA']]) {
  const page = await open(r);
  const s = await page.evaluate(() => ({ d: drill, disc: TMKicks.discipline, pool: TMKicks.pool, title: document.getElementById('drillTitle').textContent, cam: document.getElementById('camera').hidden }));
  pools[disc] = s.pool;
  say(s.d === 'kickpads' && s.disc === disc && s.title === 'KICK PADS', `${r}: KICK PADS selected, discipline ${s.disc}`);
  say(s.cam && !(await has(page, '#camera')), `${r}: camera button hidden (Touch Test only)`);
  await page.click('[data-drill=kickcheck]').catch(() => page.evaluate(() => setDrill('kickcheck')));
  say(await page.evaluate(() => drill === 'kickcheck' && !document.getElementById('camera').hidden), `${r}: leaving KICK PADS brings the camera button back`);
  await page.context().close();
}
const kneeElbow = (p) => p.some((n) => /KNEE$|ELBOW$/.test(n));
say(!kneeElbow(pools.Kickboxing) && pools.Kickboxing.includes('HOOK KICK') && pools.Kickboxing.length === 10, 'Kickboxing: kicks only (the app list has no knee or elbow)');
say(['LEAD KNEE', 'REAR ELBOW', 'FLYING KNEE'].every((n) => pools['Muay Thai'].includes(n)) && !pools['Muay Thai'].includes('SUPERMAN PUNCH'), 'Muay Thai: kicks, knees, elbows, flying knee');
say(['SUPERMAN PUNCH', 'SPINNING BACKFIST', 'SPINNING BACK ELBOW', 'QUESTION MARK KICK', 'LEAD KNEE'].every((n) => pools.MMA.includes(n)) && !pools.MMA.includes('FLYING KNEE'), 'MMA: kicks, knee, elbow and the four specials');

// 3. Side logic, heights and hit-testing, both trainers, both stances.
// expected screen side for ORTHODOX (left lead); southpaw mirrors every non-centre target.
const ORTHO = { 'LEAD LOW KICK': 'L', 'REAR LOW KICK': 'R', 'LEAD BODY KICK': 'L', 'REAR BODY KICK': 'R', 'LEAD HIGH KICK': 'L', 'REAR HIGH KICK': 'R',
  'SWITCH KICK': 'L', 'HOOK KICK': 'R', 'QUESTION MARK KICK': 'L', 'LEAD ELBOW': 'L', 'REAR ELBOW': 'R', 'SPINNING BACKFIST': 'L', 'SPINNING BACK ELBOW': 'L',
  'LEAD TEEP': 'C', 'REAR TEEP': 'C', 'LEAD KNEE': 'C', 'REAR KNEE': 'C', 'SUPERMAN PUNCH': 'C' };
const NAMES = Object.keys(ORTHO);
for (const who of ['male', 'female']) for (const stance of ['orthodox', 'southpaw']) for (const vp of [{ w: 360, h: 740 }, { w: 390, h: 844 }]) {
  const page = await open(`/?kicks=1&discipline=mma&trainer=${who}`, vp);
  await page.evaluate((s) => setStance(s), stance);
  await page.click('#touch'); await page.clock.runFor(3600);
  const fails = []; let hits = 0;
  const ys = {};
  for (const name of NAMES) {
    const g = await page.evaluate((n) => { active = null; reaction = null; newCall(performance.now(), n); return null; }, name);
    await page.clock.runFor(400); // let the holder strip rise and the pad settle
    const s = await page.evaluate(() => { const t = document.getElementById('target'), r = t.getBoundingClientRect(), g = geometry(), a = document.getElementById('arena').getBoundingClientRect();
      return { shown: !t.hidden, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, axis: a.x + g.x + g.w / 2, top: a.y + g.y, h: g.h, hand: document.getElementById('cueHand').textContent, cue: document.getElementById('cue').textContent, hitsBefore: out.hit }; });
    if (!s.shown) { fails.push(name + ': no target'); continue; }
    let want = ORTHO[name]; if (stance === 'southpaw' && want !== 'C') want = want === 'L' ? 'R' : 'L';
    const off = (s.x - s.axis) / s.h, got = Math.abs(off) < .06 ? 'C' : off < 0 ? 'L' : 'R';
    if (got !== want) fails.push(`${name}: side ${got}, want ${want} (off ${off.toFixed(2)})`);
    const leadLeg = stance === 'southpaw' ? 'RIGHT' : 'LEFT', rearLeg = leadLeg === 'LEFT' ? 'RIGHT' : 'LEFT';
    const limbSide = /^LEAD|SWITCH|HOOK KICK|QUESTION/.test(name) ? leadLeg : rearLeg;
    if (!s.hand.startsWith(limbSide)) fails.push(`${name}: hand line "${s.hand}" should start ${limbSide}`);
    ys[name] = (s.y - s.top) / s.h;
    // the far-side point (mirror across the axis) must not take the tap; the pad itself must.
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
  const heights = Math.min(...low) > .62 && Math.max(...body) < .55 && Math.min(...body) > .35 && Math.max(...high) < .25 && Math.min(...low) > Math.max(...body) && Math.min(...body) > Math.max(...high);
  if (!heights) fails.push('heights low ' + low.map((v) => v.toFixed(2)) + ' body ' + body.map((v) => v.toFixed(2)) + ' high ' + high.map((v) => v.toFixed(2)));
  say(!fails.length, `${who} ${stance} ${vp.w}x${vp.h}: ${hits}/${NAMES.length} pads on the right side, at the right height, tap scores, far side misses${fails.length ? ' :: ' + fails.join('; ') : ''}`);
  await page.context().close();
}

// 4. A full touch round in the app's frame: one result, a mode the app accepts, the same prototype XP rule.
for (const disc of ['kickboxing', 'muay-thai']) {
  const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  page.on('pageerror', (e) => errs.push('round ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(`${origin}/__host.html?src=${encodeURIComponent('/kickboxing/?kicks=1&discipline=' + disc)}`); await page.clock.runFor(1500);
  const fr = page.frames().find((x) => x !== page.mainFrame()); await fr.click('#touch');
  let taps = 0, seen = new Set();
  for (let i = 0; i < 280; i++) {
    const t = await fr.$('#target:not([hidden])');
    if (t && await t.isVisible()) { const n = await fr.evaluate(() => active?.name); if (n && !seen.has(n + i)) { try { await t.click({ timeout: 200 }); taps++; seen.add(n); } catch {} } }
    await page.clock.runFor(250);
  }
  const got = await page.evaluate(() => got.filter((m) => m.data?.type === 'padwork_result'));
  const m = got[0]?.data;
  const v = m && validateResult({ origin, source: 'f', data: m }, { expectedOrigin: origin, expectedSource: 'f', now: Date.parse(m.endedAt) + 1000 });
  say(got.length === 1 && m.mode === 'pad_work' && m.discipline === (disc === 'muay-thai' ? 'Muay Thai' : 'Kickboxing') && m.input === 'touch', `${disc} round: one result, mode pad_work, discipline ${m?.discipline}, touch`);
  say(!!v?.ok, `${disc} round: the app's validator accepts it ${v?.ok ? '' : JSON.stringify(v?.reasons)}`);
  const xp = await fr.evaluate(() => ({ hit: out.hit, best: out.best }));
  say(m && m.strikesLanded === xp.hit && m.prototypeXp === xp.hit * 5 + xp.best * 2 && m.strikesLanded > 5, `${disc} round: ${m?.strikesLanded}/${m?.strikesCalled} landed, prototype XP ${m?.prototypeXp} by the punch-pad rule (hits*5 + best streak*2)`);
  say(m && Object.keys(m).sort().join() === ['v', 'type', 'id', 'feature', 'mode', 'discipline', 'difficulty', 'input', 'roundsPlanned', 'roundsCompleted', 'activeSeconds', 'endedEarly', 'strikesCalled', 'strikesLanded', 'accuracy', 'cleanRounds', 'cameraVerified', 'prototypeXp', 'startedAt', 'endedAt'].sort().join(), `${disc} round: same result fields as every other round`);
  await page.context().close();
}

// 5. Screenshots for the owner (app look, ?kicks=1).
if (shots) {
  fs.mkdirSync(shots, { recursive: true });
  const SHOW = ['REAR LOW KICK', 'LEAD BODY KICK', 'REAR HIGH KICK', 'LEAD TEEP', 'REAR ELBOW', 'REAR KNEE'];
  for (const vp of [{ w: 360, h: 740 }, { w: 390, h: 844 }]) for (const who of ['male', 'female']) {
    const page = await open(`/kickboxing/?kicks=1&discipline=muay-thai&embed=app&trainer=${who}`, vp);
    await page.screenshot({ path: path.join(shots, `menu-${who}-${vp.w}x${vp.h}.png`) });
    await page.click('#touch'); await page.clock.runFor(3600);
    for (const n of SHOW) { await page.evaluate((x) => { active = null; reaction = null; newCall(performance.now(), x); }, n); await page.clock.runFor(450);
      await page.screenshot({ path: path.join(shots, `${who}-${vp.w}x${vp.h}-${n.toLowerCase().replace(/ /g, '-')}.png`) }); }
    await page.context().close();
  }
  console.log('screenshots in ' + shots);
}
say(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); srv.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS - Kick Pads: off by default; on, pools per discipline, side logic, heights, hit-testing and the result contract');
process.exit(bad ? 1 : 0);
