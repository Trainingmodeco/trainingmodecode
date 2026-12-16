// Binder-folder tabs with any number of tabs: the look of the Fit / Fight mode
// tabs (ModeTabs, modeTabsCSS) for a strip inside a screen. The simplified Fit
// hub's QUICK | BUILD | PROGRAMS and All Programs' FIT | FIGHT use it (switch
// simplify.fitHub). Straight tabs (owner, 2026-12-12): square corners, no
// diagonal wings; the active tab is a plain raised rectangle. `slant` brings
// back the curved, slanted wings (owner kept them for Cardio's RUN | MACHINE |
// ROUNDS); the row must not clip its overflow then.
const FILL = {
  violet: { bg: 'linear-gradient(180deg,#3A2470 0%,#1A1034 55%,#120B24 100%)', line: '#B794FF', soft: 'rgba(183,148,255,.75)', glow: 'rgba(157,108,255,.3)' },
  blue: { bg: 'linear-gradient(180deg,#16307A 0%,#0C1838 55%,#081026 100%)', line: '#7EA6FF', soft: 'rgba(126,166,255,.75)', glow: 'rgba(61,123,255,.3)' },
  // The Fight blue fill with the app's gold (#F2BE45, START's and the focus
  // ring's) as its lining and a soft gold glow: Fight Rounds' COACH ON.
  gold: { bg: 'linear-gradient(180deg,#16307A 0%,#0C1838 55%,#081026 100%)', line: '#F2BE45', soft: 'rgba(242,190,69,.75)', glow: 'rgba(242,190,69,.32)' },
};

const wing = (side, f) => `content: ''; position: absolute; top: 0; bottom: 0; ${side}: -15px; width: 30px;
  background: ${f.bg}; border-top: 1.5px solid ${f.line}; border-${side}: 1.5px solid ${f.line};
  border-top-${side}-radius: 11px; transform: skewX(${side === 'right' ? 30 : -30}deg); box-sizing: border-box;`;

const tone = (k) => {
  const f = FILL[k];
  return `
.ftb-${k} .ftb-tab.on { background: ${f.bg};
  box-shadow: inset 0 1.5px 0 ${f.line}, inset 1.5px 0 0 ${f.soft}, inset -1.5px 0 0 ${f.soft}, 0 -3px 14px ${f.glow}; }
.ftb-slant.ftb-${k} .ftb-tab.on:not(.l)::after { ${wing('right', f)} }
.ftb-slant.ftb-${k} .ftb-tab.on:not(.f)::before { ${wing('left', f)} }`;
};

export const folderTabsCSS = `
.ftb { position: relative; display: flex; height: 44px; flex-shrink: 0;
  background: linear-gradient(180deg,#0F0D1C,#08070F);
  border: 1px solid rgba(255,255,255,.07); border-radius: 0; }
.ftb-tab { position: relative; flex: 1; min-width: 0; height: 100%; border: 0; padding: 0 4px; background: transparent;
  color: #6F7699; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: color .2s ease;
  font: 700 13px 'Chakra Petch', system-ui, sans-serif; letter-spacing: .08em; white-space: nowrap; }
.ftb-tab > span { position: relative; z-index: 2; }
.ftb-tab:hover:not(.on), .ftb-tab:focus-visible:not(.on) { color: #C9C4DE; }
.ftb-tab:focus-visible { outline: 2px solid #F2BE45; outline-offset: -3px; }
.ftb-tab.on { color: #FFFFFF; z-index: 1; border-radius: 0; }
.ftb-slant { border-radius: 14px 14px 5px 5px; }
.ftb-slant .ftb-tab.on { border-radius: 14px 14px 0 0; }
${tone('violet')}
${tone('blue')}
${tone('gold')}
`;

// items: [{ id, label, tone?, disabled?, className? }]: a tab's own tone
// ('violet', 'blue' or 'gold') wins over the strip's while it is the active one (FIT
// violet, FIGHT blue). `label` may be a node (an icon and words). `disabled`
// dims a tab and marks it aria-disabled (the pick is still passed on: the
// screen decides). `className` is added to the tab's own.
// `kind="radio"`: a two-way setting rather than pages (Fight Rounds' COACH
// OFF | COACH ON): a radiogroup of radios (aria-checked) under `label`.
export default function FolderTabs({ items, active, onPick, label, guide, tone = 'violet', slant = false, style, kind = 'tabs' }) {
  const radio = kind === 'radio';
  const on = items.find((it) => it.id === active);
  const k = (on && on.tone) || tone;
  return (
    <>
      <style>{folderTabsCSS}</style>
      <div role={radio ? 'radiogroup' : 'tablist'} aria-label={label} data-guide={guide} className={`ftb ftb-${k}${slant ? ' ftb-slant' : ''}`} style={style}>
        {items.map((it, i) => {
          const pos = i === 0 ? ' f' : i === items.length - 1 ? ' l' : '';
          const sel = it.id === active;
          return (
            <button
              key={it.id} type="button" role={radio ? 'radio' : 'tab'}
              {...(radio ? { 'aria-checked': sel ? 'true' : 'false' } : { 'aria-selected': sel ? 'true' : 'false' })}
              aria-disabled={it.disabled || undefined}
              className={`ftb-tab${sel ? ' on' : ''}${pos}${it.className ? ` ${it.className}` : ''}`} data-guide={guide ? `${guide}-${it.id}` : undefined}
              style={it.disabled ? { opacity: 0.45, cursor: 'default' } : undefined}
              onClick={() => onPick(it.id)}
            ><span>{it.label}</span></button>
          );
        })}
      </div>
    </>
  );
}
