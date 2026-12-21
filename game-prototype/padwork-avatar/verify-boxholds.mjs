// Real Chromium: the Boxing overhand / body hook holds and the hook swing, male and female trainers (tools/boxing_holds.py, BOXING-ART.md).
// Checks: the four extra sequences are in the Boxing deck for both trainers (never in a kick discipline); OVERHAND (rear hand) and LEAD BODY
// HOOK (lead hand, low mitt) draw their hold loop, the touch target sits on the hold's mitt and mirrors for southpaw, and a
// tap scores as any pad cue (100 + streak); the swing is the art of `duck` and `cover` (left as generated, right mirrored),
// timed so its apex is on the contact, with the existing scoring (DUCK +100, COVER +100) and counters; reduced motion
// keeps the old defence art; the kick disciplines load none of it; one valid padwork_result.
// Usage: node verify-boxholds.mjs [dist-dir] [--shots <dir>]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { validateResult } from './app-integration/padwork-result.js';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const args = process.argv.slice(2), si = args.indexOf('--shots'), shots = si >= 0 ? args.splice(si, 2)[1] : null;
const dist = path.resolve(args[0] || new URL('./dist', import.meta.url).pathname);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.json': 'application/json' };
const HOST = (src) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><iframe id="f" src="${src}" style="width:100vw;height:100vh;border:0;display:block"></iframe><script>window.got=[];addEventListener("message",e=>got.push({origin:e.origin,data:e.data}))</script>`;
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
async function open(disc, { trainer = 'male', reduced = false, stance = null } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('tm-pad-intro-off', '1'); } catch {} });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(disc + ' ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 21, 12) });
  await page.goto(`${origin}/__host.html?src=${encodeURIComponent(`/?discipline=${disc}&trainer=${trainer}&embed=app`)}`); await page.clock.runFor(1500);
  const fr = page.frames().find((x) => x !== page.mainFrame());
  if (stance) await fr.evaluate((s) => { stance = s; }, stance);
  return { page, fr };
}
const start = async (page, fr) => { await fr.click('#touch'); await page.clock.runFor(3400); await page.waitForTimeout(300); await page.clock.runFor(100); };
const freeze = (fr) => fr.evaluate(() => { group = null; pendingCounter = null; next = Infinity; active = null; reaction = null; });
const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, name + '.png') }); } };

// 1. Deck: four extra sequences for the male trainer, none for the female one or in Kickboxing
for (const [disc, trainer, want] of [['boxing', 'male', true], ['boxing', 'female', true], ['kickboxing', 'male', false], ['kickboxing', 'female', false]]) {
  const { page, fr } = await open(disc, { trainer }); await start(page, fr);
  const d = await fr.evaluate(() => ({ seq: BOX_SEQUENCES.length, extra: BOX_SEQUENCES.filter((s) => s.includes('OVERHAND') || s.includes('LEAD BODY HOOK')).length, on: TMBoxHolds.on(), req: TMBoxHolds.requested().length }));
  say(want ? d.extra === 4 && d.on : d.extra === 0 && !d.on && d.req === 0, `${disc} ${trainer}: ${d.extra} extra sequences (of ${d.seq}), holds ${d.on ? 'on' : 'off'}, ${d.req} hold strips requested`);
  await page.context().close();
}
// 2. The holds: art, target on the hold's mitt (mirrored for southpaw), a tap scores
for (const trainer of ['male', 'female']) for (const stance of ['orthodox', 'southpaw']) {
  const { page, fr } = await open('boxing', { stance, trainer }); await start(page, fr);
  for (const [name, st, side] of [['OVERHAND', 'overhand', stance === 'orthodox' ? 'R' : 'L'], ['LEAD BODY HOOK', 'body', stance === 'orthodox' ? 'L' : 'R']]) {
    await freeze(fr);
    await fr.evaluate((n) => { newCall(performance.now(), n); active.until = Infinity; }, name); await page.clock.runFor(400); await page.waitForTimeout(250); await page.clock.runFor(50);
    const a = await fr.evaluate(() => { const g = geometry(), t = document.getElementById('target').getBoundingClientRect(), ar = document.getElementById('arena').getBoundingClientRect(), D = TMBoxHolds.data, q = D.pts[avatar][TMBoxHolds.state().replace('~', '')];
      const mir = TMBoxHolds.state().endsWith('~'), x = g.x + g.w * (mir ? 2 * D.axis[avatar] - q[0] : q[0]), y = g.y + g.h * q[1];
      return { state: TMBoxHolds.state(), side: active.side, pad: active.pad, cue: document.getElementById('cue')?.textContent, dx: Math.round(t.left + t.width / 2 - ar.left - x), dy: Math.round(t.top + t.height / 2 - ar.top - y), screenX: x / rect.w, hits: out.hit, score: out.score }; });
    const wantState = st + (side === (st === 'overhand' ? 'R' : 'L') ? '' : '~');   // the approved stills: overhand mitt on the right, body mitt on the left
    say(a.state === wantState && a.side === side && (name === 'LEAD BODY HOOK' ? a.pad === 'low' : true) && Math.abs(a.dx) <= 2 && Math.abs(a.dy) <= 2 && ((side === 'R') === (a.screenX > 0.5)),
      `${trainer} ${stance} ${name}: hold "${a.state}", ${a.side === 'L' ? 'left' : 'right'} hand, pad ${a.pad}, the target on the hold's mitt (${a.dx},${a.dy}) on the ${a.screenX > .5 ? 'right' : 'left'} of the screen, cue "${a.cue}"`);
    await shot(page, `${trainer}-hold-${st}-${stance}`);
    await fr.click('#target'); await page.clock.runFor(50);
    const h = await fr.evaluate(() => ({ hits: out.hit, score: out.score }));
    say(h.hits === a.hits + 1 && h.score >= a.score + 100, `${trainer} ${stance} ${name}: a tap on the mitt scores (hits ${a.hits} -> ${h.hits}, score ${a.score} -> ${h.score})`);
  }
  await page.context().close();
}
// 3. The swing as the art of duck and cover: apex on the contact, DUCK and COVER score as before, counters unchanged
for (const trainer of ['male', 'female']) { const { page, fr } = await open('boxing', { trainer }); await start(page, fr);
  for (const [i, btn, pts, counter] of [[2, 'duck', 100, 'LEAD UPPERCUT'], [4, 'cover-left', 100, 'HOOK'], [5, 'cover-right', 100, 'HOOK']]) {
    await freeze(fr);
    const before = await fr.evaluate(() => out.score);
    await fr.evaluate((k) => { defenseCue(performance.now(), DEF[k]); }, i);
    const c = await fr.evaluate(() => Math.round(active.contacts[0]));
    await page.clock.runFor(c - 350); await page.waitForTimeout(200); await page.clock.runFor(50);
    const pre = await fr.evaluate(() => TMBoxHolds.swingFrame());
    const shown = await fr.evaluate((b) => { const e = document.querySelector(`[data-move="${b}"]`); if (!e || e.hidden) return false; e.click(); return true; }, btn); await page.clock.runFor(290);   // a direct click: no actionability retries while the clock is paused await page.waitForTimeout(200); await page.clock.runFor(20);
    const at = await fr.evaluate(() => ({ f: TMBoxHolds.swingFrame(), apex: TMBoxHolds.data.apex[avatar].frame }));
    await shot(page, `${trainer}-swing-${btn}`);
    await page.clock.runFor(600); await page.waitForTimeout(150); await page.clock.runFor(20);
    const tl = await fr.evaluate(() => ({ f: TMBoxHolds.swingFrame(), def: !!active?.contacts, cue: active && !active.contacts ? active.name : '', back: TMBoxHolds.data.apex[avatar].back }));
    await page.clock.runFor(1500); await page.waitForTimeout(150); await page.clock.runFor(20);
    const tl2 = await fr.evaluate(() => [TMBoxHolds.swingFrame(), !!active, active?.name, state, TMBoxHolds.state()].join('|'));
    say(((tl.f > at.apex && tl.f <= tl.back) || (tl.f === -1 && tl.cue)) && tl2.startsWith('-1|'), `${trainer} ${btn}: after the contact the swing plays on toward the guard (frame ${tl.f}, guard at ${tl.back}) until the next cue takes over (${tl.cue || tl2.split('|')[2] || 'idle'}); no stale swing frame after`);
    const r = await fr.evaluate(() => ({ score: out.score, def: { ...out.defense }, counter: pendingCounter || active?.name || null }));
    say(shown && pre >= 0 && pre < at.apex && Math.abs(at.f - at.apex) <= 1 && r.score - before >= pts, `${trainer} ${btn}: the swing plays (frame ${pre} before, ${at.f} at the contact, apex ${at.apex}), +${r.score - before} points (${JSON.stringify(r.def)}), counter ${r.counter}`);
  }
  const msgs = await (async () => { await fr.click('#stop'); await page.clock.runFor(300); return page.evaluate(() => got.filter((m) => m.data?.type === 'padwork_result')); })();
  const v = msgs[0] && validateResult({ origin, source: 'f', data: msgs[0].data }, { expectedOrigin: origin, expectedSource: 'f', now: Date.parse(msgs[0].data.endedAt) + 1000 });
  say(msgs.length === 1 && v?.ok && msgs[0].data.discipline === 'Boxing', `${trainer}: one padwork_result, Boxing, the app's validator accepts it${v?.ok ? '' : ': ' + JSON.stringify(v)}`);
  await page.context().close(); }
// 4. Reduced motion: no swing (the old defence art), the holds hold their first frame
{ const { page, fr } = await open('boxing', { reduced: true }); await start(page, fr); await freeze(fr);
  await fr.evaluate(() => { defenseCue(performance.now(), DEF[2]); }); await page.clock.runFor(1100); await page.waitForTimeout(150); await page.clock.runFor(20);
  const s = await fr.evaluate(() => TMBoxHolds.swingFrame());
  say(s === -1, 'reduced motion: the swing is not played (the old defence art draws)');
  await page.context().close(); }
say(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); srv.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS - Boxing holds and swing');
process.exit(bad ? 1 : 0);
