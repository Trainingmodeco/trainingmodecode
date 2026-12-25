// The Motion Arcade inside the app (V17): Fit Mode's Night Shift result contract (data/nightShiftResult.js), the
// packaged copy under public/pad-work (scripts/package-motion-arcade.mjs) and the holds.
// Run: npm run test:motion    (MOTION_ARCADE_SRC=<V17 folder>/dist also compares the copy with its source)
import process from 'node:process';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { if (ok) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${detail ? ': ' + detail : ''}`); } };
const root = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => fs.readFileSync(root(p), 'utf8');
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const N = await import('../components/training-mode/data/nightShiftResult.js');
const { XP_PER_FIT_EXERCISE, addNightShiftSession, loadStats } = await import('../components/training-mode/data/userStats.js');

const ORIGIN = 'https://app.example', FRAME = {}, NOW = Date.parse('2026-12-25T12:00:00Z');
const good = (over = {}) => ({ origin: ORIGIN, source: FRAME, data: {
  v: 1, type: 'nightshift_result', id: 'ns-12345678', feature: 'fit_mode', mode: 'night_shift', game: 'tempo', move: 'SQUAT', level: 'foundation', input: 'camera',
  reps: 6, onTempo: 4, bestStreak: 3, points: 99999, grade: 'SSS', excluded: 1, outcome: 'ROUND CLEAR', failed: false, endedEarly: false, activeSeconds: 40,
  cameraVerified: true, xp: 9999, startedAt: new Date(NOW - 41000).toISOString(), endedAt: new Date(NOW - 1000).toISOString(), ...over } });
const opts = (over = {}) => ({ expectedOrigin: ORIGIN, expectedSource: FRAME, now: NOW, ...over });
const why = (event, o) => N.validateNightResult(event, opts(o)).reasons.join(',');

console.log('Night Shift: validation');
const ok = N.validateNightResult(good(), opts());
check('a clean camera round is accepted', ok.ok);
check('the page\'s points, rank and XP are dropped', ok.ok && !('points' in ok.result) && !('grade' in ok.result) && !('xp' in ok.result));
check('another origin is refused', why({ ...good(), origin: 'https://evil.example' }) === 'origin');
check('another window is refused', why({ ...good(), source: {} }) === 'source');
check('another type or version is refused', why(good({ type: 'padwork_result' })) === 'shape' && why(good({ v: 2 })) === 'shape' && why({ origin: ORIGIN, source: FRAME, data: 'x' }) === 'shape');
check('the same round twice is refused', why(good(), { seenIds: new Set(['ns-12345678']) }) === 'duplicate');
check('a short or missing id is refused', why(good({ id: 'x' })) === 'id' && why(good({ id: undefined })) === 'id');
check('an unknown game, move or level is refused', why(good({ game: 'toString' })) === 'game' && why(good({ move: 'BURPEE' })) === 'move' && why(good({ level: 'pro' })) === 'level');
check('a preview (no camera) is never a result', why(good({ input: 'demo' })) === 'input' && why(good({ input: 'touch' })) === 'input');
check('counts must be whole and not negative', why(good({ reps: 2.5 })) === 'reps' && why(good({ onTempo: -1 })) === 'onTempo' && why(good({ activeSeconds: '40' })) === 'activeSeconds');
check('more on tempo than reps is refused', why(good({ onTempo: 7 })) === 'onTempo>reps');
check('more reps than the game holds is refused', why(good({ reps: 7, onTempo: 4 })) === 'reps>limit' && why(good({ game: 'boss', reps: 9 })) === 'reps>limit'
  && why(good({ game: 'practice', reps: 201, activeSeconds: 600 })) === 'reps>limit');
check('Rep Rush and Practice have no limit of their own', N.validateNightResult(good({ game: 'rush', reps: 18, onTempo: 0, activeSeconds: 31 }), opts()).ok
  && N.validateNightResult(good({ game: 'practice', reps: 40, onTempo: 0, activeSeconds: 200 }), opts()).ok);
check('more than a rep a second is refused', why(good({ game: 'rush', reps: 40, onTempo: 0, activeSeconds: 30 })) === 'implausible-rate');
check('a round longer than 20 minutes is refused', why(good({ activeSeconds: 1201 })) === 'activeSeconds');
check('an old result, or one from the future, is refused', why(good({ endedAt: new Date(NOW - 11 * 60000).toISOString() })) === 'timestamp' && why(good({ endedAt: new Date(NOW + 60000).toISOString() })) === 'timestamp'
  && why(good({ endedAt: 'soon' })) === 'timestamp');

console.log('Night Shift: the award');
const res = ok.result;
check('a round with 5 counted reps earns one Fit Mode exercise', N.computeNightAward(res).xp === XP_PER_FIT_EXERCISE && N.computeNightAward({ ...res, reps: 5 }).xp === XP_PER_FIT_EXERCISE);
check('fewer than 5 counted reps earns nothing', N.computeNightAward({ ...res, reps: 4 }).xp === 0 && N.computeNightAward({ ...res, reps: 4 }).tooShort);
check('the camera\'s tempo hits never change the XP', N.computeNightAward({ ...res, onTempo: 0 }).xp === N.computeNightAward({ ...res, onTempo: 6 }).xp);
check('the fourth round of a day earns nothing', N.computeNightAward(res, { awardsToday: 3 }).xp === 0 && N.computeNightAward(res, { awardsToday: 3 }).capped && N.computeNightAward(res, { awardsToday: 2 }).xp > 0);
check('the day\'s count is kept on the phone and starts over the next day', (() => {
  store.clear(); const d1 = Date.parse('2026-12-25T10:00:00Z'), d2 = Date.parse('2026-12-26T10:00:00Z');
  N.noteNightAward(d1); N.noteNightAward(d1);
  return N.nightAwardsToday(d1) === 2 && N.nightAwardsToday(d2) === 0;
})());
check('the round is one Fit Mode row with the app\'s XP', (() => {
  store.clear(); const before = loadStats().xp;
  addNightShiftSession(15, res);
  const st = loadStats(), row = st.sessions[st.sessions.length - 1];
  return st.xp === before + 15 && row.type === 'Fit Mode' && row.from === 'nightShift' && row.xpEarned === 15 && row.nightShift.game === 'tempo' && row.nightShift.reps === 6;
})());
const { favoriteFor } = await import('../components/training-mode/data/favorites.js');
check('a Night Shift row counts for no shortcut (it is not an unknown old row)', favoriteFor({ type: 'Fit Mode', from: 'nightShift' }) === null);

console.log('Night Shift: the address');
check('the coach follows the profile', N.nightSrc('female') === '/pad-work/night/index.html?embed=app&coach=f&bottom=16' && [undefined, null, '', 'male', 'other'].every((x) => N.nightSrc(x) === '/pad-work/night/index.html?embed=app&coach=m&bottom=16'));

console.log('the app side');
const screen = read('components/training-mode/FitNightShift.jsx');
const hub = read('components/training-mode/FitModeHub.jsx');
const router = read('components/training-mode/ScreenRouter.jsx');
check('NIGHT SHIFT is held: off for everyone but the owner preview', /export const NIGHT_SHIFT = false;/.test(screen) && hub.includes('!!onNightShift && (NIGHT_SHIFT || isOwnerPreview())') && /\{night && \(/.test(hub));
check('the frame may use the camera and keep the screen on, nothing else', /allow="camera; screen-wake-lock"/.test(screen) && !/allow="[^"]*(microphone|geolocation)/.test(screen));
check('the screen checks who sent a result and answers with the award it worked out', screen.includes('expectedSource: frame.contentWindow') && screen.includes('expectedOrigin: window.location.origin')
  && /type: 'nightshift_award'/.test(screen) && /xp: award\.xp/.test(screen));
check('Back mid-round asks first and END ROUND presses the page\'s own End round', /useBackGuard\([^\n]*running\)/.test(screen) && /getElementById\('end'\)/.test(screen) && /END THIS ROUND\?/.test(screen));
check('the screen has a route and the hub hands it over', /screen === 'fit_night'/.test(router) && /onNightShift=\{actions\.goNightShift\}/.test(router) && /goNightShift:/.test(read('components/training-mode/App.jsx')));

console.log('the packaged copy (public/pad-work)');
const pkg = JSON.parse(read('public/pad-work/PACKAGE.json'));
const names = Object.keys(pkg.files);
const bad = names.filter((rel) => { const f = root('public/pad-work' + rel); return !fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== pkg.files[rel].sha256; });
check(`every packaged file is on disk, unchanged since packaging (${names.length} files, V${pkg.version})`, names.length > 100 && bad.length === 0, bad.slice(0, 3).join(' '));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const onDisk = walk(root('public/pad-work').pathname).map((f) => f.slice(f.indexOf('/public/pad-work') + 16));
const extra = onDisk.filter((f) => f !== '/PACKAGE.json' && !pkg.files[f]);
check('nothing else is in the folder', extra.length === 0, extra.slice(0, 3).join(' '));
check('only the two camera games are shipped (no hub, lab, comparison page or older prototypes)', !['/index.html', '/manifest.json'].some((f) => pkg.files[f])
  && !names.some((f) => /^\/(lab|compare|combat-arcade|technique|fitness|fitness-rush|arcade|boxing|combo|defense|kickboxing)\//.test(f)));
const texts = names.filter((f) => /\.(html|mjs|js|css)$/.test(f) && !f.startsWith('/vendor/mediapipe/'));
// offline.mjs works out the folder itself and names files relative to it ("/night/…"), so it is checked below instead.
const leaks = texts.filter((f) => f !== '/offline.mjs' && /["'`(=,\s]\/(brand|moves|vendor|models|padwork|night)\//.test(read('public/pad-work' + f)));
check('no packaged page or script asks for a file at the site root', leaks.length === 0, leaks.join(' '));
const outside = texts.filter((f) => /(?:src|href)=["']https?:|fetch\(["'`]https?:|import\(["'`]https?:|from ["']https?:/.test(read('public/pad-work' + f)));
check('no packaged page or script loads anything from another site', outside.length === 0, outside.join(' '));
const night = read('public/pad-work/night/night.js'), host = read('public/pad-work/night/host.mjs'), nightPage = read('public/pad-work/night/index.html');
check('Night Shift carries the app\'s bridge, loaded before the game', nightPage.indexOf('src="host.mjs') > 0 && nightPage.indexOf('src="host.mjs') < nightPage.indexOf('src="night.js'));
check('the game calls the bridge when a round starts and when it ends', night.includes('window.TMNightHost.started(m)') && night.includes('window.TMNightHost.result({game,move:firstMove||move.value'));
check('the bridge sends counts to its own origin only, and only for a camera round', host.includes("window.parent.postMessage(p, location.origin)") && !/postMessage\([^)]*['"]\*['"]/.test(host)
  && host.includes("r.mode !== 'camera'"));
check('the bridge takes the award only from the app that framed it', host.includes("e.source !== window.parent || e.origin !== location.origin") && host.includes("m.type !== 'nightshift_award'"));
check('the bridge is the app\'s own file, byte for byte', read('scripts/motion-arcade/night-host.mjs') === host);
check('camera frames stay on the phone: the camera code\'s only request downloads the tracking model from this folder', (() => {
  const cam = read('public/pad-work/camera.mjs');
  const calls = cam.match(/fetch\([^)]*\)/g) || [];
  return calls.length === 1 && calls[0].startsWith("fetch('/pad-work/models/pose_landmarker_'") && !/method|body/.test(calls[0])
    && !/XMLHttpRequest|WebSocket|sendBeacon|MediaRecorder|RTCPeerConnection|captureStream/.test(cam);
})());
check('the web manifest and install prompt of the arcade are not in the app\'s copy', !/rel="?manifest/.test(nightPage) && !/rel="?manifest/.test(read('public/pad-work/padwork/index.html'))
  && !read('public/pad-work/offline.mjs').includes('beforeinstallprompt'));

// The app's downloader (scripts/motion-arcade/offline-app.mjs, packaged as offline.mjs): one game at a time, one
// runtime, one pose model, asking first on mobile data. Run against the packaged files with no network.
console.log('offline download: only what this phone needs');
{
  const { runInNewContext } = await import('node:vm');
  const O = await import('../public/pad-work/offline.mjs');
  const { files } = await import('../public/pad-work/offline.assets.mjs');
  const all = Object.keys(files);
  const boxing = O.wanted({ sel: O.selectionFrom('/pad-work/padwork/index.html', '?discipline=boxing'), simd: true, tier: 'full' });
  const thai = O.wanted({ sel: O.selectionFrom('/pad-work/padwork/index.html', '?discipline=muay-thai'), simd: true, tier: 'full' });
  const night = O.wanted({ sel: O.selectionFrom('/pad-work/night/index.html', ''), simd: true, tier: 'full' });
  const size = (list) => list.reduce((n, k) => n + files[k], 0);
  check('the downloader in the folder is the app\'s own file', read('public/pad-work/offline.mjs') === read('scripts/motion-arcade/offline-app.mjs'));
  check('one tracking runtime and one pose model, never both', [boxing, thai, night].every((l) => l.filter((k) => k.endsWith('.wasm')).length === 1 && l.filter((k) => k.endsWith('.task')).length === 1));
  check('boxing does not download the kick art, and the kick disciplines do not download the boxing art', !boxing.some((k) => /poses\/(punch|thai|check)\./.test(k)) && !thai.some((k) => /poses\/(boxing|spar)\./.test(k))
    && boxing.some((k) => k.endsWith('poses/boxing.webp')) && thai.some((k) => k.endsWith('poses/thai.webp')));
  check('each game downloads only itself', !boxing.some((k) => k.includes('/pad-work/night/') && !/\/(reactions\.webp|coach\.mjs)$/.test(k)) && !night.some((k) => (k.includes('/padwork/') && !k.endsWith('/padwork/holders.webp')) || (k.includes('/moves/') && !k.includes('/fonts/'))));
  check(`each is under 40 MB (boxing ${(size(boxing) / 1e6).toFixed(1)}, kicks ${(size(thai) / 1e6).toFixed(1)}, Night Shift ${(size(night) / 1e6).toFixed(1)}; both games in one go were about 55)`,
    [boxing, thai, night].every((l) => size(l) < 40e6));
  check('every file belongs to a download', all.every((k) => ['core', 'night', 'padwork', 'boxing', 'kicks'].includes(O.groupOf(k))));
  // Follow each game from its page through every script it imports and every file it names: all of it must be in that
  // game's download, or the game would not start offline.
  const follow = (entry) => {
    const seen = new Set(), queue = [entry], named = new Set();
    while (queue.length) {
      const u = queue.pop();
      if (seen.has(u)) continue;
      seen.add(u);
      const text = read('public' + u);
      const refs = [...text.matchAll(/(?:from\s*|import\(\s*|src=|href=|url\()\s*["']?((?:\.\.?\/|\/pad-work\/|)[A-Za-z0-9_./-]+\.(?:m?js|css|webp|png|woff2|json))/g), ...text.matchAll(/["'`](\/pad-work\/[A-Za-z0-9_./-]+\.(?:m?js|css|webp|png|woff2))/g)];
      for (const [, ref] of refs) {
        const to = new URL(ref, 'https://x' + u).pathname;
        if (!files[to]) continue;
        named.add(to);
        if (/\.(m?js|css)$/.test(to) && !to.includes('/vendor/mediapipe/') && !to.endsWith('/offline.assets.mjs')) queue.push(to);
      }
    }
    return [...named];
  };
  for (const [label, entry, list, other] of [['boxing', '/pad-work/padwork/index.html', boxing, /poses\/(punch|thai|check)\./], ['kick', '/pad-work/padwork/index.html', thai, /poses\/(boxing|spar)\./], ['Night Shift', '/pad-work/night/index.html', night, null]]) {
    const named = follow(entry);
    const miss = named.filter((k) => !list.includes(k) && !(other && other.test(k)) && !k.endsWith('.task') && !k.includes('/wasm/'));
    check(`everything the ${label} page and its scripts name is in its download (${named.length} files followed)`, named.length > 10 && miss.length === 0, miss.join(' '));
  }

  const tierStore = (v) => ({ getItem: () => v });
  check('the light model only on a phone that proved too slow for the full one, for 30 days', O.poseTier(tierStore(null)) === 'full' && O.poseTier(tierStore(`lite:${Date.now()}`)) === 'lite'
    && O.poseTier(tierStore(`lite:${Date.now() - 31 * 86400000}`)) === 'full');
  const cam = read('public/pad-work/camera.mjs');
  check('the camera starts on that model and records it', cam.includes('loadDetector(signal,phase,open,phoneTier())') && cam.includes("localStorage.setItem('tm-pose-tier','lite:'+Date.now())"));
  check('it asks first on mobile data, data saver and phones that cannot tell (iPhone); Wi-Fi and desktop download by themselves',
    O.metered({ connection: { type: 'cellular' } }, true) && O.metered({ connection: { saveData: true, type: 'wifi' } }, false) && O.metered({ connection: { effectiveType: '3g' } }, false) && O.metered({}, true)
    && !O.metered({ connection: { type: 'wifi' } }, true) && !O.metered({ connection: { effectiveType: '4g' } }, false) && !O.metered({}, false));
  check('the art is WebP, not PNG', !all.some((k) => /\/(padwork|night)\/.*\.png$/.test(k)) && all.filter((k) => /\/(padwork|night)\/.*\.webp$/.test(k)).length === 15);

  const site = 'https://app.example';
  const maps = new Map();
  const cacheStore = { has: (k) => maps.has(k), keys: () => [...maps.keys()], delete: (k) => maps.delete(k), open(k) {
    if (!maps.has(k)) maps.set(k, new Map());
    const m = maps.get(k);
    return { match: (n) => m.get(n)?.clone(), put: (n, v) => m.set(n, v), keys: () => [...m.keys()].map((x) => ({ url: site + x })), delete: (n) => m.delete(n) };
  } };
  let fetched = [];
  const get = async (k) => {
    const name = k.split('?')[0];
    if (!name.startsWith('/pad-work/') || !(fs.statSync(root('public' + name)).size > 0)) throw new Error(`not in the app copy: ${name}`);
    fetched.push(name);
    return new Response(/\.(task|wasm)$/.test(name) ? new Uint8Array(files[name]) : name);
  };
  const broken = await O.save(cacheStore, async (x) => (x.includes('pose_landmarker') ? new Response('bad') : get(x)), () => {}, () => {}, boxing, 'full').then(() => false, () => true);
  check('an interrupted download is not called ready', broken && (await O.complete(cacheStore, boxing)) === false);
  await O.save(cacheStore, get, () => {}, () => {}, boxing, 'full');
  check('a complete one is, for that game only', (await O.complete(cacheStore, boxing)) === true && (await O.complete(cacheStore, night)) === false);
  fetched = [];
  const need = await O.missingBytes(cacheStore, night);
  await O.save(cacheStore, get, () => {}, () => {}, night, 'full');
  check('adding the second game fetches only what is missing and keeps the first ready', need < size(night) / 2 && !fetched.some((k) => k.endsWith('.wasm') || k.endsWith('.task'))
    && (await O.complete(cacheStore, night)) === true && (await O.complete(cacheStore, boxing)) === true);

  const events = {};
  const self = { location: { origin: site }, addEventListener: (k, h) => { events[k] = h; } };
  runInNewContext(read('public/pad-work/sw.js'), { self, URL, caches: cacheStore, fetch: async () => { throw new Error('offline'); }, AbortController, setTimeout, clearTimeout });
  const run = (x, mode = '', method = 'GET') => { let pending; events.fetch({ request: { url: new URL(x, site).href, method, mode, headers: new Headers() }, respondWith: (r) => { pending = r; } }); return pending; };
  const pages = ['/pad-work/night/?game=rush', '/pad-work/night/index.html?embed=app&coach=f', '/pad-work/padwork/index.html?discipline=boxing'];
  const parts = ['/pad-work/tracking.mjs?v=15', '/pad-work/motion.mjs?v=17', '/pad-work/night/range.mjs', '/pad-work/night/host.mjs?v=17', '/pad-work/models/pose_landmarker_full.task', '/pad-work/padwork/poses/boxing.webp',
    '/pad-work/vendor/tm-motion/3.0.0/src/index.js'];
  const status = async (x, mode) => { const r = run(x, mode); return r ? (await r.catch(() => ({ status: 0 }))).status : 0; };
  const offPages = []; for (const x of pages) if ((await status(x, 'navigate')) !== 200) offPages.push(x);
  const offParts = []; for (const x of parts) if ((await status(x)) !== 200) offParts.push(x);
  check('with no network both saved games open', offPages.length === 0, offPages.join(' '));
  check('with no network the tracker, the model, the art and the bridge load', offParts.length === 0, offParts.join(' '));
  check('the games\' worker answers nothing outside its two games (the app, its own worker, other sites, POSTs)',
    [run('/', 'navigate'), run('/index.html', 'navigate'), run('/sw.js'), run('/voice/female/manifest.json'), run('/pad-work/', 'navigate'), run('https://elsewhere.example/pad-work/night/'),
      run('/pad-work/night/', '', 'POST'), run('/pad-work/camera.mjs?tm_download=15')].every((r) => r === undefined));
}

console.log('difficulty follows the athlete\'s XP');
const { gameLevel } = await import('../components/training-mode/data/gameLevel.js');
const P = await import('../components/training-mode/data/padworkResult.js');
const { XP_PER_LEVEL } = await import('../components/training-mode/data/athleteLevel.js');
const at = (level, type) => ({ xp: (level - 1) * XP_PER_LEVEL, sessions: [{ type, xpEarned: (level - 1) * XP_PER_LEVEL }] });
const steps = [1, 2, 3, 5, 6, 10, 40].map((n) => gameLevel(at(n, 'Practice'), 'fight').difficulty);
check('easy until level 3, normal until 6, then hard', steps.join() === 'easy,easy,normal,normal,hard,hard,hard', steps.join());
check('a new athlete starts on easy and is told what opens next', [null, {}, at(1, 'Fit Mode')].every((s) => { const g = gameLevel(s, 'fit'); return g.index === 0 && g.difficulty === 'easy' && g.nextAt === 3; })
  && gameLevel(at(3, 'Fit Mode'), 'fit').nextAt === 6 && gameLevel(at(9, 'Fit Mode'), 'fit').nextAt === null);
check('both games get it in their address', N.nightSrc('male', gameLevel(at(3, 'Fit Mode'), 'fit')).endsWith('&level=1&next=6')
  && P.padWorkSrc('Boxing', 'male', { level: gameLevel(at(1, 'Practice'), 'fight') }).endsWith('&difficulty=easy&next=3')
  && P.padWorkSrc('MMA', 'male', { level: gameLevel(at(8, 'Practice'), 'fight') }).endsWith('&difficulty=hard'));
check('the screens ask for it', read('components/training-mode/FitNightShift.jsx').includes("gameLevel(loadStats(), 'fit')") && read('components/training-mode/PracticePadWork.jsx').includes("gameLevel(loadStats(), 'fight')"));
check('the game pages apply it', read('public/pad-work/padwork/index.html').includes('src="tailor.mjs?v=17"') && read('public/pad-work/padwork/tailor.mjs').includes('window.setComboTier?.(difficulty)')
  && read('public/pad-work/night/host.mjs').includes('pick.selectedIndex = index'));

console.log('camera wording and the start buttons');
const packed = ['camera.mjs', 'camera.css', 'night/index.html', 'night/night.js', 'padwork/index.html', 'padwork/vault.mjs'].map((f) => read(`public/pad-work/${f}`)).join('\n');
check('nothing sends the athlete out of the app to use the camera', !/device browser|in your browser|Open in new tab|Open in browser|Copy game link|Paste the game link|intent:\/\//i.test(packed));
check('start buttons stay on screen in both games', read('public/pad-work/night/index.html').includes('body:not(.training) nav:has(#start){position:sticky')
  && read('public/pad-work/padwork/index.html').includes('html #setup .tmCta.tmCta{position:sticky'));

const src = process.env.MOTION_ARCADE_SRC;
if (src) {
  const r = spawnSync(process.execPath, ['scripts/package-motion-arcade.mjs', '--src', src, '--check'], { cwd: root('.').pathname, encoding: 'utf8' });
  check('the copy matches what the packager makes from the V17 source', r.status === 0, (r.stdout + r.stderr).trim().split('\n').slice(-3).join(' | '));
} else console.log('  note the source comparison is skipped (set MOTION_ARCADE_SRC=<V17 folder>/dist to run it)');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
