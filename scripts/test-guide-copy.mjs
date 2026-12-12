// The how-to guides' copy (the owner, 2026-12-05: "a lot of these are too wordy",
// "dumb down the verbiage"). Loads EVERY guide the app can show, the derived
// forms included, and fails on any step that breaks the rules, naming the guide
// and the step:
//   - a title of 4 words or fewer, a body of 16 words or fewer (an emoji, a
//     bullet and a symbol do not count)
//   - no semicolon, no long dash (the copy is plain, short sentences)
//   - no list of five things in one sentence (a comma list counts its "and" or
//     "or" once; a list written without commas cannot be seen by a script, so
//     the reviewer reads those)
//
// What it loads: every SCREEN_GUIDES entry (home_weeks, home_power,
// training_camp_stars, full_intro_weeks, both hub guides ...), Home's "?" in
// each of its 16 switch forms, both hub guides with and without a drop, the
// intro tour with favourites and ghost stakes on, every page tour, and the
// arcade ladder's how-to. A guide written anywhere else in components/ (a
// `{ target, title, body }` literal outside shared/screenGuides.js) fails too:
// it would dodge all of this. The first-run cards of HowItWorksGuide.jsx are
// the one text of that kind left outside: the component is not mounted (the
// spotlight tour replaced it, 2026-07), so check 4 fails if anything imports it.
//
// Short is not the same as true: check 5 holds the "leave the app" lines to
// what the pause watcher really does (the session pauses on hide unless the
// floating window is up), so a shortened line cannot lose its condition. Check
// 6 does the same for the camp's star rule (the third star on a split level
// needs Session 2 four to eight hours after Session 1: data/campStars).
//
// Run with `npm run test:guide-copy`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const G = await import('../components/training-mode/shared/screenGuides.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };

export const MAX_TITLE = 4;
export const MAX_BODY = 16;

// The same word count as test-guide-flow and test-guide-demos: a word is a run
// of characters holding a letter or a number, so an emoji, "·" or "→" is none.
const words = (t) => String(t).replace(/[^\p{L}\p{N}'’+\-—:,.?!→ ]/gu, ' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

// Items in the longest comma list of a sentence: the commas, plus an "and" or
// "or" that is not already behind a comma, plus one.
const listItems = (text) => String(text).split(/[.!?\n]+/).reduce((most, sentence) => {
  const commas = (sentence.match(/,/g) || []).length;
  if (!commas) return most;
  const joiners = (sentence.match(/\s(?:and|or)\s/g) || []).length - (sentence.match(/,\s(?:and|or)\s/g) || []).length;
  return Math.max(most, commas + Math.max(joiners, 0) + 1);
}, 0);

// The rules, as a list of what one step breaks (empty: the step is fine).
export const problems = (s) => {
  const out = [];
  if (typeof s.title !== 'string' || !s.title.trim()) out.push('no title');
  if (typeof s.body !== 'string' || !s.body.trim()) out.push('no body');
  if (out.length) return out;
  if (words(s.title) > MAX_TITLE) out.push(`title ${words(s.title)} words (max ${MAX_TITLE})`);
  if (words(s.body) > MAX_BODY) out.push(`body ${words(s.body)} words (max ${MAX_BODY})`);
  const text = `${s.title} ${s.body}`;
  if (/;/.test(text)) out.push('has a semicolon');
  if (/[—–―]|--/.test(text)) out.push('has a long dash');
  if (listItems(s.body) >= 5) out.push(`a list of ${listItems(s.body)} things`);
  return out;
};

// ── every guide the app can show ────────────────────────────────────────────
const guides = {};
for (const [k, steps] of Object.entries(G.SCREEN_GUIDES)) guides[k] = steps;
for (const [k, t] of Object.entries(G.PAGE_TOURS)) guides[`page tour ${k}`] = t.steps;
for (const weeks of [false, true]) for (const power of [false, true]) for (const favorites of [false, true]) for (const ghostStakes of [false, true]) {
  guides[`home "?" (weeks ${+weeks}, power ${+power}, favourites ${+favorites}, stakes ${+ghostStakes})`] = G.homeGuide({ weeks, power, favorites, ghostStakes });
}
for (const start of ['fit', 'fight']) for (const fitConcept of [false, true]) for (const fightConcept of [false, true]) {
  guides[`${start} hub "?" (fit drop ${+fitConcept}, fight drop ${+fightConcept})`] = G.hubGuide(start, { fitConcept, fightConcept });
  guides[`${start} hub "?" (fit drop ${+fitConcept}, fight drop ${+fightConcept}, fit tabs)`] = G.hubGuide(start, { fitConcept, fightConcept, fitTabs: true });
  guides[`${start} hub "?" (fit drop ${+fitConcept}, fight drop ${+fightConcept}, fit tabs, fight hub)`] = G.hubGuide(start, { fitConcept, fightConcept, fitTabs: true, fightHub: true });
  guides[`${start} hub "?" (fit drop ${+fitConcept}, fight drop ${+fightConcept}, fit tabs, fight hub, fight rounds)`] = G.hubGuide(start, { fitConcept, fightConcept, fitTabs: true, fightHub: true, fightRounds: true });
}
for (const tour of ['full_intro', 'full_intro_weeks']) {
  const base = G.SCREEN_GUIDES[tour];
  guides[`${tour} + favourites`] = G.withFavorites(base);
  guides[`${tour} + stakes`] = G.withGhostStakes(base);
  guides[`${tour} + favourites + stakes`] = G.withGhostStakes(G.withFavorites(base));
  guides[`${tour} + fit tabs`] = G.withFitTabs(base);
  guides[`${tour} + fit tabs + fight hub`] = G.withFightHub(G.withFitTabs(base));
  guides[`${tour} + fit tabs + fight hub + fight rounds`] = G.withFightRounds(G.withFightHub(G.withFitTabs(base)));
}
// The simplified Quick Mission and Workout maker (simplify.qm, simplify.builder).
guides['quick_mission_card + simple'] = G.withQuickMission(G.SCREEN_GUIDES.quick_mission_card);
for (const tab of ['quick', 'custom']) guides[`workout_builder + simple ${tab}`] = G.withBuilder(G.SCREEN_GUIDES.workout_builder, { tab });
guides['workout_builder + simple built'] = G.withBuilder(G.SCREEN_GUIDES.workout_builder, { built: true });
// The simplified first run (simplify.onboarding): Profile's "?" and the first-visit tips.
guides['profile + onboarding'] = G.withOnboarding(G.SCREEN_GUIDES.profile);
// The simplified Cardio (simplify.cardio).
for (const tab of ['run', 'machine', 'rounds']) guides[`cardio_mode + simple ${tab}`] = G.withCardio(G.SCREEN_GUIDES.cardio_mode, { tab });
guides['full_intro + cardio'] = G.withCardio(G.withFightRounds(G.withFightHub(G.withFitTabs(G.SCREEN_GUIDES.full_intro))));
guides['fit hub "?" + cardio'] = G.hubGuide('fit', { fitTabs: true, fightHub: true, fightRounds: true, cardio: true });
for (const [k, tip] of Object.entries(G.FIRST_TIPS)) guides[`first tip ${k}`] = [tip];
for (const v2Campaign of [false, true]) {
  guides[`arcade ladder how-to (v2 campaign ${+v2Campaign})`] = G.arcadeHowTo({ title: 'Saga', description: 'A short campaign blurb.', v2Campaign });
}

const stepCount = Object.values(guides).reduce((n, steps) => n + steps.length, 0);
console.log(`${Object.keys(guides).length} guides, ${stepCount} steps`);

// ── 1 · the guides are really loaded ────────────────────────────────────────
check('1 the loader found the guides (20+ guides, 200+ steps)', Object.keys(G.SCREEN_GUIDES).length >= 20 && stepCount >= 200, `${Object.keys(G.SCREEN_GUIDES).length} / ${stepCount}`);
check('1 the derived guides are in the list', ['home_weeks', 'home_power', 'home_weeks_power', 'training_camp_stars', 'full_intro_weeks', 'fit_hub', 'fight_hub'].every((k) => guides[k]?.length));
check('1 the arcade ladder how-to has its steps', guides['arcade ladder how-to (v2 campaign 1)'].length > guides['arcade ladder how-to (v2 campaign 0)'].length);

// ── 2 · the rules, on every step ────────────────────────────────────────────
{
  const bad = new Map(); // "title | body" -> { where, what }
  for (const [name, steps] of Object.entries(guides)) {
    steps.forEach((s, i) => {
      const what = problems(s);
      if (!what.length) return;
      const key = `${s.title}\u0000${s.body}`;
      if (!bad.has(key)) bad.set(key, { where: `${name}[${i}]`, title: s.title, what, forms: 0 });
      bad.get(key).forms += 1;
    });
  }
  for (const b of [...bad.values()].slice(0, 60)) console.log(`       ${b.where} "${b.title}": ${b.what.join(', ')}${b.forms > 1 ? ` (and ${b.forms - 1} more forms)` : ''}`);
  check('2 every step: title 4 words or fewer, body 16 or fewer, no semicolon, no long dash, no list of five', !bad.size, `${bad.size} steps break the rules`);
}

// ── 3 · the rules can fail (the test is not blind) ──────────────────────────
{
  const ok = { title: '🎮 GAME LINK', body: 'Your rank and XP will power your fighter. Tap to learn more.' };
  check('3 a short step passes, an emoji counts for nothing', !problems(ok).length && words('🎮 GAME LINK') === 2);
  check('3 a 5 word title fails', problems({ ...ok, title: 'ONE TWO THREE FOUR FIVE' }).some((p) => /title 5/.test(p)));
  check('3 a 17 word body fails, 16 passes', problems({ ...ok, body: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen' }).some((p) => /body 17/.test(p))
    && !problems({ ...ok, body: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen' }).length);
  check('3 a semicolon fails', problems({ ...ok, body: 'Short; but not plain.' }).includes('has a semicolon'));
  check('3 an em dash, an en dash and a double hyphen fail', ['a — b', 'a – b', 'a -- b'].every((b) => problems({ ...ok, body: b }).includes('has a long dash')));
  check('3 a list of five fails, a list of four passes', problems({ ...ok, body: 'Rounds, rest, pace, gear and time.' }).some((p) => /list of 5/.test(p))
    && !problems({ ...ok, body: 'Rounds, rest, pace and gear.' }).length && !problems({ ...ok, body: 'Rounds, rest, pace, and gear.' }).length);
  check('3 a missing title or body fails', problems({ body: 'x' }).includes('no title') && problems({ title: 'X' }).includes('no body'));
}

// ── 4 · no guide hides outside the loaded list ──────────────────────────────
{
  const found = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(jsx?|tsx?)$/.test(e.name) || p.endsWith(path.join('shared', 'screenGuides.js'))) continue;
      // A step literal: a target (a string or null), then a title, in one object.
      if (/\btarget:\s*(?:null|'[^']*'|"[^"]*")\s*,[^{}]*?\btitle:\s*['"`]/.test(fs.readFileSync(p, 'utf8'))) found.push(path.relative(ROOT, p));
    }
  };
  walk(path.join(ROOT, 'components'));
  check('4 no step script lives outside shared/screenGuides.js', !found.length, found.join(', '));
}

// ── 4b · the first-run cards are not mounted ────────────────────────────────
// components/training-mode/HowItWorksGuide.jsx holds four cards of long copy
// (long dashes, "&", an arrow). Design 33 replaced them with the spotlight
// tour (the "full_intro" script, covered above), and nothing imports the
// component. If something does, its text reaches athletes outside these rules:
// move the words into shared/screenGuides.js (or hold them to the same limits).
{
  const importers = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!/node_modules|dist|\.git|\.expo/.test(e.name)) walk(p); continue; }
      if (!/\.(jsx?|tsx?|mjs)$/.test(e.name) || p.endsWith('HowItWorksGuide.jsx') || p === fileURLToPath(import.meta.url)) continue;
      if (/HowItWorksGuide/.test(fs.readFileSync(p, 'utf8'))) importers.push(path.relative(ROOT, p));
    }
  };
  for (const d of ['components', 'app']) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
  check('4b HowItWorksGuide is not mounted anywhere (its cards are outside the copy rules)', !importers.length, importers.join(', '));
}

// ── 5 · the "leave the app" lines tell the truth ────────────────────────────
// shared/lifecycleGuards.createHiddenPauseWatcher pauses a running session when
// the page is hidden, and leaves it alone only while the floating window
// (picture in picture) is up. A line that says "Nothing pauses" with no
// condition is wrong on a phone that cannot open the window, and it contradicts
// the next step. The three live sessions say it the same way.
{
  const { createHiddenPauseWatcher } = await import('../components/training-mode/shared/lifecycleGuards.js');
  const hide = (pictureInPictureElement) => {
    let paused = 0;
    const w = createHiddenPauseWatcher({
      doc: { hidden: true, pictureInPictureElement }, isRunning: () => true, pause: () => { paused += 1; },
      setTimer: (fn) => { fn(); return 0; }, clearTimer: () => {},
    });
    w.check();
    return paused;
  };
  check('5 the real watcher: hidden with no floating window pauses, with one it does not', hide(null) === 1 && hide({}) === 0);

  const allSteps = Object.entries(guides).flatMap(([name, steps]) => steps.map((s) => ({ name, ...s })));
  check('5 no guide says "Nothing pauses" (it only holds while the window is up)', !allSteps.some((s) => /nothing pauses/i.test(s.body)), allSteps.filter((s) => /nothing pauses/i.test(s.body)).map((s) => s.name).join(', '));
  for (const k of ['fit_guided', 'combat_conditioning_active', 'quick_mission_active']) {
    const steps = G.SCREEN_GUIDES[k] || [];
    const window = steps.filter((s) => /floating window/i.test(s.body) && /running/i.test(s.body));
    const pause = steps.filter((s) => /leaving the app pauses/i.test(s.body));
    check(`5 ${k}: the floating window keeps the clock "on supported phones"`, window.length === 1 && /on supported phones/.test(window[0].body), window.map((s) => s.body).join(' | '));
    check(`5 ${k}: leaving the app pauses "unless the floating window is up"`, pause.length === 1 && /unless the floating window is up/.test(pause[0].body), pause.map((s) => s.body).join(' | '));
  }
}

// ── 6 · the camp's star rule keeps its condition ────────────────────────────
// data/campStars: from level 4 a level is split in two sessions, and the third
// star needs Session 2 four to eight hours after Session 1 (S2_GAP_MIN_MS and
// S2_GAP_MAX_MS) as well as every round to the bell. "★★★ every round to the
// bell" alone sent an athlete who did both sessions back to back to two stars
// with no word of why (the review of 2026-12-05). The step names the rule's own
// gap, and WHY SPLIT THEM? gives the gap as advice, not as a rule for clearing.
{
  const { S2_GAP_MIN_MS, S2_GAP_MAX_MS } = await import('../components/training-mode/data/campStars.js');
  const HOUR = 3600000;
  const WORD = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 12: 'twelve' };
  const lo = S2_GAP_MIN_MS / HOUR, hi = S2_GAP_MAX_MS / HOUR;
  check('6 the gap in the rule is whole hours the guide can spell (4 and 8)', Number.isInteger(lo) && Number.isInteger(hi) && !!WORD[lo] && !!WORD[hi], `${lo}..${hi}`);

  const stars = G.SCREEN_GUIDES.training_camp_stars || [];
  const split = stars.filter((s) => /split level/i.test(s.body));
  check('6 the camp\'s star guide has a step for the third star on a split level, with the rule\'s gap',
    split.length === 1 && /^★★★ on a split level/.test(split[0].body) && split[0].body.includes(`Session 2 ${WORD[lo]} to ${WORD[hi]} hours after Session 1`), split.map((s) => s.body).join(' | '));
  check('6 that step comes after LEVEL STARS and is the last of the guide',
    stars.findIndex((s) => s.title === '★ LEVEL STARS') === stars.length - 2 && stars.at(-1) === split[0]);

  const why = G.SCREEN_GUIDES.training_camp.find((s) => s.title === 'WHY SPLIT THEM?');
  check('6 WHY SPLIT THEM? gives the gap as advice ("apart"), not as a rule for clearing the level',
    !!why && why.body.includes(`${lo} to ${hi} hours apart`) && !/\bwait\b|\bmust\b|\bneed/i.test(why.body), why?.body);
}

// ── 7 · a step says "tap" only where a tap works ────────────────────────────
// The guide's overlay catches every tap (ScreenGuide.jsx); only a step with
// `tap` set answers one. In the tours that have such steps (the hub "?" guides,
// the intro tour and the page tours), a step without `tap` that says "tap it"
// teaches a gesture that does nothing: the app looks frozen (review, 2026-12-06).
// "One-tap" (a kind of shortcut) is a word, not an instruction.
{
  const TAP = /(^|[^-\w])tap\b/i;
  const wrong = [];
  for (const [name, steps] of Object.entries(guides)) {
    if (!/hub "\?"|full_intro|page tour/.test(name)) continue;
    steps.forEach((s, i) => { if (!s.tap && TAP.test(`${s.title} ${s.body}`)) wrong.push(`${name}[${i}] "${s.title}"`); });
  }
  check('7 in the tours, only a step that takes a tap says "tap"', !wrong.length, [...new Set(wrong)].slice(0, 8).join('; '));
  check('7 the check can fail', TAP.test('Tap the card to open it.') && TAP.test('Swipe, then tap one.') && !TAP.test('Three one-tap shortcuts.'));

  // The ghost step names the buttons of the screen it shows: the classic reveal
  // reads TAKE THE FIGHT and NOT NOW (data in GhostChallenge.jsx), not ACCEPT.
  const ghostSrc = fs.readFileSync(path.join(ROOT, 'components', 'training-mode', 'GhostChallenge.jsx'), 'utf8');
  const ghost = (G.SCREEN_GUIDES.home || []).find((s) => s.demo === 'ghost');
  const labels = (ghost?.body || '').split('\n').slice(1).map((l) => l.split(':')[0].trim());
  check('7 the classic ghost step names the reveal\'s own buttons', labels.length === 2 && labels.every((l) => new RegExp(`['">]${l}['"<]`).test(ghostSrc)), labels.join(', '));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
