import { useState } from 'react';
import { Flame, Metronome } from 'lucide-react';
import { RushModal } from './RushMode';
import { rushPatternLabel } from './rushSchedule';
import { rushMixLabel } from '../data/rushMoves';
import { beatSpec } from '../data/paceBeat';

// Fight Rounds' RUSH row with the pace beat as its own on/off (owner preview
// only for now, tm_owner_preview). LOOKS: three ways to draw it (`look`), the
// owner picks one; the others go. Behaviour is RushModeRow's: tapping RUSH when
// off opens the Rush modal (mix, timing, pace beat, ACTIVATE), when on turns it
// off; BEAT turns the pace beat on or off right here, only while Rush is on.
// `level` is the session's difficulty, which sets the beat (data/paceBeat).
//   a · one RUSH row, a BEAT pill on its right
//   b · two folder tabs, RUSH | BEAT, side by side
//   c · two 48px tiles, RUSH and BEAT, beside START (no row of their own)
const ORANGE = '#f97316';
const css = `
.rb-hit{transition:filter .18s ease,border-color .18s ease}
.rb-hit:active{transform:scale(0.98)}
@keyframes rb-flames{0%,100%{box-shadow:0 0 10px rgba(239,68,68,0.35)}50%{box-shadow:0 0 18px rgba(249,115,22,0.6)}}
.rb-on{animation:rb-flames 1.6s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){.rb-on{animation:none}}
`;

function beatText(level) {
  const s = beatSpec(level);
  return `${s.level.toUpperCase()} ${s.bpm}`;
}

function Toggle({ on }) {
  return <span aria-hidden="true" className={`tm-toggle ${on ? 'on' : ''}`} style={on ? { background: ORANGE, borderColor: '#ffd6ad', boxShadow: '0 0 12px rgba(249,115,22,0.6)' } : undefined}><span className="tm-toggle-knob"/></span>;
}

export default function RushBeatRow({ rush, onChange, discipline, level, look = 'a' }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(rush?.pattern || 'endRound');
  const [mixSel, setMixSel] = useState(rush?.mix || 'explosive');
  const [beatSel, setBeatSel] = useState(!!rush?.beat);
  const on = !!rush?.on;
  const beat = on && !!rush?.beat;
  const clickRush = () => {
    if (on) { onChange({ ...rush, on: false }); return; }
    setSel(rush?.pattern || 'endRound'); setMixSel(rush?.mix || 'explosive'); setBeatSel(!!rush?.beat); setOpen(true);
  };
  const clickBeat = () => { if (on) onChange({ ...rush, beat: !rush.beat }); };
  const rushSub = on ? `${rushMixLabel(rush.mix)} · ${rushPatternLabel(rush.pattern)}` : 'All-out surges';
  const beatSub = beat ? beatText(level) : on ? 'OFF' : 'WITH RUSH';

  let body;
  if (look === 'b') {
    // Two folder tabs: each its own on/off.
    const tab = (isOn, disabled, Icon, word, sub, onClick, first) => (
      <button type="button" aria-pressed={isOn} aria-disabled={disabled || undefined} className={`rb-hit${isOn ? ' rb-on' : ''}`} onClick={onClick} style={{
        flex: 1, minWidth: 0, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: disabled ? 'default' : 'pointer',
        padding: '0 8px', border: 0, borderRadius: first ? '12px 0 0 0' : '0 12px 0 0', opacity: disabled ? 0.45 : 1,
        background: isOn ? 'linear-gradient(180deg,#5A1E0C 0%,#2A0E08 60%,#160806 100%)' : 'linear-gradient(180deg,#0F0D1C,#08070F)',
        boxShadow: isOn ? `inset 0 1.5px 0 ${ORANGE}, inset 1.5px 0 0 rgba(249,115,22,.6), inset -1.5px 0 0 rgba(249,115,22,.6)` : 'inset 0 0 0 1px rgba(255,255,255,.07)',
        color: isOn ? '#FFD6AD' : '#8E98BC',
      }}>
        <Icon size={16} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0, color: isOn ? '#FFB266' : '#8E98BC' }}/>
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
          <span style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', lineHeight: 1.1 }}>{word}</span>
          <span style={{ font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', color: isOn ? '#FFBF99' : '#6F7699', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{sub}</span>
        </span>
      </button>
    );
    body = (
      <div role="group" aria-label="Rush" style={{ display: 'flex', gap: 2, borderBottom: `1.5px solid ${on ? 'rgba(249,115,22,0.6)' : 'rgba(255,255,255,0.08)'}` }}>
        {tab(on, false, Flame, 'RUSH', on ? 'ON' : 'OFF', clickRush, true)}
        {tab(beat, !on, Metronome, 'BEAT', beatSub, clickBeat, false)}
      </div>
    );
  } else if (look === 'c') {
    // Two 48px tiles beside START: no row of its own, nothing else moves.
    const tile = (isOn, disabled, Icon, word, sub, onClick, label) => (
      <button type="button" aria-pressed={isOn} aria-disabled={disabled || undefined} aria-label={label} className={`rb-hit${isOn ? ' rb-on' : ''}`} onClick={onClick} style={{
        width: 56, height: 48, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, padding: 0, cursor: disabled ? 'default' : 'pointer',
        borderRadius: 12, opacity: disabled ? 0.45 : 1,
        background: isOn ? 'linear-gradient(180deg,#5A1E0C,#2A0E08)' : '#0B0F22', border: `1.5px solid ${isOn ? ORANGE : 'rgba(239,68,68,0.3)'}`,
        color: isOn ? '#FFD6AD' : '#8E98BC',
      }}>
        <Icon size={17} strokeWidth={2} aria-hidden="true" style={{ color: isOn ? '#FFB266' : '#ef4444' }}/>
        <span style={{ font: "700 9.5px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', lineHeight: 1, whiteSpace: 'nowrap' }}>{word}{sub ? <span style={{ color: isOn ? '#FFBF99' : '#6F7699' }}> {sub}</span> : null}</span>
      </button>
    );
    body = (
      <div style={{ display: 'flex', gap: 6 }}>
        {tile(on, false, Flame, 'RUSH', '', clickRush, `Rush ${on ? 'on' : 'off'}`)}
        {tile(beat, !on, Metronome, 'BEAT', beat ? String(beatSpec(level).bpm) : '', clickBeat, `Pace beat ${beat ? `on, ${beatText(level)}` : 'off'}`)}
      </div>
    );
  } else {
    // One RUSH row; the BEAT pill on its right, lit only with Rush on.
    body = (
      <div className={on ? 'rb-on' : undefined} style={{ display: 'flex', alignItems: 'stretch', gap: 6, borderRadius: 12, padding: 0, background: on ? 'linear-gradient(100deg,rgba(239,68,68,0.25),rgba(249,115,22,0.12))' : '#0B0F22', border: `1px solid ${on ? 'rgba(249,115,22,0.75)' : 'rgba(239,68,68,0.25)'}` }}>
        <button type="button" aria-pressed={on} className="rb-hit" onClick={clickRush} style={{ flex: 1, minWidth: 0, minHeight: 48, display: 'flex', alignItems: 'center', gap: 9, padding: '0 6px 0 12px', border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left' }}>
          <Flame size={17} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0, color: on ? '#FFB266' : '#ef4444' }}/>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', color: on ? '#FFD6AD' : '#E6E2F5', lineHeight: 1.15 }}>RUSH {on ? 'ON' : 'OFF'}</span>
            <span style={{ fontSize: 11.5, color: on ? '#FFBF99' : '#8E98BC', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.2 }}>{rushSub}</span>
          </span>
        </button>
        <button type="button" aria-pressed={beat} aria-disabled={!on || undefined} aria-label={`Pace beat ${beat ? 'on' : 'off'}`} className="rb-hit" onClick={clickBeat} style={{
          flexShrink: 0, minWidth: 104, minHeight: 48, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '0 10px', cursor: on ? 'pointer' : 'default',
          borderRadius: '0 11px 11px 0', border: 0, borderLeft: `1px solid ${on ? 'rgba(249,115,22,0.45)' : 'rgba(255,255,255,0.07)'}`,
          background: beat ? 'linear-gradient(180deg,#FFB266,#F97316)' : 'transparent', color: beat ? '#1A0A02' : on ? '#FFBF99' : '#5B6890', opacity: on ? 1 : 0.6,
        }}>
          <Metronome size={16} strokeWidth={2} aria-hidden="true"/>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <span style={{ font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', lineHeight: 1.1 }}>BEAT</span>
            <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{beatSub}</span>
          </span>
        </button>
      </div>
    );
  }

  return (
    <div data-guide="fr-rush" style={{ flexShrink: 0 }}>
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      {body}
      {open && (
        <RushModal
          sel={sel} setSel={setSel} mixSel={mixSel} setMixSel={setMixSel} beatSel={beatSel} setBeatSel={setBeatSel}
          discipline={discipline} onCancel={() => setOpen(false)}
          onActivate={() => { onChange({ on: true, pattern: sel, mix: mixSel, beat: beatSel }); setOpen(false); }}
        />
      )}
    </div>
  );
}
