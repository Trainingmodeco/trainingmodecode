// Combat Conditioning generator audit — runs every meaningful setup
// combination through the real generator and reports duplicates,
// discipline / difficulty / equipment mismatches, and preset overlap.
//
// This is a black-box audit against the actual mission the athlete would
// see when they tap START CIRCUIT. Nothing here reads the generator's
// internals — it consumes the same shape App.jsx does.

import fs from 'node:fs';
import { generateCombatConditioningMission, ccRepMs, ccCountsReps, CC_DEFAULT_SEC_PER_REP, CC_WARMUP_CHOICES, CC_WARMUP_DEFAULT, snapCcWarmup } from '../components/training-mode/data/combatConditioningGenerator.js';
import {
  CC_EXERCISE_LIBRARY,
  CC_PREBUILT_WORKOUTS,
  CC_RANDOMIZER_RULES,
} from '../components/training-mode/data/combatConditioningData.js';

// The exact strings the setup screen passes to onStart, straight from
// CombatConditioningSetup.jsx.
const STYLES     = ['Boxing', 'Kickboxing / Muay Thai', 'MMA'];
const DIFFS      = ['Easy', 'Normal', 'Hard', 'Advanced'];
const EQUIP_TIER = { NONE: 'Bodyweight', BAG: 'Bags & Combat Gear', WEIGHTS: 'Basic Gym' };
const EQUIPS     = ['NONE', 'BAG', 'WEIGHTS'];
const PRESETS    = ['gas-tank', 'power', 'strike-strength', 'fight-athlete'];

// Equipment tier definitions have to match the ones inside the generator —
// they live inside the module so we mirror them here for the audit.
const EQUIPMENT_TIERS = {
  Bodyweight: ['Bodyweight'],
  'Basic Gym': ['Bodyweight', 'Light Dumbbells', 'Kettlebell', 'Resistance Band', 'Dumbbells/Kettlebells', 'Jump Rope', 'Dip Station', 'Pull-Up Bar'],
  'Bags & Combat Gear': ['Bodyweight', 'Heavy Bag', 'Speed Bag', 'Light Dumbbells', 'Timer', 'Rope/String', 'Dummy/Sandbag', 'Sandbag', 'Towel/Gi', 'Agility Ladder', 'Cones'],
};
function equipmentAllowed(exercise, tierName) {
  const tier = EQUIPMENT_TIERS[tierName];
  if (!tier) return true;
  const lib = CC_EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === exercise.name.toLowerCase());
  if (!lib) return true; // fallback drills — we can't check
  const eq = String(lib.equipment || '').toLowerCase();
  return tier.some(t => eq.includes(t.toLowerCase()) || t.toLowerCase().includes(eq));
}
function disciplineOk(exercise, styleKey) {
  const lib = CC_EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === exercise.name.toLowerCase());
  if (!lib) return true;
  const rules = CC_RANDOMIZER_RULES[styleKey] || CC_RANDOMIZER_RULES['All-Around'];
  // Whole names, not substrings: 'kickboxing' contains 'boxing'.
  const allowed = rules.allowedTags.map(a => a.toLowerCase());
  return lib.disciplineTags.some(t => allowed.includes(t.toLowerCase()));
}
function difficultyOk(exercise, requested) {
  const order = ['Easy', 'Normal', 'Hard', 'Advanced'];
  const lib = CC_EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === exercise.name.toLowerCase());
  if (!lib) return true;
  return Math.abs(order.indexOf(lib.difficulty) - order.indexOf(requested)) <= 1;
}

// Build the same config object the setup screen builds.
function buildConfig({ style, difficulty, equipment, focus, rounds = 5, workSec = 40, restSec = 15 }) {
  return {
    style,
    duration: Math.round((rounds * (workSec + restSec)) / 60),
    difficulty,
    equipment: EQUIP_TIER[equipment],
    format: 'Auto',
    voiceOn: true, formPreviewOn: true, cadenceCount: true,
    cadencePreset: 'moderate', cadenceMs: 2000,
    cardioAddon: null,
    rounds, workSec, restSec,
    focus,
    blend: 50,
    warmupMin: 0,
  };
}

const failures = [];
const notes = [];
let missionsRun = 0;
let missionsClean = 0;

// The randomizer rules are keyed by exact discipline strings. The
// generator normalises "Kickboxing / Muay Thai" (spaces) to
// "Kickboxing/Muay Thai" (no spaces), so we check the same normalisation
// here — every style the setup screen sends must reach a real rule.
function normalizeStyleKey(s) {
  const cleaned = String(s).replace(/\s*\/\s*/g, '/').trim().toLowerCase();
  return Object.keys(CC_RANDOMIZER_RULES).find(k => k.toLowerCase() === cleaned);
}
for (const s of STYLES) {
  const resolved = normalizeStyleKey(s);
  if (!resolved) failures.push({
    what: 'discipline key mismatch',
    style: s,
    detail: `Setup sends "${s}" but no key in CC_RANDOMIZER_RULES resolves to it. Keys: ${Object.keys(CC_RANDOMIZER_RULES).join(', ')}.`,
  });
}

// Run the cartesian product and inspect each mission.
for (const style of STYLES) {
  for (const difficulty of DIFFS) {
    for (const equipment of EQUIPS) {
      for (const focus of PRESETS) {
        missionsRun++;
        const cfg = buildConfig({ style, difficulty, equipment, focus });
        let m;
        try { m = generateCombatConditioningMission(cfg); }
        catch (e) {
          failures.push({ what: 'generator threw', style, difficulty, equipment, focus, detail: e.message });
          continue;
        }
        // §1 no duplicate drill names within a session
        const names = m.drills.map(d => d.name);
        const dupes = names.filter((n, i) => names.indexOf(n) !== i);
        if (dupes.length) {
          failures.push({ what: 'duplicate drill', style, difficulty, equipment, focus, detail: `${[...new Set(dupes)].join(', ')} in ${m.missionName}` });
        }
        // §2 equipment respected
        const oobEquip = m.drills.filter(d => !equipmentAllowed(d, EQUIP_TIER[equipment]));
        if (oobEquip.length) {
          failures.push({ what: 'equipment out of tier', style, difficulty, equipment, focus, detail: `${oobEquip.map(d => d.name).join(', ')} shouldn't be in a ${equipment} session` });
        }
        // §3 discipline respected
        const oobDisc = m.drills.filter(d => !disciplineOk(d, style));
        if (oobDisc.length) {
          failures.push({ what: 'discipline mismatch', style, difficulty, equipment, focus, detail: `${oobDisc.map(d => d.name).join(', ')} not tagged for ${style}` });
        }
        // §3b a Boxing session never carries a kick or knee drill
        if (style === 'Boxing') {
          const kicks = m.drills.filter(d => /kick|knee|muay/i.test(d.name));
          if (kicks.length) failures.push({ what: 'kick or knee drill in Boxing', style, difficulty, equipment, focus, detail: kicks.map(d => d.name).join(', ') });
        }
        // §4 difficulty within ±1
        const oobDiff = m.drills.filter(d => !difficultyOk(d, difficulty));
        if (oobDiff.length) {
          notes.push({ what: 'difficulty gap', style, difficulty, equipment, focus, detail: `${oobDiff.map(d => d.name).join(', ')} more than one difficulty tier off ${difficulty}` });
        }
        // §4b Easy and Normal never get an Advanced drill, and a prebuilt
        // never names only other styles (a "Universal/Boxing" circuit is a
        // boxing circuit for an MMA athlete).
        if (difficulty === 'Easy' || difficulty === 'Normal') {
          const adv = m.drills.filter(d => {
            const lib = CC_EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === d.name.toLowerCase());
            return lib && lib.difficulty === 'Advanced';
          });
          if (adv.length) failures.push({ what: 'advanced drill at ' + difficulty, style, difficulty, equipment, focus, detail: `${adv.map(d => d.name).join(', ')} in ${m.missionName}` });
        }
        if (m.sourceType === 'prebuilt') {
          const pre = CC_PREBUILT_WORKOUTS.find(w => w.id === m.sourceId);
          const own = style.split('/').map(x => x.trim().toLowerCase());
          const tags = String(pre.discipline).toLowerCase().split('/').map(x => x.trim());
          if (!tags.some(t => own.includes(t)) && !tags.every(t => t === 'universal')) {
            failures.push({ what: 'prebuilt for another style', style, difficulty, equipment, focus, detail: `${pre.id} (${pre.discipline})` });
          }
          const gap = Math.abs(DIFFS.indexOf(pre.difficulty) - DIFFS.indexOf(difficulty));
          if (gap > 1) failures.push({ what: 'prebuilt more than a step off', style, difficulty, equipment, focus, detail: `${pre.id} (${pre.difficulty})` });
        }
        // §5 must have at least 3 drills to be a real circuit
        if (m.drills.length < 3) {
          failures.push({ what: 'thin circuit', style, difficulty, equipment, focus, detail: `only ${m.drills.length} drills — not a real workout` });
        }
        if (!dupes.length && !oobEquip.length && !oobDisc.length && m.drills.length >= 3) missionsClean++;
      }
    }
  }
}

// §4c Longer sessions are where the Advanced prebuilt used to win for a
// beginner, so sweep the clock on Easy and Normal with full gear.
for (const style of STYLES) {
  for (const difficulty of ['Easy', 'Normal']) {
    for (const focus of PRESETS) {
      for (let rounds = 4; rounds <= 30; rounds += 2) {
        const cfg = { ...buildConfig({ style, difficulty, equipment: 'WEIGHTS', focus, rounds }), equipment: 'Full Gym' };
        const m = generateCombatConditioningMission(cfg);
        const adv = m.drills.filter(d => {
          const lib = CC_EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === d.name.toLowerCase());
          return lib && lib.difficulty === 'Advanced';
        });
        if (adv.length) failures.push({ what: 'advanced drill at ' + difficulty, style, difficulty, equipment: 'Full Gym', focus, detail: `${adv.map(d => d.name).join(', ')} in ${m.missionName} (${rounds} rounds)` });
      }
    }
  }
}

// §6 preset overlap: for a fixed style/difficulty/equipment, do the four
// presets produce meaningfully different sessions? If two presets return
// the same drill set, the picker's promise is fake.
const overlapReport = [];
for (const style of STYLES) {
  for (const difficulty of ['Normal', 'Hard']) {
    for (const equipment of EQUIPS) {
      const sets = {};
      for (const focus of PRESETS) {
        const cfg = buildConfig({ style, difficulty, equipment, focus });
        // Run three times per focus to average across the shuffle — a single
        // run can share drills by chance even when the profile is different.
        const combined = new Set();
        for (let i = 0; i < 3; i++) {
          const m = generateCombatConditioningMission(cfg);
          m.drills.forEach(d => combined.add(d.name));
        }
        sets[focus] = combined;
      }
      // Pairwise overlap: if two presets share > 60% of drills, we flag it.
      for (let i = 0; i < PRESETS.length; i++) {
        for (let j = i+1; j < PRESETS.length; j++) {
          const a = sets[PRESETS[i]], b = sets[PRESETS[j]];
          const inter = [...a].filter(x => b.has(x)).length;
          const union = new Set([...a, ...b]).size;
          const ratio = union ? inter/union : 0;
          if (ratio > 0.6) {
            overlapReport.push({ style, difficulty, equipment, a: PRESETS[i], b: PRESETS[j], ratio: ratio.toFixed(2), sharedCount: inter });
          }
        }
      }
    }
  }
}

// §7 every rep drill is counted by the coach and ends by itself (owner, 2026-12-08: "it should be
// counted, not have to rely on saying done"). A drill that is not cadence-safe, or is done at its own
// pace, carries its own safe seconds a rep, and no cadence counts it faster than that.
for (const e of CC_EXERCISE_LIBRARY) {
  const ownPace = !e.isCadenceSafe || e.isManualDone;
  if (e.workType === 'Reps' && ownPace && !(Number(e.secPerRep) >= 1.5 && Number(e.secPerRep) <= 6)) {
    failures.push({ what: 'rep drill without a safe pace', style: '-', difficulty: e.difficulty, equipment: e.equipment, focus: '-', detail: `${e.name} (${e.id}) needs secPerRep between 1.5 and 6` });
  }
  if (e.secPerRep != null && !(Number(e.secPerRep) >= 1.5 && Number(e.secPerRep) <= 6)) {
    failures.push({ what: 'safe pace out of range', style: '-', difficulty: e.difficulty, equipment: e.equipment, focus: '-', detail: `${e.name}: ${e.secPerRep}` });
  }
}
const pace = { 'Kettlebell Swings': 2, 'Box Jumps': 3, 'Medicine Ball Slams': 3, 'Dummy Slams': 3, 'Medicine Ball Rotational Throw': 3, 'Bodyweight Dips': 3, 'Pull-Ups': 3, 'Hanging Leg Raises': 3, 'Trap Bar Deadlift': 4, 'Hang Clean': 4 };
for (const [name, sec] of Object.entries(pace)) {
  const e = CC_EXERCISE_LIBRARY.find((x) => x.name === name);
  if (!e || e.secPerRep !== sec) failures.push({ what: 'safe pace not as judged', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: `${name} should count at ${sec} s a rep (has ${e?.secPerRep})` });
}
let repDrillsSeen = 0, ownPaceSeen = 0;
for (const style of STYLES) for (const difficulty of DIFFS) for (const equipment of [...EQUIPS, 'FULL']) for (const focus of PRESETS) {
  const cfg = buildConfig({ style, difficulty, equipment: equipment === 'FULL' ? 'WEIGHTS' : equipment, focus });
  if (equipment === 'FULL') cfg.equipment = 'Full Gym';
  for (let k = 0; k < 4; k++) {
    const m = generateCombatConditioningMission(cfg);
    for (const d of m.drills) {
      if (d.workType === 'timed') {
        if (!(d.workSeconds > 0)) failures.push({ what: 'timed drill without a time', style, difficulty, equipment, focus, detail: d.name });
        continue;
      }
      repDrillsSeen++;
      if (!ccCountsReps(d)) failures.push({ what: 'rep drill not counted', style, difficulty, equipment, focus, detail: d.name });
      if (!(d.reps > 0)) failures.push({ what: 'rep drill without reps', style, difficulty, equipment, focus, detail: d.name });
      const lib = CC_EXERCISE_LIBRARY.find((e) => e.name === d.name);
      if (!d.isCadenceSafe || d.isManualDone) {
        ownPaceSeen++;
        const floor = Math.round((lib?.secPerRep || CC_DEFAULT_SEC_PER_REP) * 1000);
        if (d.secPerRep !== (lib?.secPerRep ?? null)) failures.push({ what: 'safe pace not carried to the drill', style, difficulty, equipment, focus, detail: d.name });
        for (const cad of [250, 1000, 1500, 2000, 3000, 6000]) {
          if (ccRepMs(d, cad) < floor || ccRepMs(d, cad) !== Math.max(cad, floor)) failures.push({ what: 'own-pace drill counted too fast', style, difficulty, equipment, focus, detail: `${d.name} at cadence ${cad} ms: ${ccRepMs(d, cad)} ms` });
        }
      } else {
        for (const cad of [250, 1000, 2000, 3000]) if (ccRepMs(d, cad) !== cad) failures.push({ what: 'cadence-safe drill off the cadence', style, difficulty, equipment, focus, detail: `${d.name} at ${cad}: ${ccRepMs(d, cad)}` });
      }
    }
  }
}
if (!ownPaceSeen) failures.push({ what: 'no own-pace rep drill dealt', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: 'the sweep must reach a manual-done or not cadence-safe rep drill' });
// A drill the library does not know (a prebuilt names it) is timed; a rep drill with no safe pace of its own gets the default.
if (ccRepMs({ workType: 'reps', isCadenceSafe: false }, 500) !== CC_DEFAULT_SEC_PER_REP * 1000) failures.push({ what: 'default safe pace', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: String(ccRepMs({ workType: 'reps' }, 500)) });

// §8 the WARM-UP row: OFF, 5, 10, 15; 5 for an athlete who never chose; anything else snaps to the nearest.
{
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!same(CC_WARMUP_CHOICES, [0, 5, 10, 15])) failures.push({ what: 'warm-up choices', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: JSON.stringify(CC_WARMUP_CHOICES) });
  if (CC_WARMUP_DEFAULT !== 5) failures.push({ what: 'warm-up default', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: String(CC_WARMUP_DEFAULT) });
  const want = [[0, 0], [1, 0], [2, 0], [3, 5], [5, 5], [7, 5], [8, 10], [12, 10], [13, 15], [15, 15], [20, 15], [60, 15], [null, 5], [undefined, 5], ['x', 5], [-4, 0]];
  for (const [inp, out] of want) if (snapCcWarmup(inp) !== out) failures.push({ what: 'warm-up snap', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: `${inp} gave ${snapCcWarmup(inp)}, wanted ${out}` });
}

// §9 the loop hook: a library entry's optional `loop` is a slug of the loop manifest, and the
// generator copies it (and the category) onto every drill it deals from that entry.
{
  const manifest = JSON.parse(fs.readFileSync(new URL('../components/training-mode/data/exerciseLoops.manifest.json', import.meta.url), 'utf8'));
  for (const e of CC_EXERCISE_LIBRARY) {
    if (e.loop != null && !manifest.loops[e.loop]) failures.push({ what: 'loop slug not in the manifest', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: `${e.name}: ${e.loop}` });
  }
  const probe = Object.keys(manifest.loops)[0];
  const saved = CC_EXERCISE_LIBRARY.map((e) => e.loop);
  try {
    CC_EXERCISE_LIBRARY.forEach((e) => { e.loop = probe; });
    let checked = 0;
    for (const focus of PRESETS) for (const equipment of EQUIPS) {
      const m = generateCombatConditioningMission(buildConfig({ style: 'MMA', difficulty: 'Hard', equipment, focus }));
      for (const d of m.drills) {
        const lib = CC_EXERCISE_LIBRARY.find((e) => e.name === d.name);
        if (!lib) continue;
        checked++;
        if (d.loop !== probe) failures.push({ what: 'loop slug not copied to the drill', style: 'MMA', difficulty: 'Hard', equipment, focus, detail: d.name });
        if (d.category !== lib.category) failures.push({ what: 'category not copied to the drill', style: 'MMA', difficulty: 'Hard', equipment, focus, detail: d.name });
      }
    }
    if (!checked) failures.push({ what: 'loop hook unchecked', style: '-', difficulty: '-', equipment: '-', focus: '-', detail: 'no library drill dealt' });
  } finally {
    CC_EXERCISE_LIBRARY.forEach((e, i) => { if (saved[i] === undefined) delete e.loop; else e.loop = saved[i]; });
  }
}

console.log(`\nCombat Conditioning generator audit`);
console.log(`─────────────────────────────────────────`);
console.log(`Sessions generated: ${missionsRun}`);
console.log(`Sessions clean:     ${missionsClean}`);
console.log(`Failures:           ${failures.length}`);
console.log(`Difficulty notes:   ${notes.length}`);
console.log(`Preset overlaps:    ${overlapReport.length}`);
console.log(`Rep drills checked: ${repDrillsSeen} (${ownPaceSeen} at their own safe pace), all counted by the coach`);
console.log();

const groups = {};
for (const f of failures) { (groups[f.what] = groups[f.what] || []).push(f); }
for (const key of Object.keys(groups)) {
  console.log(`━━ ${key} ━━ (${groups[key].length})`);
  const seen = new Set();
  for (const f of groups[key].slice(0, 8)) {
    const line = `  ${f.style} | ${f.difficulty} | ${f.equipment} | ${f.focus} → ${f.detail}`;
    if (seen.has(line)) continue; seen.add(line);
    console.log(line);
  }
  if (groups[key].length > 8) console.log(`  … (${groups[key].length - 8} more)`);
  console.log();
}

if (overlapReport.length) {
  console.log(`━━ preset overlap > 60% ━━`);
  for (const o of overlapReport.slice(0, 12)) {
    console.log(`  ${o.style} | ${o.difficulty} | ${o.equipment} — ${o.a} vs ${o.b} = ${o.ratio} (${o.sharedCount} shared)`);
  }
  if (overlapReport.length > 12) console.log(`  … (${overlapReport.length - 12} more)`);
  console.log();
}

process.exit(failures.length ? 1 : 0);
