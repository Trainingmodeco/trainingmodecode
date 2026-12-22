#!/usr/bin/env python3
"""Embed mode: inside the Training Mode app the Pad Work page drops what the app already shows and takes the app's look.

  python3 -I tools/app_embed.py [<app>/public/fonts]

Run it AFTER tools/app_menu_style.py and tools/app_award.py (it styles the markup those two write). Idempotent: a page that
already carries the TM-EMBED marker only gets its blocks refreshed. The page script's gameplay, timing, scoring and camera
path are untouched; the one change inside it is the colour of the lit-pad ring (gold #F2BE45 in embed mode only).

When is it on? <html data-embed="app">, set before the first paint by a head script when
  - the page is in a frame of the same origin (the app), or
  - the address says ?embed=app, or
  - the package already wrote data-embed="app" on <html> (package_for_app.py --embed);
  ?embed=off turns it off. Opened on its own the prototype looks as before.

What embed mode changes:
  - no page title row, no TRAINING MODE / PAD WORK / KICK CHECKS heading (the app's header says it), no stats row before
    play: one compact HUD (TIME, HITS, STREAK, SCORE and the sound button) only while a round runs;
  - the trainer picker is hidden by CSS from the first paint (also standalone when ?trainer= is given);
  - an app-styled loading state shows from the first paint until the page script has run;
  - drill tabs: the pad page hides KICKS, the kick page hides PADS (the app picks the page by discipline);
  - the app's shapes: clipped-corner gold primary, navy #0B0F22 cards, radii 12 / 10 / 7, Barlow + Chakra Petch,
    Orbitron for big numbers, purple accents, 44 px tap targets, visible focus rings, no default browser controls;
  - result card in the app's finish pattern (ring, ROUND DONE, gold XP line, stat table, stacked buttons) with
    TAKE IT TO COMBO COACH / GO AGAIN / BACK TO PRACTICE; the two hand-offs post {v:1,type:'padwork_next',to} to the
    parent (same origin only) and show a hint if nothing happens;
  - camera consent in plain words (video is processed on the phone, nothing is recorded or uploaded), app modal look;
  - bottom room for the app's tab bar: --padwork-bottom (default 88px) + the safe-area inset; ?bottom=<px> or the
    parent (same origin) can set it.
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
FONTS = ['orbitron-latin-900-normal.woff2']
GOLD = '#F2BE45'
GOLD_FILL = 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)'
CLIP = 'polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)'
CP = "'Chakra Petch',system-ui,sans-serif"
BAR = "Barlow,system-ui,sans-serif"
ORB = "Orbitron,'Chakra Petch',system-ui,sans-serif"
E = 'html[data-embed]'

CSS = f"""
/* TM-EMBED v1 */
@font-face{{font-family:'Orbitron';font-weight:900;font-display:swap;src:url(/moves/fonts/orbitron-latin-900-normal.woff2) format('woff2')}}
#tmLoad{{display:none}}
html[data-profile-avatar] .tmField:has(#trainerSelect),{E} .tmField:has(#trainerSelect){{display:none}}
{E}{{--padwork-bottom:88px;--tm-navy:#0B0F22;--tm-well:#0B0916;--tm-edge:rgba(143,180,255,.18);--tm-soft:#A9B4D6;--tm-mute:#A9A3C4;--tm-v:#B794FF;--tm-purple:rgba(168,85,247,.5)}}
{E}:not([data-ready]) #tmLoad{{display:flex;position:fixed;inset:0;z-index:50;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#080012;
 font:700 11px {CP};letter-spacing:.22em;color:var(--tm-soft);animation:tmLoadGone 0s 12s forwards}}
#tmLoad i{{width:38px;height:38px;border-radius:50%;border:3px solid rgba(242,190,69,.22);border-top-color:{GOLD};animation:tmSpin .9s linear infinite}}
@keyframes tmSpin{{to{{transform:rotate(360deg)}}}}@keyframes tmLoadGone{{to{{visibility:hidden}}}}
@media(prefers-reduced-motion:reduce){{#tmLoad i{{animation:none;border-color:{GOLD}}}}}
{E} body{{font-family:{BAR};background:#080012}}
{E} main{{display:flex;flex-direction:column;max-width:560px;padding:8px max(16px,env(safe-area-inset-right)) calc(var(--padwork-bottom) + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left))}}
{E} header{{display:none}}
{E} button,{E} .compare-link,{E} select{{min-height:44px}}
{E} button:focus-visible,{E} summary:focus-visible,{E} .compare-link:focus-visible,{E} select:focus-visible,{E} input:focus-visible{{outline:2px solid {GOLD};outline-offset:2px}}
{E} button[aria-pressed=true]{{border-color:{GOLD};color:{GOLD}}}
/* one compact HUD, only while a round runs */
{E} .stats{{display:none}}
{E}[data-phase=round] .stats{{display:flex;align-items:center;gap:4px;height:52px;margin:0 0 8px;padding:3px 4px 3px 12px;background:var(--tm-navy);border:1px solid var(--tm-edge);border-radius:12px;
 font:700 9px {CP};letter-spacing:.14em;color:var(--tm-soft)}}
{E}[data-phase=round] .stats>div{{flex:1 1 0;min-width:0;white-space:nowrap}}
{E}[data-phase=round] .stats strong{{font:900 18px {ORB};letter-spacing:.02em;color:{GOLD};line-height:1.15}}
{E}[data-phase=round] .stats>div:first-child strong{{color:#fff}}
{E} .stats #sound{{flex:0 0 auto;width:64px;min-height:44px;height:44px;padding:0 4px;border-radius:10px;font:700 9px {CP};letter-spacing:.1em;line-height:1.15;white-space:normal}}
{E} #sound{{min-height:44px;background:transparent;border:1px solid var(--tm-edge);color:var(--tm-soft)}}
{E} #sound[aria-pressed=true]{{border-color:{GOLD};color:{GOLD}}}
/* the arena: app card, purple edge, ring backdrop with a rim light and a ground shadow under the trainer */
{E} .arena{{border:1px solid rgba(168,85,247,.45);border-radius:12px;box-shadow:0 0 24px rgba(168,85,247,.16);background:radial-gradient(ellipse at 50% 64%,#1A1030,#080012 72%)}}
{E}[data-phase=round] .arena{{height:clamp(300px,calc(100svh - 150px - var(--padwork-bottom)),640px)}}
{E} .arena.arena[data-view=game],{E} .arena.arena[data-view=trainer]{{background:
 radial-gradient(ellipse 32% 3% at 50% 93.6%,rgba(0,0,0,.78),rgba(0,0,0,.35) 55%,transparent 78%),
 radial-gradient(ellipse 55% 42% at 50% 52%,rgba(183,148,255,.17),transparent 72%),
 linear-gradient(180deg,rgba(8,8,20,.55) 0%,rgba(11,15,34,.22) 40%,rgba(7,7,15,.62) 100%),
 url(/moves/ring/tm-ring-bg.webp) center 38%/115% auto no-repeat,#080012}}
{E} .arena:after{{opacity:.1}}
{E} .cue{{font-family:{ORB};font-weight:900;color:{GOLD};letter-spacing:.04em;text-shadow:0 0 14px rgba(242,190,69,.55),0 2px 0 #07070F}}
{E} #cueHand{{font:700 12px {CP};letter-spacing:.12em;background:rgba(11,15,34,.82);color:#fff}}
{E} #comboPhase{{border-radius:7px;background:var(--tm-navy);font:700 11px {CP};letter-spacing:.12em}}
{E} #defenseFlash{{border-radius:9px;background:rgba(11,15,34,.92);font:700 14px {CP};letter-spacing:.1em}}
{E} #defenseMeter{{border-radius:4px;border-color:var(--tm-v);background:#1A1030}}{E} #defenseFill{{background:{GOLD}}}
{E} #stop{{min-height:44px;border-radius:12px;background:rgba(7,7,15,.82);border:1px solid rgba(239,68,68,.5);color:#F87171;font:700 13px {CP};letter-spacing:.16em}}
{E} #recenter{{min-height:44px;border-radius:12px;background:rgba(7,7,15,.82);border:1px solid var(--tm-purple);color:#fff;font:700 12px {CP};letter-spacing:.14em}}
{E} #defenseKeys button{{min-height:48px;border-radius:12px;background:rgba(11,15,34,.9);border:1px solid var(--tm-purple);color:#fff;font:700 12px {CP};letter-spacing:.12em}}
{E} #defenseKeys button[aria-pressed=true]{{border-color:#4ADE80;color:#4ADE80}}
{E} .guideCard{{border-radius:12px;background:rgba(11,15,34,.94)}}
{E} #guidePhase{{font:700 11px {CP};letter-spacing:.16em}}{E} #guidePrompt{{font:700 clamp(19px,4.8vw,26px) {CP};letter-spacing:.03em}}{E} #guideTip{{font:500 13px {BAR};color:var(--tm-soft)}}
{E} #poseHud{{margin-top:8px;border:1px solid var(--tm-edge);border-radius:12px;background:var(--tm-navy);font:500 13px {BAR}}}
{E} #trackingParts span{{border-radius:7px}}
/* status line: under the arena in a round; above the menu while choosing, so a camera message is seen */
{E} .status{{margin:8px 0 0;min-height:20px;font:700 10.5px {CP};letter-spacing:.14em;color:var(--tm-soft)}}
{E}[data-phase=setup] .status{{order:-1;margin:0 0 10px}}
{E}[data-phase=setup]:not([data-note]) .status{{display:none}}
{E}[data-phase=setup][data-note] .status{{padding:10px 12px;border:1px solid rgba(242,190,69,.45);border-radius:10px;background:rgba(242,190,69,.08);color:{GOLD};line-height:1.4}}
{E}[data-phase=result] .status{{display:none}}
/* setup and result sit flat on the page, like an app screen, not a card in a box */
{E} .arena.arena:has(#setup:not([hidden])),{E} .arena.arena:has(#result:not([hidden])){{height:auto;min-height:0;border:0;border-radius:0;box-shadow:none;background:none;overflow:visible}}
{E}[data-phase=setup] .arena canvas,{E}[data-phase=result] .arena canvas,{E}[data-phase=setup] .arena:after,{E}[data-phase=result] .arena:after{{display:none}}
{E} .panel{{position:relative;inset:auto;display:block;background:none;padding:0;overflow:visible}}
{E} .panel>div{{width:100%;background:none;border:0;border-radius:0;box-shadow:none;padding:0}}
/* kept for screen readers (the frame's own heading), not shown: the app's header says it */
{E} #drillTitle{{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}}
{E} #drillBlurb{{margin:2px 0 4px;font:500 14px/1.4 {BAR};color:#CFC9E4}}
{E} .tmField{{margin:12px 0 0}}
{E} .tmLabel{{font:700 10px {CP};letter-spacing:.16em;color:var(--tm-soft);margin:0 0 6px}}
{E} .tmSeg.tmSeg{{gap:3px;padding:3px;background:var(--tm-navy);border:1px solid var(--tm-edge);border-radius:10px}}
{E} .tmSeg.tmSeg button{{min-height:44px;border-radius:7px;font:700 12px {CP};letter-spacing:.1em;color:var(--tm-soft);background:transparent;border:0}}
{E} .tmSeg.tmSeg button[aria-pressed=true]{{background:{GOLD_FILL};color:#1A1204}}
{E}:not([data-page=kick]) [data-drill=kickcheck],{E}[data-page=kick] [data-drill=pads]{{display:none}}
{E}[data-page=kick] [data-drill=kickcheck]{{order:-1}}
{E} #stanceRead{{font:500 12px {BAR};color:var(--tm-mute);margin:6px 2px 0}}
{E} #tmSoundField #sound{{width:100%;border-radius:10px;font:700 12px {CP};letter-spacing:.12em}}
{E} .tmCta.tmCta{{gap:10px;margin:18px 0 0}}
{E} .tmGold,{E} button.primary,{E} .tmCta #camera{{height:54px;min-height:54px;width:100%;border:0;border-radius:0;clip-path:{CLIP};background:{GOLD_FILL};color:#1A1204;box-shadow:none;
 font:700 15px {CP};letter-spacing:.14em;padding:0 14px}}
{E} .tmGold:focus-visible,{E} button.primary:focus-visible{{outline:0;filter:brightness(1.1);box-shadow:inset 0 0 0 3px #fff}}
{E} button.primary[disabled]{{filter:grayscale(.6);opacity:.5}}
{E} .tmPlain,{E} .tmCta #touch{{height:48px;width:100%;border-radius:12px;background:transparent;border:1px solid var(--tm-purple);color:#fff;font:700 13px {CP};letter-spacing:.14em}}
{E} .tmQuiet{{height:48px;width:100%;border-radius:12px;background:transparent;border:1px solid rgba(143,180,255,.3);color:#8FB4FF;font:700 13px {CP};letter-spacing:.14em}}
{E} .tmMore{{margin-top:14px;border:1px solid var(--tm-edge);border-radius:12px;background:var(--tm-navy);padding:0 14px}}
{E} .tmMore[open]{{padding-bottom:14px}}
{E} .tmMore summary{{min-height:48px;font:700 11px {CP};letter-spacing:.16em;color:var(--tm-soft)}}
{E} #techniqueOpen,{E} #checkPreview,{E} #previewAttack,{E} .tmMore .compare-link{{min-height:44px;border-radius:12px;background:transparent;border:1px solid rgba(143,180,255,.3);color:#8FB4FF;font:700 12px {CP};letter-spacing:.14em}}
{E} #paceField{{background:var(--tm-well);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:10px 12px}}
{E} #paceField label{{font:700 10px {CP};letter-spacing:.16em;color:var(--tm-soft)}}{E} #paceName{{color:{GOLD}}}
{E} #paceTicks{{font:600 10px {CP};color:var(--tm-mute)}}{E} #paceHint{{font:500 12px {BAR};color:var(--tm-mute)}}
/* no default browser controls: checkboxes, the pace slider, the move picker, disclosure triangles */
{E} input[type=checkbox]{{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:22px;height:22px;margin:0;border:1.5px solid rgba(143,180,255,.45);border-radius:6px;background:var(--tm-well);display:inline-grid;place-content:center;cursor:pointer}}
{E} input[type=checkbox]:checked{{background:{GOLD};border-color:{GOLD}}}
{E} input[type=checkbox]:checked::after{{content:'';width:6px;height:11px;border:solid #1A1204;border-width:0 2.5px 2.5px 0;transform:translateY(-1px) rotate(45deg)}}
{E} input[type=checkbox]:disabled{{opacity:.4}}
{E} #warmOption,{E} #coachOption,{E} #trackOptions label{{display:flex;align-items:center;gap:10px;min-height:44px;margin:4px 0 0;font:500 14px {BAR};color:#fff}}
{E} input[type=range]{{appearance:none;-webkit-appearance:none;width:100%;height:44px;margin:0;background:transparent;cursor:pointer}}
{E} input[type=range]::-webkit-slider-runnable-track{{height:6px;border-radius:3px;background:#1A1030;border:1px solid var(--tm-edge)}}
{E} input[type=range]::-moz-range-track{{height:6px;border-radius:3px;background:#1A1030;border:1px solid var(--tm-edge)}}
{E} input[type=range]::-webkit-slider-thumb{{-webkit-appearance:none;width:24px;height:24px;margin-top:-10px;border-radius:50%;background:{GOLD};border:2px solid #1A1204;box-shadow:0 0 10px rgba(242,190,69,.5)}}
{E} input[type=range]::-moz-range-thumb{{width:22px;height:22px;border-radius:50%;background:{GOLD};border:2px solid #1A1204}}
{E} select{{appearance:none;-webkit-appearance:none;border-radius:10px;background:var(--tm-navy) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23F2BE45' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 12px center;
 border:1px solid var(--tm-edge);color:#fff;font:600 14px {BAR};padding:0 34px 0 12px}}
{E} details>summary{{list-style:none;cursor:pointer}}{E} details>summary::-webkit-details-marker{{display:none}}
{E} #trackOptions>summary,{E} #padReview>summary{{display:flex;align-items:center;justify-content:space-between;min-height:44px;font:700 11px {CP};letter-spacing:.14em;color:var(--tm-soft)}}
{E} #trackOptions>summary::after,{E} #padReview>summary::after{{content:'+';font-size:18px;color:{GOLD}}}
{E} #trackOptions[open]>summary::after,{E} #padReview[open]>summary::after{{content:'\\2013'}}
/* the move library and the attack preview */
{E} #techniquePreview,{E} #previewPanel{{background:rgba(11,15,34,.96);border-top:1px solid var(--tm-edge)}}
{E} #techniquePreview p,{E} #previewPanel p{{font:700 10px {CP};letter-spacing:.14em;color:var(--tm-soft)}}
{E} #techniquePreview button,{E} #previewPanel button{{border-radius:10px;background:transparent;border:1px solid var(--tm-edge);color:#fff;font:700 12px {CP};letter-spacing:.12em}}
{E} #techniquePreview button[aria-pressed=true],{E} #previewPanel button[aria-pressed=true]{{border-color:{GOLD};color:{GOLD}}}
/* result: the app's finish pattern */
{E} #result>div{{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:10px 0 0}}
{E} .tmRing{{width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid {GOLD};color:{GOLD};font-size:28px;box-shadow:0 0 18px rgba(242,190,69,.35)}}
{E} #resultMode{{display:none}}
{E} #result h2#resultTitle{{margin:0;font:900 26px/1.1 {ORB};letter-spacing:.08em;color:#fff}}
{E} .tmSub{{margin:0!important;font:500 15px {BAR}!important;color:#CFC9E4!important}}
{E} .tmXp{{font:900 30px {ORB};color:{GOLD};text-shadow:0 0 18px rgba(242,190,69,.5)}}
{E} #awardNote{{margin:0;font:500 13px/1.4 {BAR};color:var(--tm-mute)}}
{E} #metrics{{display:flex;flex-direction:column;gap:8px;width:100%;margin:4px 0 0;padding:12px;border-radius:12px;background:var(--tm-well);border:1px solid rgba(255,255,255,.07);text-align:left}}
{E} #metrics::before{{content:'THIS ROUND';font:700 10px {CP};letter-spacing:.16em;color:var(--tm-mute)}}
{E} #metrics span{{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:0;border:0;border-radius:0;background:none;font:500 14px {BAR};letter-spacing:0;color:#CFC9E4}}
{E} #metrics b{{display:inline;font:700 14px {CP};letter-spacing:.04em;color:#fff;white-space:nowrap}}
{E} #metrics span:first-of-type b{{color:{GOLD}}}
{E} #metrics span[data-k=xp]{{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}}
{E} #padReview,{E} #rom{{width:100%;text-align:left;border:1px solid var(--tm-edge);border-radius:12px;background:var(--tm-navy);padding:0 12px}}
{E} #rom:empty{{display:none}}
{E} .romtable{{font:500 12px {BAR}}}
{E} #result .actions.tmEnd{{display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:10px;width:100%;margin:10px 0 0}}
{E} #result #again{{height:48px;min-height:48px;width:100%;border-radius:12px;clip-path:none;background:transparent;border:1px solid var(--tm-purple);color:#fff;font:700 13px {CP};letter-spacing:.14em}}
{E}:not([data-handoff]) #result #again{{height:54px;min-height:54px;border:0;border-radius:0;clip-path:{CLIP};background:{GOLD_FILL};color:#1A1204;font-size:15px}}
{E} .tmHint{{margin:0;min-height:18px;font:500 13px {BAR};color:var(--tm-mute)}}
/* camera consent: an app modal */
{E} dialog{{width:min(calc(100vw - 32px),400px);top:0;bottom:var(--padwork-bottom);max-height:calc(100svh - var(--padwork-bottom) - 20px);overflow:auto;overscroll-behavior:contain;padding:20px 18px 18px;background:var(--tm-navy);border:1px solid var(--tm-edge);border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.6);color:#fff}}
{E} dialog::backdrop{{background:rgba(4,4,12,.78)}}
{E} dialog h2{{font:700 18px {CP};letter-spacing:.12em;color:#fff;margin:0 0 10px}}
{E} dialog p{{font:500 14px/1.45 {BAR};color:#CFC9E4;margin:0 0 10px}}
{E} dialog .actions{{flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:10px;margin-top:12px}}
{E} dialog #cancel{{height:48px;width:100%;border-radius:12px;background:transparent;border:1px solid rgba(143,180,255,.3);color:#8FB4FF;font:700 13px {CP};letter-spacing:.14em}}
@media(max-width:370px){{{E} .tmSeg.tmSeg button{{font-size:11px;letter-spacing:.06em}}{E} .tmCta #camera,{E} .tmGold,{E} button.primary{{font-size:14px;letter-spacing:.1em}}}}
/* /TM-EMBED */
"""

HEAD = """<script data-tm="embed-head">/* TM-EMBED v1 */(()=>{try{const d=document.documentElement,q=new URLSearchParams(location.search),e=q.get('embed');let framed=false;
try{framed=window.parent!==window&&window.parent.location.origin===location.origin;}catch(x){}
if(e!=='off'&&(e==='app'||framed||d.getAttribute('data-embed')==='app'))d.setAttribute('data-embed','app');else d.removeAttribute('data-embed');
const t=q.get('trainer'),embed=d.hasAttribute('data-embed');
if(!d.hasAttribute('data-profile-avatar')&&(t==='male'||t==='female'||embed))d.setAttribute('data-profile-avatar',t==='female'?'female':'male');
if(/\\/kickboxing(\\/|$)/.test(location.pathname)||q.get('drill')==='kickcheck')d.setAttribute('data-page','kick');
const b=Number(q.get('bottom'));if(q.has('bottom')&&Number.isFinite(b)&&b>=0&&b<=240)d.style.setProperty('--padwork-bottom',b+'px');
if(embed)d.setAttribute('data-phase','setup');}catch(x){}})();</script>"""

LOADER = '<div id="tmLoad" role="status" aria-live="polite"><i aria-hidden="true"></i><span>LOADING</span></div>'

JS = r"""<script data-tm="embed">/* TM-EMBED v1 */(()=>{
const d=document.documentElement,$=id=>document.getElementById(id);
if(d.getAttribute('data-embed')!=='app'){d.setAttribute('data-ready','1');return;}
const framed=()=>{try{return window.parent!==window&&window.parent.location.origin===location.origin;}catch(e){return false;}};
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const g=(f,v)=>{try{return f();}catch(e){return v;}};
// Camera consent in plain words: the video stays on the phone.
const first=$('privacy')&&$('privacy').querySelector('p');
if(first&&/prototype/i.test(first.textContent))first.textContent='Video is processed on this phone. Nothing is recorded or uploaded. The tracking files load from this app.';
// Sound: a row in the menu, a small button in the round HUD.
const snd=$('sound'),stats=document.querySelector('.stats'),cta=document.querySelector('.tmCta');
const soundField=make('div','tmField');soundField.id='tmSoundField';
const lab=make('span','tmLabel','SOUND');lab.setAttribute('aria-hidden','true');soundField.append(lab);
if(cta)cta.before(soundField);
// Result card parts, built once.
let built=false,ring,sub,xp,combo,back,hint,timer=0;
const NAMES={pads:'Pad Work',defense:'Defense',combo:'Boxing Combo',kickcheck:'Kick Checks',kickpads:'Kick Pads'};
function xpCell(){return [...document.querySelectorAll('#metrics span')].find(s=>s.firstChild&&s.firstChild.textContent==='SESSION XP');}
function tagMetrics(){for(const s of document.querySelectorAll('#metrics span')){const k=s.firstChild&&s.firstChild.textContent==='SESSION XP'?'xp':'';if(k&&s.dataset.k!==k)s.dataset.k=k;}}
function syncXp(){if(!xp)return;const c=xpCell(),v=c&&c.lastChild?c.lastChild.textContent:'';xp.hidden=!framed()||!v;
 const t=/^\d+$/.test(v)?(+v>0?'+'+v+' XP':'0 XP'):v+' XP';if(xp.textContent!==t)xp.textContent=t;}
function tidyNote(){const n=$('awardNote');if(!n)return;const t=n.textContent;
 if(/^Prototype XP only/.test(t)){n.hidden=true;return;}n.hidden=false;
 if(g(()=>mode,'touch')!=='camera'&&/Camera estimates are not a form grade\./.test(t)){const s=t.replace(/\s*Camera estimates are not a form grade\./,'').trim();if(s!==t)n.textContent=s;}}
function go(to){try{if(framed())window.parent.postMessage({v:1,type:'padwork_next',to},location.origin);}catch(e){}
 try{window.dispatchEvent(new CustomEvent('tm-padwork-next',{detail:{to}}));}catch(e){}
 clearTimeout(timer);hint.textContent='';
 timer=setTimeout(()=>{hint.textContent=to==='back'?'Use the back arrow at the top to leave Pad Work.':'Open Combo Coach from Practice Mode.';},900);}
function dress(){const r=$('result'),title=$('resultTitle'),again=$('again');if(!r||!title||!again)return;
 if(!built){built=true;
  ring=make('div','tmRing','\u2713');ring.setAttribute('aria-hidden','true');title.before(ring);
  sub=make('p','tmSub');xp=make('div','tmXp');xp.id='tmXp';xp.setAttribute('aria-hidden','true');title.after(sub,xp);
  const acts=again.parentNode;acts.classList.add('tmEnd');
  combo=make('button','tmGold','TAKE IT TO COMBO COACH');combo.id='tmCombo';combo.type='button';combo.onclick=()=>go('combo');
  back=make('button','tmQuiet','BACK TO PRACTICE');back.id='tmBack';back.type='button';back.onclick=()=>go('back');
  acts.insertBefore(combo,again);acts.append(back);hint=make('p','tmHint');hint.id='tmHint';hint.setAttribute('role','status');acts.after(hint);
  again.addEventListener('click',()=>{clearTimeout(timer);try{scrollTo(0,0);}catch(e){}});
  new MutationObserver(()=>{tagMetrics();syncXp();tidyNote();}).observe(r,{subtree:true,childList:true,characterData:true});
 }
 const f=framed();back.hidden=!f;combo.hidden=!f||/[?&]combo=0(&|$)/.test(location.search);d.toggleAttribute('data-handoff',f);
 again.textContent='GO AGAIN';
 const early=/ENDED/.test(title.textContent);if(!early&&title.textContent!=='ROUND DONE')title.textContent='ROUND DONE';
 sub.textContent=(NAMES[g(()=>drill,'pads')]||'Pad Work')+' \u00b7 '+(g(()=>mode,'touch')==='camera'?'camera round':'touch round');
 clearTimeout(timer);hint.textContent='';tagMetrics();syncXp();tidyNote();}
const vis=id=>{const e=$(id);return !!e&&!e.hidden;};
function sync(){const p=vis('result')?'result':vis('setup')?'setup':(vis('techniquePreview')||vis('previewPanel'))?'library':'round';
 if(d.getAttribute('data-phase')!==p)d.setAttribute('data-phase',p);
 const home=p==='round'?stats:soundField;if(snd&&home&&snd.parentNode!==home)home.append(snd);
 if(p==='result')dress();}
const watch=new MutationObserver(sync);for(const id of ['setup','result','techniquePreview','previewPanel'])if($(id))watch.observe($(id),{attributes:true,attributeFilter:['hidden']});
// The status line shows above the menu only when it says something new (a camera message), not the default hint.
const info=$('status'),DEFAULT_NOTE='TOUCH TEST WORKS WITHOUT A CAMERA.';
const note=()=>{const on=!!info&&!!info.textContent&&info.textContent!==DEFAULT_NOTE;if(d.hasAttribute('data-note')!==on)d.toggleAttribute('data-note',on);};
if(info)new MutationObserver(note).observe(info,{childList:true,characterData:true,subtree:true});note();
// The trainer follows the app profile: the blurb does not ask to pick one.
const blurb=$('drillBlurb');
const tidyBlurb=()=>{if(!blurb)return;const t=blurb.textContent,s=t.replace(' Pick your trainer and stance.',' Pick your stance.').replace(' Both trainers support this drill.','');if(s!==t)blurb.textContent=s;};
if(blurb)new MutationObserver(tidyBlurb).observe(blurb,{childList:true,characterData:true,subtree:true});tidyBlurb();
sync();d.setAttribute('data-ready','1');
window.__tmEmbed={v:1,next:go};
})();</script>"""

PAD_OLD = "ctx.fillStyle=active?'#a855f72d':now<fistFlashUntil?'#6ee7b788':'#fde04766';ctx.strokeStyle=active?'#a855f7':'#fde047';ctx.lineWidth=3;\n  ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle='#fde047';"
PAD_NEW = "ctx.fillStyle=active?'#a855f72d':now<fistFlashUntil?'#6ee7b788':TM_PAD[1];ctx.strokeStyle=active?'#a855f7':TM_PAD[0];ctx.lineWidth=3;\n  ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle=TM_PAD[0];"
PAD_VAR = "'use strict';\n/* TM-EMBED: lit-pad ring colour (app gold in embed mode) */var TM_PAD=(typeof document!=='undefined'&&document.documentElement?.dataset?.embed)?['#F2BE45','#F2BE4566']:['#fde047','#fde04766'];\n"


def patch(path):
    t = path.read_text(encoding='utf8')
    fresh = 'TM-EMBED v1' not in t
    if fresh:
        assert t.count('</style>') >= 1 and t.count('</head>') == 1 and t.count('<body>') == 1 and t.count('</body>') == 1, path
        assert t.count(PAD_OLD) == 1, f'{path}: lit-pad drawing not found'
        assert t.count("<script>\n'use strict';\n") == 1, f'{path}: page script start not found'
        t = t.replace(PAD_OLD, PAD_NEW).replace("<script>\n'use strict';\n", '<script>\n' + PAD_VAR, 1)
        i = t.index('</style>'); t = t[:i] + CSS + t[i:]
        t = t.replace('</head>', HEAD + '</head>').replace('<body>', '<body>' + LOADER, 1).replace('</body>', JS + '</body>')
        path.write_text(t, encoding='utf8'); return 'patched'
    for pat, new in [(r'\n/\* TM-EMBED v\d+ \*/.*?/\* /TM-EMBED \*/\n', CSS), (r'<script data-tm="embed-head">.*?</script>', HEAD),
                     (r'<script data-tm="embed">.*?</script>', JS), (r'<div id="tmLoad".*?</div>', LOADER)]:
        t, k = re.subn(pat, lambda m: new, t, flags=re.S); assert k == 1, f'{path}: block not found for refresh: {pat[:30]}'
    path.write_text(t, encoding='utf8'); return 'refreshed'


def main():
    src = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    dst = DIST / 'moves' / 'fonts'; dst.mkdir(parents=True, exist_ok=True)
    for f in FONTS:
        if not (dst / f).exists():
            assert src and (src / f).exists(), f"{f} missing: pass the app's public/fonts folder as the first argument"
            shutil.copyfile(src / f, dst / f)
    for p in PAGES:
        print(p, patch(DIST / p))


if __name__ == '__main__':
    main()
