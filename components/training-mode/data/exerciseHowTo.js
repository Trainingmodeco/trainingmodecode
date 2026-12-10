// The tap-to-expand how-to of an exercise loop (shared/LoopHowTo.jsx): the move's name, its kit and target muscles,
// and AT MOST three short bullets: how to set up, how to move, and a tip (a safety point, the mistake to avoid, or an
// easier version). Text only: nothing here is spoken (the coach's lines are recorded clips, CLAUDE.md).
//
// The words live in exerciseHowToText.js, one entry of { setup, move, tips } per key:
//   family:<id>     a movement family of data/exerciseInfo.js (its four cues and two mistakes condensed to three)
//   <library id>    a library exercise that no family covers (written from its coach note)
//   cc:<id>         a Combat Conditioning drill (written from its coaching cue and safety note)
//   name:<loopKey>  a Quick Mission pool move whose name is in no library entry
// An entry may also carry gear and muscles, for a move with no library entry to read them from (a machine in a mission).
// NO_HOW_TO (same file) lists the moves no family's words fit and nobody has written their own for yet: they show their
// name, kit and loop with no bullets, never a wrong bullet.
// scripts/test-loop-howto.mjs fails when any move with a loop has none (unless listed), or more than three, or a bullet
// over 12 words.
import { FIT_MODE_EXERCISES } from '../fit-mode/fitModeExerciseData';
import { CC_EXERCISE_LIBRARY } from './combatConditioningData';
import { exerciseInfo } from './exerciseInfo';
import { loopKey } from './exerciseLoops';
import { equipmentLabel } from '../fit-mode/gearNote';
import { HOW_TO, NO_HOW_TO } from './exerciseHowToText';

export const HOW_TO_LABELS = ['SET UP', 'MOVE', 'TIPS'];
export const HOW_TO_MAX_WORDS = 12;

const stripPrefix = (id) => String(id).replace(/^(mission|quick|program|new):/, '');

let byId = null;
let byName = null;
let ccByName = null;
function index() {
  if (byId) return;
  byId = new Map();
  byName = new Map();
  ccByName = new Map();
  for (const e of FIT_MODE_EXERCISES) {
    if (e.active === false) continue;
    byId.set(String(e.id), e);
    const k = loopKey(e.name);
    if (!byName.has(k)) byName.set(k, e);
  }
  for (const d of CC_EXERCISE_LIBRARY) {
    const k = loopKey(d.name);
    if (!ccByName.has(k)) ccByName.set(k, d);
  }
}

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

// "Easier: Knee Push-Ups." is no tip on Knee Push-Ups itself (a family's text covers its easier member too).
function tidyTip(text, name) {
  const m = /\s*Easier:\s*([^.]+)\.?\s*$/i.exec(text || '');
  if (!m || loopKey(m[1]) !== loopKey(name)) return text;
  return text.slice(0, m.index).trim();
}

function muscleLine(lib, cc) {
  if (lib?.primaryMuscle) return String(lib.primaryMuscle);
  if (cc?.primaryMuscles) return String(cc.primaryMuscles).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 2).join(' · ');
  return '';
}

function gearLine(lib, cc) {
  if (lib) return equipmentLabel(lib);
  if (cc) return Array.isArray(cc.equipment) ? cc.equipment[0] : String(cc.equipment || '');
  return '';
}

// The text entry for a move (anything with an id and/or a name), and where it came from.
export function howToEntry(ex) {
  if (!ex) return null;
  index();
  const id = ex.id != null ? String(ex.id) : '';
  const key = loopKey(ex.name);
  const lib = (id && (byId.get(id) || byId.get(stripPrefix(id)))) || byName.get(key) || null;
  const cc = ccByName.get(key) || null;
  // The most specific words first: the exercise's own, a drill's, a named move's; a family's shared words last.
  const own = [lib && String(lib.id), cc && `cc:${cc.id}`, `name:${key}`].filter(Boolean);
  for (const k of own) if (HOW_TO[k]) return { entry: HOW_TO[k], key: k, lib, cc };
  // No family's words fit this move: its name, kit and loop, and no bullets.
  for (const k of own) if (NO_HOW_TO[k]) return { entry: null, key: k, none: true, lib, cc };
  const fam = exerciseInfo(lib || { name: ex.name }).familyId;
  const fkey = fam ? `family:${fam}` : null;
  const entry = fkey ? HOW_TO[fkey] || null : null;
  return entry ? { entry, key: fkey, lib, cc } : null;
}

// Everything the expanded view shows: { name, gear, muscles, bullets: [{ label, text }] } (bullets 1 to 3; none for a
// move of NO_HOW_TO), or null.
export function howTo(ex) {
  const found = howToEntry(ex);
  const name = String(ex?.name || found?.lib?.name || found?.cc?.name || '');
  if (!found) return null;
  const { entry, lib, cc } = found;
  const texts = entry ? [entry.setup, entry.move, tidyTip(entry.tips, name)] : [];
  const bullets = texts
    .map((text, i) => ({ label: HOW_TO_LABELS[i], text: String(text || '').trim() }))
    .filter((b) => b.text)
    .slice(0, 3);
  return {
    name,
    gear: String(entry?.gear || gearLine(lib, cc) || '').toUpperCase(),
    muscles: String(entry?.muscles || muscleLine(lib, cc) || '').toUpperCase(),
    bullets,
  };
}

export { words as howToWords };
