import React from 'react';
import { Rewind, FastForward, Play, Pause, Square, Check } from 'lucide-react';

// The one control row of every session player (owner, 2026-12-10):
//   ⏪  ⏯  ⏩  ■      rewind · play/pause · fast forward · stop
// Rewind goes back (to the start of this round, drill or set, or to the previous
// one), fast forward goes on, the middle button pauses and resumes, the red
// square ends the session (the player asks first). `finish` swaps ⏩ for a green
// tick on the last round, as FINISH used to say. Four 52 px buttons fit a 360 px
// phone; under 700 px tall they are 44 px so the column keeps its room.
export const PLAYER_TRANSPORT_CSS = `
.pt-row { display: flex; align-items: center; justify-content: center; gap: 12px; width: 100%; }
.pt-btn { width: var(--pt-btn, 52px); height: var(--pt-btn, 52px); border-radius: 14px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; flex: none; }
.pt-btn:disabled { opacity: 0.4; cursor: default; }
.pt-main { width: var(--pt-main, 68px); height: var(--pt-main, 68px); border-radius: 18px; }
@media (max-height: 700px) { .pt-row { --pt-btn: 44px; --pt-main: 56px; gap: 10px; } }
`;

const SIDE = { border: '1px solid rgba(168,85,247,0.35)', background: '#130e20', color: '#c9a6ff' };

export default function PlayerTransport({
  paused, onRewind, onToggle, onForward, onStop,
  rewindLabel = 'Rewind', forwardLabel = 'Fast forward', stopLabel = 'End session',
  finish = false, rewindDisabled = false, disabled = false, guide = '',
  mainTone, // optional { bg, border, color, glow } to match a player's own skin
}) {
  const g = (k) => (guide ? { 'data-guide': `${guide}-${k}` } : null);
  const tone = mainTone || (paused
    ? { bg: 'linear-gradient(180deg,#ffe574,#eaa62a)', border: 'rgba(255,238,150,0.9)', color: '#2a1400', glow: 'rgba(253,224,71,0.4)' }
    : { bg: 'linear-gradient(180deg,#d8bcff,#a855f7)', border: 'rgba(224,196,255,0.75)', color: '#2a0a45', glow: 'rgba(176,106,255,0.45)' });
  return (
    <div className="pt-row">
      <style>{PLAYER_TRANSPORT_CSS}</style>
      <button type="button" className="pt-btn" {...g('rewind')} onClick={onRewind} disabled={disabled || rewindDisabled} aria-label={rewindLabel} style={SIDE}>
        <Rewind size={22} fill="currentColor" strokeWidth={0} />
      </button>
      <button type="button" className="pt-btn pt-main" {...g('pause')} onClick={onToggle} disabled={disabled} aria-label={paused ? 'RESUME' : 'PAUSE'} style={{
        background: tone.bg, border: `1.5px solid ${tone.border}`, color: tone.color, boxShadow: `0 0 18px ${tone.glow}`,
      }}>
        {paused ? <Play size={28} fill="currentColor" strokeWidth={0} /> : <Pause size={28} fill="currentColor" strokeWidth={0} />}
      </button>
      <button type="button" className="pt-btn" {...g('skip')} onClick={onForward} disabled={disabled} aria-label={finish ? 'FINISH' : forwardLabel} style={finish
        ? { border: '1px solid rgba(34,197,94,0.5)', background: 'rgba(34,197,94,0.1)', color: '#22c55e' } : SIDE}>
        {finish ? <Check size={24} strokeWidth={3} /> : <FastForward size={22} fill="currentColor" strokeWidth={0} />}
      </button>
      <button type="button" className="pt-btn" {...g('stop')} onClick={onStop} disabled={disabled} aria-label={stopLabel} style={{
        border: '1px solid rgba(239,68,68,0.45)', background: 'rgba(239,68,68,0.12)', color: '#ef4444',
      }}>
        <Square size={20} fill="currentColor" strokeWidth={0} />
      </button>
    </div>
  );
}
