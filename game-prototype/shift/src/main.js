import { createMatch, step, NO_INPUT } from './sim.js'; import { createCpu } from './cpu.js'; import { createHands, createMotionInput, merge } from './input.js'; import { createView } from './render2d.js'; import { STRIPS } from './moves.js'; import { play, wake } from './sound.js';
const $ = id => document.getElementById(id), load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const screen = n => { document.body.dataset.screen = n; }, NAMES = ['YOU', 'GYM REGULAR'];
const fighter = async who => Object.fromEntries(await Promise.all(Object.entries(STRIPS).map(async ([k, n]) => [k, await load(`assets/${who}_${k}_${n}f.webp`)])));
const art = Promise.all([load('assets/gym_proving-ground.webp'), fighter('tm-male'), fighter('regular')]);
art.then(([gym, hero, regular]) => {
  const view = createView($('stage'), { gym, fighters: [hero, regular] }), hands = createHands($('game')), motion = createMotionInput();
  let level = 'Rookie', s = createMatch(), cpu = null, paused = false, shown = false, last = 0, acc = 0, demo = [createCpu(0, 'Fighter'), createCpu(1, 'Fighter')];
  self.SHIFT = { feed: e => motion.feed(e), state: () => s, set: v => { s = v; } }; // where the camera engine plugs in; also used by the tests
  const start = () => { wake(); s = createMatch({ seed: Date.now() % 1e9 }); cpu = createCpu(1, level); paused = shown = false; hands.clear(); view.reset(); screen('fight'); };
  const pause = v => { if (document.body.dataset.screen !== 'fight' && document.body.dataset.screen !== 'paused') return; paused = v; hands.clear(); screen(v ? 'paused' : 'fight'); };
  function finish() {
    shown = true; const w = s.winner ?? -1, won = w === 0; $('verdict').textContent = won ? 'You win' : w === 1 ? 'You lose' : 'Draw'; $('how').textContent = `${s.last.how === 'KO' ? 'Knockout' : 'On the clock'}${s.last.perfect && won ? ', untouched' : ''}. ${Math.ceil(s.clock / 60)} seconds left.`; screen('result');
  }
  document.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { level = b.dataset.level; document.querySelectorAll('[data-level]').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  $('fight').onclick = $('again').onclick = $('restart').onclick = $('again2').onclick = start; $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false);
  $('camp').onclick = () => screen('beat'); const home = () => { s = createMatch({ seed: Date.now() % 1e9 }); cpu = null; view.reset(); screen('title'); }; $('quit').onclick = $('home').onclick = home;
  addEventListener('keydown', e => { const at = document.body.dataset.screen; if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused); if (e.code === 'Enter' && at === 'title' && document.activeElement?.tagName !== 'BUTTON') start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  function tick() {
    const on = document.body.dataset.screen, live = on === 'fight', hand = hands.read();
    const mine = cpu ? (live ? merge(hand, motion.read(s.f[0].face)) : NO_INPUT) : demo[0](s), foe = (cpu || demo[1])(s);
    for (const e of step(s, [mine, foe])) { view.event(e, s); if (live) play(e); }
    if (s.phase === 'match' || (s.phase === 'intro' && s.round > 1)) { if (cpu) { if (!shown) finish(); } else { s = createMatch({ seed: s.tick + 1 }); view.reset(); } }
  }
  // A controller can work the menus: cross presses the yellow button, options pauses. Short wait so mashing does not skip the result.
  let seen = '', since = 0;
  function menus() { const at = document.body.dataset.screen, m = hands.menu(); since = at === seen ? since + 1 : 0; seen = at; if (!m) return; if (m.pause) pause(!paused); else if (m.ok && at !== 'fight' && since > 40) document.querySelector(`#${at} .go`)?.click(); }
  function frame(now) { requestAnimationFrame(frame); menus(); acc = Math.min(acc + now - (last || now), 100); last = now; while (acc >= 1000 / 60) { acc -= 1000 / 60; if (!paused && !(shown && document.body.dataset.screen !== 'fight')) tick(); } view.draw(s, cpu && NAMES); }
  requestAnimationFrame(frame); $('fight').disabled = false; $('fight').textContent = 'Fight';
}).catch(() => { $('fight').textContent = 'Art failed to load. Reload the page.'; });
