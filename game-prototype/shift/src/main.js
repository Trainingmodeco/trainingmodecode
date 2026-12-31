import { createMatch, step, commandFor, NO_INPUT } from './sim.js'; import { createCpu, createDummy } from './cpu.js'; import { createHands, createMotionInput, merge, throughEyes } from './input.js'; import { createView, silhouette } from './render2d.js';
import { STRIPS, STYLES, ORDER, BUTTONS, LABELS, SHORT } from './moves.js'; import { play, wake } from './sound.js'; import { prepare, why, createBodyInput } from './camera.js';
import { STATS, EFFECTS, SPECIALS, SAMPLES, OPENS, isOpen, lockedFor, readCard } from './card.js'; import { makeResult, newTally, count, awardFor, newDay } from './result.js'; import { createLink } from './link.js';
const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)], load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const screen = n => { document.body.dataset.screen = n; };
// Fighters. up: the drawings used up close (face for the super, own arms and legs for heroes, front views for opponents). lacks: strips not drawn for them, because their style never needs them.
const OUTFITS = ['tm-male', 'tm-ring', 'tm-boxing', 'tm-shirt'], HERO = ['face', 'pov'], FOE = ['face', 'front', 'atk'];
const FOES = { regular: { name: 'GYM REGULAR', styles: ['boxing', 'kickboxing'] }, fem: { name: 'RIVAL', styles: ['muaythai'], lacks: ['box', 'kick', 'mma'] }, reel: { name: 'REEL FIGHTER', styles: ['mma'], lacks: ['box', 'kick', 'muay'] } };
const TELL = { Rookie: 34, Fighter: 25, Champion: 17 }; // first person: ticks of warning before a strike
const loaded = {}, fighter = who => loaded[who] ||= Promise.all([...Object.entries(STRIPS).filter(([k]) => !FOES[who]?.lacks?.includes(k)).map(([k, n]) => [k, `${who}_${k}_${n}f`]), ...(FOES[who] ? FOE : HERO).map(k => [k, `${who}_${k}`])].map(async ([k, f]) => [k, await load(`assets/${f}.webp`)])).then(Object.fromEntries).catch(e => { delete loaded[who]; throw e; });
const memory = { get(k, ok, or) { try { const v = localStorage.getItem('shift-' + k); return ok(v) ? v : or; } catch { return or; } }, set(k, v) { try { localStorage.setItem('shift-' + k, v); } catch { /* private browsing: just not remembered */ } } };
const art = Promise.all([load('assets/gym_proving-ground.webp'), fighter('tm-male'), fighter('regular')]);
art.then(([gym, hero, regular]) => {
  const shown0 = { gym, fighters: [hero, regular] }, view = createView($('stage'), shown0), hands = createHands($('game')), motion = createMotionInput();
  const pickOf = (k, list) => memory.get(k, v => list.includes(v), list[0]), pick = { level: pickOf('level', Object.keys(TELL)), foe: pickOf('foe', Object.keys(FOES)), style: pickOf('style', ORDER), stance: pickOf('stance', ['orthodox', 'southpaw']), play: 'hands' };
  let dummy = 'still', practice = false, eyes = false, shadow = null, bouts = 0, s = null, cpu = null, paused = false, shown = false, last = 0, acc = 0, demo, body = null, hold = '', aim = NO_INPUT;
  // Your fighter. In the app the card comes from the app. On its own, the game can try the made-up athletes (SAMPLES), or none: an even fighter.
  let card = null, sample = memory.get('sample', v => Object.hasOwn(SAMPLES, v), ''), linked = false, tally = newTally(), today = newDay(), byCamera = false, sent = '';
  const link = createLink({ onCard(c) { card = c; linked = true; showCard(); }, onAward(a) { if (a.id !== sent) return; $('xp').textContent = a.xp ? `+${a.xp} XP added in the app.` : a.capped ? 'Saved. Today’s XP from Shift is used up.' : 'Saved. Too short to earn XP.'; } });
  linked = link.on;
  const say = m => { const t = LABELS[m].toLowerCase(); return t[0].toUpperCase() + t.slice(1); }, el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  function showCard() {
    if (!linked) card = sample ? readCard(SAMPLES[sample].card) : null; press('[data-sample]', b => b.dataset.sample === sample); $('samples').hidden = linked; $('about').hidden = !card; $('nobody').hidden = !!card;
    $('mine').textContent = card ? `${linked ? 'Your training' : SAMPLES[sample].name}: ${Object.entries(STATS).map(([k, n]) => `${n} ${card.stats[k]}`).join(' · ')}` : '';
    if (card) {
      $('stats').replaceChildren(...Object.entries(STATS).map(([k, n]) => { const row = el('div'), bar = el('i'); bar.style.setProperty('--n', card.stats[k] + '%'); row.append(el('b', n), el('span', String(card.stats[k])), bar, el('small', `${EFFECTS[k]}. ${card.from[k].length ? card.from[k].map(o => `${o.name} ${o.xp.toLocaleString('en')} XP`).join(', ') : 'No training here yet'}`)); return row; }));
      $('specials').replaceChildren(...Object.entries(SPECIALS).map(([m, r]) => { const open = isOpen(card, m), row = el('div', '', open ? 'open' : ''); row.append(el('b', say(m)), el('small', open ? 'Open' : r.lesson ? r.how : r.all ? `Every stat at ${OPENS}` : `${STATS[r.stat]} ${card.stats[r.stat]} of ${OPENS}: ${r.how}`)); return row; }));
      $('learned').textContent = card.learned.length ? `Learned in Practice, 10% harder: ${[...new Set(card.learned.filter(m => !m.startsWith('air')).map(m => LABELS[m].toLowerCase()))].join(', ')}.` : 'Strikes you learn in Practice hit 10% harder.';
    }
    moveList(pick.style);
  }
  const attract = () => { const any = () => ORDER[Math.floor(Math.random() * 4)]; s = createMatch({ seed: Date.now() % 1e9, styles: [any(), 'kickboxing'] }); demo = [createCpu(0, 'Fighter'), createCpu(1, 'Fighter')]; }; attract();
  self.SHIFT = { feed: e => motion.feed(e), lean: n => motion.lean(n), state: () => s, set: v => { s = v; } }; // where the camera engine plugs in; also used by the tests
  const names = () => ['YOU', practice ? 'SILHOUETTE' : FOES[pick.foe].name], press = (q, on) => all(q).forEach(b => b.setAttribute('aria-pressed', on(b)));
  const rival = () => practice && dummy === 'still' ? createDummy() : createCpu(1, pick.level);

  // The style: the button at the top, the captions on the four strike buttons, and the move list.
  let told = '';
  function captions() {
    const f = s.f[0], C = STYLES[f.style], up = aim.y > 0, forward = eyes ? up : aim.x === f.face, down = eyes ? !!aim.x : aim.y < 0, at = { style: f.style, state: !eyes && up ? 'jump' : 'idle', move: null, stats: f.stats }, say = k => k === 'tri' && at.state === 'idle' ? 'SUPER' : (n => SHORT[eyes && n === 'shoot' ? 'knee' : n] || LABELS[n])(commandFor(at, { press: k, forward, down }));
    const now = [C.name, ...Object.keys(BUTTONS).map(say)].join(); if (now === told) return; told = now;
    $('style').firstElementChild.textContent = C.name; $('style').setAttribute('aria-label', `Fighting style: ${C.name.toLowerCase()}. Tap for the next one.`); all('#style i').forEach((b, i) => { b.style.background = i === ORDER.indexOf(f.style) ? '#fdc52f' : ''; });
    for (const k of Object.keys(BUTTONS)) { const b = document.querySelector(`#hits [data-k=${k}]`), t = say(k); b.lastElementChild.textContent = t; b.setAttribute('aria-label', t); }
  }
  function moveList(style) {
    const C = STYLES[style], nice = n => { const t = LABELS[eyes && n === 'shoot' ? 'knee' : n].toLowerCase(); return t[0].toUpperCase() + t.slice(1); }, rows = [], add = (k, v, n) => rows.push([k, v, n]), shut = practice ? [] : lockedFor(card);
    const lead = eyes ? { stand: '', forward: '↑ ', down: 'Lean ', downForward: 'Lean ↑ ', back: '↓ ↓ ' } : { stand: '', forward: '→ ', down: '↓ ', downForward: '↘ ', back: '← ← ' };
    for (const [row, sign] of Object.entries(lead)) for (const [k, n] of Object.entries(C[row] || {})) if (n !== 'rush' && !(row !== 'stand' && C.stand[k] === n)) add(sign + BUTTONS[k], nice(n), n);
    for (const [n, r] of Object.entries(C.again || {})) add(`${n === 'lowKick' ? (eyes ? 'Lean ' : '↓ ') : ''}○ ○`, `${nice(n)}, ${nice(r.o).toLowerCase()}`, r.o);
    if (!eyes) { const airs = [...new Set(Object.values(C.air))].map(nice); add('↑ + hit', airs.map((a, i) => i ? a.toLowerCase() : a).join(', ')); if (C.weave) add('↓', 'Bob and weave under punches'); add('→ →', 'Dash'); add('← ←', 'Back step'); } else { add('← →', 'Lean away from punches'); add('↑ / ↓', 'Step in / step back'); }
    add('△', eyes ? 'Super: a flurry, then a burning strike' : 'Super, then strike'); add('L1 or R1', 'Guard'); add('Guard + hit', eyes ? 'Parry a punch, check a kick' : 'Parry, just as it lands'); if (style === 'mma' && !eyes) add('Takedown', 'Then press to punch. Taken down? Keep pressing');
    $('moves').replaceChildren(...rows.map(([k, v, n]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = shut.includes(n) ? `${v} (locked)` : v; b.className = shut.includes(n) ? 'shut' : card?.learned.includes(n) ? 'gold' : ''; d.append(a, b); return d; }));
  }
  const wearStyle = v => { pick.style = v; memory.set('style', v); press('[data-style]', b => b.dataset.style === v); moveList(v); if (cpu) s.f[0].style = v; };

  function release() { body?.stop(); body = null; hold = ''; $('cam').hidden = true; }
  async function begin(mode) { // fight, eyes or practice
    wake(); let foe; try { foe = await fighter(mode === 'practice' ? 'regular' : pick.foe); } catch { $('note').textContent = 'That opponent did not load. Try again.'; return; }
    release(); practice = mode === 'practice'; eyes = mode === 'eyes'; document.body.dataset.mode = mode; shown0.fighters[1] = practice ? shadow ||= silhouette({ ...hero, pov: regular.face, front: regular.front }) : foe;
    const camera = eyes && pick.play === 'camera', has = FOES[pick.foe].styles; tally = newTally(); byCamera = camera; s = createMatch({ seed: Date.now() % 1e9, cards: [card], practice, cinematic: true, fp: eyes, tell: Math.round(TELL[pick.level] * (camera ? 1.4 : 1)), styles: [pick.style, practice ? 'kickboxing' : has[bouts++ % has.length]] });
    view.stance = eyes ? pick.stance : 'orthodox'; cpu = rival(); paused = shown = false; hands.clear(); view.reset(); wearStyle(pick.style); screen('fight'); if (camera) startCamera();
  }
  async function startCamera() {
    const box = $('cam'); box.hidden = false; const mine = body = createBodyInput({ video: box.querySelector('video'), stance: pick.stance, feed: e => motion.feed(e), lean: n => motion.lean(n), onState(t, ended) { if (body !== mine) return; hold = ended ? '' : t; box.querySelector('p').textContent = t; if (ended) { release(); $('note').textContent = t; pick.play = 'hands'; press('[data-play]', b => b.dataset.play === 'hands'); cpu = null; attract(); screen('setup'); } } });
    try { await mine.start(); } catch { /* onState already said why */ if (body === mine && !hold) release(); }
  }
  let next = 'fight'; const again = () => begin(practice ? 'practice' : eyes ? 'eyes' : 'fight');
  const setup = mode => { next = mode; $('setup').classList.toggle('eyes', mode === 'eyes'); $('setup-name').textContent = mode === 'eyes' ? 'First person' : 'Fight'; $('note').textContent = ''; for (const w of Object.keys(FOES)) fighter(w).catch(() => {}); screen('setup'); };
  const pause = v => { const at = document.body.dataset.screen; if (at !== 'fight' && at !== 'paused') return; paused = v; hands.clear(); if (v) wearStyle(s.f[0].style); screen(v ? 'paused' : 'fight'); };
  function finish() {
    shown = true; const w = s.winner ?? -1, won = w === 0; $('verdict').textContent = won ? 'You win' : w === 1 ? 'You lose' : 'Draw'; $('how').textContent = `${s.last.how === 'KO' ? 'Knockout' : 'On the clock'}${s.last.perfect && won ? ', untouched' : ''}. ${Math.ceil(s.clock / 60)} seconds left.`;
    sent = self.crypto?.randomUUID?.() || `shift-${Date.now()}-${Math.random().toString(36).slice(2)}`; const r = makeResult(s, tally, { id: sent, mode: eyes ? 'eyes' : 'side', input: byCamera ? 'camera' : 'buttons', foe: pick.foe, level: pick.level, endedAt: new Date().toISOString() });
    if (linked) { $('xp').textContent = 'Saving to the app.'; link.result(r); } else { const a = awardFor(r, today); today = a.today; $('xp').textContent = a.xp ? `In the app this fight would earn +${a.xp} XP.` : a.capped ? 'In the app, today’s XP from Shift would be used up.' : 'In the app this fight would be too short to earn XP.'; }
    screen('result');
  }
  let asked = 0;
  async function wear(who) {
    const mine = ++asked; press('[data-outfit]', b => b.dataset.outfit === who); $('wearing').textContent = '';
    try { const set = await fighter(who); if (mine !== asked) return; shown0.fighters[0] = set; document.body.dataset.outfit = who; $('look').style.backgroundImage = `url(assets/${who}_jab_3f.webp)`; memory.set('outfit', who); }
    catch { if (mine !== asked) return; press('[data-outfit]', b => b.dataset.outfit === (document.body.dataset.outfit || 'tm-male')); $('wearing').textContent = 'That outfit did not load. Try again.'; }
  }
  const choose = k => all(`[data-${k}]`).forEach(b => { b.setAttribute('aria-pressed', b.dataset[k] === pick[k]); b.addEventListener('click', () => { pick[k] = b.dataset[k]; memory.set(k, pick[k]); press(`[data-${k}]`, o => o.dataset[k] === pick[k]); if (k === 'level' && cpu && practice) cpu = rival(); }); });
  ['level', 'foe', 'stance'].forEach(choose); all('button[data-style]').forEach(b => b.onclick = () => wearStyle(b.dataset.style)); wearStyle(pick.style);
  all('[data-play]').forEach(b => b.onclick = async () => { const want = b.dataset.play; pick.play = 'hands'; $('note').textContent = want === 'camera' ? 'Getting the camera ready.' : ''; if (want === 'camera') { const no = await prepare(); if (no) $('note').textContent = why(no); else { pick.play = 'camera'; $('note').textContent = 'Stand back so your whole body is in the picture. Your camera stays on this device: nothing is recorded or sent.'; } } press('[data-play]', o => o.dataset.play === pick.play); });
  all('[data-dummy]').forEach(b => b.onclick = () => { dummy = b.dataset.dummy; press('[data-dummy]', o => o.dataset.dummy === dummy); if (cpu && practice) cpu = rival(); });
  all('[data-outfit]').forEach(b => b.onclick = () => wear(b.dataset.outfit)); const worn = memory.get('outfit', v => OUTFITS.includes(v), 'tm-male'); if (worn !== 'tm-male') wear(worn);
  $('fight').onclick = () => setup('fight'); $('eyes').onclick = () => setup('eyes'); $('start').onclick = () => begin(next); $('again').onclick = $('again2').onclick = $('restart').onclick = again; $('drill').onclick = () => begin('practice'); $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false);
  $('practice-open').onclick = () => screen('practice'); $('outfit-open').onclick = () => screen('outfit'); $('you-open').onclick = () => screen('you'); all('[data-sample]').forEach(b => b.onclick = () => { sample = b.dataset.sample; memory.set('sample', sample); showCard(); }); all('[data-back]').forEach(b => b.onclick = () => screen('title'));
  const home = () => { release(); practice = eyes = false; shown0.fighters[1] = regular; cpu = null; attract(); paused = shown = false; view.reset(); screen('title'); }; $('camp').onclick = () => { release(); screen('beat'); }; $('quit').onclick = $('home').onclick = home;
  addEventListener('keydown', e => { const at = document.body.dataset.screen; if (e.code === 'KeyP' || e.code === 'Escape') pause(!paused); if (e.code === 'Enter' && at === 'title' && document.activeElement?.tagName !== 'BUTTON') setup('fight'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  function tick() {
    const live = document.body.dataset.screen === 'fight', hand = hands.read(eyes); aim = live ? hand : NO_INPUT; if (live && cpu) captions(); if (live && hold) return; // the fight waits until the camera sees you
    if (live && cpu && hand.press && hand.press !== 'style') byCamera = false; // thumbs helped, so it is a button fight
    const mine = cpu ? (live ? merge(eyes ? throughEyes(hand, s.f[0].face) : hand, motion.read(s.f[0].face)) : NO_INPUT) : demo[0](s), foe = (cpu || demo[1])(s);
    for (const e of step(s, [mine, foe])) { view.event(e, s); if (live) play(e); if (cpu) count(tally, e); if (e.type === 'style' && !e.i) wearStyle(e.style); }
    if (s.phase === 'match' || (s.phase === 'intro' && s.round > 1)) { if (cpu) { if (!shown) finish(); } else { attract(); view.reset(); } }
  }
  // A controller can work the menus: the pad moves between buttons, cross presses (the yellow one if none is picked), options pauses. Short wait so mashing does not skip the result.
  showCard(); link.ready();
  let seen = '', since = 0;
  function menus() { const at = document.body.dataset.screen, m = hands.menu(); since = at === seen ? since + 1 : 0; seen = at; if (!m) return; if (m.pause) pause(!paused); else if (at === 'fight') return;
    const list = all(`#${at} button`).filter(b => b.offsetParent && !b.disabled), here = list.indexOf(document.activeElement);
    if (m.move) list[(here + m.move + list.length) % list.length]?.focus(); else if (m.ok && since > 40) (list[here] || document.querySelector(`#${at} .go`))?.click(); }
  function frame(now) { requestAnimationFrame(frame); menus(); acc = Math.min(acc + now - (last || now), 100); last = now; while (acc >= 1000 / 60) { acc -= 1000 / 60; if (!paused && !(shown && document.body.dataset.screen !== 'fight')) tick(); } view.draw(s, cpu && names()); }
  requestAnimationFrame(frame); $('fight').disabled = $('eyes').disabled = false; $('fight').textContent = 'Fight';
}).catch(() => { $('fight').textContent = 'Art failed to load. Reload the page.'; });
