#!/usr/bin/env node
// Combat Conditioning: the owner's Prison Fighter routines (data/combatConditioningData
// CC_PRISON_ROUTINES). Each runs as written: the bag for 3 minutes, then its five
// stations at their reps (80 a round), Shadowbox Rounds when the equipment has no
// heavy bag, every name an exercise of a library, and none of it reaching the four
// circuit presets.   npm run -s test:cc-prison
import fs from 'node:fs';
import { CC_PRISON_ROUTINES, CC_PREBUILT_WORKOUTS, CC_EXERCISE_LIBRARY, CC_PRESET_POOLS } from '../components/training-mode/data/combatConditioningData.js';
import { generateCombatConditioningMission as deal, dealPresetWorkout } from '../components/training-mode/data/combatConditioningGenerator.js';
import { FIT_MODE_EXERCISES } from '../components/training-mode/fit-mode/fitModeExerciseData.js';
import { planDetail } from '../components/training-mode/data/voiceClips.js';

let pass = 0, fail = 0;
const eq = (a, b, msg) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log(`  FAIL ${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); } };

const SPEC = {
  'prison-classic': [['Push-Ups', 20], ['Sit-Ups', 20], ['Squats', 20], ['Burpees', 10], ['Crunches', 10]],
  'prison-blitz': [['Push-Ups', 20], ['Inverted Rows', 20], ['Mountain Climbers', 20], ['Squats', 10], ['Hanging Knee Raises', 10]],
  'prison-kickstorm': [['Squats', 20], ['Calf Raises', 20], ['Glute Bridges', 20], ['Reverse Lunges', 10], ['Dead Bugs', 10]],
  'prison-gauntlet': [['Push-Ups', 20], ['Step-Ups', 20], ['Reverse Crunches', 20], ['Inverted Rows', 10], ['Burpees', 10]],
  'prison-mma': [['Push-Ups', 20], ['Squats', 20], ['High Knees', 20], ['Sprawls', 10], ['Inverted Rows', 10]],
  'prison-cellblock': [['Mountain Climbers', 20], ['Prison Squats', 20], ['Shoulder Taps', 20], ['Bear Crawls', 10], ['Flutter Kicks', 10]],
  'prison-lockdown': [['Wide Squats', 20], ['Reverse Lunges', 20], ['Calf Raises', 20], ['Jump Squats', 10], ['Single-Leg Glute Bridges', 10]],
  'prison-solitary': [['Wide Push-Ups', 20], ['Superman Banana Rolls', 20], ['Leg Raises', 20], ['Diamond Push-Ups', 10], ['Reverse Snow Angels', 10]],
  'prison-yard': [['Push-Ups', 20], ['Lunges', 20], ['Russian Twists', 20], ['Inchworm Push-Ups', 10], ['Glute Bridges', 10]],
  'prison-fightnight': [['Knuckle Push-Ups', 20], ['Squats', 20], ['Heel Touches', 20], ['Sprawls', 10], ['Bird Dogs', 10]],
};
const banks = ['female', 'male'].map((v) => ({ v, clips: Object.assign(Object.create(null), JSON.parse(fs.readFileSync(new URL(`../public/voice/${v}/manifest.json`, import.meta.url), 'utf8')).clips) }));
const known = new Set([...CC_EXERCISE_LIBRARY.map((e) => e.name), ...FIT_MODE_EXERCISES.filter((e) => e.active !== false).map((e) => e.name)]);
eq(CC_PRISON_ROUTINES.map((r) => r.id), Object.keys(SPEC), 'ten routines');
for (const r of CC_PRISON_ROUTINES) {
  for (const s of r.stations) eq(known.has(s.name), true, `${r.id}: ${s.name} is a library exercise`);
  for (const s of r.stations) for (const b of banks) eq(planDetail(b, s.name).missing, [], `${r.id}: ${s.name} has a ${b.v} clip`);
  eq(new Set(r.stations.map((s) => s.name)).size, 5, `${r.id}: no station twice`);
  for (const [equipment, bag] of [['Bags & Combat Gear', 'Round-Based Bag Work'], ['Any', 'Round-Based Bag Work'], ['Bodyweight', 'Shadowbox Rounds'], ['Basic Gym', 'Shadowbox Rounds']]) {
    for (const rounds of [5, 6, 7, 8, 9, 10]) {
      const m = deal({ focus: 'prison', routine: r.id, style: 'Boxing', difficulty: 'Easy', equipment, rounds, workSec: 40, restSec: 0 });
      eq(m.missionName, r.title, `${r.id}: name`);
      eq(m.totalRounds, rounds, `${r.id}: ${rounds} rounds`);
      eq([m.drills[0].name, m.drills[0].workType, m.drills[0].workSeconds], [bag, 'timed', 180], `${r.id} ${equipment}: 3 minutes of bag work`);
      eq(m.drills.slice(1).map((d) => [d.name, d.reps]), SPEC[r.id], `${r.id}: stations and reps at every intensity`);
      eq(m.drills.slice(1).reduce((a, d) => a + d.reps, 0) * rounds, 80 * rounds, `${r.id}: ${80 * rounds} target reps`);
      eq(m.drills.every((d) => d.restSeconds > 0), true, `${r.id}: no zero rest (the player waits for a change)`);
    }
  }
  eq(deal({ focus: 'prison', routine: r.id, equipment: 'Any', rounds: 10, restSec: 60 }).drills.at(-1).restSeconds, 60, `${r.id}: REST is the rest between rounds`);
}
// The four presets never deal a routine; the prebuilts are untouched.
eq(CC_PREBUILT_WORKOUTS.some((w) => /prison/i.test(w.id)), false, 'routines are not prebuilts');
for (const focus of ['gas-tank', 'power', 'strike-strength', 'fight-athlete']) for (const equipment of ['Bodyweight', 'Bags & Combat Gear']) {
  const m = deal({ focus, style: 'Boxing', difficulty: 'Normal', equipment, duration: 20, rounds: 5, workSec: 40, restSec: 15 });
  eq(m.sourceType !== 'prison' && !CC_PRISON_ROUTINES.some((r) => r.title === m.missionName), true, `${focus}: still its own circuit`);
}
// Pools: every preset keeps its own workout and gets 2-3 routines; every routine is in one pool.
eq(Object.keys(CC_PRESET_POOLS), ['gas-tank', 'power', 'strike-strength', 'fight-athlete'], 'a pool per preset');
for (const [id, pool] of Object.entries(CC_PRESET_POOLS)) {
  eq(pool[0], 'original', `${id}: keeps its own workout`);
  eq(pool.length >= 3 && pool.length <= 4, true, `${id}: 2-3 routines`);
}
eq(Object.values(CC_PRESET_POOLS).flat().filter((x) => x !== 'original').sort(), CC_PRISON_ROUTINES.map((r) => r.id).sort(), 'all ten routines placed once');
// The deal: seeded, every entry of a pool comes up, stable for the same draw.
const seeded = (seed) => { let x = seed; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; };
for (const [id, pool] of Object.entries(CC_PRESET_POOLS)) {
  const seen = new Set();
  const r = seeded(11);
  for (let i = 0; i < 400; i++) seen.add(dealPresetWorkout(id, r) || 'original');
  eq([...seen].sort(), [...pool].sort(), `${id}: random deal covers the pool`);
  eq(dealPresetWorkout(id, seeded(5)), dealPresetWorkout(id, seeded(5)), `${id}: same draw, same workout`);
  eq(dealPresetWorkout(id, () => 0), null, `${id}: the first slot is the preset's own workout`);
  eq(dealPresetWorkout(id, () => 0.9999), pool.at(-1), `${id}: the last slot`);
}
eq(dealPresetWorkout('nope', Math.random), null, 'an unknown preset deals its own workout');
console.log(`cc prison routines: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
