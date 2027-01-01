import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { ARC } from '../retention/ui/tokens';
import { KINDS, OPTIONS, DEFAULT_PICKS, clipLabel, loadPicks, savePicks, picksText, prefetch, decodeAll, unlock, playClip, setVolume, status } from './uiSounds';

// Hidden sound board (docs/sound/SOUND-BOARD.md): real controls that play the sound picked in the
// drop-down next to them. Concept only; nothing here changes a real screen.

const GOLD = '#fde047';
const card = { borderRadius: 12, padding: '4px 10px 6px', background: 'rgba(124,58,237,0.10)', border: '1px solid rgba(176,106,255,0.28)', display: 'flex', flexDirection: 'column', gap: 4 };
const head = { font: `700 9px ${ARC.head}`, color: '#c9a6ff', letterSpacing: '0.14em' };
const row = { display: 'flex', alignItems: 'center', gap: 8 };
const btn = { minHeight: 44, minWidth: 44, borderRadius: 10, border: '1px solid rgba(253,224,71,0.5)', background: 'rgba(253,224,71,0.08)', color: '#fff7c2', font: `800 13px ${ARC.head}`, letterSpacing: '0.04em', cursor: 'pointer', padding: '0 12px', touchAction: 'manipulation' };
const sel = { minHeight: 44, borderRadius: 10, border: '1px solid rgba(176,106,255,0.5)', background: '#140425', color: '#e9d5ff', font: `600 13px ${ARC.body}`, padding: '0 6px', minWidth: 0 };

function Pick({ kind, picks, onPick, style, label }) {
  return (
    <select aria-label={`${label || KINDS[kind].label} sound`} value={picks[kind]} onChange={(e) => onPick(kind, e.target.value)} style={{ ...sel, ...style }}>
      {OPTIONS[kind].map(([group, names]) => (
        <optgroup key={group} label={group}>
          {names.map((n) => <option key={n} value={n}>{clipLabel(n)}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

const TABS = ['FIGHT', 'FIT', 'CARDIO'];

export default function SoundBoard() {
  const [picks, setPicks] = useState(DEFAULT_PICKS);
  const [tab, setTab] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [modal, setModal] = useState(false);
  const [peek, setPeek] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const inputRef = useRef(null);
  const picksRef = useRef(picks);
  picksRef.current = picks;

  useEffect(() => {
    const p = loadPicks();
    setPicks(p);
    prefetch();
    if (typeof window !== 'undefined') window.__tmSoundBoard = status;
    // First tap anywhere: create/resume the context and decode every clip.
    const first = () => { decodeAll(); setVolume(picksRef.current.volume); };
    document.addEventListener('pointerdown', first, { once: true, capture: true });
    return () => document.removeEventListener('pointerdown', first, { capture: true });
  }, []);

  // Phone keyboards send no useful keydown; beforeinput says what the key did.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return undefined;
    const onBefore = (e) => {
      const p = picksRef.current;
      if (/^delete/.test(e.inputType)) playClip(p.del, 'del');
      else if (/^insert/.test(e.inputType)) {
        const d = e.data || '';
        if (d.endsWith(' ')) playClip(p.space, 'space');
        else playClip(p.key, 'key');
      }
    };
    const onKey = (e) => { if (e.key === 'Backspace' && !el.value) playClip(picksRef.current.del, 'del'); };
    el.addEventListener('beforeinput', onBefore);
    el.addEventListener('keydown', onKey);
    return () => { el.removeEventListener('beforeinput', onBefore); el.removeEventListener('keydown', onKey); };
  }, []);

  const update = (next) => { setPicks(next); savePicks(next); };
  const onPick = (kind, name) => { unlock(); update({ ...picks, [kind]: name }); playClip(name, kind); };
  const play = (kind) => playClip(picks[kind], kind);

  const copy = async () => {
    const t = picksText(picks);
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = t; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
      } catch { ok = false; }
    }
    setNote(ok ? 'Copied. Paste it to Claude.' : t);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.32), transparent 60%), #080012', color: '#fff', overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
      <div style={{ maxWidth: 440, margin: '0 auto', padding: '8px 16px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
        <div style={{ ...row, justifyContent: 'space-between' }}>
          <div style={{ font: `900 16px ${ARC.head}`, color: GOLD, letterSpacing: '0.06em' }}>SOUND BOARD</div>
          <label style={{ ...row, gap: 6, font: `600 12px ${ARC.body}`, color: '#c4a4d8' }}>
            Vol
            <input aria-label="Master volume" type="range" min={0} max={100} value={Math.round(picks.volume * 100)}
              onChange={(e) => { const v = Number(e.target.value) / 100; setVolume(v); update({ ...picks, volume: v }); }}
              style={{ width: 110, height: 44, accentColor: GOLD }} />
          </label>
        </div>

        <section style={card}>
          <div style={head}>TAB TICK</div>
          <div style={row}>
            <div role="tablist" style={{ ...row, gap: 4, flex: 1, minWidth: 0 }}>
              {TABS.map((t, i) => (
                <button key={t} role="tab" aria-selected={tab === i} onPointerDown={() => { if (tab !== i) play('tab'); }} onClick={() => setTab(i)}
                  style={{ ...btn, flex: 1, padding: 0, fontSize: 11, border: 'none', borderBottom: `3px solid ${tab === i ? GOLD : 'transparent'}`, borderRadius: 6, background: tab === i ? 'rgba(253,224,71,0.12)' : 'transparent', color: tab === i ? GOLD : '#a89cc6' }}>{t}</button>
              ))}
            </div>
            <Pick kind="tab" picks={picks} onPick={onPick} style={{ width: 118 }} />
          </div>
        </section>

        <section style={card}>
          <div style={head}>KEY TICKS (TYPE BELOW)</div>
          <input aria-label="Line to say" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type here: letters, space, delete" autoComplete="off" autoCorrect="off" spellCheck={false}
            style={{ minHeight: 44, borderRadius: 10, border: '1px solid rgba(176,106,255,0.5)', background: '#0d0219', color: '#fff', font: `600 15px ${ARC.body}`, padding: '0 10px', outline: 'none' }} />
          <div style={{ ...row, gap: 6 }}>
            {[['key', 'ABC'], ['space', 'SPACE'], ['del', 'DEL']].map(([k, l]) => (
              <div key={k} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ font: `700 8px ${ARC.head}`, color: '#a89cc6', letterSpacing: '0.1em' }}>{l}</span>
                <Pick kind={k} picks={picks} onPick={onPick} style={{ width: '100%' }} />
              </div>
            ))}
          </div>
        </section>

        <section style={card}>
          <div style={head}>SELECT</div>
          <div style={row}>
            <div style={{ ...row, gap: 4, flex: 1 }}>
              {['EASY', 'HARD'].map((t, i) => (
                <button key={t} aria-pressed={picked === i} onPointerDown={() => play('select')} onClick={() => setPicked(i)}
                  style={{ ...btn, flex: 1, fontSize: 11, padding: 0, background: picked === i ? 'linear-gradient(135deg,#fde047,#f59e0b)' : btn.background, color: picked === i ? '#0a0014' : btn.color }}>{t}</button>
              ))}
            </div>
            <Pick kind="select" picks={picks} onPick={onPick} style={{ width: 118 }} />
          </div>
        </section>

        <section style={card}>
          <div style={head}>OPEN POP-UP · OPEN SOUND, THEN X SOUND</div>
          <div style={row}>
            <button onPointerDown={() => play('open')} onClick={() => setModal(true)} style={{ ...btn, flex: 1, fontSize: 11, padding: '0 6px' }}>OPEN</button>
            <Pick kind="open" picks={picks} onPick={onPick} style={{ width: 104 }} />
            <Pick kind="close" picks={picks} onPick={onPick} style={{ width: 104 }} />
          </div>
        </section>

        <section style={card}>
          <div style={head}>BACK ARROW</div>
          <div style={row}>
            <button aria-label="Back" onPointerDown={() => play('back')} style={{ ...btn, padding: 0, width: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ChevronLeft size={22} color="#fff7c2" aria-hidden /></button>
            <span style={{ flex: 1, font: `600 12px ${ARC.body}`, color: '#a89cc6' }}>Back</span>
            <Pick kind="back" picks={picks} onPick={onPick} style={{ width: 118 }} />
          </div>
        </section>

        <section style={card}>
          <div style={head}>OPEN + CLOSE IN ONE (0.5 S)</div>
          <div style={row}>
            <button onPointerDown={() => { play('combo'); setPeek(true); setTimeout(() => setPeek(false), 500); }} style={{ ...btn, flex: 1, fontSize: 11 }}>{peek ? 'PEEK!' : 'QUICK PEEK'}</button>
            <Pick kind="combo" picks={picks} onPick={onPick} style={{ width: 118 }} />
          </div>
        </section>

        <div style={{ ...row, gap: 6 }}>
          <button onClick={copy} style={{ ...btn, flex: 1, fontSize: 11, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', border: 'none' }}>COPY MY PICKS</button>
          <button onClick={() => { update({ ...DEFAULT_PICKS }); setVolume(DEFAULT_PICKS.volume); setNote('Back to defaults.'); }} style={{ ...btn, flex: 1, fontSize: 11 }}>RESET</button>
        </div>
        {note ? <div role="status" style={{ font: `600 12px ${ARC.body}`, color: '#d9cff0', whiteSpace: 'pre-wrap', textAlign: 'center' }}>{note}</div> : null}
      </div>

      {modal && (
        <div onClick={() => { playClip(picks.close, 'close'); setModal(false); }} style={{ position: 'fixed', inset: 0, background: 'rgba(4,0,10,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div role="dialog" aria-label="Pop-up" onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: 340, borderRadius: 18, padding: '22px 16px 18px', background: 'linear-gradient(180deg,#140425,#0a0116)', border: '1px solid rgba(253,224,71,0.45)', boxShadow: '0 0 40px rgba(124,58,237,0.35)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <button aria-label="Close" onPointerDown={() => play('close')} onClick={() => setModal(false)}
              style={{ position: 'absolute', top: 4, right: 4, width: 44, height: 44, borderRadius: 22, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><X size={22} color="#e9d5ff" aria-hidden /></button>
            <div style={{ font: "700 8px 'Press Start 2P',monospace", color: '#c9a6ff', letterSpacing: '0.16em' }}>◈ POP-UP ◈</div>
            <div style={{ font: `900 20px ${ARC.head}`, color: '#fff', textAlign: 'center' }}>It opened</div>
            <div style={{ font: `600 13px ${ARC.body}`, color: '#c4a4d8', textAlign: 'center' }}>Tap the X to hear the close sound.</div>
          </div>
        </div>
      )}
    </div>
  );
}
