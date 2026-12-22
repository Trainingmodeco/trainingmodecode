import { useEffect, useRef, useState } from 'react';
import OverlayPortal, { OVERLAY_Z } from '../../shared/OverlayPortal';
import PhoneFrame from '../../PhoneFrame';
import ScoreBoard from './ScoreBoard';
import { BoardHeader, YourScore } from './GameOverBoard';
import { ARC, RETENTION_CSS } from './tokens';
import { BOX_COUNT, BOX_HINT, boxName, boxNameOk, startBoxName } from '../../data/boardName';

// The world board after a scored session, like an arcade cabinet (owner,
// 2026-12-09): the end screen shows for a moment, then this screen glides in
// and parks on the athlete's own row, which blinks. One screen, no form.
//
//   mode 'join'   the first time (not on the board yet): the row holds five
//                 letter boxes filled from the profile's name; OK joins the
//                 board with that name AND posts this session (onJoin); NOT
//                 NOW is the small way out (onLater). Country stays off here
//                 (only Profile's SCORE BOARD page turns it on).
//   mode 'saved'  on the board: the row shows the saved name, the place and
//                 the score, and CHANGE NAME at its far right turns the name
//                 back into the boxes (OK saves through onRename).
//                 With other players on the board, REPORT A NAME (when onReport is
//                 given) turns their rows into buttons; one tap picks a name, one
//                 more sends the report (scoreBoardCloud reportBoardName).
//
// Props: board (the view of data/scoreBoardRules boardView), mode, startName
// (the boxes' first fill), savedName, note / noteTone (a first line under the
// board: 'info', 'ok' or 'err'), glide (false: no glide in, the board was on screen already),
// onJoin(name) / onRename(name) → { ok, name } | { ok: false, line },
// onReport(name) → { ok } | { ok: false, line }, onLater, onContinue. The blink and the glide stop under reduced motion (the
// row keeps its gold highlight). The screen never scrolls: a long board
// scrolls inside its own box, parked on the athlete's row.

const AB_CSS = `
@keyframes ab-blink { 0% { background: rgba(253,224,71,0.08); box-shadow: 0 0 8px rgba(253,224,71,0.12) } 50%, 100% { background: rgba(253,224,71,0.34); box-shadow: 0 0 20px rgba(253,224,71,0.45) } }
.ab-blink { animation: ab-blink 1s steps(1, end) infinite !important; }
@keyframes ab-cur { 0% { border-bottom-color: #fde047 } 50%, 100% { border-bottom-color: transparent } }
.ab-cur { animation: ab-cur .8s steps(1, end) infinite; }
@keyframes ab-glide { from { transform: translateY(170px); opacity: .25 } to { transform: none; opacity: 1 } }
.ab-glide { animation: ab-glide .9s cubic-bezier(.3,.8,.3,1) both; }
.ab-chg-short { display: none; }
@container (max-width: 345px) { .ab-chg-long { display: none; } .ab-chg-short { display: inline; } }
.ab-scroll { scrollbar-width: none; }
.ab-scroll::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) { .ab-blink, .ab-cur, .ab-glide { animation: none !important; } }
`;

const reducedMotion = () => {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

// Five boxes over one real (see-through) input, so a tap opens the phone's keyboard.
function Boxes({ value, onChange, onEnter, inputRef, disabled }) {
  return (
    <span data-ab-boxes style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 3, height: 26, flexShrink: 0 }}>
      {Array.from({ length: BOX_COUNT }, (_, i) => (
        <span key={i} data-ab-box className={i === value.length ? 'ab-cur' : undefined} style={{
          width: 17, height: 24, boxSizing: 'border-box', textAlign: 'center', color: '#fff',
          borderBottom: `2px solid ${i === value.length ? ARC.gold : 'rgba(253,224,71,0.55)'}`,
          font: `900 15px ${ARC.head}`, lineHeight: '22px',
        }}>{value[i] || ''}</span>
      ))}
      <input
        ref={inputRef} type="text" value={value} disabled={disabled}
        onChange={(e) => onChange(boxName(e.target.value))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }}
        aria-label="Board name, 3 to 5 letters or numbers" autoCapitalize="characters" autoComplete="off" autoCorrect="off"
        spellCheck={false} enterKeyHint="done" inputMode="text"
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0, padding: 0, border: 0, opacity: 0,
          fontSize: 16, background: 'transparent', color: 'transparent', caretColor: 'transparent', cursor: 'text',
        }}
      />
    </span>
  );
}

const btn = (kind) => ({
  height: 46, borderRadius: 11, cursor: 'pointer', width: '100%',
  ...(kind === 'gold'
    ? { border: 'none', background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 14px ${ARC.head}`, letterSpacing: '0.1em', boxShadow: '0 0 18px rgba(253,224,71,0.3)' }
    : { border: '1px solid rgba(255,255,255,0.18)', background: 'transparent', color: '#cbc6e0', font: `800 11px ${ARC.head}`, letterSpacing: '0.08em' }),
});

export default function ArcadeBoard({ board, mode = 'saved', startName = '', savedName = '', note = null, noteTone = 'info', glide = true, onJoin, onRename, onReport, onLater, onContinue }) {
  const joining = mode === 'join';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(() => startBoxName(startName));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(() => (note ? { text: note, tone: noteTone } : null));
  const [reporting, setReporting] = useState(false); // choosing a name to report
  const [picked, setPicked] = useState(null); // the name about to be reported
  const [reported, setReported] = useState([]);
  const inputRef = useRef(null);
  const boxRef = useRef(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const typing = joining || editing;
  const valid = boxNameOk(name);

  // Park on the athlete's row once the board has glided in (at once under
  // reduced motion), and again if the screen changes size (a phone turned).
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const still = reducedMotion();
    const park = (smooth) => {
      const row = box.querySelector('[data-sb-row="you"]');
      if (!row) return;
      const top = Math.max(0, row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - (box.clientHeight - row.offsetHeight) / 2);
      try { box.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' }); } catch { box.scrollTop = top; }
    };
    const t = setTimeout(() => park(!still), still || !glide ? 0 : 650);
    const onResize = () => park(false);
    window.addEventListener('resize', onResize);
    return () => { clearTimeout(t); window.removeEventListener('resize', onResize); };
  }, [board, glide]);

  if (!board) return null;

  const ok = async () => {
    if (busy) return;
    if (!valid) { setMsg({ text: BOX_HINT, tone: 'err' }); return; }
    if (!joining && name === savedName) { setEditing(false); setMsg(null); return; }
    setBusy(true); setMsg(null);
    const r = joining ? await onJoin?.(name) : await onRename?.(name);
    if (!alive.current) return;
    setBusy(false);
    if (!r?.ok) { setMsg({ text: r?.line || 'The board is not answering. Try again later.', tone: 'err' }); return; }
    setEditing(false);
    setMsg({ text: joining ? `Saved. You're on the world board as ${r.name || name}.` : 'Saved.', tone: 'ok' });
  };
  const change = () => {
    const n = boxName(savedName);
    setName(boxNameOk(n) ? n : '');
    setMsg(null);
    setEditing(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const canReport = !!onReport && board.rows.some((r) => !r.cpu && !r.you && !reported.includes(r.name));
  const endReport = () => { setReporting(false); setPicked(null); setMsg(null); };
  const sendReport = async () => {
    if (busy || !picked) return;
    setBusy(true); setMsg(null);
    const r = await onReport(picked);
    if (!alive.current) return;
    setBusy(false);
    if (!r?.ok) { setMsg({ text: r?.line || 'The report did not send. Try again later.', tone: 'err' }); return; }
    setReported((l) => [...l, picked]);
    setReporting(false); setPicked(null);
    setMsg({ text: 'Reported. Thank you, we will look at that name.', tone: 'ok' });
  };

  const youCell = typing
    ? <Boxes value={name} onChange={(v) => { setName(v); if (msg?.tone === 'err') setMsg(null); }} onEnter={ok} inputRef={inputRef} disabled={busy}/>
    : <span data-ab-name style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1, font: `900 13px ${ARC.head}`, letterSpacing: '0.08em', color: ARC.gold }}>{savedName || 'YOU'}</span>;
  const youEnd = !typing && !reporting ? (
    <button type="button" data-ab-change aria-label="Change name" onClick={change} style={{
      flexShrink: 0, height: 26, padding: '0 6px', borderRadius: 6, cursor: 'pointer', whiteSpace: 'nowrap',
      border: '1px solid rgba(201,166,255,0.55)', background: 'rgba(8,2,18,0.7)', color: '#e3d4ff', font: `800 8px ${ARC.head}`, letterSpacing: '0.06em',
    }}><span className="ab-chg-long">CHANGE NAME</span><span className="ab-chg-short">CHANGE</span></button>
  ) : null;

  const line = msg?.text || (typing && !valid ? BOX_HINT : picked ? `Report “${picked}” as an offensive name?` : reporting ? 'Tap the name to report.' : '');
  const tone = msg?.tone === 'ok' ? '#8fe8ac' : msg?.tone === 'info' ? '#cbc6e0' : (msg?.tone === 'err' || (typing && !valid)) ? '#ffb25c' : '#cbc6e0';
  const okBtn = (
    <button type="button" className="rt-go" data-ab-ok onClick={ok} disabled={!valid || busy} aria-busy={busy || undefined}
      style={{ ...btn('gold'), opacity: valid && !busy ? 1 : 0.45, cursor: valid && !busy ? 'pointer' : 'default' }}>{busy ? 'SAVING…' : 'OK'}</button>
  );

  return (
    <OverlayPortal>
      <div role="dialog" aria-modal="true" aria-label={typing ? 'Enter your name for the world board' : 'High scores'} data-retention="arcade-board"
        data-ab-mode={joining ? 'join' : editing ? 'edit' : reporting ? 'report' : 'saved'}
        style={{ position: 'fixed', inset: 0, zIndex: OVERLAY_Z, overflow: 'hidden', background: '#080012' }}>
        <PhoneFrame>
          <style dangerouslySetInnerHTML={{ __html: RETENTION_CSS + AB_CSS }}/>
          <div style={{
            position: 'relative', zIndex: 10, height: '100dvh', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8,
            padding: 'calc(12px + env(safe-area-inset-top, 0px)) 14px calc(12px + env(safe-area-inset-bottom, 0px))',
          }}>
            <BoardHeader mode={board.mode} setting={board.setting} beta={!!board.beta} eyebrow={typing ? '◈ ENTER YOUR NAME ◈' : reporting ? '◈ REPORT A NAME ◈' : '◈ GAME OVER ◈'}/>
            <YourScore hero={board.hero} kind={board.kind} unitLong={board.unitLong || board.unit}/>
            <div ref={boxRef} className={glide ? 'ab-glide ab-scroll' : 'ab-scroll'} data-ab-list style={{ position: 'relative', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', borderRadius: 12 }}>
              <ScoreBoard rows={board.rows} kind={board.kind} unit={board.unit} you={board.you} legend={false}
                youCell={youCell} youEnd={youEnd} youClass="ab-blink"
                report={reporting ? { onPick: (n) => { if (!busy) { setPicked(n); setMsg(null); } }, picked, done: reported } : null}/>
            </div>
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {joining && <div data-ab-note style={{ textAlign: 'center', font: `600 12px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.3 }}>Shown on the world board: name and level.</div>}
              <div data-ab-msg role={msg?.tone === 'err' ? 'alert' : 'status'} style={{
                minHeight: 16, textAlign: 'center', font: `700 12px ${ARC.body}`, letterSpacing: line === BOX_HINT ? '0.06em' : 0, color: tone, lineHeight: 1.3,
              }}>{line}</div>
              {joining ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                  <button type="button" className="rt-go" data-ab-later onClick={onLater} disabled={busy} style={btn('plain')}>NOT NOW</button>
                  {okBtn}
                </div>
              ) : editing ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                  <button type="button" className="rt-go" onClick={() => { setEditing(false); setMsg(null); }} disabled={busy} style={btn('plain')}>CANCEL</button>
                  {okBtn}
                </div>
              ) : reporting ? (
                <div style={{ display: 'grid', gridTemplateColumns: picked ? '1fr 2fr' : '1fr', gap: 8 }}>
                  <button type="button" className="rt-go" data-ab-report-cancel onClick={endReport} disabled={busy} style={btn('plain')}>CANCEL</button>
                  {picked && <button type="button" className="rt-go" data-ab-report-send onClick={sendReport} disabled={busy} aria-busy={busy || undefined} style={{ ...btn('gold'), opacity: busy ? 0.45 : 1 }}>{busy ? 'SENDING…' : 'REPORT'}</button>}
                </div>
              ) : canReport ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
                  <button type="button" className="rt-go" data-ab-report onClick={() => { setMsg(null); setReporting(true); }} style={{ ...btn('plain'), font: `800 10px ${ARC.head}`, lineHeight: 1.3 }}>REPORT A NAME</button>
                  <button type="button" className="rt-go" data-ab-continue onClick={onContinue} style={btn('gold')}>CONTINUE</button>
                </div>
              ) : (
                <button type="button" className="rt-go" data-ab-continue onClick={onContinue} style={btn('gold')}>CONTINUE</button>
              )}
            </div>
          </div>
        </PhoneFrame>
      </div>
    </OverlayPortal>
  );
}
