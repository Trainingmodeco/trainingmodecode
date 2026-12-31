// Night Shift's camera setup, the same guidance as Pad Work (owner, 2026-12-26): step in, back up, move to the middle
// of the circle, and every body point in view before a set can start: face, neck, shoulders, torso, elbows, hands,
// pelvis, knees and toes. The camera gives no neck or torso point, so those two are read from their neighbours.
// Pure: one frame of landmarks in ([x, y, z, visibility], x not yet mirrored), one verdict out.
const seen = (lm, i) => { const p = lm?.[i]; return !!p && p[3] >= (i >= 29 ? .42 : .45) && p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1 }
const either = (lm, a) => seen(lm, a) || seen(lm, a + 1)
const POINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]

export const PARTS = ['Face', 'Neck', 'Shoulders', 'Torso', 'Elbows', 'Hands', 'Pelvis', 'Knees', 'Toes']
// `say` is a recorded clip key (audio.mjs); '' is silent.
const ADVICE = {
  none: ['red', 'STEP INTO VIEW', 'Face the camera, with a light in front of you.', 'step_in'],
  far: ['red', 'BACK UP A LITTLE', 'Leave room around your head and your feet.', 'back_up'],
  right: ['yellow', 'MOVE A LITTLE TO YOUR RIGHT', 'Follow the picture: stand in the middle of the circle.', 'move_right'],
  left: ['yellow', 'MOVE A LITTLE TO YOUR LEFT', 'Follow the picture: stand in the middle of the circle.', 'move_left'],
  Face: ['yellow', 'SHOW YOUR FACE', 'Keep your head in the picture.', 'face'],
  Hands: ['yellow', 'BRING BOTH HANDS INTO VIEW', 'Shoulders, elbows and hands in the picture.', 'hands'],
  Knees: ['yellow', 'SHOW BOTH KNEES', 'Tilt the phone down or step back.', 'knees'],
  Toes: ['yellow', 'SHOW YOUR FEET', 'Step back or tilt the phone down until your toes are in.', 'back_up'],
  Pelvis: ['yellow', 'BACK UP A LITTLE', 'Keep your head through your hips in the picture.', 'back_up'],
}

export function framing(lm, move, aspect = .75) {
  // Facing the camera, both sides of every pair must show. Turned side on (the push-up view, or a squat seen from
  // the side) the far side is behind the body where no camera sees it, so the near side is enough.
  const wide = seen(lm, 11) && seen(lm, 12) ? Math.abs(lm[11][0] - lm[12][0]) * aspect : 0
  const tall = Math.abs(((lm?.[23]?.[1] ?? 0) + (lm?.[24]?.[1] ?? 0)) / 2 - ((lm?.[11]?.[1] ?? 0) + (lm?.[12]?.[1] ?? 0)) / 2)
  const floor = move === 'PUSHUP' || wide < tall * .45
  const pair = (a) => (floor ? either(lm, a) : seen(lm, a) && seen(lm, a + 1))
  const face = seen(lm, 0), shoulders = pair(11), pelvis = pair(23)
  const has = { Face: face, Neck: face && either(lm, 11), Shoulders: shoulders, Torso: shoulders && pelvis, Elbows: pair(13), Hands: pair(15), Pelvis: pelvis, Knees: pair(25), Toes: pair(31) }
  const parts = PARTS.map((name) => ({ name, seen: has[name] }))
  const pts = POINTS.filter((i) => seen(lm, i)).map((i) => [1 - lm[i][0], lm[i][1]]) // mirrored, like the preview
  const out = (key) => { const [level, prompt, tip, say] = ADVICE[key]; return { parts, level, prompt, tip, say, offset, ok: false } }
  let offset = 0
  if (pts.length < 3) return out('none')
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const center = !floor && seen(lm, 11) && seen(lm, 12) ? 1 - (lm[11][0] + lm[12][0]) / 2 : (minX + maxX) / 2
  offset = Math.max(-1, Math.min(1, (center - .5) * 2.4)) // -1 far left of the picture, 0 the middle of the circle
  if (maxY - minY > .93 || maxX - minX > .93) return out('far')
  if (center < .34 || (minX < .03 && center < .47)) return out('right')
  if (center > .66 || (maxX > .97 && center > .53)) return out('left')
  const missing = ['Pelvis', 'Face', 'Hands', 'Knees', 'Toes'].find((k) => !has[k]) || (!has.Elbows || !has.Shoulders ? 'Hands' : '')
  if (missing) return out(missing)
  return { parts, level: 'green', prompt: '', tip: '', say: '', offset, ok: true }
}
