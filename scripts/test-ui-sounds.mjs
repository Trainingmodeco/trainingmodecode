// UI sounds in the real app (docs/sound/SOUND-BOARD.md, "Wired into the app"): the gate
// (uiSoundsGate.js) keeps regular users silent and never loads the player, the wiring
// (uiSoundsWire.js) picks the right kind for the app's shared controls on a fake DOM, and stays
// quiet during a session, over the coach, on the owner's mute and at zero volume.
// Run with `npm run test:ui-sounds`.
import fs from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const root = new URL('../', import.meta.url);
const src = (p) => fs.readFileSync(new URL(p, root), 'utf8');

// ---- a tiny fake DOM: enough for closest() with the selectors the wiring uses ----
function matches1(el, sel) {
  const m = /^([a-z]*)((?:\.[\w-]+)*)((?:\[[\w-]+(?:="[^"]*")?\])*)$/.exec(sel.trim());
  if (!m) throw new Error(`fake DOM cannot match ${sel}`);
  if (m[1] && el.tagName.toLowerCase() !== m[1]) return false;
  for (const c of m[2].split('.').filter(Boolean)) if (!el.className.split(/\s+/).includes(c)) return false;
  for (const a of m[3].match(/\[[^\]]+\]/g) || []) {
    const [, k, v] = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(a);
    if (!(k in el.attrs)) return false;
    if (v !== undefined && el.attrs[k] !== v) return false;
  }
  return true;
}
function h(tag, attrs = {}, kids = [], text = '') {
  const el = {
    nodeType: 1, tagName: tag.toUpperCase(), attrs: {}, className: attrs.class || '', parentElement: null,
    textContent: text, disabled: !!attrs.disabled, isContentEditable: false,
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    closest(sel) { for (let n = this; n; n = n.parentElement) if (sel.split(',').some((s) => matches1(n, s))) return n; return null; },
    querySelector(sel) { for (const k of kids) { if (matches1(k, sel)) return k; const f = k.querySelector(sel); if (f) return f; } return null; },
  };
  for (const [k, v] of Object.entries(attrs)) if (k !== 'class' && k !== 'disabled' && v != null) el.attrs[k] = String(v);
  for (const k of kids) k.parentElement = el;
  return el;
}

// ---- gate off ----
console.log('gate off (a regular user)');
const G = await import('../components/training-mode/sound/uiSoundsGate.js');
check('UI_SOUNDS is false for everyone', G.UI_SOUNDS === false);
globalThis.document = { visibilityState: 'visible' };
let loaded = 0;
await G.installUiSounds(() => { loaded++; return Promise.resolve({ install: () => ({}) }); });
check('gate off: the sound module is never imported', loaded === 0);
check('gate off: uiSoundsEnabled() is false', G.uiSoundsEnabled() === false);
const app = src('components/training-mode/App.jsx');
const staticImports = (s) => [...s.matchAll(/^import[^;]*from\s+'([^']+)'/gm)].map((m) => m[1]);
check('App imports only the gate, statically', staticImports(app).some((p) => p === './sound/uiSoundsGate') && !staticImports(app).some((p) => /sound\/(uiSounds|uiSoundsWire)$/.test(p)));
const gateSrc = src('components/training-mode/sound/uiSoundsGate.js');
check('the gate reaches the wiring only by a dynamic import', /import\('\.\/uiSoundsWire'\)/.test(gateSrc) && !staticImports(gateSrc).some((p) => /uiSounds/.test(p)));
const importers = [];
(function walk(dir) {
  for (const f of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) {
    const p = `${dir}${f.name}`;
    if (f.isDirectory()) { if (f.name !== 'node_modules') walk(`${p}/`); continue; }
    if (!/\.(jsx?|tsx?)$/.test(f.name)) continue;
    if (staticImports(src(p)).some((i) => /(^|\/)(uiSounds|uiSoundsWire)$/.test(i))) importers.push(p);
  }
})('components/');
const okImporters = ['components/training-mode/sound/SoundBoard.jsx', 'components/training-mode/sound/uiSoundsWire.js'];
check('only the hidden board and the wiring import the player', importers.every((p) => okImporters.includes(p)), importers.join(', '));
check('the service worker does not precache the wiring chunk for everyone', /uiSoundsWire-/.test(src('scripts/copy-public-assets.mjs')));
check('?owner=1 is ignored on the live site', G.consumeOwnerParam({ search: '?owner=1', hostname: 'trainingmode.co' }) === false && store.get('tm_owner_preview') === undefined);
check('?owner=1 turns the preview on on a deploy preview', G.consumeOwnerParam({ search: '?owner=1', hostname: 'deploy-preview-120--trainingmode.netlify.app' }) === true && store.get('tm_owner_preview') === '1');
check('gate on in the owner preview', G.uiSoundsEnabled() === true);
store.set('tm_ui_sounds_off', '1');
check('tm_ui_sounds_off=1 turns it off again', G.uiSoundsEnabled() === false);
store.delete('tm_ui_sounds_off');
await G.installUiSounds(() => { loaded++; return Promise.resolve({ install: () => ({}) }); });
check('gate on: the wiring is loaded once', loaded === 1);

// ---- the wiring on a fake document ----
console.log('gate on: the kinds');
const W = await import('../components/training-mode/sound/uiSoundsWire.js');
const { markSession } = await import('../components/training-mode/sound/sessionFlag.js');
const AE = await import('../components/training-mode/data/audioEngine.js');
const listeners = {};
const fakeDoc = { visibilityState: 'visible', body: null, addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener: (t) => { delete listeners[t]; } };
globalThis.document = fakeDoc;
const fetched = [];
globalThis.fetch = (u) => { fetched.push(u); return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }); };
globalThis.requestIdleCallback = (f) => f();
const played = [];
W.install(fakeDoc, (k) => played.push(k));
check('installed: fetches only the picked clips, not the board\'s 54', fetched.length > 0 && fetched.length <= 8 && fetched.every((u) => /^\/sounds\/ui\/[\w-]+\.wav$/.test(u)), fetched.join(' '));
const tap = (el) => { played.length = 0; listeners.pointerdown({ target: el, button: 0 }); return played.join(',') || 'none'; };
const type = (el, inputType, data) => { played.length = 0; listeners.beforeinput({ target: el, inputType, data }); return played.join(',') || 'none'; };

const span = h('span', {}, [], 'FIT MODE');
const modeTab = h('button', { class: 'mt-tab fit' }, [span]);
h('nav', { class: 'mt', 'aria-label': 'Training mode' }, [modeTab]);
const activeMode = h('button', { class: 'mt-tab fight on', 'aria-current': 'page' });
h('nav', { class: 'mt' }, [activeMode]);
const folderTab = h('button', { class: 'ftb-tab', role: 'tab', 'aria-selected': 'false' });
const folderOn = h('button', { class: 'ftb-tab on', role: 'tab', 'aria-selected': 'true' });
const coachRadio = h('button', { class: 'mt-tab', role: 'radio', 'aria-checked': 'false' });
const navBtn = h('button'); h('div', { 'data-guide': 'nav-tabs' }, [navBtn]);
const chip = h('button', { 'aria-pressed': 'false' });
const radio = h('button', { role: 'radio', 'aria-checked': 'false' });
const radioOn = h('button', { role: 'radio', 'aria-checked': 'true' });
const sw = h('button', { role: 'switch', 'aria-checked': 'false' });
const close = h('button', { 'aria-label': 'Close' });
const closeHow = h('button', { 'aria-label': 'Close how-to' });
const done = h('button', {}, [], 'DONE');
h('div', { role: 'dialog', 'aria-modal': 'true' }, [done]);
const doneOutside = h('button', {}, [], 'DONE');
const back = h('button', { 'aria-label': 'Back to Fight Mode' });
const start = h('button', {}, [], 'START');
const disabledChip = h('button', { 'aria-pressed': 'false', disabled: true });
const offZone = h('button', { 'aria-pressed': 'false' }); h('div', { 'data-ui-sound': 'off' }, [offZone]);

check('ModeTabs (a tap on the label inside) -> tab', tap(span) === 'tab');
check('the mode already shown -> none', tap(activeMode) === 'none');
check('FolderTabs / DisciplineTabs role=tab -> tab', tap(folderTab) === 'tab');
check('the tab already selected -> none', tap(folderOn) === 'none');
check('CoachTabs (tab-styled radio) -> tab', tap(coachRadio) === 'tab');
check('bottom tab bar -> tab', tap(navBtn) === 'tab');
check('aria-pressed chip -> select', tap(chip) === 'select');
check('radio option -> select', tap(radio) === 'select');
check('radio already chosen -> none', tap(radioOn) === 'none');
check('switch -> select', tap(sw) === 'select');
check('X (aria-label Close) -> close', tap(close) === 'close');
check('"Close how-to" -> close', tap(closeHow) === 'close');
check('DONE inside a modal -> close', tap(done) === 'close');
check('DONE outside a modal -> none', tap(doneOutside) === 'none');
check('back arrow -> back', tap(back) === 'back');
check('START keeps its own feel -> none', tap(start) === 'none');
check('disabled chip -> none', tap(disabledChip) === 'none');
check('data-ui-sound="off" -> none', tap(offZone) === 'none');
const input = h('input', { type: 'text' });
check('a letter -> key', type(input, 'insertText', 'a') === 'key');
check('a digit -> key', type(input, 'insertText', '7') === 'key');
check('space -> space', type(input, 'insertText', ' ') === 'space');
check('backspace -> del', type(input, 'deleteContentBackward', null) === 'del');
check('a pasted word -> none', type(input, 'insertFromPaste', 'abc') === 'none');
check('a range slider -> none', type(h('input', { type: 'range' }), 'insertText', 'a') === 'none');

console.log('gate on: the quiet times');
markSession(true);
check('a session player on screen -> silent', tap(chip) === 'none' && type(input, 'insertText', 'a') === 'none');
markSession(false);
check('session over -> plays again', tap(close) === 'close');
AE.setCoachSpeaking(true);
check('the coach speaking -> silent', tap(chip) === 'none');
AE.setCoachSpeaking(false);
store.set('tm_ui_sounds_off', '1');
check('tm_ui_sounds_off=1 -> silent', tap(chip) === 'none');
store.delete('tm_ui_sounds_off');
AE.setSfxVolume(0);
check('effects volume at zero -> silent', tap(chip) === 'none');
AE.setSfxVolume(1);
AE.setMasterVolume(0);
check('master volume at zero -> silent', tap(chip) === 'none');
AE.setMasterVolume(1);
fakeDoc.visibilityState = 'hidden';
check('page hidden -> silent', tap(chip) === 'none');
fakeDoc.visibilityState = 'visible';
check('back to normal -> plays', tap(chip) === 'select');

const wl = src('components/training-mode/hooks/useWakeLock.js');
check('useWakeLock marks the session (every player holds a wake lock)', /markSession\(true\)/.test(wl) && /markSession\(false\)/.test(wl));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
