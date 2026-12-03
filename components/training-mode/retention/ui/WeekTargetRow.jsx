import { C } from '../../Styles';
import { HOME } from './tokens';
import { WEEK_TARGETS, MAX_FREEZES, WEEKS_PER_FREEZE } from '../../data/weekStreak';

// The weekly target, in Profile's Game Plan card (retention feature 1): its
// "Days per week" row, offering 2 to 6 training days, with what a change does
// (it starts next Monday) and the 1UPs held (the spare lives once called
// freezes). One setting: the same number
// Today's Bout plans with.
//   value:   the target chosen (it holds from next Monday)
//   current: the target this week is judged by
const TEAL = '#2dd4bf';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// The lines this row says, shared with Edit profile's compact Game Plan card
// (Profile.jsx), which lays them out its own way, so the two cannot drift.
export const WEEK_TARGET_HINT = 'Training days a week. Keeps your streak; rest days never break it.';
export const weekTargetNote = (value, current) => (value !== current
  ? `${value} days from Monday. This week stays at ${current}.`
  : `${value} days a week${value === 4 ? ' · recommended' : ''}.`);
export const oneUpNote = (nextFreezeIn) => (nextFreezeIn == null
  ? 'You hold the most there is.'
  : `Next one after ${plural(nextFreezeIn, 'more week')} on target.`);

// The 1UPs held, on one line: "1UP 1 OF 2" and the weeks toward the next one
// as a small bar (Edit profile's Game Plan card title row).
export function OneUpMeter({ freezes = 0, nextFreezeIn = null }) {
  const done = nextFreezeIn == null ? WEEKS_PER_FREEZE : WEEKS_PER_FREEZE - nextFreezeIn;
  return (
    <span role="img" aria-label={`1UP ${freezes} of ${MAX_FREEZES}. ${oneUpNote(nextFreezeIn)}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <span aria-hidden="true" style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', color: HOME.oneUp, whiteSpace: 'nowrap' }}>1UP {freezes} OF {MAX_FREEZES}</span>
      <span aria-hidden="true" style={{ display: 'inline-flex', gap: 2 }}>
        {Array.from({ length: WEEKS_PER_FREEZE }, (_, i) => (
          <span key={i} style={{ width: 8, height: 4, borderRadius: 2, background: i < done ? HOME.oneUp : 'rgba(255,255,255,0.14)' }}/>
        ))}
      </span>
    </span>
  );
}

export default function WeekTargetRow({ value, current, onPick, freezes = 0, nextFreezeIn = null }) {
  const pending = value !== current;
  return (
    <div data-retention="week-target" style={{ background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)' }}>
      <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted, display: 'block' }}>Days per week</span>
      <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 11, color: C.faint, display: 'block', marginBottom: 6, lineHeight: 1.3 }}>
        {WEEK_TARGET_HINT}
      </span>
      <div style={{ display: 'flex', gap: 5 }}>
        {WEEK_TARGETS.map((n) => (
          <button key={n} type="button" aria-pressed={value === n} onClick={() => onPick?.(n)} style={{
            flex: 1, minWidth: 0, padding: '7px 0', borderRadius: 6, border: 'none', cursor: 'pointer',
            fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11,
            background: value === n ? TEAL : 'rgba(255,255,255,0.06)',
            color: value === n ? '#041210' : C.muted,
          }}>{n}</button>
        ))}
      </div>
      <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10.5, color: pending ? '#fde047' : C.faint, marginTop: 6, lineHeight: 1.3 }}>
        {weekTargetNote(value, current)}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', color: HOME.oneUp, whiteSpace: 'nowrap' }}>1UP {freezes} OF {MAX_FREEZES}</span>
        <span style={{ flex: 1, minWidth: 0, fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 10.5, color: C.faint, lineHeight: 1.3 }}>
          {oneUpNote(nextFreezeIn)}
        </span>
      </div>
      {nextFreezeIn != null && (
        <div aria-hidden style={{ display: 'flex', gap: 3, marginTop: 5 }}>
          {Array.from({ length: WEEKS_PER_FREEZE }, (_, i) => (
            <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i < WEEKS_PER_FREEZE - nextFreezeIn ? HOME.oneUp : 'rgba(255,255,255,0.08)' }}/>
          ))}
        </div>
      )}
    </div>
  );
}
