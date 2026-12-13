import { useRef, useState } from 'react';
import {
  surpriseRushOn, burstsSettingOn, surpriseDemoOn, surpriseDemoLine, planSurpriseRush, burstPool, burstDecision, newBurstSeed,
} from '../data/surpriseRush';

// SURPRISE RUSH in a round runner (FightFocusTimer, ComboCoachActive): the
// session's one burst, planned at START from a seed and kept stable through a
// resume (the seed and `fired` ride the runner's resume snapshot). With the
// switch off it plans nothing and every call below is a no-op.
//   decide(state) -> 'fire' | 'wait' | 'no'   (state as burstDecision's, minus fired/enabled)
//   markFired()   — the line was handed to the coach: never again this session
//   snapshot()    — { seed, fired } for onStateChange
//   lines         — the discipline's pool, for preloadCoachLines at START ([] when off)
export default function useSurpriseRush({ cfg, discipline, roundSecs, initialResumeData }) {
  const [state] = useState(() => {
    const restored = initialResumeData?.burst;
    const seed = Number.isFinite(restored?.seed) ? restored.seed : newBurstSeed();
    if (!surpriseRushOn()) return { seed, plan: null, lines: [] };
    const plan = planSurpriseRush({
      seed, discipline, roundSecs, cfg,
      rushMode: !!cfg?.rushMode, rushPattern: cfg?.rushPattern || 'endRound',
      demo: surpriseDemoOn(), demoLine: surpriseDemoLine(),
    });
    return { seed, plan, lines: plan && burstsSettingOn() ? (burstPool(discipline) || []) : [] };
  });
  const firedRef = useRef(!!initialResumeData?.burst?.fired);
  return {
    plan: state.plan,
    lines: state.lines,
    decide: (s) => (state.plan ? burstDecision(state.plan, { ...s, fired: firedRef.current, enabled: burstsSettingOn() }) : 'no'),
    markFired: () => { firedRef.current = true; },
    snapshot: () => ({ seed: state.seed, fired: firedRef.current }),
  };
}
