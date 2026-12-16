import { AudioLines, Timer } from 'lucide-react';
import { modeTabsCSS } from './ModeTabs';

// Fight Rounds' COACH OFF | COACH ON: the Home / hub FIT MODE | FIGHT MODE tabs
// (ModeTabs' own CSS: the slanted wing off the active tab's rounded shoulder,
// the fill running under it, the glowing bar under the label), as a two-way
// radiogroup named "Coach". COACH OFF picked: the left tab in the Fight blue
// (mt-blue); COACH ON picked: the right tab lined in gold (mt-gold). The tab
// not picked stays dim. `offLocked` (a ghost challenge): COACH OFF is dimmed
// and marked aria-disabled; the pick is still passed on (the screen decides).
// With the coach off, the COACH ON label glows a very faint gold (owner, 2026-12-16): the tab can be
// tapped, so it invites. Text and icon only, no size change; gone once the tab is picked.
const LURE_CSS = `
.mt-tab.mt-lure:not(.on) { color: #A89F86; }
.mt-tab.mt-lure:not(.on) > span { text-shadow: 0 0 9px rgba(242,190,69,.38), 0 0 2px rgba(242,190,69,.22); }
.mt-tab.mt-lure:not(.on) svg { filter: drop-shadow(0 0 3px rgba(242,190,69,.4)); }
`;

export default function CoachTabs({ coach, onPick, offLocked = false, height = 48, style }) {
  const tab = (id, side, tone, Icon, label, on, locked, lure = false) => (
    <button
      type="button" role="radio" aria-checked={on} aria-disabled={locked || undefined}
      className={`mt-tab ${side}${on ? ` on ${tone}` : ''}${lure ? ' mt-lure' : ''}`}
      onClick={() => onPick(id)}
      style={{ font: 'inherit', opacity: locked ? 0.45 : 1, cursor: locked ? 'default' : 'pointer' }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14, letterSpacing: '.08em' }}>
        <Icon size={16} strokeWidth={2} aria-hidden="true"/>{label}
      </span>
      <i className="mt-bar" aria-hidden="true" style={{ bottom: 5 }}/>
    </button>
  );
  return (
    <>
      <style>{modeTabsCSS + LURE_CSS}</style>
      <div role="radiogroup" aria-label="Coach" className="mt" style={{ height, ...style }}>
        {tab('off', 'fit', 'mt-blue', Timer, 'COACH OFF', !coach, offLocked)}
        {tab('on', 'fight', 'mt-gold', AudioLines, 'COACH ON', coach, false, !coach)}
      </div>
    </>
  );
}
