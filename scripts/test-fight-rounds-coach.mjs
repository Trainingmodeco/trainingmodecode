// Fight Rounds' coach box (look D, data/fightRoundsCoach.js): the state
// mapping both ways (COACH OFF = Just Train, COACH ON + "Calls the combos" =
// Combo Coach, COACH ON + "Sets a focus each round" = Fight Focus, a ghost or a
// challenge = Fight Focus) and the "you'll hear" lines: every line is one the
// coach path really says, from the app's own data, for that discipline and
// level (and a beginner's learned strikes), worded as the runner says it;
// nothing for the timer alone or a discipline with no data; and looking writes
// no repeat-avoidance history. Run with `npm run test:rounds-coach`.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const R = await import('../components/training-mode/data/fightRoundsCoach.js');
const { COMBO_DIFFICULTIES, FIGHT_DIFFICULTIES } = await import('../components/training-mode/data/fightPresets.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const DISC = ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'];
const slug = (d) => d.toLowerCase().replace(/\s+/g, '-');

// ── the mapping ─────────────────────────────────────────────────────────────
const P = R.coachPath;
check('1 COACH OFF is Just Train (focus kept or not)', P({ coach: false, focus: false }) === 'jt' && P({ coach: false, focus: true }) === 'jt');
check('1b COACH ON with the focus off is Combo Coach', P({ coach: true, focus: false }) === 'cc');
check('1c COACH ON with the focus on is Fight Focus', P({ coach: true, focus: true }) === 'ff');
check('1d a ghost or a ghost challenge is Fight Focus, whatever the switches say',
  P({ coach: false, focus: false, ghost: {} }) === 'ff' && P({ coach: true, focus: false, challenge: {} }) === 'ff');
check('1e the box shows the choice of each path: combos for cc, focus for ff, none for jt',
  R.choiceOf('cc') === 'combos' && R.choiceOf('ff') === 'focus' && R.choiceOf('jt') === null);
check('1f and back: each choice sets the focus flag that maps to its own path',
  ['combos', 'focus'].every((c) => R.choiceOf(P({ coach: true, focus: R.focusFor(c) })) === c));

// ── the EXAMPLE per level ───────────────────────────────────────────────────
const fs0 = await import('node:fs');
const banks = ['female', 'male'].map((v) => JSON.parse(fs0.readFileSync(new URL(`../public/voice/${v}/manifest.json`, import.meta.url), 'utf8')).clips);
const speakable = (name) => banks.every((b) => b[name] || b[name.toLowerCase()]);
const EX = R.COACH_EXAMPLES;
const MAX_COMBO_CHARS = 80, MAX_COMBO_NAMES = 10, MAX_FOCUS_CHARS = 30;
let exOk = true, exBad = '';
const bad = (m) => { exOk = false; exBad ||= m; };
for (const d of DISC) {
  const k = slug(d);
  let prev = 0;
  for (const level of COMBO_DIFFICULTIES) {
    const names = EX.combos[k]?.[level];
    const line = R.coachExample({ path: 'cc', discipline: d, level });
    if (!names?.length || !line) { bad(`${d} combos ${level}: none`); continue; }
    if (line !== names.join(', ')) bad(`${d} combos ${level}: the line is not its names`);
    if (line.length > MAX_COMBO_CHARS || names.length > MAX_COMBO_NAMES) bad(`${d} combos ${level}: too long (${line.length} chars, ${names.length} names)`);
    if (names.length < prev) bad(`${d} combos ${level}: shorter than the level under it`);
    prev = names.length;
    for (const n of names) if (!speakable(n)) bad(`${d} combos ${level}: the coach has no clip for "${n}"`);
  }
  for (const level of FIGHT_DIFFICULTIES) {
    const ex = EX.focus[k]?.[level];
    const line = R.coachExample({ path: 'ff', discipline: d, level });
    if (!ex || !line) { bad(`${d} focus ${level}: none`); continue; }
    if (line.length > MAX_FOCUS_CHARS) bad(`${d} focus ${level}: too long (${line.length})`);
    for (const n of ex.strikes) {
      if (!speakable(n)) bad(`${d} focus ${level}: the coach has no clip for "${n}"`);
      if (!line.toLowerCase().includes(n.toLowerCase())) bad(`${d} focus ${level}: "${n}" is not in its line`);
    }
  }
  if (Object.keys(EX.focus[k] || {}).some((l) => !FIGHT_DIFFICULTIES.includes(l))) bad(`${d} focus: a level Fight Focus does not have`);
}
check('2 an EXAMPLE for every discipline and level, combos (4 levels) and focus (3 levels), none empty, none over the length limit', exOk, exBad);
check('2b every strike name an example shows is one the coach calls (a clip of its own in both voices)', exOk, exBad);
check('2c the owner\'s boxing combo progression, as the app writes the names',
  ['Jab, Cross', 'Double Jab, Cross, Hook', 'Jab, Cross to the Body, Hook, Hook, Cross', 'Jab, Step Back, Jab, Cross, Hook, Cross, Hook, Rear Uppercut, Body Hook, Cross']
    .every((t, i) => R.coachExample({ path: 'cc', discipline: 'Boxing', level: COMBO_DIFFICULTIES[i] }) === t));
check('2d the owner\'s boxing focus lines on Fight Focus\'s three levels',
  ['Jab, hand only', 'Short combos', 'High-rep combos, step back'].every((t, i) => R.coachExample({ path: 'ff', discipline: 'Boxing', level: FIGHT_DIFFICULTIES[i] }) === t));
check('2e each level shows a different example (the chips show a progression)',
  DISC.every((d) => new Set(COMBO_DIFFICULTIES.map((l) => R.coachExample({ path: 'cc', discipline: d, level: l }))).size === 4
    && new Set(FIGHT_DIFFICULTIES.map((l) => R.coachExample({ path: 'ff', discipline: d, level: l }))).size === 3));
check('3 none for the timer alone, a discipline with no examples, or a level the path does not have',
  R.coachExample({ path: 'jt', discipline: 'Boxing', level: 'Easy' }) === null
  && ['Karate', '', undefined].every((d) => R.coachExample({ path: 'cc', discipline: d, level: 'Easy' }) === null)
  && R.coachExample({ path: 'ff', discipline: 'Boxing', level: 'Advanced' }) === null);

// ── the switch on the screen ────────────────────────────────────────────────
const fs = await import('node:fs');
const src = fs.readFileSync(new URL('../components/training-mode/FightRoundsSetup.jsx', import.meta.url), 'utf8');
const tabs = fs.readFileSync(new URL('../components/training-mode/shared/CoachTabs.jsx', import.meta.url), 'utf8');
check('6 COACH OFF | COACH ON is CoachTabs (the FIT / FIGHT mode tabs\' CSS), a radiogroup named "Coach" of two radios',
  /<CoachTabs coach=\{cfg\.coach\}/.test(src) && /role="radiogroup" aria-label="Coach"/.test(tabs) && /role="radio" aria-checked=\{on\}/.test(tabs) && /modeTabsCSS/.test(tabs));
check('6b the coach box keeps its guide anchor and the choice its radiogroup', /data-guide="fr-coach"/.test(src) && /aria-label="What the coach does"/.test(src));

// ── COACH OFF after COACH ON (regression, 2026-12-16) ───────────────────────
const cOn = { coach: true, focus: false, rounds: 6, lenSec: 180, restSec: 60, preset: 'Bag 6×3' };
const cOff = R.withCoach(cOn, false);
check('8 COACH OFF turns the coach off after COACH ON (combos), and the screen maps to the timer alone',
  cOff.coach === false && R.coachPath(cOff) === 'jt' && cOff.rounds === 6 && cOff.lenSec === 180 && cOff.restSec === 60 && cOff.preset === 'Bag 6×3');
const fOff = R.withCoach({ ...cOn, focus: true }, false);
check('8b and after COACH ON with the focus picked (the focus flag kept for next time, the path the timer)', fOff.coach === false && fOff.focus === true && R.coachPath(fOff) === 'jt');
const back = R.withCoach(R.withCoach(R.withCoach({ coach: false, focus: false, rounds: 20, lenSec: 600, restSec: 300 }, true), false), true);
check('8c OFF -> ON -> OFF -> ON ends on, the round held to the coach\'s range', back.coach === true && back.rounds === 12 && back.lenSec === 480 && back.restSec === 120);
check('8d fitRange returns only the round shape, never the rest of the state',
  Object.keys(R.fitRange({ coach: true, focus: true, rounds: 3, lenSec: 180, restSec: 60 }, false)).join() === 'rounds,lenSec,restSec'
  && Object.keys(R.fitRange({ coach: true, rounds: 3, lenSec: 180, restSec: 60 }, true)).join() === 'rounds,lenSec,restSec');
check('8e the screen switches the coach through withCoach', /setCfg\(c => withCoach\(c, on\)\)/.test(src));

// ── RUSH (owner preview only for now) ───────────────────────────────────────
const C = await import('../components/training-mode/data/concepts/index.js');
check('7 the Rush row shows only for the owner (preview on) while it is held back, never on a ghost challenge',
  R.showRushRow({ held: true, owner: true }) && !R.showRushRow({ held: true, owner: false })
  && !R.showRushRow({ held: true, owner: true, challenge: {} }) && R.showRushRow({ held: false, owner: false }));
store.clear();
const before = C.isOwnerPreview();
store.set('tm_owner_preview', '1');
check('7b owner preview is tm_owner_preview=1 (off without it)', !before && C.isOwnerPreview());
store.clear();
check('7c the screen gates the row on that: held back (RUSH_ROW false), owner preview, no challenge',
  /const RUSH_ROW = false;/.test(src) && /showRushRow\(\{ held: !RUSH_ROW, owner: isOwnerPreview\(\), challenge \}\)/.test(src) && /\{rushRow && <RushModeRow /.test(src));
check('7d the default timing is RANDOM SURGES, off, explosive, no beat; the screen opens on it',
  R.DEFAULT_RUSH.pattern === 'random' && R.DEFAULT_RUSH.on === false && R.DEFAULT_RUSH.mix === 'explosive' && R.DEFAULT_RUSH.beat === false && /\{ \.\.\.DEFAULT_RUSH \}/.test(src));
const rc = R.rushStartCfg({ on: true, pattern: 'random', mix: 'both', beat: true });
check('7e rushMode, rushPattern, rushMix and rushBeat go to the runner',
  rc.rushMode === true && rc.rushPattern === 'random' && rc.rushMix === 'both' && rc.rushBeat === true
  && R.rushStartCfg({ on: false, pattern: 'endRound' }).rushBeat === false && R.rushStartCfg({ on: false, pattern: 'endRound' }).rushMix === 'explosive');
const startFn = src.slice(src.indexOf('const start = async () => {'), src.indexOf('// The coach box. COACH OFF'));
const calls = startFn.match(/on(StartTimer|StartCombo)\(\{[\s\S]*?\}(, discipline)?\);/g) || [];
check('7f all three starts (timer alone, Fight Focus, Combo Coach) carry them: rushCfg = rushStartCfg(rush), spread into each',
  /const rushCfg = rushStartCfg\(rush\);/.test(startFn) && calls.length === 3 && calls.every((c) => c.includes('...rushCfg')), `${calls.length} calls`);

// ── The discipline tabs took the preset chips' place (owner, 2026-12-18) ───
check('7a2 the preset chips are gone; the four discipline tabs sit on top, locked on a ghost challenge, and both timer starts carry the pick',
  !/fr-chips/.test(src.slice(src.indexOf('return (\n    <PhoneFrame'))) && /<DisciplineTabs value=\{discipline\}[\s\S]*?guide="fr-discipline"/.test(src) && /challenge \? \(\) => \{\} : pickDisc/.test(src)
  && (startFn.match(/\}, discipline\);/g) || []).length === 2 && /discipline, difficulty: ccDiff/.test(startFn));

// ── PACE BEAT on its own row (owner preview only for now) ──────────────────
check('7g the PACE BEAT row shows only for the owner while held back, only with the coach on, never on a ghost challenge',
  R.showBeatRow({ held: true, owner: true, path: 'cc' }) && R.showBeatRow({ held: true, owner: true, path: 'ff' })
  && !R.showBeatRow({ held: true, owner: false, path: 'cc' }) && !R.showBeatRow({ held: true, owner: false, path: 'ff' })
  && !R.showBeatRow({ held: true, owner: true, path: 'jt' }) && !R.showBeatRow({ held: true, owner: true, path: 'ff', challenge: {} })
  && R.showBeatRow({ held: false, owner: false, path: 'cc' }) && !R.showBeatRow({ held: false, owner: false, path: 'jt' }));
check('7h one gate for the beat: BEAT_ROW is false and the screen passes it with the owner preview; PACE BEAT sits in MORE OPTIONS only then',
  /const BEAT_ROW = false;/.test(src) && /showBeatRow\(\{ held: !BEAT_ROW, owner, path, challenge \}\)/.test(src)
  && /useState\(isOwnerPreview\)/.test(src) && /beat=\{beatRow\}/.test(src) && /\{beat && <BeatSwitch /.test(src));
check('7h2 MORE OPTIONS replaces the CALLS line and its CHANGE panel for everyone on Combo Coach (Fight Focus: only with the beat)',
  /const moreBtn = path === 'cc' \|\| beatRow;/.test(src) && /\{moreBtn && <MoreOptionsButton /.test(src) && /\{moreBtn && optsOpen && \(/.test(src)
  && !/aria-expanded=\{more\}/.test(src) && !/CadenceCell/.test(src) && !/>CALLS</.test(src));
check('7h3 the modal opens like the app\'s other modals (GrowModal split from the tapped line) with CALL STYLE, MODE, CADENCE (combos) on the same setters, and DONE closes it the same way',
  /<GrowModal title="MORE OPTIONS" variant="split" size="card" origin=\{origin\}/.test(src) && /origin=\{moreRef\.current\}/.test(src) && /\{combos && \(/.test(src)
  && /<BeatSwitch on=\{beatOnNow\}/.test(src) && /onCallStyle=\{pickCallStyle\}/.test(src) && /onCadence=\{setCadence\}/.test(src) && /onMode=\{setMode\}/.test(src)
  && /label="DONE"[^\n]*onClick=\{close\}/.test(src));
check('7h4 the cadence keeps its old range and step (2.0 to 8.0 s, by 0.5 s)', /Math\.min\(8, Math\.max\(2, Math\.round\(v \* 2\) \/ 2\)\)/.test(src) && /min=\{2\} max=\{8\} step=\{0\.5\}/.test(src));
check('7h5 the modal\'s rows are Quick Mission\'s compact controls (CompactChips, CompactSlider) in its split modal',
  /<CompactChips label="Call style"/.test(src) && /<CompactChips label="Mode"/.test(src) && /<CompactSlider label="Cadence"/.test(src) && /className="cc-scale"/.test(src));

{
  const gm = fs.readFileSync(new URL('../components/training-mode/shared/GrowModal.jsx', import.meta.url), 'utf8');
  const oc = fs.readFileSync(new URL('../components/training-mode/shared/OpenCapsule.jsx', import.meta.url), 'utf8');
  check('7h6 MORE OPTIONS opens as the compact capsule card: GrowModal split, size="card"',
    /<GrowModal title="MORE OPTIONS" variant="split" size="card"/.test(src));
  check('7h7 the card variant: GrowModal passes size="card" to OpenCapsule as `card`; other callers keep the full panel (no size = card false)',
    /const card = size === 'card';/.test(gm) && /onClosed=\{onClose\} card=\{card\}/.test(gm) && /export default function OpenCapsule\(\{[^}]*\bcard = false\b/.test(oc)
    && /export const CARD_W = 340;/.test(oc) && /export const CARD_MAX_VH = 0\.7;/.test(oc)
    && /maxHeight: `\$\{Math\.round\(CARD_MAX_VH \* 100\)\}vh`/.test(oc) && /if \(e\.target === e\.currentTarget\) close\(\)/.test(oc));
}

// ── The owner's URL switch: ?owner=1 / ?owner=0 on a test host only ─────────
check('7n test hosts: deploy previews, branch deploys, localhost; never the live app or the site\'s own netlify.app address',
  C.isTestHost('deploy-preview-105--lovely-hummingbird-5282da.netlify.app') && C.isTestHost('claude-beat-row--lovely-hummingbird-5282da.netlify.app')
  && C.isTestHost('localhost') && C.isTestHost('127.0.0.1')
  && !C.isTestHost('apptrainingmode.com') && !C.isTestHost('www.apptrainingmode.com') && !C.isTestHost('lovely-hummingbird-5282da.netlify.app')
  && !C.isTestHost('trainingmode.co') && !C.isTestHost('evil--x.netlify.app.example.com') && !C.isTestHost(''));
check('7o ?owner=1 is on, ?owner=0 is off, anything else or a live host is no switch',
  C.ownerUrlSwitch('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/?owner=1') === true
  && C.ownerUrlSwitch('http://localhost:8081/?x=2&owner=0') === false
  && C.ownerUrlSwitch('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/') === null
  && C.ownerUrlSwitch('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/?owner=yes') === null
  && C.ownerUrlSwitch('https://apptrainingmode.com/?owner=1') === null
  && C.ownerUrlSwitch('https://lovely-hummingbird-5282da.netlify.app/?owner=1') === null && C.ownerUrlSwitch('not a url') === null);
{
  const fresh = async (href, stored) => {
    store.clear(); if (stored) store.set('tm_owner_preview', '1');
    globalThis.window = { location: { href } };
    const M = await import(`../components/training-mode/data/concepts/index.js?u=${encodeURIComponent(href)}${stored ? 1 : 0}`);
    const on = M.isOwnerPreview(); delete globalThis.window; return on;
  };
  const a = await fresh('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/?owner=1', false);
  const keep = store.get('tm_owner_preview') === '1';
  const b = await fresh('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/?owner=0', true);
  const c = await fresh('https://apptrainingmode.com/?owner=1', false);
  const d = await fresh('https://apptrainingmode.com/?owner=0', true);
  const e = await fresh('https://deploy-preview-105--lovely-hummingbird-5282da.netlify.app/', true);
  store.clear();
  check('7p the switch is read once as the preview is first asked for: on and saved on a preview link, off with ?owner=0; the live app ignores it both ways',
    a && keep && !b && !c && d && e, JSON.stringify({ a, keep, b, c, d, e }));
}
check('7i a normal user never starts with the beat (the row hidden = paceBeat false, even if saved on)',
  R.beatStartCfg({ shown: false, on: true }).paceBeat === false && R.beatStartCfg({ shown: true, on: true }).paceBeat === true
  && R.beatStartCfg({ shown: true, on: false }).paceBeat === false && R.beatStartCfg({ shown: true }).paceBeat === false);
check('7j all three starts carry paceBeat: beatCfg = beatStartCfg({ shown: beatRow, on: cfg.paceBeat }), spread into each',
  /const beatCfg = beatStartCfg\(\{ shown: beatRow, on: cfg\.paceBeat \}\);/.test(startFn) && calls.length === 3 && calls.every((c) => c.includes('...beatCfg')));
check('7k the toggle is saved with the screen\'s settings (LAST_KEY) and opens on it, off by default',
  /paceBeat: !!cfg\.paceBeat \}\)\);/.test(startFn) && /paceBeat: !!last\?\.paceBeat/.test(src));
check('7l MORE OPTIONS takes the CALLS line\'s height: no row is hidden for it (no beat-row CSS left); only the owner\'s 360x640 with Rush packs a few px',
  !/fr-beatrow/.test(src) && !/fr-morerow[^\n]*ff-ghost/.test(src) && /data-guide="fr-more" className="ftk-hit fr-change"/.test(src));
for (const f of ['ComboCoachActive.jsx', 'FightFocusTimer.jsx']) {
  const r = fs.readFileSync(new URL(`../components/training-mode/${f}`, import.meta.url), 'utf8');
  check(`7m ${f}: one usePaceBeat, active on beatOn(cfg, rush) (PACE BEAT or Rush's beat: one beat, never two)`,
    (r.match(/usePaceBeat\(/g) || []).length === 1 && /usePaceBeat\(\{ active: beatOn\(cfg, rush\) && /.test(r));
}

// ── The screen does not move when the coach goes on (owner, 2026-12-16) ─────
check('9 one layout for COACH OFF and COACH ON: the tight rows and the gap are never tied to the coach (the screen slid up when it went on)',
  /className=\{`ftk-col fr-tight\$\{cfg\.coach \? ' fr-gold' : ''\}/.test(src) && /flexDirection: 'column', gap: 5,/.test(src) && !/gap: cfg\.coach \? 5 : 8/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
