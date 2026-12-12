// The simplified first run (switch simplify.onboarding): one question, then two
// that follow its answer, and every path saved as the answers the app already
// reads (data/profileOptions GOALS / LEVELS / DISCIPLINE_CHOICES), so Home's
// pick, the beginner checks, the Practice posters and the discipline tabs keep
// working. Name, age, height and weight are not asked: Profile keeps them, and
// every reader already falls back when they are empty (DEFAULT_PROFILE).
// Checked by scripts/test-firstrun.mjs.
import { DISCIPLINE_CHOICES } from './profileOptions';

export const PATHS = [
  { id: 'fit', label: 'Get Fit', desc: 'Get stronger, fitter or leaner' },
  { id: 'fight', label: 'Learn to Fight', desc: 'Boxing, kickboxing, Muay Thai, MMA' },
  { id: 'both', label: 'Both', desc: 'Fight skills and fitness together' },
  { id: 'unsure', label: 'Not Sure Yet', desc: 'We\'ll start you with a mix' },
];

const DISC_DESC = { Boxing: 'Hands, head movement', Kickboxing: 'Punches and kicks', 'Muay Thai': 'Eight limbs, clinch', MMA: 'Strikes and takedowns' };
const DISC = DISCIPLINE_CHOICES.map((d) => ({ label: d, desc: DISC_DESC[d] || '', discipline: d }));
const lv = (labels, descs) => ['Beginner', 'Some Training', 'Experienced', 'Advanced'].map((experience, i) => ({ label: labels[i], desc: descs[i], experience }));

// Per path: question 2 and question 3. Each choice carries the saved values it sets.
export const QUESTIONS = {
  fit: [
    { title: 'What\'s your main goal?', choices: [
      { label: 'Get Stronger', desc: 'Build muscle and power', goal: 'Build Strength' },
      { label: 'Lose Weight', desc: 'Lean out, burn more each week', goal: 'Lose Weight' },
      { label: 'Build Cardio', desc: 'Runs and intervals', goal: 'Get Fit' },
      { label: 'Feel Better', desc: 'Move more, feel good', goal: 'Get Fit' },
    ] },
    { title: 'How often do you work out now?', choices: lv(['Not Yet', '1 or 2 Times a Week', '3+ Times a Week', 'Every Day'], ['Starting from zero', 'Now and then', 'Most weeks', 'Athlete or coach']) },
  ],
  fight: [
    { title: 'Which style do you want to learn?', choices: DISC },
    { title: 'How much {d} have you done?', choices: lv(['None', 'A Few Classes', 'Train Regularly', 'Compete or Coach'], ['Brand new', 'Know the basics', 'Drill or spar most weeks', 'Fights or teaches']) },
  ],
  both: [
    { title: 'Which fight style?', choices: DISC },
    { title: 'How much have you trained?', choices: lv(['Beginner', 'Some Training', 'Experienced', 'Advanced'], ['New to training', 'A few months in', 'Trains most weeks', 'Competes or coaches']) },
  ],
  unsure: [
    { title: 'What sounds most fun?', choices: [
      { label: 'Hitting Pads or a Bag', desc: 'Punches and kicks', goal: 'Learn Combat Basics' },
      { label: 'Getting Stronger', desc: 'Push-ups, squats, power', goal: 'Build Strength' },
      { label: 'A Good Sweat', desc: 'Cardio and intervals', goal: 'Get Fit' },
      { label: 'A Bit of Everything', desc: 'Mix it up', goal: 'Train Like a Fighter' },
    ] },
    { title: 'How active are you right now?', choices: lv(['Not Very', 'Somewhat', 'Pretty Active', 'Very Active'], ['Starting fresh', 'Move a few times a week', 'Train most weeks', 'Athlete or coach']) },
  ],
};

// The goal a path saves when its own questions name none: Learn to Fight is the
// combat goal (Train Like a Fighter once they already train most weeks, so they
// skip the beginner lessons), Both the fight-plus-conditioning goal.
const PATH_GOAL = { fight: 'Learn Combat Basics', both: 'Build Fight Conditioning' };

export const questionTitle = (q, a2) => q.title.replace('{d}', a2 || 'fighting');

// path + the labels picked for questions 2 and 3 → the profile fields to merge,
// in the shape the old questionnaire saved ({ goal, experience, specialty, discipline? }).
export function firstRunProfile(path, a2, a3) {
  const qs = QUESTIONS[path];
  if (!qs) return null;
  const c2 = qs[0].choices.find((c) => c.label === a2);
  const c3 = qs[1].choices.find((c) => c.label === a3);
  if (!c2 || !c3) return null;
  const experience = c3.experience;
  let goal = c2.goal || PATH_GOAL[path];
  if (path === 'fight' && (experience === 'Experienced' || experience === 'Advanced')) goal = 'Train Like a Fighter';
  const discipline = c2.discipline || '';
  return { goal, experience, specialty: discipline ? discipline.toUpperCase() : '', ...(discipline ? { discipline } : {}) };
}
