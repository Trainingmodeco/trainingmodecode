// The app's fonts are self-hosted (public/fonts, @font-face rules in components/training-mode/Styles.js).
// A wrong file name there would not crash anything: the text would quietly fall back to the system
// font on every phone. This fails on that, on a stray or unreferenced font file, on a file that is
// not a real woff2, on any font served from Google again, and on a preload that names a missing file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_FACE_CSS, STYLE } from '../components/training-mode/Styles.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'public', 'fonts');
let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.error('FAIL', msg); } else console.log('ok  ', msg); };

const rules = FONT_FACE_CSS.split('\n').filter(Boolean);
const used = rules.map((r) => (r.match(/url\('\/fonts\/([^']+)'\)/) || [])[1]);
ok(rules.length > 15 && used.every(Boolean), `${rules.length} @font-face rules, each naming a file under /fonts`);
ok(new Set(used).size === used.length, 'no file is declared twice');

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.woff2'));
const missing = used.filter((f) => !files.includes(f));
ok(missing.length === 0, `every declared file exists in public/fonts${missing.length ? ': ' + missing.join(', ') : ''}`);
const orphans = files.filter((f) => !used.includes(f));
ok(orphans.length === 0, `every file in public/fonts is declared${orphans.length ? ' (unused: ' + orphans.join(', ') + ')' : ''}`);

const notWoff2 = files.filter((f) => fs.readFileSync(path.join(dir, f)).subarray(0, 4).toString('latin1') !== 'wOF2');
ok(notWoff2.length === 0, `every font file is a real woff2${notWoff2.length ? ': ' + notWoff2.join(', ') : ''}`);

// each rule's weight and subset must agree with the file it points at
const mismatch = rules.filter((r) => {
  const f = (r.match(/url\('\/fonts\/([^']+)'\)/) || [])[1] || '';
  const w = (r.match(/font-weight:(\d+)/) || [])[1];
  return !f.endsWith(`-${w}-normal.woff2`);
});
ok(mismatch.length === 0, 'each rule\'s font-weight matches its file name');

ok(!/fonts\.googleapis|fonts\.gstatic|@import/.test(STYLE), 'the app stylesheet loads nothing from Google and has no @import');
ok(fs.existsSync(path.join(dir, 'LICENSES.txt')), 'the font licence notice ships with the files');

// the Home fonts preloaded from index.html (scripts/copy-public-assets.mjs) must exist
const pre = fs.readFileSync(path.join(root, 'scripts', 'copy-public-assets.mjs'), 'utf8').match(/fontPreloads = \[([^\]]*)\]/);
const preNames = pre ? [...pre[1].matchAll(/'([^']+)'/g)].map((m) => `${m[1]}-normal.woff2`) : [];
ok(preNames.length > 0 && preNames.every((f) => files.includes(f)), `preloaded fonts exist: ${preNames.join(', ')}`);

if (fail) { console.error(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nfont checks passed');
