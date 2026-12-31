import { createMatch, step, NO_INPUT } from './sim.js'; import { createCpu, createDummy } from './cpu.js'; import { createHands, createMotionInput, merge } from './input.js'; import { createView, silhouette } from './render2d.js'; import { STRIPS } from './moves.js'; import { play, wake } from './sound.js';
const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)], load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const screen = n => { document.body.dataset.screen = n; };
// for the super: the face that slides in, his own arms and legs (heroes), and the front view (opponents)
const extras = async who => Object.fromEntries(await Promise.all(['face', who === 'regular' ? 'front' : 'pov'].map(async k => [k, await load(`assets/${who}_${k}.webp`)])));
const loaded = {}, fighter = who => loaded[who] ||= Promise.all(Object.entries(STRIPS).map(async ([k, n]) => [k, await load(`assets/${who}_${k}_${n}f.webp`)])).then(Object.fromEntries).then(async set => ({ ...set, ...await extras(who) })).catch(e => { delete loaded[who]; throw e; });
const OUTFITS = ['tm-male', 'tm-ring', 'tm-boxing', 'tm-shirt']; // same strips, different clothes
const kept = { get: () => { try { return localStorage.getItem('shift-outfit'); } catch { return null; } }, set: v => { try { localStorage.setItem('shift-outfit', v); } catch { /* private browsing: just not remembered */ } } };
const art = Promise.all([load('assets/gym_proving-ground.webp'), fighter('tm-male'), fighter('regular')]);
art.then(([gym, hero, regular]) => {
  const shown0 = { gym, fighters: [hero, regular] }, view = createView($('stage'), shown0), hands = createHands($('game')), motion = createMotionInput();
  let level = 'Rookie', dummy = 'still', practice = false, shadow = null, s = createMatch(), cpu = null, paused = false, shown = false, last = 0, acc = 0, demo = [createCpu(0, 'Fighter'), createCpu(1, 'Fighter')];
  self.SHIFT = { feed: e => motion.feed(e), state: () => s, set: v => { s = v; } }; // where the camera engine plugs in; also used by the tests
  const names = () => ['YOU', practice ? 'SILHOUETTE' : 'GYM REGULAR'], press = (q, on) => all(q).forEach(b => b.setAttribute('aria-pressed', on(b)));
  const rival = () => practice && dummy === 'still' ? createDummy() : createCpu(1, level);
  function begin(mode) {
    practice = mode; document.body.dataset.mode = mode ? 'practice' : 'fight'; wake(); shown0.fighters[1] = mode ? shadow ||= silhouette({ ...hero, pov: regular.face, front: regular.front }) : regular;
    s = createMatch({ seed: Date.now() % 1e9, practice, cinematic: true }); cpu = rival(); paused = shown = false; hands.clear(); view.reset(); screen('fight');
  }
  const start = () => begin(false), again = () => begin(practice);
  const pause = v => { if (document.body.dataset.screen !== 'fight' && document.body.dataset.screen !== 'paused') return; paused = v; hands.clear(); screen(v ? 'paused' : 'fight'); };
  function finish() {
    shown = true; const w = s.winner ?? -1, won = w === 0; $('verdict').textContent = won ? 'You win' : w === 1 ? 'You lose' : 'Draw'; $('how').textContent = `${s.last.how === 'KO' ? 'Knockout' : 'On the clock'}${s.last.perfect && won ? ', untouched' : ''}. ${Math.ceil(s.clock / 60)} seconds left.`; screen('result');
  }
  let asked = 0;
  async function wear(who) {
    const mine = ++asked; press('[data-outfit]', b => b.dataset.outfit === who); $('wearing').textContent = '';
    try { const set = await fighter(who); if (mine !== asked) return; shown0.fighters[0] = set; document.body.dataset.outfit = who; $('look').style.backgroundImage = `url(assets/${who}_jab_3f.webp)`; kept.set(who); }
    catch { if (mine !== asked) return; press('[data-outfit]', b => b.dataset.outfit === (document.body.dataset.outfit || 'tm-male')); $('wearing').textContent = 'That outfit did not load. Try again.'; }
  }
  all('[data-level]').forEach(b => b.onclick = () => { level = b.dataset.level; press('[data-level]', o => o.dataset.level === level); });
  all('[data-dummy]').forEach(b => b.onclick = () => { dummy = b.dataset.dummy; press('[data-dummy]', o => o.dataset.dummy === dummy); if (cpu && practice) cpu = rival(); });
  all('[data-outfit]').forEach(b => b.onclick = () => wear(b.dataset.outfit)); if (OUTFITS.includes(kept.get()) && kept.get() !== 'tm-male') wear(kept.get());
  $('fight').onclick = $('again').onclick = $('again2').onclick = start; $('restart').onclick = again; $('drill').onclick = () => begin(true); $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false);
  $('practice-open').onclick = () => screen('practice'); $('outfit-open').onclick = () => screen('outfit'); all('[data-back]').forEach(b => b.onclick = () => screen('title'));
  $('camp').onclick = () => screen('beat'); const home = () => { practice = false; shown0.fighters[1] = regular; s = createMatch({ seed: Date.now() % 1e9 }); cpu = null; paused = shown = false; view.reset(); screen('title'); }; $('quit').onclick = $('home').onclick = home;
  addEventListener('keydown', e => { const at = document.body.dataset.screen; if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused); if (e.code === 'Enter' && at === 'title' && document.activeElement?.tagName !== 'BUTTON') start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  function tick() {
    const on = document.body.dataset.screen, live = on === 'fight', hand = hands.read();
    const mine = cpu ? (live ? merge(hand, motion.read(s.f[0].face)) : NO_INPUT) : demo[0](s), foe = (cpu || demo[1])(s);
    for (const e of step(s, [mine, foe])) { view.event(e, s); if (live) play(e); }
    if (s.phase === 'match' || (s.phase === 'intro' && s.round > 1)) { if (cpu) { if (!shown) finish(); } else { s = createMatch({ seed: s.tick + 1 }); view.reset(); } }
  }
  // A controller can work the menus: the pad moves between buttons, cross presses (the yellow one if none is picked), options pauses. Short wait so mashing does not skip the result.
  let seen = '', since = 0;
  function menus() { const at = document.body.dataset.screen, m = hands.menu(); since = at === seen ? since + 1 : 0; seen = at; if (!m) return; if (m.pause) pause(!paused); else if (at === 'fight') return;
    const list = all(`#${at} button`).filter(b => b.offsetParent && !b.disabled), here = list.indexOf(document.activeElement);
    if (m.move) list[(here + m.move + list.length) % list.length]?.focus(); else if (m.ok && since > 40) (list[here] || document.querySelector(`#${at} .go`))?.click(); }
  function frame(now) { requestAnimationFrame(frame); menus(); acc = Math.min(acc + now - (last || now), 100); last = now; while (acc >= 1000 / 60) { acc -= 1000 / 60; if (!paused && !(shown && document.body.dataset.screen !== 'fight')) tick(); } view.draw(s, cpu && names()); }
  requestAnimationFrame(frame); $('fight').disabled = false; $('fight').textContent = 'Fight';
}).catch(() => { $('fight').textContent = 'Art failed to load. Reload the page.'; });
