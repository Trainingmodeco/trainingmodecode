// Every line Pad Work says, as the recorded coach's bank keys (public/voice/<voice>/manifest.json). The packager copies
// these clips to padwork/voice/{f,m}/ and stops if one is missing; the page plays them instead of the phone's speech
// engine. A new spoken line in the page needs its phrase here (scripts/test-motion-arcade.mjs checks the strike names,
// the framing prompts and the defense calls against this list).
export const PAD_LINES = [
  // strikes
  'jab', 'cross', 'lead hook', 'rear hook', 'lead uppercut', 'rear uppercut', 'rear body shot', 'overhand', 'lead body hook',
  'lead teep', 'rear teep', 'lead low kick', 'rear low kick', 'lead body kick', 'rear body kick', 'lead high kick', 'rear high kick',
  'switch kick', 'hook kick', 'question mark kick', 'lead knee', 'rear knee', 'flying knee', 'lead elbow', 'rear elbow',
  'spinning back elbow', 'spinning backfist', 'superman punch',
  // defense calls
  'check lead kick', 'check rear kick', 'slip left', 'slip right', 'cover left', 'cover right', 'duck the hook', 'block the jab', 'block the cross',
  // the round
  'counter', 'hit', 'next', 'go', 'warm up', '3', '2', '1',
  // camera setup
  'step into view', 'back up a little', 'move a little to your right', 'move a little to your left', 'show your face',
  'bring both hands into view', 'show both knees', 'hold your guard', 'almost there', 'good', 'get ready',
  // after a camera round
  'great work', 'raise your hand to go again',
]

export const clipKey = (phrase) => phrase.replace(/[^a-z0-9]+/g, '-')

// A line of the page ('Counter. Lead hook', 'WARM-UP!') -> the phrases to play, in order. Unknown phrases are left out.
const ALIASES = { 'next cue': 'next' }
export function phrases(line) {
  return String(line).toLowerCase().split(/[.!?,]+/)
    .map((s) => s.replace(/-/g, ' ').replace(/\s+/g, ' ').trim())
    .map((s) => ALIASES[s] ?? s)
    .filter((s) => PAD_LINES.includes(s))
}
