// The production bundle carries only the lucide icons the app imports (scripts/lucide-subset.cjs,
// metro.config.js). This fails when an import is written in a way the scan cannot see (a namespace
// import, a require, a dynamic import, a re-export), or when an imported icon does not exist in
// the installed lucide-react: either would only show up as a blank or crashing screen in the live app.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { scan, subsetSource, barrelMap } = require('./lucide-subset.cjs');

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.error('FAIL', msg); } else console.log('ok  ', msg); };

const { names, files, problems } = scan(root);
ok(files > 0 && names.length > 20, `found ${names.length} icons imported by ${files} files`);
ok(problems.length === 0, `every lucide-react import is a plain named import${problems.length ? ': ' + problems.join(' | ') : ''}`);

const map = barrelMap(root);
const unknown = names.filter((n) => !map.has(n));
ok(unknown.length === 0, `every imported icon exists in the installed lucide-react${unknown.length ? ': ' + unknown.join(', ') : ''}`);

let src = ''; try { src = subsetSource(root, names); } catch (e) { ok(false, `subset builds: ${e.message}`); }
const exported = [...src.matchAll(/export \{ (?:default as )?(\w+)(?: as \w+)? \}/g)].map((m) => m[1]);
ok(exported.length === names.length && names.every((n) => exported.includes(n)), `subset exports exactly the ${names.length} used icons`);
ok(!/icons\/index|lucide-react\.mjs/.test(src), 'subset never imports the full barrel or the icon index');
for (const m of src.matchAll(/from ("(?:[^"\\]|\\.)*")/g)) { const p = JSON.parse(m[1]); if (!fs.existsSync(p)) ok(false, `subset path exists: ${p}`); }

if (fail) { console.error(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nlucide subset checks passed');
