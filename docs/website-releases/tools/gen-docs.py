#!/usr/bin/env python3
"""Writes RELEASE-NOTES.md per release, REVIEW-2026-2029.md and REVIEW-2026-2029.html from the patches."""
import re, html, os, sys
OUT = sys.argv[1]
RELS = ['2027-01', '2027-spring', '2027-aug-oct']

META = {
 '2027-01': dict(
   title='January 2027', window='January 2027 (with the Google Play launch)',
   feats=['Weekly streak with Today\'s Bout and 1UPs', 'Favorites (YOUR GO-TOS on Home)'],
   flip="`data/retentionFlags.js` FOR_EVERYONE: `weeks: true` (weekly streak, Today's Bout, 1UP) and `favorites: true` (YOUR GO-TOS).",
   flip_note="1UP lives inside `weeks` today. RETENTION-PLAN.md's table puts the 1UPs in spring and says to split them out; this pack follows the owner's final plan (1UPs in January), so no split is needed and that table row should be updated.",
   pages="features.html (new section 07 KEEP GOING, new tab, subtitle and meta), faq.html (4 entries + FAQ schema), index.html (Fit panel line), js/features.js (section list, `?v=2027-01`).",
   shots=[('retention-week-home-2027-01','Home: week chip (9 weeks, 1UP x2), Today\'s Bout card'),('retention-week-end-2027-01','End of session: training day strip'),('retention-gotos-2027-01','Home: YOUR GO-TOS row (Combo Coach, Fight Focus, Cardio)')],
   missing=[],
   gp="Home page chip and FAQ currently say \"Coming to Google Play, January 2027\" (set by the earlier website PR #81, not touched by this patch). At release, change both to the real status (live link or \"Now on Google Play\"). Do not apply this pack before the store build that turns the switches on is approved and live.",
 ),
 '2027-spring': dict(
   title='Spring 2027', window='Spring 2027, about March to May (may slip to 2028)',
   feats=['Path and stars (Arcade sagas and Training Camp as a climbing road, stars per stage)', 'Near-miss retry (HOW CLOSE panel after a stopped session)', 'POWER, RUSTY and REVIVE'],
   flip="`data/retentionFlags.js` FOR_EVERYONE: `path: true`, `nearMiss: true`, `power: true`.",
   flip_note="The game-over score board (`scores`) is already live since 2026-12-09, so it has no pack; it is listed as live in the review document.",
   pages="features.html (3 blocks added to section 07; saga ladder band now says THE PATH; STAGE CLEAR band mentions stars), faq.html (3 entries + schema), index.html (3 \"what you get\" lines).",
   shots=[('retention-path-saga-2027-spring','Martial Monster as a climbing path with stars (9/20 in the header)'),('retention-path-camp-2027-spring','Training Camp road, level 5 current, stars on cleared levels'),('retention-nearmiss-2027-spring','HOW CLOSE: 2 rounds to go, RETRY / COME BACK FRESH TOMORROW'),('retention-power-2027-spring','Home with the POWER line (72%)'),('retention-rusty-2027-spring','RUSTY pop-up with REVIVE')],
   missing=[],
   gp="Revisit the Google Play line if the store status changed since January (the Home chip and the FAQ answer). A Play listing update (what's new, screenshots) should go out with the app update that flips these switches.",
 ),
 '2027-aug-oct': dict(
   title='August to October 2027 (Halloween)', window='August to October 2027, close to Halloween',
   feats=['Rush mode (Surprise Rush bursts in Fight Focus and Combo Coach)', 'Ghost stakes plus ghost sounds', "Coach's Tapes"],
   flip="`data/retentionFlags.js`: `ghostStakes: true`, `ghostSounds: true`, and remove `'surpriseRush'` from `HELD_SUBS`. `data/tapes.js`: `ENABLED_FOR_EVERYONE = true`.",
   flip_note="Coach's Tapes needs its YouTube videos up first: every tape's `youtubeId` is empty today and the owner pastes links on the phone. Do not ship the tapes block until at least some tapes have a link.",
   pages="features.html (3 blocks added to section 07), faq.html (3 entries + schema), index.html (2 \"what you get\" lines).",
   shots=[('retention-rush-2027-aug-oct','Fight Focus round: RUSH MODE card with the coach\'s call'),('retention-ghost-stakes-2027-aug-oct','Ghost challenge: WIN +90, LOSE +40, DECLINE -10'),('retention-tapes-2027-aug-oct',"Coach's Tapes shelf (public look: no owner chip or link buttons)")],
   missing=[],
   gp="Revisit the Google Play line. Coach's Tapes sends people to YouTube and pays XP on the athlete's word: check the Play data-safety and content answers, and the \"No fake reps\" wording on the site, before release.",
 ),
}

def diff_files(rel):
    cur, files = None, {}
    for ln in open(f'{OUT}/{rel}/patch.diff', encoding='utf-8'):
        if ln.startswith('diff --git'):
            cur = ln.split(' b/')[-1].strip(); files[cur] = []
        elif cur: files[cur].append(ln.rstrip('\n'))
    return files

def strip(t): return html.unescape(re.sub(r'<[^>]+>', '', t)).strip()

def copy_of(rel):
    """Exact copy added by a patch: (kind, text) rows."""
    rows = []
    f = diff_files(rel)
    for name, lines in f.items():
        added = [l[1:] for l in lines if l.startswith('+') and not l.startswith('+++')]
        removed = [l[1:] for l in lines if l.startswith('-') and not l.startswith('---')]
        if name == 'features.html':
            for l in added:
                m = re.search(r'<p class="tm-eyebrow sec__label">(.*?)</p>', l)
                if m: rows.append(('features.html · block', strip(m.group(1)))); continue
                m = re.search(r'tm-band__title">(.*?)</span><span class="tm-band__sub">(.*?)</span>', l)
                if m: rows.append(('features.html · band', f'{strip(m.group(1))}: {strip(m.group(2))}')); continue
                m = re.search(r'<h2 class="dossier__h2">(.*?)</h2>', l)
                if m: rows.append(('features.html · heading', strip(m.group(1))))
                m = re.search(r'<p class="dossier__lead">(.*?)</p>', l)
                if m: rows.append(('features.html · lead', strip(m.group(1))))
                m = re.search(r'<b>(KEEP GOING)</b>', l)
                if m: rows.append(('features.html · tab', 'KEEP GOING'))
                m = re.search(r'progchip__t">(.*?)</div><div class="progchip__s">(.*?)</div>', l)
                if m: rows.append(('features.html · chip', f'{m.group(1)} / {m.group(2)}'))
                m = re.search(r'<p>(Seven sections[^<]*)</p>', l)
                if m: rows.append(('features.html · subtitle', strip(m.group(1))))
                m = re.search(r'alt="([^"]+)"', l)
                for a in re.findall(r'alt="([^"]+)"', l): rows.append(('features.html · image alt', html.unescape(a)))
        elif name == 'faq.html':
            for i, l in enumerate(added):
                m = re.search(r'faq-item__q"><span>(.*?)</span>', l)
                if m: q = strip(m.group(1)); continue
                m = re.search(r'faq-item__a"><p>(.*?)</p>', l)
                if m: rows.append(('faq.html', f'Q: {q}  A: {strip(m.group(1))}'))
        elif name == 'index.html':
            for l in added:
                old = ' '.join(removed)
                for b, t in re.findall(r'<b>(.*?)</b>([^<]*)</span>', l):
                    if f'<b>{b}</b>{t}</span>' not in old: rows.append(('index.html · Stage 02 line', f'{b}: {html.unescape(t)}'))
                m = re.search(r'tm-band__sub">(.*?)</span>', l)
                if m: rows.append(('index.html · Stage 03 band', strip(m.group(1))))
    return rows

NOTES_HEAD = """# Website release pack {rel}: {title}

**Staged, not live.** Nothing in this folder touches `website/` in the repo. The live site is a loose folder on the owner's
laptop, so this release is a patch plus images, like the earlier zips.

**Window:** {window}.
**Features:** {feats}.
**App switch to flip (same release, same store build):** {flip}
{flip_note}

## Order

Packs build on each other: apply `2027-01`, then `2027-spring`, then `2027-aug-oct`. Each `patch.diff` applies on the site as it
is after the pack before it (the first on the site as in `app` at commit `7b2242ad`, the Dec 13 2026 website PRs #81 and #82).

## How to apply (in the site folder, the one that holds `index.html`)

1. Copy this release's `assets/` folder over the site's `assets/` folder (new files only; nothing is overwritten).
2. `git apply --check patch.diff` then `git apply patch.diff` (works in a plain folder, no repo needed). Without git: `patch -p1 < patch.diff`.
3. Open `/features`, `/faq` and `/` at phone width and desktop; run `node _tools/check-page.cjs . features.html`.
4. Deploy as before. The patch bumps `?v=` on the one script it changes ({bump}); no CSS file is touched, so no CSS `?v=` changes.

## What changes

Pages: {pages}

### Images (under `assets/app/`, each at 780 px and 390 px wide, all under 120 KB)

{shots}

Real 390x844 screens at device scale 2 from the build of `app` at `7b2242ad` with the owner preview on (`tm_owner_preview=1`), fixed day and a fake clock,
seeded with sample history. No franchise names or art. {missing}

### Copy added (exact)

{copy}

## Google Play wording to revisit at release

{gp}
The patch itself adds no store claim: it says nothing about Google Play and leaves the existing "Coming to Google Play, January 2027" lines as they are.

## Checked

`git apply --check` on a clean copy of `website/` from `app` (in order, after the packs before it); features, FAQ and Home loaded at 390 and 1280 px with no
horizontal scroll, no broken image, no failed request and no page error; the new section looked at in screenshots at both widths.
"""

def write_notes():
    for rel in RELS:
        m = META[rel]
        shots = '\n'.join(f'- `{n}.webp` and `{n}-390.webp`: {d}' for n, d in m['shots'])
        rows = copy_of(rel)
        copy = '\n'.join(f'- *{k}*: {v}' for k, v in rows if k != 'features.html · image alt')
        txt = NOTES_HEAD.format(rel=rel, title=m['title'], window=m['window'], feats='; '.join(m['feats']), flip=m['flip'], flip_note=m['flip_note'],
                                pages=m['pages'], shots=shots, missing='Every feature of this release was captured.' if not m['missing'] else '', copy=copy, gp=m['gp'],
                                bump='`js/features.js?v=2027-01`' if rel == '2027-01' else 'none this time')
        open(f'{OUT}/{rel}/RELEASE-NOTES.md', 'w', encoding='utf-8').write(txt)

# ---------------- review doc ----------------
P2028 = [
 ('2028 Q1', 'Squads (team workouts)', 'Train with a squad: shared team workouts.', "Placeholder only: design when the feature exists. The app side is not built (owner-only first, then opened at its quarter)."),
 ('2028 Q2', 'Weekly leagues', 'Weekly leagues: climb a table with players at your level.', "Placeholder only. The world score board already live is separate from leagues."),
 ('2028 Q3', 'Season reward track', 'A season reward track: finish sessions, unlock the next reward.', "Placeholder only. Do not mention prices or Pro / Plus."),
 ('2028 Q4', 'Notifications pass', 'Opt-in reminders: POWER running low, a streak at risk, REMIND ME TOMORROW after a near miss.', "Placeholder only. Opt-in, positive words, at most one a week (RETENTION-PLAN.md). Needs the privacy policy and data-safety answers reviewed first."),
]
CHECK = [
 'App flip PR: the switches named above, flipped by hand in the same PR as the release build (never by date or remotely); `npm run check:all` and `smoke:web` green.',
 'Store listing update: what\'s new text and screenshots that show only features this build turns on; no claim for a held feature.',
 'Website patch: apply the pack (assets first, then `patch.diff`), run the page checks, deploy, look at the live pages at phone width.',
 'Screenshots: the pack\'s images are from the owner preview; retake any screen that changed in the final build and re-run `towebp` sizes (780 / 390, under 120 KB).',
 'FAQ: the new entries and the FAQ schema block in `faq.html` match the app wording on the day.',
 'Privacy policy and data-safety answers: re-read for anything this release collects or sends (Today\'s Bout and streak are local; check anything synced; tapes open YouTube; notifications in 2028).',
]
DECISIONS = [
 "1UP timing: RETENTION-PLAN.md still lists the 1UPs in spring; this plan (owner, final) ships them in January with the weekly streak. Update that table.",
 "Stars: Martial Monster has two paths so it tops at 2 stars, Gravity Chamber 1, The Grappler and The Destroyer 3. The copy says \"up to three\". Say so if you want \"1 to 3 stars\" removed.",
 "RUSTY pop-up art is a stand-in (the athlete's own portrait with a rusty look) until the owner's art lands (docs/retention/ART-RUSTY-REVIVE.md). The screenshot shows the stand-in: retake once the art exists.",
 "Coach's Tapes: no tape has a YouTube video yet, and XP is on the athlete's word (not verified). Decide whether it ships with the site's \"every session verified\" wording; the pack says tapes run on your word.",
 "Surprise Rush is the only Rush part in this plan; the older Rush Mode surge setting is not described on the site.",
 "The screenshots keep the BETA pill, as the earlier website shots do.",
]

def md_review():
    L = []
    L += ['# Training Mode: website and store review plan, 2026 to 2029', '',
          'Staged website packs for the held retention features, the release switch for each, and a checklist per release. **Nothing here is live.**',
          'Prepared 2026-12-14 against `app` at `7b2242ad`. Packs live in `docs/website-releases/<release>/` (`patch.diff`, `assets/`, `RELEASE-NOTES.md`).', '',
          '## Timeline', '',
          '| When | What ships | App switch to flip | Website pack |', '|---|---|---|---|',
          "| **2026 (live now)** | Simplified Training Mode, Fit workout card (`fitCard`), tap effects (`tapFx`), game-over world score board (`scores`, live since 2026-12-09, no pack needed). Website matches the app as it ships in January (PRs #81, #82). Google Play: \"Coming to Google Play, January 2027\". | none | none |"]
    for rel in RELS:
        m = META[rel]
        L.append(f"| **{m['title']}** ({m['window']}) | {'; '.join(m['feats'])} | {m['flip']} | `{rel}` |")
    for q, f, c, n in P2028: L.append(f'| **{q}** | {f} (not built) | design when the feature exists | copy only, no screenshots |')
    L.append('| **2029** | To be planned | | |')
    L.append('')
    for rel in RELS:
        m = META[rel]
        L += [f"## {m['title']}", '', f"**Window:** {m['window']}", f"**Features:** {'; '.join(m['feats'])}", f"**App switch:** {m['flip']} {m['flip_note']}", '', '**Screenshots**', '']
        for n, d in m['shots']: L.append(f'![{d}]({rel}/assets/app/{n}-390.webp)')
        L += ['', '**Exact website copy added**', '']
        for k, v in copy_of(rel):
            if k != 'features.html · image alt': L.append(f'- *{k}*: {v}')
        L += ['', f"**Google Play wording:** {m['gp']}", '', '**Checklist**', '']
        for c in CHECK: L.append(f'- [ ] {c}')
        L.append('')
    L += ['## 2028, phase 2 (one batch per quarter): copy only', '', 'Not built in the app. No screenshots and no patch: design when the feature exists. Draft one-liners to start from:', '']
    for q, f, c, n in P2028: L += [f'- **{q} · {f}**: "{c}" ({n})']
    L += ['', 'Checklist for each: the same six items as above, with the app flip PR last, after the owner has reviewed the owner-only build.', '',
          '## 2029: to be planned', '',
          'A yearly review should check:', '',
          '- The store listing (Google Play text, graphics, what\'s new) against what the app does today.',
          '- The website (features, FAQ, Home, the Stage 02 "what you get" lines) against the app, and the "Coming to Google Play" wording.',
          '- Screenshots on both: retake any screen that changed; no held or retired feature visible.',
          '- The privacy policy and the data-safety answers against what the app collects and syncs (scores, public names, tapes, notifications, squads and leagues in 2028).',
          '- Held features against shipped: which switches in `FOR_EVERYONE` are still off and why; anything held longer than a year needs a decision (ship, keep, or remove).',
          '- The Apple App Store effort (2027, quarter not chosen) and whether the packs can be reused.', '',
          '## Decisions for the owner', '']
    for d in DECISIONS: L.append(f'- {d}')
    L += ['', '## Making and checking the packs', '',
          '`docs/website-releases/tools/` holds the scripts used: the extra capture states, the pack builder and the doc generator. Packs were built cumulatively in a scratch repo of `website/` at `app`, one commit per release, `patch.diff` = `git diff` between them.', '']
    return '\n'.join(L)

def html_review():
    css = """:root{--bg:#0b0713;--card:#150f24;--line:#2d2347;--tx:#ece8f7;--mu:#9c93b8;--gold:#f2be45;--pu:#c084fc}
@media (prefers-color-scheme:light){:root{--bg:#f6f3fb;--card:#fff;--line:#ddd5ee;--tx:#1b1530;--mu:#645b80;--gold:#9a6a00;--pu:#6d28d9}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:16px/1.5 system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:20px 16px 60px}h1{font-size:28px;margin:8px 0}h2{margin-top:38px;border-bottom:1px solid var(--line);padding-bottom:6px;color:var(--pu)}
.sub{color:var(--mu)}.tablewrap{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:760px}td,th{border:1px solid var(--line);padding:8px 10px;vertical-align:top;text-align:left;font-size:14px}th{background:var(--card)}
code{background:var(--card);padding:1px 5px;border-radius:4px;font-size:.9em}.shots{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.shots figure{margin:0;width:150px}.shots img{width:150px;height:auto;border-radius:10px;border:1px solid var(--line);display:block}
.shots figcaption{font-size:12px;color:var(--mu);margin-top:4px}ul.copy{padding-left:18px}ul.copy li{margin:3px 0}em{color:var(--gold);font-style:normal;font-size:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:10px 0}label{display:block;margin:4px 0}.tag{display:inline-block;font-size:12px;border:1px solid var(--line);border-radius:999px;padding:1px 8px;color:var(--mu)}"""
    e = html.escape
    def inline(t): return re.sub(r'`([^`]+)`', r'<code>\1</code>', e(t))
    H = [f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Release review 2026 to 2029</title><style>{css}</style></head><body><main>',
         '<h1>Training Mode: website and store review plan, 2026 to 2029</h1><p class="sub">Staged website packs for the held retention features. <b>Nothing here is live.</b> Prepared 2026-12-14 against <code>app</code> at <code>7b2242ad</code>.</p>',
         '<h2>Timeline</h2><div class="tablewrap"><table><tr><th>When</th><th>What ships</th><th>App switch to flip</th><th>Website pack</th></tr>',
         '<tr><td><b>2026, live now</b></td><td>Simplified Training Mode, Fit workout card, tap effects, world score board (live since 2026-12-09, no pack). Website matches the app as it ships in January. Google Play: "Coming to Google Play, January 2027".</td><td>none</td><td>none</td></tr>']
    for rel in RELS:
        m = META[rel]
        th = ''.join(f'<figure><img src="{rel}/assets/app/{n}-390.webp" alt="{e(d)}" loading="lazy"><figcaption>{e(d)}</figcaption></figure>' for n, d in m['shots'])
        H.append(f"<tr><td><b>{e(m['title'])}</b><br><span class='sub'>{e(m['window'])}</span></td><td>{e('; '.join(m['feats']))}<div class='shots'>{th}</div></td><td>{inline(m['flip'])}</td><td><code>{rel}</code></td></tr>")
    for q, f, c, n in P2028:
        H.append(f'<tr><td><b>{q}</b></td><td>{e(f)} <span class="tag">not built</span></td><td>design when the feature exists</td><td>copy only, no screenshots</td></tr>')
    H.append('<tr><td><b>2029</b></td><td>To be planned</td><td></td><td></td></tr></table></div>')
    for rel in RELS:
        m = META[rel]
        H.append(f"<h2>{e(m['title'])}</h2><p><b>Window:</b> {e(m['window'])}<br><b>Features:</b> {e('; '.join(m['feats']))}<br><b>App switch:</b> {inline(m['flip'])} {inline(m['flip_note'])}</p><h3>Exact website copy added</h3><ul class='copy'>")
        for k, v in copy_of(rel):
            if k != 'features.html · image alt': H.append(f'<li><em>{e(k)}</em> {e(v)}</li>')
        H.append(f"</ul><p><b>Google Play wording:</b> {e(m['gp'])}</p><div class='card'><b>Checklist</b>")
        for c in CHECK: H.append(f'<label><input type="checkbox"> {inline(c)}</label>')
        H.append('</div>')
    H.append('<h2>2028 phase 2: copy only</h2><p>Not built in the app. No screenshots, no patch: design when the feature exists. Draft one-liners:</p><ul class="copy">')
    for q, f, c, n in P2028: H.append(f'<li><b>{q} · {e(f)}</b>: &ldquo;{e(c)}&rdquo; <span class="sub">({e(n)})</span></li>')
    H.append('</ul><h2>2029: to be planned</h2><p>A yearly review should check:</p><ul class="copy"><li>The store listing (text, graphics, what\'s new) against what the app does today.</li><li>The website (features, FAQ, Home, Stage 02 lines) against the app, and the "Coming to Google Play" wording.</li><li>Screenshots on both: retake what changed; no held or retired feature visible.</li><li>The privacy policy and data-safety answers against what the app collects and syncs.</li><li>Held features against shipped: anything off in <code>FOR_EVERYONE</code> for over a year needs a decision.</li><li>The Apple App Store effort (2027, quarter not chosen) and reuse of the packs.</li></ul><h2>Decisions for the owner</h2><ul class="copy">')
    for d in DECISIONS: H.append(f'<li>{e(d)}</li>')
    H.append('</ul></main></body></html>')
    return '\n'.join(H)

write_notes()
open(f'{OUT}/REVIEW-2026-2029.md', 'w', encoding='utf-8').write(md_review())
open(f'{OUT}/REVIEW-2026-2029.html', 'w', encoding='utf-8').write(html_review())
print('docs written')
