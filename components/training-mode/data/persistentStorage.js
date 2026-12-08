// Ask the browser to keep this app's storage (the recorded coach voice is tens
// of MB in the service worker's cache, and a phone short of space evicts
// "best effort" storage first). Asked at launch, after the app is installed and
// after the voice download; the answer is kept for the VOICE CHECK.
//   { supported, persisted, asks, lastAsk: 'launch'|'install'|'voice', at }

const KEY = 'tm_storage_persist';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

export function getPersistState() {
  const st = read();
  const supported = typeof navigator !== 'undefined' && !!(navigator.storage && navigator.storage.persist);
  return { supported, persisted: st.persisted === true, asks: Number(st.asks) || 0, lastAsk: st.lastAsk || null, at: Number(st.at) || 0 };
}

// Ask (again). Resolves to the state; never throws.
export async function requestPersistentStorage(reason = 'launch') {
  const st = getPersistState();
  if (!st.supported) return st;
  let persisted = false;
  try {
    // Already persisted: persisted() says so without a prompt.
    if (navigator.storage.persisted && await navigator.storage.persisted()) persisted = true;
    else persisted = (await navigator.storage.persist()) === true;
  } catch { persisted = false; }
  const next = { persisted, asks: st.asks + 1, lastAsk: reason, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* no storage */ }
  try { if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('tm-persist', { detail: next })); } catch { /* ignore */ }
  return { ...st, ...next };
}

// Once at start-up: ask now, and again when the app is installed or a new
// service worker takes control.
let started = false;
export function initPersistentStorage() {
  if (started || typeof window === 'undefined') return;
  started = true;
  requestPersistentStorage('launch');
  try { window.addEventListener('appinstalled', () => { requestPersistentStorage('install'); }); } catch { /* ignore */ }
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('controllerchange', () => { requestPersistentStorage('install'); });
    }
  } catch { /* ignore */ }
}
