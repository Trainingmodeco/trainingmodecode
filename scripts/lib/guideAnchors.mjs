// The guide anchors and routed screens of the app, read from the source.
// Shared by check-guides.mjs and test-guide-flow.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'components', 'training-mode');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(jsx|js)$/.test(e.name) ? [path.join(dir, e.name)] : []);

// Every screen ScreenRouter renders.
export const routedScreens = () => {
  const router = fs.readFileSync(path.join(ROOT, 'ScreenRouter.jsx'), 'utf8');
  return new Set([...router.matchAll(/screen === '([a-z_0-9]+)'/g)].map((m) => m[1]));
};

// Every data-guide value some screen exposes.
export const guideAnchors = () => {
  const src = walk(ROOT).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const anchors = new Set();
  const add = (re) => { for (const m of src.matchAll(re)) anchors.add(m[1]); };
  add(/data-guide="([a-z0-9-]+)"/gi);
  add(/dataGuide="([a-z0-9-]+)"/gi);
  add(/\bguide: '([a-z0-9-]+)'/gi);
  add(/\bguide="([a-z0-9-]+)"/gi);
  add(/\bhelpGuide="([a-z0-9-]+)"/gi);
  // Set through a spread: {...(cond ? { 'data-guide': 'tc-current' } : {})}
  add(/'data-guide': '([a-z0-9-]+)'/gi);
  for (const line of src.split('\n')) {
    if (!/data-guide=\{/.test(line)) continue;
    for (const m of line.matchAll(/'([a-z0-9]+(?:-[a-z0-9]+)+)'/gi)) anchors.add(m[1]);
  }
  // Built from templates: FitModeHub rows ('fit-' + key) and ModeTabs (mode-${id}).
  ['fit-quick', 'fit-builder', 'fit-programs', 'mode-fit', 'mode-fight'].forEach((a) => anchors.add(a));
  // DisciplineTabs: each tab is `${guide}-${key}` for the guide its caller passes.
  const discKeys = [...fs.readFileSync(path.join(ROOT, 'shared/DisciplineTabs.jsx'), 'utf8').matchAll(/key: '([a-z_]+)'/g)].map((m) => m[1]);
  for (const m of src.matchAll(/<DisciplineTabs[^>]*\bguide="([a-z0-9-]+)"/g)) discKeys.forEach((k) => anchors.add(`${m[1]}-${k}`));
  return anchors;
};
