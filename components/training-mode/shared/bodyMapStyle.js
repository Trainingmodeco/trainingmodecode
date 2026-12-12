// The simplified Workout builder's body maps (switch simplify.builder,
// FitBuilderSetup's fixed BodyMapFigure): which wide art to draw, and where its
// figure sits so the glow spots land on it.
//
// Style (tm_bodymap_style): 'blue' (default) draws every figure blue; 'pink'
// draws the female figures pink (the male stays blue). A later Settings row can
// call setBodyMapStyle.
const KEY = 'tm_bodymap_style';
export const BODY_MAP_STYLES = ['blue', 'pink'];
export const bodyMapStyle = () => { try { return localStorage.getItem(KEY) === 'pink' ? 'pink' : 'blue'; } catch { return 'blue'; } };
export const setBodyMapStyle = (v) => { try { localStorage.setItem(KEY, v === 'pink' ? 'pink' : 'blue'); } catch { /* storage blocked */ } };

// Each 900x600 image's figure, measured head top to soles (the pink art's floor
// ring left out): top in % of the height, cx in % of the width, s = figure
// height in px / 437 (the old portrait figure's), bg = the art's dark colour
// for the box. The pink art darkens from a magenta rim to near black over its
// outer 15% (fade): its sides are faded out onto the dark colour, so no bar
// shows. A spot from the old portrait art (x, y in % of its 450x600 frame,
// figure from 10.5%) lands at x' = cx + (x - 50) * 0.5 * s, y' = top + (y - 10.5) * s.
const BLUE = { top: 12.3, cx: 49.9, s: 1.048, bg: '#030014' };
const MAPS = {
  'male-front': { file: 'male-front-wide', ...BLUE },
  'male-back': { file: 'male-back-wide', ...BLUE },
  'female-front': { file: 'female-front-wide', ...BLUE },
  'female-back': { file: 'female-back-wide', ...BLUE },
  'female-front-pink': { file: 'female-front-wide-pink', top: 3.33, cx: 51.3, s: 531 / 437, bg: '#030012', fade: true },
  'female-back-pink': { file: 'female-back-wide-pink', top: 4.33, cx: 49.9, s: 518 / 437, bg: '#030010', fade: true },
};
export function bodyMapArt(sex, view, style = bodyMapStyle()) {
  const m = (style === 'pink' && sex === 'female' && MAPS[`${sex}-${view}-pink`]) || MAPS[`${sex}-${view}`] || MAPS[`male-${view}`];
  return { ...m, src: `/static/bodymap/${m.file}.webp`, spot: ([x, y]) => [m.cx + (x - 50) * 0.5 * m.s, m.top + (y - 10.5) * m.s] };
}
