#!/usr/bin/env node
// Combat Conditioning: the owner's Prison Fighter routines (data/combatConditioningData
// CC_PRISON_ROUTINES). Each runs as written: the bag for 3 minutes, then its five
// stations at their reps (80 a round), Shadowbox Rounds when the equipment has no
// heavy bag, every name an exercise of a library, and none of it reaching the four
// circuit presets.   npm run -s test:cc-prison
import { CC_PRISON_ROUTINES, CC_PREBUILT_WORKOUTS, CC_EXERCISE_LIBRARY } from '../components/training-mode/data/combatConditioningData.js';
import { generateCombatConditioningMission as deal } from '../components/training-mode/data/combatConditioningGenerator.js';
import { FIT_MODE_EXERCISES } from '../components/training-mode/fit-mode/fitModeExerciseData.js';

let pass = 0, fail = 0;
const eq = (a, b, msg) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log(`  FAIL ${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); } };

const SPEC = {
  'prison-classic': [['Push-Ups', 20], ['Sit-Ups', 20], ['Squats', 20], ['Burpees', 10], ['Crunches', 10]],
  'prison-blitz': [['Push-Ups', 20], ['Inverted Rows', 20], ['Mountain Climbers', 20], ['Squats', 10], ['Hanging Knee Raises', 10]],
  'prison-kickstorm': [['Squats', 20], ['Calf Raises', 20], ['Glute Bridges', 20], ['Reverse Lunges', 10], ['Dead Bugs', 10]],
  'prison-gauntlet': [['Push-Ups', 20], ['Step-Ups', 20], ['Reverse Crunches', 20], ['Inverted Rows', 10], ['Burpees', 10]],
  'prison-mma': [['Push-Ups', 20], ['Squats', 20], ['High Knees', 20], ['Sprawls', 10], ['Inverted Rows', 10]],
};
const known = new Set([...CC_EXERCISE_LIBRARY.map((e) => e.name), ...FIT_MODE_EXERCISES.filter((e) => e.active !== false).map((e) => e.name)]);
eq(CC_PRISON_ROUTINES.map((r) => r.id), Object.keys(SPEC), 'five routines');
for (const r of CC_PRISON_ROUTINES) {
  for (const s of r.stations) eq(known.has(s.name), true, `${r.id}: ${s.name} is a library exercise`);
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
console.log(`cc prison routines: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
