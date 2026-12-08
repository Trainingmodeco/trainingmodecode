import MANIFEST from './exerciseLoops.manifest.json';

// Exercise loops: the looping avatar demo of a move (tight-cropped 480x480 h264 videos, no sound), made by the Loop
// Factory (exercise-loops/factory) and exported by scripts/build-exercise-loops.mjs. Nothing here downloads anything: the
// app asks for a loop's file only when a screen that shows it is open (shared/ExerciseLoop.jsx).
//
// Which loop shows an exercise:
//   1. its id, when the manifest knows it (library exercises, programs, missions: the ids the Loop Board matched), else
//   2. its name through loopKey (Quick Mission pools, missions and Combat Conditioning drills have no ids).
// An exercise with no loop gets null, and every screen has a designed look for that: never an error, never a broken box.

// Where the files live. The default is this site (public/static/exercise-loops, served by the CDN one file at a time).
// EXPO_PUBLIC_LOOPS_URL moves them to another host (a storage bucket, a CDN) without a code change: the store builds use it.
export const LOOP_BASE = String(process.env.EXPO_PUBLIC_LOOPS_URL || '/static/exercise-loops').replace(/\/+$/, '');

// One key for a name: lower case, no brackets, letters and digits only, a trailing s dropped from words over three letters
// (Push-Ups and Push-Up, Squats and Squat). scripts/build-exercise-loops.mjs holds the same function; test-exercise-loops.mjs
// fails when they differ.
export function loopKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .join(' ');
}

const stripPrefix = (id) => String(id).replace(/^(mission|quick|program|new):/, '');

// The loop for an exercise: { slug, url, seconds } or null. `ex` is anything with an id and/or a name, and may name
// its loop outright with `loop` (a slug of the manifest, e.g. a Combat Conditioning library entry's `loop` field):
// that slug wins when the manifest holds it, and is ignored when it does not.
export function loopFor(ex) {
  if (!ex) return null;
  const id = ex.id != null ? String(ex.id) : '';
  const named = ex.loop && MANIFEST.loops[ex.loop] ? String(ex.loop) : null;
  const slug = named || (id && (MANIFEST.byId[id] || MANIFEST.byId[`mission:${id}`] || MANIFEST.byId[`quick:${id}`] || MANIFEST.byId[`program:${id}`]))
    || (id && MANIFEST.byId[stripPrefix(id)])
    || MANIFEST.byName[loopKey(ex.name)]
    || null;
  const meta = slug ? MANIFEST.loops[slug] : null;
  if (!meta) return null;
  return { slug, url: `${LOOP_BASE}/${slug}.mp4?h=${meta.h}`, seconds: meta.d || 0 };
}

export const hasLoop = (ex) => !!loopFor(ex);
export const loopCount = () => Object.keys(MANIFEST.loops).length;
