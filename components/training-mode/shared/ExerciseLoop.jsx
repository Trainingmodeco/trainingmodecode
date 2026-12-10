import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Dumbbell, Maximize2, Play } from 'lucide-react';
import { loopFor } from '../data/exerciseLoops';

// The looping avatar demo of one exercise, as a square tile of any size.
//
//   <ExerciseLoop exercise={ex} size={44} />            a list row thumbnail
//   <ExerciseLoop name="Burpees" size={92} glow />       a card tile
//   <ExerciseLoop exercise={ex} size="fill" />           fills its parent's width (square)
//   <ExerciseLoop name="Box Jumps" slug="box-jump" />     a loop named outright (a slug of the manifest), tried first
//
// Loading: nothing is requested until the tile is near the screen (240 px), and a tile that scrolls away pauses, so a long
// list only ever plays the rows you can see. Until the first frame is in, the tile shows its own dark violet look, so a slow
// connection never shows a black hole. A phone that asked for less motion (reduce motion) or less data (data saver) gets the
// first frame as a still: the video is not played.
//
// No loop for the move (most of the library today, more every week): `whenMissing` says what the tile does.
//   'ghost'  a dim tile with a dumbbell, so a list keeps its columns (default)
//   'hide'   nothing is rendered, so a hero area closes up and the screen is exactly what it was
// `placeholder` (a node) replaces the ghost's dumbbell inside the same tile, for a screen with a designed look of its own.
//
// Sizing: `size` is CSS pixels. The loop files are 480 px, so up to 240 px is sharp on a 2x phone.
//
// Tap to expand (2026-12-09): a tile with a loop is a button. It wears a HOW chip (64 px and up) or a corner badge (a
// list thumbnail), and a tap opens the how-to (shared/LoopHowTo.jsx: the larger loop, the name, at most three bullets).
// `expandable={false}` for a tile that is itself inside another control or already in an expanded view. Opening it
// stops nothing: a running workout and its coach carry on. A move that changes under an open how-to closes it.
// `allowPlay`: where the phone asked for a still, a PLAY button runs the loop on request (the expanded view).
const VIOLET = '168,85,247';
const LoopHowTo = lazy(() => import('./LoopHowTo'));

const prefersStill = () => {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    const c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return true;
  } catch { /* an old browser: play */ }
  return false;
};

// true once the tile has been within `margin` of the viewport; `inView` follows it in and out
function useNear(ref, margin = 240) {
  const [state, setState] = useState({ near: typeof IntersectionObserver === 'undefined', inView: typeof IntersectionObserver === 'undefined' });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      setState((s) => ({ near: s.near || e.isIntersecting, inView: e.isIntersecting }));
    }, { rootMargin: `${margin}px` });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return state;
}

export default function ExerciseLoop({
  exercise, id, name, slug: loopSlug, size = 'fill', radius, whenMissing = 'ghost', glow = false, bordered = true,
  borderColor, play = true, label, style, placeholder, expandable = true, allowPlay = false,
}) {
  const ex = exercise || { id, name };
  const loop = loopFor({ id: id ?? ex.id, name: name ?? ex.name, loop: loopSlug ?? ex.loop });
  const slug = loop ? loop.slug : null;
  const ref = useRef(null);
  const vref = useRef(null);
  const { near, inView } = useNear(ref);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [still] = useState(prefersStill);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const wantPlay = play && inView && !hidden && (!still || asked) && ready && !failed;
  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    if (wantPlay) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
  }, [wantPlay, slug]);

  // a different exercise in the same tile (the next move): start again from the new file
  useEffect(() => { setReady(false); setFailed(false); setOpen(false); }, [slug]);

  if (!loop && whenMissing === 'hide') return null;

  const px = typeof size === 'number' ? size : null;
  const r = radius != null ? radius : px ? Math.round(px * 0.16) : 14;
  const box = {
    position: 'relative', flex: 'none', boxSizing: 'border-box', overflow: 'hidden',
    width: px || '100%', height: px || undefined, aspectRatio: px ? undefined : '1 / 1',
    borderRadius: r,
    border: bordered ? `${px && px < 60 ? 1.2 : 1.5}px solid ${borderColor || `rgba(${VIOLET},${loop && !failed ? 0.55 : 0.28})`}` : 'none',
    background: `radial-gradient(ellipse at 50% 45%, rgba(${VIOLET},0.16), #07020f 72%)`,
    boxShadow: glow ? `0 0 22px rgba(${VIOLET},0.35)` : 'none',
    ...style,
  };

  const canExpand = expandable && !!loop && !failed;
  const moveName = ex.name || name || 'Exercise';
  const close = () => {
    setOpen(false);
    setTimeout(() => { try { ref.current?.focus(); } catch { /* gone */ } }, 0);
  };
  const Root = canExpand ? 'button' : 'div';
  const rootProps = canExpand
    ? {
        type: 'button', 'aria-label': `How to do ${moveName}`, 'aria-expanded': open ? 'true' : 'false', 'aria-haspopup': 'dialog',
        'data-loop-howto-tile': 'true',
        onClick: (e) => { e.stopPropagation(); e.preventDefault(); setOpen(true); },
        style: { ...box, padding: 0, margin: 0, display: 'block', cursor: 'pointer', pointerEvents: 'auto', font: 'inherit', color: 'inherit', WebkitTapHighlightColor: 'transparent', appearance: 'none' },
      }
    : {
        role: 'img', 'aria-label': label || (loop ? `${moveName} demo` : undefined), 'aria-hidden': loop ? undefined : true, style: box,
      };
  const chip = px == null || px >= 64;

  return (
    <Root ref={ref} {...rootProps} data-exercise-loop={loop && !failed ? loop.slug : 'none'}>
      {loop && !failed ? (
        <video
          ref={vref}
          src={near ? `${loop.url}#t=0.1` : undefined}
          muted loop playsInline preload={near ? 'auto' : 'none'} aria-hidden="true" tabIndex={-1}
          disablePictureInPicture disableRemotePlayback
          onLoadedData={() => setReady(true)}
          onError={() => setFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: ready ? 1 : 0, transition: 'opacity 200ms ease', pointerEvents: 'none' }}
        />
      ) : placeholder ? (
        // The caller's own look for a move with no loop yet (a large drill tile, where a dim dumbbell reads as a hole).
        <div style={{ position: 'absolute', inset: 0 }}>{placeholder}</div>
      ) : (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.38 }}>
          <Dumbbell size={px ? Math.max(12, Math.round(px * 0.34)) : 28} color="#c9a6ff" strokeWidth={1.6} aria-hidden="true"/>
        </div>
      )}
      {canExpand && (chip ? (
        <span aria-hidden="true" data-loop-howto-cue="chip" style={{
          position: 'absolute', right: 5, bottom: 5, display: 'flex', alignItems: 'center', gap: 3,
          padding: px != null && px < 96 ? '2px 4px' : '3px 6px', borderRadius: 7, background: 'rgba(7,2,15,0.85)',
          border: '1px solid rgba(253,224,71,0.7)', color: '#fde047', pointerEvents: 'none',
          font: `700 ${px != null && px < 96 ? 8 : 9}px 'Orbitron',sans-serif`, letterSpacing: '0.1em', lineHeight: 1,
        }}><Maximize2 size={9} strokeWidth={3}/>HOW</span>
      ) : (
        <span aria-hidden="true" data-loop-howto-cue="badge" style={{
          position: 'absolute', right: 2, bottom: 2, width: 15, height: 15, borderRadius: 5, boxSizing: 'border-box',
          display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
          background: 'rgba(7,2,15,0.9)', border: '1px solid rgba(253,224,71,0.75)', color: '#fde047',
        }}><Maximize2 size={8} strokeWidth={3}/></span>
      ))}
      {allowPlay && still && loop && !failed && !asked && (
        <button type="button" onClick={(e) => { e.stopPropagation(); setAsked(true); }} aria-label={`Play the ${moveName} demo`} style={{
          position: 'absolute', left: '50%', bottom: 10, transform: 'translateX(-50%)', minHeight: 44, padding: '0 14px',
          display: 'flex', alignItems: 'center', gap: 6, borderRadius: 12, cursor: 'pointer',
          background: 'rgba(7,2,15,0.88)', border: '1px solid rgba(253,224,71,0.7)', color: '#fde047',
          font: "700 11px 'Orbitron',sans-serif", letterSpacing: '0.12em',
        }}><Play size={12} strokeWidth={3} aria-hidden="true"/>PLAY</button>
      )}
      {open && (
        <Suspense fallback={null}>
          <LoopHowTo exercise={{ ...ex, id: id ?? ex.id, name: moveName, loop: loopSlug ?? ex.loop }} onClose={close}/>
        </Suspense>
      )}
    </Root>
  );
}
