// Which sound a tap or a pop-up makes in the app: the owner's picks (2026-12-29).
// Matched on what a button SAYS (its label) and the data-guide it sits in, so no screen has to
// know about sounds. The cost: rename a button and its sound may change. test:app-sounds holds
// the labels, and e2e:app-sounds taps the built app. How to change a sound: docs/sound/APP-SOUNDS.md.

export const clean = (s) => (s || '').replace(/[^\p{L}\p{N}·:+\-−,./&Ⓘⓘ]+/gu, ' ').trim().toUpperCase();

// Pop-ups that are dialogs, by their title.
const DLG = [[/BEAT YOUR GHOST|GHOST CHALLENGE/, 'ghost'], [/NEW CONCEPT DROP: SHOTO/, 'drop-shoto'], [/NEW CONCEPT DROP/, 'drop'], [/^COMING SOON/, 'soon'], [/GAS WINS FIGHTS/, 'comeback'], [/WEEKLY LESSON/, 'invite'], [/1UP EARNED/, 'up-earned'], [/1UP SAVED/, 'up-saved'], [/POWER LOW/, 'power-low'], [/RUSTY/, 'rusty'], [/RUSH MODE/, 'rush'], [/MORE OPTIONS/, 'more'], [/^CUSTOMIZE/, 'customize']];
// Pop-ups that are not marked as dialogs, by a button only they have (and, third, a second one).
const PAGES = [[/^END SESSION$/, 'end-session', /^CANCEL$/], [/^CLOSE GUIDE$/, 'guide'], [/^START CHALLENGE$/, 'code'], [/^ENTER STAGE$/, 'stage'], [/^Q1 NO$/, 'parq'], [/^CHECK IN & START$/, 'readiness'], [/^EQUIP AVATAR$/, 'levelup'], [/^SHARE IMAGE$/, 'share'], [/^TRAIN AGAIN$/, 'complete'], [/^ACCEPT · FIGHT$/, 'vs'], [/^REMATCH$/, 'result'], [/Ⓘ.*(BODYWEIGHT|BODY|DUMBBELL|BARBELL|CABLE|\d+X\d+)/, 'swap']];

// The pop-up's yes / main button, and its no / close button.
const GO = { vs: /^ACCEPT/, win: /^(REMATCH|CHALLENGE A FRIEND|SHARE CARD)/, lose: /^(REMATCH|CHALLENGE A FRIEND|SHARE CARD)/, drop: /^START/, 'drop-shoto': /^START/, comeback: /^START/, invite: /^CONTINUE/, soon: /^GOT IT/, levelup: /^EQUIP/, complete: /^(TRAIN AGAIN|SHARE YOUR WIN)/, 'up-earned': /^GOT IT/, 'up-saved': /^GOT IT/, 'power-low': /^GOT IT/, rusty: /^REVIVE/, 'end-session': /^END SESSION/, readiness: /^CHECK IN/, parq: /^(ANSWER ALL|CONTINUE|START|I |GOT IT)/, q1: /./, level: /^START SESSION/, stage: /^ENTER/, more: /DONE$/, customize: /DONE$/, swap: /Ⓘ/, code: /^START/, guide: /^(NEXT|GOT IT|DONE|START|FINISH|LET)/, share: /^(SHARE IMAGE|SAVE|COPY TEXT)/, rush: /ACTIVATE/ };
const NO = /^(CLOSE( NOTICE| GUIDE)?|CANCEL|NOT NOW|LATER|SKIP( ›)?|REMIND ME NEXT WEEK|BACK|DISMISS.*)$/, NOX = { levelup: /^CONTINUE/, win: /^DONE/, lose: /^DONE/, complete: /^(BACK TO START|DISMISS SHARE)/ };

// Buttons whose pop-up makes the sound, so the tap itself stays quiet.
const OPENS = /^(MORE OPTIONS|CUSTOMIZE|ENTER A CHALLENGE CODE|CODE$|HOW THIS SCREEN WORKS|HOW IT WORKS|COMING SOON|NEW CAMPAIGN|START THE CLIMB|SWAP EXERCISE|YOUR GHOST CHALLENGE|STAGE \d|BOSS STAGE)/;
// Small choices with no pick of their own: the bottom-bar tick.
const SMALL = /^(NAMES|NUMBERS|TECHNICAL|COMBO|MALE|FEMALE|FT\/IN|CM|KG|LBS|MI|KM|ON|OFF|NONE|BAG|WEIGHTS|WEIGHTED|BODYWEIGHT|HYBRID|\d+ MIN|MOBILITY|SHADOWBOX|JUMPING JACKS|LIGHT RUN|YES|NO|Q\d+ (YES|NO)|(SLEEP|ENERGY|SORENESS|STRESS|MOOD) \d|STORY 9:16.*|POST 4:5.*|ADD CARDIO.*|SHOW THE VOICE CHIP.*|STREAK ABOUT TO BREAK|TIME TO TRAIN AGAIN|(YOU|TRAINING|SETTINGS), STEP \d.*)$/;
const SMALLG = /^(cm-goal|cm-style|cm-ghost|fc-gear|fc-how|fr-callstyle|fr-mode|fw-warmup|pg-equipment|tc-archetype|tc-readiness|wb-muscles|ccs-modal)$/;
const CARDS = /^(ccs-style|pg-library|ar-carousel|tc-ladder)$/;

export const dialogKind = (text) => { for (const [re, kind] of DLG) if (re.test(text)) return kind; return null; };

// labels: the visible buttons' labels. Returns the kind, 'result' (win or lose) or 'vs' (needs the sex).
export function pageKind(labels) {
  for (const [re, kind, also] of PAGES) if (labels.some((l) => re.test(l)) && (!also || labels.some((l) => also.test(l)))) return kind;
  return null;
}

// b: { t label, text visible text, guide data-guide it sits in, role, pressed has aria-pressed, card Home picture, nav in a nav bar }
// p: the open pop-up or null. Returns the sound's name, or null for no sound from this tap.
export function soundFor(b, p) {
  const { t, text = '', guide = '', role = '', pressed = false, card = false, nav = false } = b;
  if (p === 'ghost') return null; // GhostChallenge plays its own approved sounds
  if (p) {
    const base = p.replace(/^vs-.$/, 'vs');
    if ((!t && !nav) || (NOX[base] || NO).test(t) || (NO.test(t) && base !== 'complete')) return `${p}.close`;
    if (GO[base] && GO[base].test(t)) return `${p}.go`;
  }
  if (guide === 'nav-tabs') return 'tick';
  if (/^(FIT|FIGHT) MODE$/.test(t)) return card ? 'box-hub' : /^FIT/.test(t) ? 'tab-fit' : 'tab-fight';
  if (/^(BOXING|KICKBOXING|MUAY THAI|MMA)$/.test(t)) return 'tab-sport';
  if (/^(cm-method|wb-tabs)/.test(guide) || /^(FIT|FIGHT) · \d+$/.test(t) || /^(QUICK|BUILD|PROGRAMS)$/.test(t) || /^(EASY|NORMAL|HARD|ADVANCED|LOW|MED|HIGH|SAVAGE)\b/.test(t)) return 'tab-fitsub';
  if (/^COACH ON/.test(t)) return 'tab-coachon';
  if (/^(COACH OFF|CALLS THE COMBOS|SETS A FOCUS)/.test(t)) return 'tab-coachoff';
  if (/^PAUSE$/.test(t)) return 'tm-pause';
  if (/^(RESUME|PLAY)$/.test(t)) return 'tm-play';
  if (/^RESTART ROUND/.test(t)) return 'tm-rewind';
  if (/^SKIP ROUND/.test(t)) return 'tm-forward';
  if (/^(END SESSION|STOP|END)$/.test(t)) return null; // the Quit Session card makes the sound
  if (/RUSH MODE|ALL-OUT SURGES/.test(t)) return 'tm-rush';
  if (/^BACK\b/.test(t)) return 'box-back';
  if (OPENS.test(t) || guide === 'ccs-customize' || guide === 'fr-more') return null;
  if (/^(SKIP START WORKOUT|BUILD WORKOUT|DRILL IT|QUICK START:)/.test(t)) return 'box-startgo';
  if (/^START/.test(t) || /\bSTART( ›)?$/.test(text)) {
    return /^START( · \d| TIMER| SESSION| COMBOS| CIRCUIT| RUN| MACHINE| WORKOUT| ROUND| WALK| TODAY)/.test(t) || guide === 'fc-start' ? 'box-startgo' : 'box-startmenu';
  }
  if (/^(DECREASE|INCREASE|VOLUME|COUNT STRIKES|HOME$|OVERVIEW$|RUNS$|TROPHIES$|PREVIOUS SAGA|NEXT SAGA)/.test(t)) return 'tick';
  if (SMALL.test(t) || SMALLG.test(guide) || /^(radio|switch)$/.test(role) || (pressed && !CARDS.test(guide))) return 'tick';
  return 'select';
}
