import { useState } from 'react';
import { HEAD, BODY, MUTED, GOLD, VIOLET, VIOLET_TEXT } from './FitSetupKit';

// Small setup controls for the simplified Quick Mission and Workout maker
// (switches simplify.qm, simplify.builder): a one-line slider and a strip of
// short chips, each with its label on the same line as its value, so a page of
// them fits one phone screen with room to spare.

const css = `
input.cc-range[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 24px; margin: 0; background: transparent; cursor: pointer; touch-action: pan-y; }
input.cc-range[type=range]:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; border-radius: 6px; }
input.cc-range[type=range]::-webkit-slider-runnable-track { height: 6px; border-radius: 3px;
  background: linear-gradient(90deg, ${GOLD} calc(var(--p) * 100%), rgba(157,108,255,.28) calc(var(--p) * 100%)); }
input.cc-range[type=range]::-moz-range-track { height: 6px; border-radius: 3px; background: rgba(157,108,255,.28); }
input.cc-range[type=range]::-moz-range-progress { height: 6px; border-radius: 3px; background: ${GOLD}; }
input.cc-range[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%;
  background: #FFE9A8; border: 2px solid ${GOLD}; box-shadow: 0 0 10px rgba(242,190,69,.5); }
input.cc-range[type=range]::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #FFE9A8; border: 2px solid ${GOLD}; }
input.cc-range[type=range].dim { opacity: .55; }
.cc-scale { --cc-gap: 12px; --cc-chip: 34px; --cc-row: 36px; }
@media (max-height: 760px) { .cc-scale { --cc-gap: 9px; } }
@media (min-height: 800px) { .cc-scale { --cc-gap: 16px; --cc-chip: 40px; --cc-row: 40px; } }
@media (min-height: 900px) { .cc-scale { --cc-gap: 24px; --cc-chip: 44px; --cc-row: 48px; } }
.cc-chip { transition: border-color .18s ease, background .18s ease, color .18s ease; }
.cc-chip:not([aria-checked="true"]):not([aria-disabled="true"]):hover, .cc-chip:not([aria-checked="true"]):not([aria-disabled="true"]):focus-visible { border-color: ${VIOLET} !important; color: #fff !important; }
`;
export const CompactStyle = () => <style dangerouslySetInnerHTML={{ __html: css }}/>;

const labelStyle = { font: `700 11px ${HEAD}`, letterSpacing: '0.14em', textTransform: 'uppercase', color: MUTED };

// value: a number in [min, max]. onLive(v) while the knob moves (v null when the
// gesture ends with nothing to commit), onCommit(v) when it is let go or a key
// moved it. Without onLive every move commits. `text(v)` says the value; `ticks`
// are marks under the track: a number sits at its value, words spread evenly.
export function CompactSlider({ label, value, min, max, step = 1, text, ticks, onLive, onCommit, dim, disabled, guide, ariaLabel }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value;
  const p = max > min ? (shown - min) / (max - min) : 0;
  const commit = () => { if (draft != null) { const v = draft; setDraft(null); onCommit(v); } };
  return (
    <div data-guide={guide} style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={labelStyle}>{label}</span>
        <span style={{ font: `700 15px ${HEAD}`, letterSpacing: '0.06em', color: disabled ? MUTED : GOLD, whiteSpace: 'nowrap' }}>{text ? text(shown) : shown}</span>
      </div>
      <input type="range" className={`cc-range${dim ? ' dim' : ''}`} min={min} max={max} step={step} value={shown} disabled={disabled}
        aria-label={ariaLabel || label} aria-valuetext={text ? String(text(shown)) : undefined} style={{ '--p': p, height: 24 }}
        onChange={(e) => { const v = Number(e.target.value); if (onLive) { setDraft(v); onLive(v); } else onCommit(v); }}
        onPointerUp={commit} onTouchEnd={commit} onKeyUp={commit} onBlur={commit}/>
      {ticks && (
        <div aria-hidden="true" style={{ position: 'relative', height: 13, marginTop: -1 }}>
          {ticks.map((t, i) => {
            const at = typeof t === 'number' ? (t - min) / (max - min) : i / Math.max(1, ticks.length - 1);
            const near = ticks.every((u, j) => Math.abs((typeof u === 'number' ? (u - min) / (max - min) : j / Math.max(1, ticks.length - 1)) - p) >= Math.abs(at - p));
            return <span key={t} style={{ position: 'absolute', top: 0, left: `calc(9px + ${at} * (100% - 18px))`, transform: `translateX(${i === 0 && at === 0 ? '-9px' : i === ticks.length - 1 && at === 1 ? 'calc(-100% + 9px)' : '-50%'})`, font: `600 10px ${BODY}`, color: near ? '#fff' : '#7D7799', whiteSpace: 'nowrap' }}>{t}</span>;
          })}
        </div>
      )}

    </div>
  );
}

// options: [{ id, label, off? }]; value: an id (or ids with multi). A chip
// with `off` is dimmed and does nothing.
export function CompactChips({ label, right, options, value, onPick, multi, guide, height = 'var(--cc-chip, 34px)' }) {
  const isOn = (id) => (multi ? (value || []).includes(id) : value === id);
  return (
    <div data-guide={guide} style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
      {label && (
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <span style={labelStyle}>{label}</span>{right}
        </div>
      )}
      <div role={multi ? 'group' : 'radiogroup'} aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {options.map((o) => {
          const on = isOn(o.id);
          return (
            <button key={o.id} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on ? 'true' : 'false'} aria-disabled={o.off ? 'true' : undefined}
              className="cc-chip" onClick={o.off ? undefined : () => onPick(o.id)} style={{
                flex: '1 1 auto', height, padding: '0 10px', borderRadius: 8, cursor: o.off ? 'default' : 'pointer', opacity: o.off ? 0.4 : 1,
                background: on ? 'rgba(157,108,255,0.24)' : '#16131F', border: `1px solid ${on ? VIOLET : 'rgba(255,255,255,0.08)'}`,
                color: on ? '#fff' : VIOLET_TEXT, font: `700 11px ${HEAD}`, letterSpacing: '0.1em', textTransform: 'uppercase', whiteSpace: 'nowrap',
              }}>{o.label}</button>
          );
        })}
      </div>
    </div>
  );
}
