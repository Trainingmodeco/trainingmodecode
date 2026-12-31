// Raise a hand to go again: pure rules over MediaPipe pose landmarks (y grows downward).
// 'up' means a wrist clearly above the head; a boxing guard, where the wrists sit by the chin, never counts.
const seen = (p) => !!p && (p.visibility ?? 1) > 0.5
export function handUp(landmarks) {
  const nose = landmarks?.[0], left = landmarks?.[11], right = landmarks?.[12]
  if (!seen(nose) || !seen(left) || !seen(right)) return null
  const neck = (left.y + right.y) / 2 - nose.y
  if (!(neck > 0)) return null
  return [15, 16].some((i) => seen(landmarks[i]) && landmarks[i].y < nose.y - neck * 0.6)
}

// feed(landmarks, now) -> 0..1, how far through the hold. A hand that is already up does nothing until both have been
// down for `armMs`, so the last punch of a round cannot start the next one. A short loss of tracking keeps the hold.
export function createRaise({ armMs = 1200, holdMs = 1000, graceMs = 300 } = {}) {
  let downSince = null, armed = false, upSince = null, lastUp = 0
  return (landmarks, now) => {
    const up = handUp(landmarks)
    if (up === true) {
      downSince = null
      if (!armed) return 0
      upSince ??= now
      lastUp = now
      return Math.min(1, (now - upSince) / holdMs)
    }
    if (upSince !== null && now - lastUp <= graceMs) return Math.min(1, (lastUp - upSince) / holdMs)
    upSince = null
    if (up === null) { downSince = null; return 0 }
    downSince ??= now
    if (now - downSince >= armMs) armed = true
    return 0
  }
}
