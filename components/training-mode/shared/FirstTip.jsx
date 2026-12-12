import { GOLD, HEAD, BODY } from './FitSetupKit';

// One first-visit tip (switch simplify.onboarding; words in screenGuides
// FIRST_TIPS). A card over the tab bar, no dim and no spotlight: the screen
// under it keeps working, GOT IT closes it. Silent: no coach line.
export default function FirstTip({ tip, onClose }) {
  if (!tip) return null;
  return (
    <div role="note" aria-label="Tip" data-guide="first-tip" style={{
      position: 'fixed', zIndex: 1200, left: '50%', transform: 'translateX(-50%)',
      bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))', width: 'calc(min(440px, 100vw) - 28px)', boxSizing: 'border-box',
      background: GOLD, color: '#1A1204', borderRadius: 14, padding: '12px 14px',
      boxShadow: '0 10px 30px rgba(0,0,0,0.55)', display: 'flex', alignItems: 'flex-start', gap: 10,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ font: `700 13px ${HEAD}`, letterSpacing: '0.08em' }}>{tip.title}</div>
        <div style={{ font: `600 14px ${BODY}`, lineHeight: 1.35, marginTop: 3 }}>{tip.body}</div>
      </div>
      <button type="button" onClick={onClose} style={{
        flexShrink: 0, alignSelf: 'center', height: 36, padding: '0 12px', border: 'none', borderRadius: 9, cursor: 'pointer',
        background: '#1A1204', color: GOLD, font: `700 12px ${HEAD}`, letterSpacing: '0.08em',
      }}>GOT IT</button>
    </div>
  );
}
