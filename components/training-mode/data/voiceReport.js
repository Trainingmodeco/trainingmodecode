// The VOICE CHECK report as plain text, for the owner to copy or share when the
// coach misbehaves on a phone. Built on the phone from what it already keeps
// (speech health, the kept missed lines, what the service worker holds) and shown
// or sent only when the owner taps COPY or SHARE: nothing here leaves the phone
// by itself.
import { getSpeechHealth, getCoachDebug } from '../voiceCoach';
import { getPersistState } from './persistentStorage';

const iso = (t) => (t ? new Date(t).toISOString() : 'never');
const yn = (v) => (v ? 'yes' : 'no');

async function storageLines() {
  const out = [];
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      out.push(`storage used: ${Math.round((e.usage || 0) / 1e6)} MB of ${Math.round((e.quota || 0) / 1e6)} MB`);
    } else out.push('storage estimate: not offered');
  } catch { out.push('storage estimate: failed'); }
  try {
    if (typeof caches !== 'undefined' && caches.keys) {
      const names = await caches.keys();
      out.push(`caches: ${names.join(', ') || 'none'}`);
      if (names.includes('tm-voice-v2')) {
        const c = await caches.open('tm-voice-v2');
        const keys = await c.keys();
        const by = {};
        for (const r of keys) { const m = /\/voice\/([a-z]+)\//.exec(r.url); const v = m ? m[1] : 'other'; by[v] = (by[v] || 0) + 1; }
        out.push(`voice clips kept by the service worker: ${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ') || '0'}`);
      }
    } else out.push('caches: not offered');
  } catch { out.push('caches: could not be read'); }
  try {
    out.push(`service worker in control: ${yn(typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller)}`);
  } catch { /* ignore */ }
  return out;
}

// Returns the report text. Never throws.
export async function buildVoiceReport() {
  const lines = [];
  try {
    const h = getSpeechHealth();
    const d = getCoachDebug();
    const p = getPersistState();
    lines.push('TRAINING MODE VOICE REPORT');
    lines.push(`made: ${new Date().toISOString()}`);
    try { lines.push(`page: ${location.origin}${location.pathname}`); } catch { /* no location */ }
    try { lines.push(`phone: ${navigator.userAgent}`); } catch { /* no navigator */ }
    try { lines.push(`online: ${yn(navigator.onLine)}${navigator.connection ? ` · ${navigator.connection.effectiveType || ''} ${navigator.connection.type || ''} saveData ${yn(navigator.connection.saveData)}` : ''}`); } catch { /* ignore */ }
    lines.push('');
    lines.push('-- recorded coach --');
    lines.push(`voice: ${d.voice} · manifest ${d.status}${d.count ? ` · ${d.count} clips (v${d.version})` : ''}`);
    lines.push(`count-in clips ready: ${yn(d.hotReady)} · decoded ${d.decoded} · downloaded ${d.downloaded}`);
    lines.push(`lines from clips: ${h.clipsSpoken} · lines asked ${h.attempted} · started ${h.spoken} · unheard ${h.unheard}`);
    lines.push('');
    lines.push('-- phone speech engine --');
    lines.push(`found: ${yn(h.supported)} · voices: ${h.voicesCount} · in use: ${h.voiceName || 'none'}`);
    lines.push(`silent mode: ${yn(h.silent)} · remembered dead: ${yn(d.engineDead)} · primed: ${yn(h.primed)}${h.primedReason ? ` (${h.primedReason})` : ''}`);
    lines.push(`errors: ${h.errors}${h.lastError ? ` · last: ${h.lastError.error} at ${iso(h.lastError.at)}` : ''}`);
    lines.push(`muted by VOICE level: ${yn(h.muted)} · last path: ${h.lastEngine || 'none'}`);
    if (h.lastUnsaid) lines.push(`last line nothing could say: "${h.lastUnsaid.text}" at ${iso(h.lastUnsaid.at)}`);
    lines.push('');
    lines.push('-- storage --');
    lines.push(`kept by the browser (persist): ${yn(p.persisted)}${p.supported ? ` · asked ${p.asks}x, last ${p.lastAsk || 'never'}` : ' · not offered'}`);
    lines.push(...(await storageLines()));
    const m = h.misses || { count: 0, list: [] };
    lines.push('');
    lines.push(`-- lines not fully said from the recorded voice (${m.count} since the app opened, ${m.list.length} kept) --`);
    for (const x of m.list) lines.push(`${iso(x.at)} · ${x.reason} · ${x.line}`);
    if (!m.list.length) lines.push('none');
  } catch (e) {
    lines.push(`report failed part-way: ${String((e && e.message) || e).slice(0, 120)}`);
  }
  return lines.join('\n');
}

// Copy to the clipboard; resolves true when it worked.
export async function copyVoiceReport(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return !!ok;
  } catch { return false; }
}

// The phone's share sheet (mail, messages...); resolves 'shared', 'cancelled' or 'unsupported'.
export async function shareVoiceReport(text) {
  try {
    if (typeof navigator === 'undefined' || !navigator.share) return 'unsupported';
    await navigator.share({ title: 'Training Mode voice report', text });
    return 'shared';
  } catch (e) { return e && e.name === 'AbortError' ? 'cancelled' : 'unsupported'; }
}
