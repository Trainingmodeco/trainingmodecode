import { Zap, Flame, Swords, Dumbbell, Footprints, RotateCw, Activity, Shield } from 'lucide-react';
import ExerciseLoop from './ExerciseLoop';
import { loopFor } from '../data/exerciseLoops';

// One Combat Conditioning drill as a square tile: its looping demo when it has one
// (the library entry's `loop` slug first, then its name), else a designed card in
// the circuit's red with an icon for the kind of drill and, on a big tile, the kind
// in words. Used by the setup's WORKOUTS list and by the player's drill card, so a
// drill looks the same before START and during the circuit.

const RED = '239,68,68';

const KIND = [
  { test: /plyo|power|reaction/i, Icon: Zap, word: 'POWER' },
  { test: /cardio|conditioning|interval/i, Icon: Flame, word: 'CONDITIONING' },
  { test: /combat|strik|bag|shadow/i, Icon: Swords, word: 'FIGHT SKILL' },
  { test: /core|rotation/i, Icon: RotateCw, word: 'CORE' },
  { test: /grip|clinch|strength|carry|upper/i, Icon: Dumbbell, word: 'STRENGTH' },
  { test: /foot|agility|locomotion/i, Icon: Footprints, word: 'FOOTWORK' },
  { test: /durab/i, Icon: Shield, word: 'DURABILITY' },
];

export function ccDrillKind(drill) {
  const cat = String(drill?.category || '');
  return KIND.find((k) => k.test.test(cat)) || { Icon: Activity, word: 'DRILL' };
}

// What a drill asks for, as the list and the cards show it.
export function ccDose(drill) {
  if (!drill) return '';
  return drill.workType === 'timed' ? `${drill.workSeconds || 30} SEC` : `${drill.reps || 10} REPS`;
}

function Placeholder({ drill, px }) {
  const { Icon, word } = ccDrillKind(drill);
  const big = px >= 80;
  return (
    <div data-cc-placeholder="true" style={{
      position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: big ? 6 : 0,
      background: `radial-gradient(ellipse at 50% 38%, rgba(${RED},0.22), rgba(20,2,8,0.92) 74%)`,
    }}>
      <Icon size={Math.max(14, Math.round(px * (big ? 0.3 : 0.42)))} color="#ff8a8a" strokeWidth={1.8} aria-hidden="true"/>
      {big && (
        <span style={{
          font: "700 9px 'Orbitron',sans-serif", letterSpacing: '0.14em', color: '#ffc9c9',
          padding: '0 6px', textAlign: 'center', lineHeight: 1.2,
        }}>{word}</span>
      )}
    </div>
  );
}

export default function CcDrillTile({ drill, size = 44, glow = false, radius }) {
  if (!drill) return null;
  const hasDemo = !!loopFor({ name: drill.name, loop: drill.loop });
  return (
    <ExerciseLoop
      name={drill.name}
      slug={drill.loop || undefined}
      size={size}
      radius={radius}
      glow={glow}
      borderColor={hasDemo ? undefined : `rgba(${RED},0.42)`}
      whenMissing="ghost"
      placeholder={<Placeholder drill={drill} px={typeof size === 'number' ? size : 120}/>}
    />
  );
}
