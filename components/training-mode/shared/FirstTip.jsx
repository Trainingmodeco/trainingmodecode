import { GOLD, HEAD, BODY } from './FitSetupKit';

// One first-visit tip (switch simplify.onboarding; words in screenGuides
// FIRST_TIPS). A card over the tab bar (on a setup page, at the top, clear of START), no dim and no spotlight: the screen
// under it keeps working, GOT IT closes it. Silent: no coach line.
// The INTRO GUIDE replay passes `step` ('3 OF 14') and `onNext` (NEXT, DONE on the last).
export default function FirstTip({ tip, onClose, step, onNext, last }) {
  if (!tip) return null;
  return (
    <div role="note" aria-label="Tip" data-guide="first-tip" style={{
      position: 'fixed', zIndex: 1200, left: '50%', transform: 'translateX(-50%)',
      ...(tip.top ? { top: 'calc(10px + env(safe-area-inset-top, 0px))' } : { bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))' }), width: 'calc(min(440px, 100vw) - 28px)', boxSizing: 'border-box',
      background: GOLD, color: '#1A1204', borderRadius: 14, padding: '12px 14px',
      boxShadow: '0 10px 30px rgba(0,0,0,0.55)', display: 'flex', alignItems: 'flex-start', gap: 10,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ font: `700 13px ${HEAD}`, letterSpacing: '0.08em' }}>{tip.title}{step && <span style={{ opacity: 0.6, marginLeft: 8, font: `700 11px ${HEAD}` }}>{step}</span>}</div>
        <div style={{ font: `600 14px ${BODY}`, lineHeight: 1.35, marginTop: 3 }}>{tip.body}</div>
      </div>
      {onNext && <button type="button" aria-label="Close" onClick={onClose} style={{ position: 'absolute', top: 2, right: 4, width: 32, height: 32, border: 'none', background: 'none', color: '#1A1204', font: `700 16px ${HEAD}`, cursor: 'pointer' }}>✕</button>}
      <button type="button" onClick={onNext || onClose} style={{
        flexShrink: 0, alignSelf: 'center', height: 36, padding: '0 12px', border: 'none', borderRadius: 9, cursor: 'pointer',
        background: '#1A1204', color: GOLD, font: `700 12px ${HEAD}`, letterSpacing: '0.08em',
        ...(onNext ? { marginTop: 18 } : {}),
      }}>{onNext ? (last ? 'DONE' : 'NEXT') : 'GOT IT'}</button>
    </div>
  );
}
