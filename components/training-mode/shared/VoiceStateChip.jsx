import { useEffect, useState } from 'react';
import { getCoachDebug, onSpeechHealth } from '../voiceCoach';
import { voiceChipOn } from '../data/voiceChipFlag';

// What the coach voice is doing on THIS phone, above START on the setup screens.
// Owner-only: it renders nothing unless the chip was switched on (voiceChipFlag).
// It is also the "what is loaded and what is not" view: the manifest, the hot
// clips decoded, clips downloaded, and whether the phone's own engine works.
function stateOf(d) {
  if (d.status === 'loading' || d.status === 'none') return { tone: '#fde047', label: 'LOADING COACH…' };
  if (d.status !== 'ready') return d.engineSilent || d.engineDead
    ? { tone: '#ff6b6b', label: 'BEEPS ONLY · COACH VOICE UNAVAILABLE' }
    : { tone: '#fb923c', label: 'PHONE VOICE ONLY · RECORDED COACH NOT LOADED' };
  if (!d.hotReady) return { tone: '#fde047', label: 'COACH LOADING · COUNT-IN NOT READY' };
  return { tone: '#7CFFB2', label: 'COACH READY' };
}

export default function VoiceStateChip() {
  const [on] = useState(() => voiceChipOn());
  const [d, setD] = useState(() => getCoachDebug());
  useEffect(() => {
    if (!on) return undefined;
    const tick = () => setD(getCoachDebug());
    const off = onSpeechHealth(tick);
    const t = setInterval(tick, 1000);
    tick();
    return () => { off(); clearInterval(t); };
  }, [on]);
  if (!on) return null;
  const s = stateOf(d);
  const line = [
    d.voice,
    d.count ? `${d.count} clips (v${d.version})` : 'no manifest',
    `hot ${d.hotReady ? 'ready' : 'not ready'}`,
    `decoded ${d.decoded}`,
    `downloaded ${d.downloaded}`,
    d.engineFound ? (d.engineDead || d.engineSilent ? 'phone engine dead' : 'phone engine ok') : 'no phone engine',
    d.unheard ? `${d.unheard} lines unheard` : null,
  ].filter(Boolean).join(' · ');
  return (
    <div data-testid="voice-chip" role="status" style={{ margin: '8px 0', padding: '8px 12px', borderRadius: 12, border: `1px solid ${s.tone}`, background: 'rgba(12,2,24,0.8)' }}>
      <div style={{ color: s.tone, font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em' }}>● {s.label}</div>
      <div style={{ color: 'rgba(255,255,255,0.6)', font: "600 10px 'Barlow',system-ui,sans-serif", marginTop: 3, lineHeight: 1.35 }}>{line}</div>
    </div>
  );
}
