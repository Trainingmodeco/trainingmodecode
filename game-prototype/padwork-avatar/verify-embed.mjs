// Real Chromium: embed mode (tools/app_embed.py). Inside a same-origin frame the page drops what the app already shows,
// takes the app's look, and reports the next step the player picks. Opened on its own the prototype is unchanged.
// Usage: node verify-embed.mjs [dist-dir] [base]   env: PW_MODULES, CHROME
//   base: the sub-path of an app copy (tools/package_for_app.py --out <dist-dir>/pad-work ... then base=/pad-work)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2] || new URL('./dist', import.meta.url).pathname), BASE = process.argv[3] || '';
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json' };
const HOST = (src) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe id="f" src="${src}" style="width:100vw;height:100vh;border:0;display:block"></iframe><script>window.got=[];addEventListener("message",e=>got.push({origin:e.origin,data:e.data,fromFrame:e.source===document.getElementById("f").contentWindow}))</script>`;
let hold = 0;   // > 0: hold the page's own script back this long (a slow link: everything before it has painted)
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/__host.html') { r.writeHead(200, { 'content-type': 'text/html' }).end(HOST(u.searchParams.get('src'))); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  const body = fs.readFileSync(f); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  if (hold && f.endsWith('.html') && body.includes('<script>\n')) { const cut = body.indexOf('<script>\n'); r.write(body.subarray(0, cut)); setTimeout(() => r.end(body.subarray(cut)), hold); return; }
  r.end(body);
}).listen(0);
const origin = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const ctx = async (w = 360, h = 652) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  await c.addInitScript(() => { try { sessionStorage.setItem('tm-pad-intro-off', '1'); } catch {} });  // no trainer STARTER / FAIL here (verify-intro.mjs)
  return c; };
const S = (ms) => new Promise((res) => setTimeout(res, ms));
const route = (r) => `${BASE}${r}`;
async function framed(r = '/', { w, h, clock = false } = {}) {
  const page = await (await ctx(w, h)).newPage(); if (clock) await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(`${origin}/__host.html?src=${encodeURIComponent(route(r))}`);
  if (clock) await page.clock.runFor(1500); else await S(900);
  const fr = page.frames().find((x) => x !== page.mainFrame()); await fr.waitForSelector('#touch'); return { page, fr };
}
const shown = (fr, sel) => fr.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const c = getComputedStyle(e), b = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 2 && b.height > 2; }, sel);
// Every tap target in view must be at least 44 px high and wide (the lit pad, #target, sizes itself to the pad).
const small = (fr, scope) => fr.evaluate((s) => [...document.querySelectorAll(`${s} button, ${s} summary, ${s} select, ${s} a, ${s} label:has(input)`)]
  .filter((e) => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return e.id !== 'target' && c.display !== 'none' && c.visibility !== 'hidden' && b.width > 2 && b.height > 2; })
  .map((e) => { const b = e.getBoundingClientRect(); return { t: (e.id || e.textContent || '').trim().slice(0, 24), w: Math.round(b.width), h: Math.round(b.height) }; })
  .filter((x) => x.w < 44 || x.h < 44), scope);

// 1. Standalone: the prototype as it was (an app copy packaged with --embed is in embed mode on its own too).
const baked = fs.readFileSync(path.join(dist, BASE, 'index.html'), 'utf8').includes('<html lang="en" data-embed="app">');
if (baked) {
  const page = await (await ctx(390, 844)).newPage(); await page.goto(origin + route('/')); await page.waitForSelector('#touch');
  say(await page.evaluate(() => document.documentElement.getAttribute('data-embed') === 'app') && !(await shown(page.mainFrame(), 'header')), 'app copy (--embed): embed mode on its own too');
  await page.context().close();
} else {
  const page = await (await ctx(390, 844)).newPage(); await page.goto(origin + route('/')); await page.waitForSelector('#touch');
  const s = await page.evaluate(() => ({ embed: document.documentElement.getAttribute('data-embed'), ready: document.documentElement.hasAttribute('data-ready') }));
  say(!s.embed && s.ready, 'standalone: no embed mode, page ready');
  say(await shown(page.mainFrame(), 'header') && await shown(page.mainFrame(), '.stats') && await shown(page.mainFrame(), '#drillTitle') && !(await shown(page.mainFrame(), '#tmLoad')),
    'standalone: title row, stats and drill title shown as before; no loading cover');
  say(!(await page.evaluate(() => !!document.getElementById('tmSoundField') && document.getElementById('tmSoundField').contains(document.getElementById('sound')))), 'standalone: sound button stays in the header');
  await page.context().close();
}
// 2. First paint, before the page script has run (held back 2.5 s, as on a slow link).
hold = 2500;
{
  const page = await (await ctx()).newPage();
  page.goto(`${origin}/__host.html?src=${encodeURIComponent(route('/'))}`).catch(() => {}); await S(1200);
  const fr = page.frames().find((x) => x !== page.mainFrame());
  const early = fr && await fr.evaluate(() => ({ script: typeof state !== 'undefined', embed: document.documentElement.getAttribute('data-embed'),
    load: getComputedStyle(document.getElementById('tmLoad')).display, picker: getComputedStyle(document.querySelector('.tmField:has(#trainerSelect)')).display,
    stats: getComputedStyle(document.querySelector('.stats')).display, header: getComputedStyle(document.querySelector('header')).display,
    font: getComputedStyle(document.getElementById('tmLoad')).fontFamily })).catch((e) => ({ err: e.message }));
  say(early && !early.script && early.embed === 'app', 'slow link: embed mode is on before the page script runs ' + JSON.stringify(early && { script: early.script, embed: early.embed }));
  say(early && early.load === 'flex' && /Chakra Petch/.test(early.font), 'slow link: app-styled loading state shows from the first paint');
  say(early && early.picker === 'none' && early.stats === 'none' && early.header === 'none', 'slow link: no trainer picker, no stats, no title row at first paint');
  await S(2600); const after = fr && await fr.evaluate(() => ({ ready: document.documentElement.hasAttribute('data-ready'), load: getComputedStyle(document.getElementById('tmLoad')).display }));
  say(after && after.ready && after.load === 'none', 'slow link: the loading state goes when the page is ready');
  await page.context().close();
  const sp = await (await ctx()).newPage(); sp.goto(origin + route('/?trainer=female')).catch(() => {}); await S(1200);
  const pk = await sp.evaluate(() => ({ script: typeof state !== 'undefined', picker: getComputedStyle(document.querySelector('.tmField:has(#trainerSelect)')).display })).catch(() => null);
  say(pk && !pk.script && pk.picker === 'none', 'standalone ?trainer=female: picker hidden by CSS before the script runs');
  await sp.context().close();
}
hold = 0;
// 3. Embed setup: one header (the app's), app shapes, 44 px targets, tab-bar room.
for (const r of ['/', '/kickboxing/', '/?discipline=muay-thai']) {
  const { page, fr } = await framed(r);
  const s = await fr.evaluate(() => ({ phase: document.documentElement.getAttribute('data-phase'), pad: parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom),
    title: document.getElementById('drillTitle').getBoundingClientRect().width, cam: getComputedStyle(document.getElementById('camera')).clipPath,
    gold: getComputedStyle(document.getElementById('camera')).backgroundImage, tcam: getComputedStyle(document.getElementById('touch')).clipPath, tgold: getComputedStyle(document.getElementById('touch')).backgroundImage, camOn: !document.getElementById('camera').hidden }));
  say(s.phase === 'setup' && !(await shown(fr, 'header')) && !(await shown(fr, '.stats')) && s.title <= 1, `${r} embed: no title row, no drill heading, no HUD before play`);
  // One round per discipline (tools/discipline.py): no drill tabs and no discipline picker in the app's frame.
  say(!(await shown(fr, '[data-drill=pads]')) && !(await shown(fr, '[data-drill=kickcheck]')) && !(await shown(fr, '[data-drill=combo]')) && !(await shown(fr, '#tmDisc')), `${r} embed: no drill tabs, no discipline picker`);
  say(s.camOn ? /polygon/.test(s.cam) && /242, 190, 69/.test(s.gold) : /polygon/.test(s.tcam) && /242, 190, 69/.test(s.tgold), `${r} embed: gold clipped-corner primary button (${s.camOn ? 'camera round' : 'touch round: kick disciplines are touch only'})`);
  say(s.pad >= 88, `${r} embed: bottom padding ${s.pad}px >= 88`);
  await fr.click('#moreOptions summary'); const tiny = await small(fr, '#setup');
  say(!tiny.length, `${r} embed: every tap target in the menu is 44 px or more ` + JSON.stringify(tiny));
  const ctl = await fr.evaluate(() => ['#warmup', '#paceSlider'].map((s) => getComputedStyle(document.querySelector(s)).appearance));
  say(ctl.every((a) => a === 'none'), 'embed: no default checkbox or slider ' + ctl);
  await fr.focus('#touch'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  const ring = await fr.evaluate(() => { const c = getComputedStyle(document.activeElement); return document.activeElement.id + ' ' + c.outlineStyle + ' ' + c.outlineWidth; });
  say(/^touch solid [2-9]/.test(ring), 'embed: visible focus ring on a keyboard-focused button (' + ring + ')');
  await page.context().close();
}
{ // the CSS variable: ?bottom= and the parent can change it
  const { page, fr } = await framed('/?bottom=120');
  say(await fr.evaluate(() => parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom)) >= 120, 'embed: ?bottom=120 sets the bottom room');
  await page.evaluate(() => document.getElementById('f').contentDocument.documentElement.style.setProperty('--padwork-bottom', '24px'));
  say(await fr.evaluate(() => parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom)) < 60, 'embed: the parent can override --padwork-bottom');
  await page.context().close();
}
// 4. Consent: plain words, app modal.
{
  const { page, fr } = await framed('/');
  await fr.click('#camera'); await S(200);
  const t = await fr.evaluate(() => document.getElementById('privacy').textContent);
  say(!/prototype/i.test(t) && /Nothing is recorded or uploaded/.test(t), 'embed: consent says video stays on the phone, no "prototype" wording');
  const tiny = await small(fr, '#privacy'); say(!tiny.length, 'embed: consent buttons 44 px or more ' + JSON.stringify(tiny));
  const box = await fr.evaluate(() => { const b = document.getElementById('privacy').getBoundingClientRect(); return { bottom: b.bottom, room: innerHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--padwork-bottom')) }; });
  say(box.bottom <= box.room + 1, `embed: consent stays above the app's tab bar (${Math.round(box.bottom)} <= ${Math.round(box.room)})`);
  await fr.click('#cancel'); await page.context().close();
}
// 5. Round: one compact HUD; result card in the app's finish pattern; hand-offs.
async function playRound({ full, reply, w = 360, h = 652 }) {
  const { page, fr } = await framed('/', { w, h, clock: true });
  await fr.click('#touch'); await page.clock.runFor(5000);
  const hud = await fr.evaluate(() => ({ phase: document.documentElement.getAttribute('data-phase'), h: document.querySelector('.stats').getBoundingClientRect().height, sound: document.querySelector('.stats').contains(document.getElementById('sound')), stats: getComputedStyle(document.querySelector('.stats')).display, header: getComputedStyle(document.querySelector('header')).display }));
  for (let i = 0; i < 6; i++) { await fr.locator('#target:not([hidden])').click({ timeout: 300, force: true }).catch(() => {}); await page.clock.runFor(700); }
  if (full) { for (let i = 0; i < 200 && !(await page.evaluate(() => got.length)); i++) await page.clock.runFor(500); } else { await fr.click('#stop'); await page.clock.runFor(300); }
  const waiting = await fr.evaluate(() => document.getElementById('tmXp')?.textContent);
  if (reply) await page.evaluate(([x, o]) => { document.getElementById('f').contentWindow.postMessage({ v: 1, type: 'padwork_award', id: got[0].data.id, xp: x, reason: '' }, o); }, [reply, origin]);
  else await page.clock.runFor(3000);
  await page.clock.runFor(200);
  return { page, fr, hud, waiting };
}
{
  const { page, fr, hud, waiting } = await playRound({ full: true, reply: 21 });
  say(hud.phase === 'round' && hud.h <= 60 && hud.sound && hud.stats === 'flex' && hud.header === 'none', `round: one compact HUD (${Math.round(hud.h)} px) with the sound button, no title row`);
  const c = await fr.evaluate(() => {
    const r = (id) => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), text: e.textContent }; };
    return { phase: document.documentElement.getAttribute('data-phase'), title: document.getElementById('resultTitle').textContent, ring: !!document.querySelector('#result .tmRing'),
      xp: document.getElementById('tmXp').textContent, xpFont: getComputedStyle(document.getElementById('tmXp')).fontFamily, note: document.getElementById('awardNote').textContent,
      combo: r('tmCombo'), again: r('again'), back: r('tmBack'), vw: document.querySelector('#result>div').getBoundingClientRect().width,
      time: [...document.querySelectorAll('#metrics span')].some((s) => /TIME/.test(s.firstChild.textContent)), pad: parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom),
      scroll: document.scrollingElement.scrollHeight, inner: innerHeight };
  });
  say(c.phase === 'result' && c.ring && c.title === 'ROUND DONE' && !(await shown(fr, '.stats')), 'result: ring, ROUND DONE, no HUD (no leftover TIME)');
  say(waiting === '\u2026 XP' && c.xp === '+21 XP' && /Orbitron/.test(c.xpFont), `result: gold XP line waits ("${waiting}") then shows the app's award ("${c.xp}")`);
  say(!/Camera estimates/.test(c.note) && /\+21 XP added/.test(c.note), 'result: touch round has no camera line ("' + c.note + '")');
  say(!c.time, 'result: the stat table has no TIME row');
  const order = c.combo.y < c.again.y && c.again.y < c.back.y, full = [c.combo, c.again, c.back].every((x) => x.w >= c.vw - 2 && x.h >= 44);
  say(order && full && /COMBO COACH/.test(c.combo.text) && /AGAIN/.test(c.again.text) && /BACK/.test(c.back.text), 'result: COMBO COACH, then GO AGAIN, then BACK, stacked full width, 44 px or more');
  say(c.back.y + c.back.h + c.pad <= c.inner + 1 || c.scroll >= c.back.y + c.back.h + 88, `result at 360x652 frame: the last button can be reached above the tab bar (bottom ${c.back.y + c.back.h}, frame ${c.inner})`);
  const tiny = await small(fr, '#result'); say(!tiny.length, 'result: tap targets 44 px or more ' + JSON.stringify(tiny));
  await fr.click('#tmCombo'); await page.clock.runFor(100); await fr.click('#tmBack'); await page.clock.runFor(1000);
  const next = await page.evaluate(() => got.filter((g) => g.data && g.data.type === 'padwork_next'));
  say(next.length === 2 && next.every((g) => g.fromFrame && g.origin === origin && g.data.v === 1 && Object.keys(g.data).length === 3) && next[0].data.to === 'combo' && next[1].data.to === 'back',
    'hand-offs: {v:1,type:"padwork_next",to} posted to the parent, same origin: ' + next.map((g) => g.data.to).join(','));
  say(/back arrow/i.test(await fr.evaluate(() => document.getElementById('tmHint').textContent)), 'hand-offs: when nothing answers, the page says how to leave (harmless)');
  await fr.click('#again'); await page.clock.runFor(200);
  say(await fr.evaluate(() => document.documentElement.getAttribute('data-phase')) === 'setup', 'GO AGAIN returns to the round menu');
  await page.context().close();
}
{
  const { page, fr } = await playRound({ full: false, reply: 0 });
  const c = await fr.evaluate(() => ({ title: document.getElementById('resultTitle').textContent, xp: document.getElementById('tmXp').textContent }));
  say(c.title === 'ROUND ENDED' && c.xp === '\u2013 XP', `early stop, no answer from the app: ROUND ENDED and a dash (${c.xp})`);
  await page.context().close();
}
{ // ?embed=app opened on its own: no parent to hand off to, so only GO AGAIN, as the gold button
  const page = await (await ctx()).newPage(); await page.clock.install({ time: new Date(2026, 11, 20, 12) });
  await page.goto(origin + route('/?embed=app')); await page.clock.runFor(1500); await page.click('#touch'); await page.clock.runFor(8000); await page.click('#stop'); await page.clock.runFor(300);
  const c = await page.evaluate(() => ({ embed: document.documentElement.getAttribute('data-embed'), combo: document.getElementById('tmCombo').hidden, back: document.getElementById('tmBack').hidden, xp: document.getElementById('tmXp').hidden, gold: getComputedStyle(document.getElementById('again')).clipPath }));
  say(c.embed === 'app' && c.combo && c.back && c.xp && /polygon/.test(c.gold), '?embed=app with no parent: no hand-off buttons, no XP line, GO AGAIN is the primary');
  await page.context().close();
}
console.log(bad ? 'FAIL' : 'PASS - embed mode'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
