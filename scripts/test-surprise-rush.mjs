// SURPRISE RUSH (switch simplify.surpriseRush, data/surpriseRush.js): the one
// burst call of a coach-on Fight Rounds session. Checks the pure logic (the
// round window, once per session, coach-on only, the discipline's own pool,
// clear of Rush Mode surges, the same plan for the same seed), the switches
// (the feature switch, the Settings switch, the owner's demo hook) and that
// both round runners ask it. Run with `npm run test:surprise-rush`.
import fs from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const root = new URL('../', import.meta.url);
const src = (p) => fs.readFileSync(new URL(`components/training-mode/${p}`, root), 'utf8');

const S = await import('../components/training-mode/data/surpriseRush.js');
const L = await import('../components/training-mode/data/surpriseRushLines.js');
const { isRushAt } = await import('../components/training-mode/shared/rushSchedule.js');
const { BURST, burstWindow, planSurpriseRush, burstDecision, burstPool, coachOnSession, burstHold, inBurstHold } = S;

const FF = { mode: 'Technical', voiceOn: true };            // Fight Focus
const CC = { mode: 'Mixed', voiceOn: true };                // Combo Coach
const JT = { mode: 'Just Train', voiceOn: true };           // Just Train (coach off)
const plan = (o = {}) => planSurpriseRush({ seed: 7, discipline: 'Boxing', roundSecs: [180, 180, 180], cfg: FF, ...o });

console.log('the round window');
for (const R of [30, 45, 60, 90, 120, 180, 240, 300]) {
  const w = burstWindow(R);
  const cutoff = Math.min(R * 0.75, R - 20);
  if (!w) { check(`${R}s round: none (too short)`, cutoff - (BURST.lineSec + BURST.flurrySec) < 10); continue; }
  check(`${R}s round: starts ${w.from}-${w.to}, never in the first 10 s`, w.from >= 10);
  check(`${R}s round: call and flurry end before the last 25% and the last 20 s`, w.to + BURST.lineSec + BURST.flurrySec <= cutoff);
}
check('a 30 s round is too short', burstWindow(30) === null);
check('a 20 s Tabata round is too short', burstWindow(20) === null);
check('no plan when every round is too short', plan({ roundSecs: [30, 30, 30] }) === null);
check('a 0 / missing length has no window', burstWindow(0) === null && burstWindow(undefined) === null);

console.log('never in the last seconds (10 000 seeds, mixed lengths)');
let bad = 0, made = 0;
for (let seed = 1; seed <= 10000; seed++) {
  const roundSecs = [60, 90, 120, 180, 240, 300].slice(0, 1 + (seed % 6));
  const p = planSurpriseRush({ seed, discipline: 'MMA', roundSecs, cfg: CC });
  if (!p) continue;
  made++;
  const R = roundSecs[p.roundIdx];
  const cutoff = Math.min(R * 0.75, R - 20);
  if (p.atSec < 10 || p.latestSec + BURST.lineSec + BURST.flurrySec > cutoff || p.atSec > p.latestSec) bad++;
}
check('every plan sits in its window', bad === 0 && made === 10000, `${bad} bad of ${made}`);

console.log('once per session');
const p = plan();
const at = { roundIdx: p.roundIdx, elapsedSec: p.atSec, inRound: true };
check('fires at its second', burstDecision(p, at) === 'fire');
check('never once fired', burstDecision(p, { ...at, fired: true }) === 'no');
let fires = 0, fired = false;
// The session replayed: every round, every second, twice (a rewind or a round restart).
for (let pass2 = 0; pass2 < 2; pass2++) for (let r = 0; r < 3; r++) for (let e = 0; e <= 180; e++) {
  if (burstDecision(p, { roundIdx: r, elapsedSec: e, inRound: true, fired }) === 'fire') { fires++; fired = true; }
}
check('a whole session, replayed, fires exactly once', fires === 1, String(fires));
check('not before its second', burstDecision(p, { ...at, elapsedSec: p.atSec - 1 }) === 'no');
check('not after its window', burstDecision(p, { ...at, elapsedSec: p.latestSec + 1 }) === 'no');
check('not in another round', burstDecision(p, { ...at, roundIdx: p.roundIdx + 1 }) === 'no');
check('not in a rest, a count-in or a pause', burstDecision(p, { ...at, inRound: false }) === 'no');
check('waits while another line is said (never talks over)', burstDecision(p, { ...at, busy: true }) === 'wait');
check('waits while a Rush surge runs', burstDecision(p, { ...at, rushActive: true }) === 'wait');
check('then fires when the mic is free, still in its window', burstDecision(p, { ...at, elapsedSec: p.atSec + 2 }) === 'fire');
check('leaves room to wait for the mic', p.latestSec - p.atSec >= BURST.slackSec || p.latestSec === burstWindow(180).to);

console.log('coach-on rounds only');
check('Fight Focus is coach-on', coachOnSession(FF) && !!plan());
check('Combo Coach is coach-on', coachOnSession(CC) && !!plan({ cfg: CC }));
check('Just Train (coach off): none', plan({ cfg: JT }) === null);
check('voice off: none', plan({ cfg: { ...FF, voiceOn: false } }) === null);
check('a camp / Arcade block: none', plan({ cfg: { ...FF, blockRounds: [{}, {}, {}] } }) === null);
check('the boss finale, a ghost race, a concept session: none',
  plan({ cfg: { ...FF, bossFinale: true } }) === null && plan({ cfg: { ...FF, ghost: { ghostId: 'g' } } }) === null && plan({ cfg: { ...FF, conceptId: 'x' } }) === null);

console.log("the discipline's own pool");
for (const [name, pool] of Object.entries(L.SURPRISE_RUSH_LINES)) {
  const lines = new Set();
  for (let seed = 1; seed <= 2000; seed++) lines.add(planSurpriseRush({ seed, discipline: name, roundSecs: [180], cfg: FF }).line);
  check(`${name}: every call from its own pool`, [...lines].every((l) => pool.includes(l)));
  check(`${name}: the whole pool is drawn`, lines.size === pool.length, `${lines.size}/${pool.length}`);
}
check('lower case and slugs find the pool', burstPool('muay-thai') === L.MUAY_THAI && burstPool('kickboxing') === L.KICKBOXING && burstPool('mma') === L.MMA && burstPool('boxing') === L.BOXING);
check('Boxing never calls a kick, knee, elbow or teep', L.BOXING.every((l) => !/kick|knee|elbow|teep|clinch|level change/i.test(l)));
check('Kickboxing never calls a knee, elbow or teep', L.KICKBOXING.every((l) => !/knee|elbow|teep|clinch/i.test(l)));
check('an unknown discipline: none', planSurpriseRush({ seed: 1, discipline: 'Yoga', roundSecs: [180], cfg: FF }) === null && burstPool('') === null);

console.log('clear of Rush Mode surges');
for (const pattern of ['endRound', 'random', 'perMin10', 'perMin5']) {
  let clash = 0, n = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const q = planSurpriseRush({ seed, discipline: 'Boxing', roundSecs: [180, 180], cfg: FF, rushMode: true, rushPattern: pattern });
    if (!q) continue;
    n++;
    for (let s = q.atSec; s <= q.atSec + BURST.lineSec + BURST.flurrySec; s++) if (isRushAt(pattern, s, 180 - s, 180, q.roundIdx)) { clash++; break; }
  }
  check(`${pattern}: the planned call and flurry miss every surge (${n} plans)`, clash === 0 && n > 0, `${clash} clashes`);
}

console.log('deterministic with a seed');
check('same seed, same plan', JSON.stringify(plan({ seed: 42 })) === JSON.stringify(plan({ seed: 42 })));
const spread = new Set();
for (let seed = 1; seed <= 200; seed++) spread.add(JSON.stringify(plan({ seed })));
check('different seeds spread over rounds, seconds and lines', spread.size > 50, String(spread.size));
const rounds = new Set();
for (let seed = 1; seed <= 200; seed++) rounds.add(plan({ seed }).roundIdx);
check('any round can get it', rounds.size === 3);

console.log('the hold (call + flurry): Rush look on, other lines off');
const h = burstHold(1, 40);
check('the hold runs the call and the flurry', h.until === 40 + BURST.lineSec + BURST.flurrySec && h.source === 'surprise');
check('inside the hold', inBurstHold(h, 1, 40) && inBurstHold(h, 1, h.until - 1));
check('ends on time', !inBurstHold(h, 1, h.until));
check('only in its own round', !inBurstHold(h, 2, 41));
check('no hold, no look', !inBurstHold(null, 1, 41));

console.log('the switches');
const { surpriseRushOn, burstsSettingOn, surpriseDemoOn } = S;
store.clear();
// The switch follows data/retentionFlags.js as it stands: `simplify` owner-only
// (held off with tm_preview_off=simplify.surpriseRush), or on for everyone
// (off with the classic screens, tm_classic_ui=1, where that key exists).
const flagsSrc = src('data/retentionFlags.js');
if (/simplify: true/.test(flagsSrc)) {
  check('feature switch on for everyone', surpriseRushOn() === true);
  if (/tm_classic_ui/.test(flagsSrc)) {
    store.set('tm_classic_ui', '1');
    check('held off with the classic screens (tm_classic_ui=1)', surpriseRushOn() === false);
    store.delete('tm_classic_ui');
  }
  store.set('tm_owner_preview', '1');
  store.set('tm_preview_off', 'simplify.surpriseRush');
  check('held off by tm_preview_off=simplify.surpriseRush in the owner preview', surpriseRushOn() === false);
  store.delete('tm_preview_off');
} else {
  check('feature switch off for everyone (no owner preview)', surpriseRushOn() === false);
  store.set('tm_owner_preview', '1');
  check('on in the owner preview', surpriseRushOn() === true);
  store.set('tm_preview_off', 'simplify.surpriseRush');
  check('held off by tm_preview_off=simplify.surpriseRush', surpriseRushOn() === false);
  store.delete('tm_preview_off');
}
check('Settings "Surprise bursts" on by default', burstsSettingOn({}) === true);
check('Settings switch off', burstsSettingOn({ surpriseBursts: false }) === false);
check('the off switch stops a due burst (read live)', burstDecision(p, { ...at, enabled: false }) === 'no');
check('the planner honours enabled=false', plan({ enabled: false }) === null);
check('demo hook off without tm_surprise_demo', surpriseDemoOn() === false);
store.set('tm_surprise_demo', '1');
check('demo hook on with owner preview + tm_surprise_demo=1', surpriseDemoOn() === true);
store.delete('tm_owner_preview');
check('demo hook needs the owner preview', surpriseDemoOn() === false);
store.set('tm_owner_preview', '1');
store.set('tm_surprise_demo', 'Go, come on!');
check('demo hook with a line: on, and names that line', surpriseDemoOn() === true && S.surpriseDemoLine() === 'Go, come on!');
store.set('tm_surprise_demo', '1');
check('demo hook "1": on, no line named', surpriseDemoOn() === true && S.surpriseDemoLine() === null);
store.delete('tm_surprise_demo'); store.delete('tm_owner_preview');
const named = plan({ demo: true, demoLine: 'Body hooks, non-stop!' });
check('a demo line of the pool is the line', named.line === 'Body hooks, non-stop!' && named.roundIdx === 0);
check('a demo line of another discipline is ignored (strikes only)', L.BOXING.includes(plan({ demo: true, demoLine: 'Knees, alternate legs, non-stop!' }).line));
check('demoLine without demo is ignored', JSON.stringify(plan({ demoLine: 'Body hooks, non-stop!' })) === JSON.stringify(plan()));
const demo = plan({ demo: true, seed: 99 });
check(`demo: round 1, ${BURST.demoAtSec} s in`, demo.roundIdx === 0 && demo.atSec === BURST.demoAtSec);
check('demo on a 60 s round still keeps the guards', (() => { const d = plan({ demo: true, roundSecs: [60] }); return d && d.atSec >= 10 && d.latestSec <= burstWindow(60).to; })());

console.log('the runners ask it');
const ff = src('FightFocusTimer.jsx');
const cc = src('ComboCoachActive.jsx');
const hook = src('hooks/useSurpriseRush.js');
for (const [name, s] of [['FightFocusTimer', ff], ['ComboCoachActive', cc]]) {
  check(`${name} uses the hook`, /useSurpriseRush\(/.test(s));
  check(`${name} preloads the pool at START`, /lines\.push\(\.\.\.burst\.lines\);\s*\n\s*preloadCoachLines\(lines\)/.test(s));
  check(`${name} says the line as written, through speakAsync`, /speakAsync\(burst\.plan\.line, \{ priority: 2 \}\)/.test(s));
  check(`${name} marks it fired before saying it`, /burst\.markFired\(\);[\s\S]{0,500}speakAsync\(burst\.plan\.line/.test(s));
  check(`${name} keeps fired in its resume snapshot`, /burst: burst\.snapshot\(\)/.test(s));
  // It IS Rush Mode on screen (owner, 2026-12-13): the same RushOverlay card
  // ("RUSH MODE"), embers, ring, aura and labels, through its own flag.
  const fire = (s.match(/if \(d === 'fire'\) \{[\s\S]*?speakAsync\(burst\.plan\.line/) || [''])[0];
  check(`${name} shows the Rush Mode card and look when it fires`, /setBurstRush\(true\); setShowRushOverlay\(true\); playRiser\(\);/.test(fire));
  check(`${name} never touches Rush Mode's state, strike window or XP when it fires`, fire.length > 0 && !/setRush\(|rushRef|rushWinRef|closeRush|tallyRush|judgeRush/.test(fire));
  check(`${name} draws every Rush visual from rush || the burst`, /const rushLook = rush \|\| burstRush;/.test(s) && /<RushPersistentEffects active=\{rushLook\}/.test(s) && /\{rushLook && <RushTimerAura/.test(s) && /\{rushLook && <RushGlowBurst/.test(s) && /\{showRushOverlay && <RushOverlay/.test(s));
  // (the card's subtitle reads `!rush` on purpose: a surge keeps its own line)
  const render = s.slice(s.indexOf('const rushLook = rush || burstRush;') + 40).replace('burstRush && !rush ? {', '');
  check(`${name}: no Rush visual still reads the bare rush state`, !/(?<![\.\w])rush(?![\w-])/.test(render));
  check(`${name}: the Rush XP baseline still follows Rush Mode only`, /if \(!rushRef\.current\) \{\s*\n\s*baseSecRef\.current \+= 1;/.test(s));
  check(`${name}: the look ends with the hold and at the round's end`, /if \(burstRush && !inBurstHold\(roundSec - remaining\)\) setBurstRush\(false\);/.test(s) && /setRush\(false\);\s*\n\s*setBurstRush\(false\);/.test(s));
}
// The card names the call (owner, 2026-12-13): RUSH MODE over the burst's own
// line in quotes; a Rush Mode surge keeps its line.
const fx = src('RushEffects.jsx');
check('RushOverlay: a burst shows its call in quotes, a surge keeps its line', /export function RushOverlay\(\{ onDone, subtitle, holdOpen \}\)/.test(fx) && /\{subtitle \? `“\$\{subtitle\}”` : 'Strike with everything you have — speed and power\.'\}/.test(fx));
// The order on screen (owner, 2026-12-13): RUSH MODE + the call, held until the
// call has been said; then GO! GO!; then the flurry's Rush look.
const num = (k) => Number((fx.match(new RegExp(`export const ${k} = (\\d+);`)) || [])[1]);
check('a surge card: 1.3 s, its own fade, closed by its one timer', num('RUSH_CARD_MS') === 1300 && /if \(burstCard\) \{ setMinDone\(true\); return; \}\s*\n\s*setVisible\(false\);\s*\n\s*onDone\?\.\(\);\s*\n\s*\}, RUSH_CARD_MS\);/.test(fx) && /burstCard \? 'rush-overlay-hold 0\.2s ease-out forwards' : 'rush-overlay-in 1\.3s ease-out forwards'/.test(fx));
check('a burst card is a burst only when holdOpen is passed', /const burstCard = holdOpen !== undefined;/.test(fx));
check('a burst card stays up while its call is said (1.3 s at least)', /if \(burstCard && minDone && !go && \(!holdOpen \|\| capped\)\) setGo\(true\);/.test(fx));
check('then GO! GO! (no subtitle) for about a second, then it clears', /\{go \? 'GO! GO!' : 'RUSH MODE'\}/.test(fx) && /\{!go && <div className="rush-subtitle"/.test(fx) && num('RUSH_GO_MS') >= 900 && num('RUSH_GO_MS') <= 1000 && /setTimeout\(\(\) => \{ setVisible\(false\); onDone\?\.\(\); \}, RUSH_GO_MS\)/.test(fx));
check('GO! GO! replays the Rush slam, shake and flash (remounted)', /key=\{go \? 'go' : 'card'\}/.test(fx) && /key=\{go \? 'go-flash' : 'flash'\}/.test(fx));
check('the longest card (cap + GO! GO!) ends inside the call + flurry the planner keeps clear of the last seconds', num('RUSH_CARD_MAX_MS') + num('RUSH_GO_MS') <= (BURST.lineSec + BURST.flurrySec) * 1000);
check('reduced motion: a held card fades in only and GO! GO! clears without a fade, so both end readable', /@keyframes rush-overlay-hold \{\s*\n\s*0%\s+\{ opacity: 0; \}\s*\n\s*100% \{ opacity: 1; \}/.test(fx));
for (const [name, s] of [['FightFocusTimer', ff], ['ComboCoachActive', cc]]) {
  check(`${name}: the card gets the call and holds while it is said; a surge passes nothing`, /<RushOverlay onDone=\{\(\) => setShowRushOverlay\(false\)\} \{\.\.\.\(burstRush && !rush \? \{ subtitle: burst\.plan\?\.line, holdOpen: burstCalling \} : \{\}\)\} \/>/.test(s));
  check(`${name}: "calling" ends with the call itself (the spoken line's own promise)`, /setBurstCalling\(true\);[\s\S]{0,120}speakAsync\(burst\.plan\.line, \{ priority: 2 \}\)[\s\S]{0,40}setBurstCalling\(false\)/.test(s));
  check(`${name}: the line spoken is the same string`, /speakAsync\(burst\.plan\.line, \{ priority: 2 \}\)/.test(s));
}
check('the hook plans only with the feature switch on', /if \(!surpriseRushOn\(\)\) return \{ seed, plan: null, lines: \[\] \}/.test(hook));
check('the hook reads the Settings switch at each check', /enabled: burstsSettingOn\(\)/.test(hook));
const prof = src('Profile.jsx');
check('Settings has the "Surprise bursts" row behind the switch', /burstsRow && \(/.test(prof) && /SURPRISE BURSTS/.test(prof) && /Surprise bursts:/.test(prof));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
