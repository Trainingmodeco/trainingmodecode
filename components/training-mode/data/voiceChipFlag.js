// The voice state chip (shared/VoiceStateChip.jsx) is for the owner's own phone
// only: it shows nothing to anyone else. Turn it on with ?voicechip=1 in the
// address (remembered on that phone), off with ?voicechip=0, or with the switch
// in VOICE CHECK (Profile).
const KEY = 'tm_voice_chip';

export function voiceChipOn() {
  try {
    if (typeof location !== 'undefined' && location.search) {
      const m = /[?&]voicechip=([01])\b/.exec(location.search);
      if (m) { if (m[1] === '1') localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); }
    }
    return localStorage.getItem(KEY) === '1';
  } catch { return false; }
}

export function setVoiceChip(on) {
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* no storage */ }
}
