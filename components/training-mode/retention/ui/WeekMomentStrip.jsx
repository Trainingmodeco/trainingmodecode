import { momentCopy } from '../../data/weekStreak';
import WeekChip from './WeekChip';
import { HOME, RETENTION_CSS } from './tokens';

// The end screen's one quiet strip (retention feature 1), in YOUR PROGRESS:
// the training day this session filled ("TRAINING DAY 3 OF 4 · STREAK KEPT"),
// or the week it completed, with the week chip's new dot popping in; a line
// when a 1UP was earned, and one when it was Today's Bout ("TODAY'S BOUT ·
// +25 XP"). `moment` comes from data/weekStreak sessionMoment; `missionXp` is
// the Today's Bout bonus this session paid (0 or absent when none). The title says the
// day and the target, so the chip beside it leaves out its own "n/4 DAYS"; the
// strip keeps 10 px above the card's "This week" line.
// `compact` (the fight end screens, one screen with every switch on): the title rides in
// YOUR PROGRESS's header as a chip (WeekMomentChip), so the strip is the chip row alone.
export default function WeekMomentStrip({ moment, missionXp = 0, compact = false }) {
  if (!moment && !(missionXp > 0)) return null;
  // The day was already counted: just the mission line.
  if (!moment) {
    return (
      <div data-retention="week-moment" style={{ borderTop: '1px solid rgba(176,106,255,0.18)', paddingTop: 7, marginBottom: 10 }}>
        <span style={{ font: "800 8.5px 'Orbitron',sans-serif", letterSpacing: '0.08em', color: '#8fe8ac' }}>✓ TODAY&apos;S BOUT · +{missionXp} XP</span>
      </div>
    );
  }
  const copy = momentCopy(moment);
  const complete = moment.kind !== 'kept';
  return (
    <div data-retention="week-moment" className="rt-anim" style={compact ? { marginBottom: 6, animation: 'rt-rise .45s .2s both' } : {
      borderTop: '1px solid rgba(176,106,255,0.18)', paddingTop: 8, marginBottom: 10, animation: 'rt-rise .45s .2s both',
    }}>
      <style dangerouslySetInnerHTML={{ __html: RETENTION_CSS }}/>
      {!compact && (
        <div style={{ font: "800 9px 'Orbitron',sans-serif", letterSpacing: '0.08em', lineHeight: 1.35, color: complete ? '#fde047' : '#f5e9ff' }}>
          <span aria-hidden style={{ marginRight: 5 }}>{complete ? '🏆' : '🔥'}</span>{copy.title}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: compact ? 0 : 7 }}>
        <WeekChip days={moment.days} done={moment.done} target={moment.target} streak={moment.streak} freezes={moment.freezes || 0} pop={moment.popIndex} count={false}/>
        {/* Balanced, so a two-line sentence never leaves one word on its own line. */}
        <div style={{ flex: 1, minWidth: 0, font: "600 10px 'Rajdhani',sans-serif", color: '#c4a4d8', lineHeight: 1.3, textWrap: 'balance' }}>{copy.sub}</div>
      </div>
      {(copy.freeze || missionXp > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 7 }}>
          {copy.freeze && <span data-retention="oneup-earned" style={{ font: "800 8.5px 'Orbitron',sans-serif", letterSpacing: '0.08em', color: HOME.oneUp, animation: 'rt-pop .5s .9s both' }}>{copy.freeze}</span>}
          {missionXp > 0 && <span style={{ font: "800 8.5px 'Orbitron',sans-serif", letterSpacing: '0.08em', color: '#8fe8ac' }}>✓ TODAY&apos;S BOUT · +{missionXp} XP</span>}
        </div>
      )}
    </div>
  );
}

// The strip's title as a small chip for YOUR PROGRESS's header line (WeekMomentStrip compact).
export function WeekMomentChip({ moment }) {
  if (!moment) return null;
  const copy = momentCopy(moment);
  const complete = moment.kind !== 'kept';
  return (
    <span data-retention="week-moment-chip" style={{
      display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px', borderRadius: 99,
      border: `1px solid ${complete ? 'rgba(253,224,71,0.45)' : 'rgba(176,106,255,0.4)'}`, background: 'rgba(176,106,255,0.1)',
      font: "800 7.5px 'Orbitron',sans-serif", letterSpacing: '0.08em', lineHeight: 1.3, color: complete ? '#fde047' : '#f5e9ff',
    }}><span aria-hidden>{complete ? '🏆' : '🔥'}</span>{copy.title}</span>
  );
}
