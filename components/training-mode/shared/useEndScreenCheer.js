import { useEffect } from 'react';
import { speakAsync, lastCoachLine, stopVoiceSession } from '../voiceCoach';
import { getEffectiveVoiceVolume } from '../data/audioEngine';
import { nextCheer } from '../data/coachCheer';

// The coach's cheer on a finished workout's end screen (owner, 2026-12-18):
// one short recorded line (data/coachCheer.js picks it, a different one each
// time), once, as the screen settles (the XP count-up). Audio only.
//
// Said only when:
//   - `active`: the screen is a real finish (MISSION COMPLETE / GOOD WORK, a
//     logged cardio session), never an early END, a failure or VALIDATION FAILED;
//   - the session ran with the coach's voice on: it asked the coach for a line
//     in the last CHEER_RECENT_MS (a session with the voice off asks for none,
//     and that is how every closing line of a session respects the switch);
//   - the coach's volume is not at zero (Settings).
// It queues behind a closing line still playing ("Session complete. Good
// work.") and never repeats the cheer that line said. It is said in the
// recorded voice only (voiceCoach's one-voice rule); the voice is let go after.
export const CHEER_DELAY_MS = 600;
export const CHEER_RECENT_MS = 10 * 60 * 1000;

export function cheerAllowed(now = Date.now()) {
  let vol = 1;
  try { vol = getEffectiveVoiceVolume(); } catch { vol = 1; }
  if (!(vol > 0)) return false;
  const last = lastCoachLine();
  return last.at > 0 && now - last.at <= CHEER_RECENT_MS;
}

export default function useEndScreenCheer(active) {
  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled || !cheerAllowed()) return;
      const line = nextCheer({ lastSaid: lastCoachLine().text });
      speakAsync(line, { priority: 1 })
        .catch(() => {})
        .then(() => { if (!cancelled) stopVoiceSession({ graceful: true }); });
    }, CHEER_DELAY_MS);
    return () => { cancelled = true; clearTimeout(t); };
  }, [active]);
}
