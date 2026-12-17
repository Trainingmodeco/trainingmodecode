import { useEffect, useState } from 'react';
import { Swords, Dumbbell, Tent, Gamepad2, ChevronLeft } from 'lucide-react';
import { STYLE } from '../Styles';
import SafeImage from '../SafeImage';
import { HOME, SIDES, head, GOLD_BUTTON } from '../retention/ui/tokens';
import { useGate, GATE_MS, gateSeen, resetGateSession } from '../transitions/GateTransition';

// GATE LOOKS: the owner's "elevator door" stage-gate transition
// (docs/retention/GATE-TRANSITION-CONCEPT.md) on a stand-in hub, as a look
// only: nothing in the real app plays it. A hidden page (/gate-looks, noindex,
// not linked). Each tile plays the gate into a stand-in screen for that area;
// BACK returns without it (the gate is for entering, not leaving); an area entered again this session goes straight in (NO GATE), NEW SESSION forgets them. Speed
// presets, a reduced-motion switch and the light behind the doors (warm dim or white) below.
// ?d=<ms>&rm=1&light=white start with those.
// Locked to one screen (no scroll). window.__gateLooks (play, seek) is the
// capture hook of scripts/gate-looks-capture.mjs.

const DEST = [
  { id: 'fight', label: 'FIGHT MODE', sub: 'Rounds, combos, bag work', icon: Swords, accent: SIDES.fight.accent },
  { id: 'fit', label: 'FIT MODE', sub: 'Workouts and missions', icon: Dumbbell, accent: SIDES.fit.accent },
  { id: 'camp', label: 'TRAINING CAMP', sub: 'A campaign, week by week', icon: Tent, accent: '#ff9a3d' },
  { id: 'arcade', label: 'TRAINING ARCADE', sub: 'Stages, bosses, stars', icon: Gamepad2, accent: '#fde047' },
];
const SPEEDS = [800, GATE_MS, 1400];

function param(k) {
  try { return new URLSearchParams(window.location.search).get(k); } catch { return null; }
}

export default function GateLooks() {
  const [screen, setScreen] = useState(null);
  const [ms, setMs] = useState(() => { const d = Number(param('d')); return SPEEDS.includes(d) ? d : GATE_MS; });
  const [rm, setRm] = useState(() => param('rm') === '1');
  const [light, setLight] = useState(() => (param('light') === 'white' ? 'white' : 'warm'));
  const { gate, gateNode, playing } = useGate({ duration: ms, reduced: rm, light });
  const [, bump] = useState(0);

  useEffect(() => {
    window.__gateLooks = {
      play: (id, seek) => gate(() => setScreen(id), { area: id, always: true, ...(seek ? { seek } : {}) }),
      reset: () => { setScreen(null); resetGateSession(); bump((n) => n + 1); },
    };
    return () => { delete window.__gateLooks; };
  }, [gate]);

  const dest = DEST.find((d) => d.id === screen);
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#07060C', color: HOME.text, fontFamily: HOME.font, display: 'flex', justifyContent: 'center' }}>
      <style>{STYLE}</style>
      <div style={{ width: '100%', maxWidth: 440, height: '100%', display: 'flex', flexDirection: 'column', padding: '14px 16px 12px', boxSizing: 'border-box' }}>
        {dest ? <AreaScreen d={dest} onBack={() => setScreen(null)} /> : <Hub onPick={(id) => gate(() => setScreen(id), { area: id })} disabled={playing} />}
        <Controls ms={ms} setMs={setMs} rm={rm} setRm={setRm} light={light} setLight={setLight} onNewSession={() => { resetGateSession(); bump((n) => n + 1); }} />
      </div>
      {gateNode}
    </div>
  );
}

function Hub({ onPick, disabled }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <SafeImage src="/static/logo-mark.png" alt="" loading="eager" style={{ width: 30, height: 'auto' }} />
        <div style={{ flex: 1 }}>
          <div style={head(15, 700, { color: HOME.gold })}>TRAINING MODE</div>
          <div style={{ fontSize: 11, color: HOME.muted }}>Gate transition · concept preview</div>
        </div>
      </div>
      <div style={{ ...head(11, 600, { color: HOME.soft }), margin: '4px 0 8px' }}>CHOOSE YOUR AREA</div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateRows: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {DEST.map((d) => {
          const I = d.icon;
          return (
            <button key={d.id} type="button" disabled={disabled} onClick={() => onPick(d.id)} data-dest={d.id}
              style={{ all: 'unset', cursor: 'pointer', minHeight: 48, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', borderRadius: 14, background: `linear-gradient(120deg, ${d.accent}33 0%, ${HOME.tile} 65%)`, border: `1px solid ${d.accent}66`, boxSizing: 'border-box' }}>
              <I size={26} color={d.accent} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={head(16, 700, { color: '#fff' })}>{d.label}</div>
                <div style={{ fontSize: 12, color: HOME.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.sub}</div>
              </div>
              {gateSeen(d.id) ? <span style={head(10, 700, { color: HOME.muted, border: `1px solid ${HOME.muted}55`, borderRadius: 6, padding: '3px 6px' })}>NO GATE</span> : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

function AreaScreen({ d, onBack }) {
  const I = d.icon;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', borderRadius: 18, background: `radial-gradient(ellipse at 50% 30%, ${d.accent}40 0%, #0B0914 70%)`, border: `1px solid ${d.accent}55`, padding: 14, boxSizing: 'border-box' }}>
      <button type="button" onClick={onBack} style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, minHeight: 44, minWidth: 44, color: HOME.soft, ...head(12, 600) }}>
        <ChevronLeft size={18} /> BACK
      </button>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center' }}>
        <I size={56} color={d.accent} />
        <div style={head(26, 700, { color: '#fff' })}>{d.label}</div>
        <div style={{ fontSize: 13, color: HOME.muted }}>Stand-in screen. The real area would be here.</div>
      </div>
    </div>
  );
}

function Controls({ ms, setMs, rm, setRm, light, setLight, onNewSession }) {
  const chip = (on) => ({ all: 'unset', cursor: 'pointer', flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10, boxSizing: 'border-box', ...head(12, 700), color: on ? '#1a1206' : HOME.soft, background: on ? GOLD_BUTTON : HOME.chip, border: `1px solid ${on ? 'transparent' : '#3a2f18'}` });
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {SPEEDS.map((s) => (
          <button key={s} type="button" onClick={() => setMs(s)} style={chip(ms === s)} aria-pressed={ms === s}>{(s / 1000).toFixed(1)} s</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" onClick={() => setRm(!rm)} style={chip(rm)} aria-pressed={rm}>{rm ? 'REDUCED' : 'FULL MOTION'}</button>
        <button type="button" onClick={() => setLight(light === 'warm' ? 'white' : 'warm')} style={chip(light === 'white')} aria-pressed={light === 'white'}>LIGHT: {light === 'white' ? 'WHITE' : 'WARM DIM'}</button>
        <button type="button" onClick={onNewSession} style={chip(false)}>NEW SESSION</button>
      </div>
      <div style={{ fontSize: 10, color: HOME.muted, textAlign: 'center' }}>Once per area per session: a second visit goes straight in.</div>
    </div>
  );
}
