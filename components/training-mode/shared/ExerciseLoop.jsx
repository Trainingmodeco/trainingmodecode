import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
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
const VIOLET = '168,85,247';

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
  borderColor, play = true, label, style, placeholder,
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

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const wantPlay = play && inView && !hidden && !still && ready && !failed;
  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    if (wantPlay) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause();
  }, [wantPlay, slug]);

  // a different exercise in the same tile (the next move): start again from the new file
  useEffect(() => { setReady(false); setFailed(false); }, [slug]);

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

  return (
    <div ref={ref} role="img" aria-label={label || (loop ? `${ex.name || name || 'Exercise'} demo` : undefined)} aria-hidden={loop ? undefined : true}
      data-exercise-loop={loop && !failed ? loop.slug : 'none'} style={box}>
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
    </div>
  );
}
