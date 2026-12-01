import { useCallback, useEffect, useState } from 'react';

// ScrollCue: the "there is more" arrows for a list that scrolls inside a page.
//
//   ▾ 3 MORE   a gold pill at the bottom of the scroll box while content runs on
//              below it; a tap scrolls about 80% of the box down.
//   ▴ UP       a pill at the top once the box is scrolled down; a tap goes back
//              to the top.
// Each one hides at its own end. Both are 44px taps, bounce gently (still with
// prefers-reduced-motion, which also makes the scroll jump instead of glide),
// and re-measure on scroll, on a resize and when the content changes.
//
// Usage: wrap the scroll box in a position:relative box and put the cue beside
// it, so the pills sit over the list and never over the buttons around it
// (START, the tab bar, the BETA pill are all outside the wrapper):
//
//   const listRef = useRef(null);
//   <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
//     <div ref={listRef} className="no-scrollbar" style={{ flex: 1, overflowY: 'auto' }}>
//       ...items, each marked data-cue-item...
//     </div>
//     <ScrollCue scrollRef={listRef} watch={items.length}/>
//   </div>
//
// `watch` is anything that changes when the content does (the items re-measure
// on their own through a ResizeObserver too). `itemSelector` names what the
// count counts ('[data-cue-item]' by default): an item is "more" while its
// bottom is under the box's lower edge. With none marked the pill says MORE.
// The hook alone (useScrollCue) gives { up, down, more } for a custom look;
// shared/hubScroll's fade on the hubs reads the same measure.

const CSS = `
@keyframes tm-cue-down { 50% { transform: translate(-50%, 4px); } }
@keyframes tm-cue-up { 50% { transform: translate(-50%, -4px); } }
@keyframes tm-cue-bob-down { 50% { transform: translateY(3px); } }
@keyframes tm-cue-bob-up { 50% { transform: translateY(-3px); } }
.tm-cue { position: absolute; left: 50%; transform: translateX(-50%); z-index: 3; height: 44px; padding: 0 18px;
  border-radius: 99px; border: 1px solid rgba(242,190,69,0.55); background: rgba(26,18,48,0.95); color: #F2BE45;
  font: 700 12px 'Chakra Petch', system-ui, sans-serif; letter-spacing: .14em; display: flex; align-items: center; gap: 8px;
  cursor: pointer; box-shadow: 0 0 18px rgba(242,190,69,0.27); white-space: nowrap; -webkit-tap-highlight-color: transparent; }
.tm-cue b { font-size: 18px; line-height: 1; }
.tm-cue:focus-visible { outline: 2px solid #5FE3FF; outline-offset: 2px; }
.tm-cue-down { bottom: 6px; animation: tm-cue-down 1.4s ease-in-out infinite; }
.tm-cue-up { top: 4px; animation: tm-cue-up 1.4s ease-in-out infinite; }
.tm-cue-shelf { position: relative; animation: none; }
.tm-cue-shelf b { display: inline-block; animation: tm-cue-bob-down 1.4s ease-in-out infinite; }
.tm-cue-shelf.tm-cue-up b { animation-name: tm-cue-bob-up; }
@media (prefers-reduced-motion: reduce) { .tm-cue, .tm-cue b { animation: none !important; } }
`;

const EDGE = 8; // px from an end that counts as "at the end"
const reduced = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

// The measure: { up, down, more } for the box in `ref`, kept current.
export function useScrollCue(ref, watch, { itemSelector = '[data-cue-item]' } = {}) {
  const [state, setState] = useState({ up: false, down: false, more: 0 });
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollHeight - el.scrollTop - el.clientHeight;
    const down = left > EDGE;
    const up = el.scrollTop > EDGE;
    let more = 0;
    if (down && itemSelector) {
      const box = el.getBoundingClientRect();
      el.querySelectorAll(itemSelector).forEach((it) => { if (it.getBoundingClientRect().bottom > box.bottom + 2) more += 1; });
    }
    setState((s) => (s.up === up && s.down === down && s.more === more ? s : { up, down, more }));
  }, [ref, itemSelector]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    measure();
    const t = setTimeout(measure, 120);
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
      Array.from(el.children).forEach((c) => ro.observe(c));
    }
    // A child swapped for another (a view change inside the box) is a new
    // element to watch: the observer above only knows the first set.
    let mo;
    if (typeof MutationObserver !== 'undefined') {
      mo = new MutationObserver(() => { if (ro) Array.from(el.children).forEach((c) => ro.observe(c)); measure(); });
      mo.observe(el, { childList: true });
    }
    return () => { clearTimeout(t); el.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); ro?.disconnect(); mo?.disconnect(); };
  }, [ref, measure, watch]);
  return state;
}

// One pill, for a cue placed by hand (WithNav's page-level arrows sit on the
// shelf over the tab bar and at the top of the screen, not inside a box).
// `style` overrides the placement (top/bottom/position); className 'tm-cue-shelf'
// keeps the pill still in a row and bounces only its arrow.
export function CuePill({ dir, label, ariaLabel, onClick, style, className = '', ui }) {
  const down = dir === 'down';
  return (
    <button type="button" data-ui={ui || (down ? 'scroll-cue-down' : 'scroll-cue-up')} className={`tm-cue ${down ? 'tm-cue-down' : 'tm-cue-up'} ${className}`}
      aria-label={ariaLabel || (down ? 'More below: scroll down' : 'Scroll back to the top')} onClick={onClick} style={style}>
      <b aria-hidden="true">{down ? '▾' : '▴'}</b><span>{label || (down ? 'MORE' : 'UP')}</span>
    </button>
  );
}

export function CueStyle() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }}/>;
}

// Scroll `el` one step: down about `page` of its height, up back to the top.
export function cueScroll(el, dir, page = 0.8) {
  if (!el) return;
  const behavior = reduced() ? 'auto' : 'smooth';
  if (dir < 0) el.scrollTo({ top: 0, behavior });
  else el.scrollBy({ top: Math.round(el.clientHeight * page), behavior });
}

export default function ScrollCue({ scrollRef, watch, itemSelector, page = 0.8 }) {
  const { up, down, more } = useScrollCue(scrollRef, watch, { itemSelector });
  return (
    <>
      <CueStyle/>
      {up && <CuePill dir="up" onClick={() => cueScroll(scrollRef.current, -1, page)}/>}
      {down && (
        <CuePill dir="down" label={more ? `${more} MORE` : 'MORE'} ariaLabel={more ? `${more} more below: scroll down` : 'More below: scroll down'}
          onClick={() => cueScroll(scrollRef.current, 1, page)}/>
      )}
    </>
  );
}
