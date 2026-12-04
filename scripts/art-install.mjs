#!/usr/bin/env node
// art-install.mjs: put one new image over an existing app image, at the size the old file already has.
//
//   node scripts/art-install.mjs <new.png> <path under the root, no extension> [--root public|website] [--dry]
//   e.g. node scripts/art-install.mjs ~/art/struggler.png static/series/posters/struggler-protocol
//        node scripts/art-install.mjs ~/art/flow.png assets/arcade/sagas/flow-state --root website
//
// For each of <path>.webp and <path>.png that exists, the new image is cropped to the old file's width and height
// ("cover", centred) and written back in the same format: webp at quality 82, png as a palette png (quality 85).
// --fit fill squeezes the picture to the old size instead of cropping (use it when the source is a hair wider than the target, so
// lettering near the edge is not clipped); --fit contain keeps the whole picture and pads with --bg (default #0a0414).
// A file that does not exist is skipped, so a webp-only image stays webp-only. Use --size WxH with --only webp|png to
// make a file that is not there yet. Afterwards run `npm run lock:assets` and `npm run check:assets`.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const dry = argv.includes('--dry');
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--root', '--size', '--only', '--fit', '--bg'].includes(argv[i - 1])));
const [src, rel] = positional;
if (!src || !rel) { process.stderr.write('usage: node scripts/art-install.mjs <new.png> <path, no extension> [--root public|website] [--fit cover|fill|contain] [--size WxH --only webp|png] [--dry]\n'); process.exit(1); }

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const root = path.join(repo, flag('--root') || 'public');
const only = flag('--only');
const fit = flag('--fit') || 'cover';
const bg = flag('--bg') || '#0a0414';
if (!['cover', 'fill', 'contain'].includes(fit)) { process.stderr.write('--fit must be cover, fill or contain\n'); process.exit(1); }
const size = flag('--size');
if (!fs.existsSync(src)) { process.stderr.write(`no such file: ${src}\n`); process.exit(1); }

let done = 0;
for (const ext of ['webp', 'png']) {
  if (only && only !== ext) continue;
  const target = path.join(root, `${rel}.${ext}`);
  let w; let h;
  if (fs.existsSync(target)) { const m = await sharp(target).metadata(); w = m.width; h = m.height; }
  else if (size && only === ext) { [w, h] = size.split('x').map(Number); }
  else continue;
  const before = fs.existsSync(target) ? fs.statSync(target).size : 0;
  const pipe = sharp(src).resize(w, h, { fit, position: 'centre', background: bg });
  if (!dry) {
    const tmp = `${target}.new`;
    if (ext === 'webp') await pipe.webp({ quality: 82, effort: 5 }).toFile(tmp);
    else await pipe.png({ compressionLevel: 9, palette: true, quality: 85, effort: 8 }).toFile(tmp);
    fs.renameSync(tmp, target);
  }
  const after = dry ? 0 : fs.statSync(target).size;
  process.stdout.write(`${dry ? 'would write' : 'wrote'} ${path.relative(repo, target)} ${w}x${h} ${(before / 1024).toFixed(0)}KB -> ${dry ? '-' : `${(after / 1024).toFixed(0)}KB`}\n`);
  done++;
}
if (!done) { process.stderr.write(`nothing to do: no ${rel}.webp or .png under ${path.relative(repo, root)}\n`); process.exit(1); }
