#!/usr/bin/env python3
"""Builds the three cumulative website release patches (2027-01, 2027-spring, 2027-aug-oct).

Edits a scratch git repo that holds website/ as it is at origin/app, one commit per release,
and writes `git diff` between the commits as patch.diff (paths relative to website/).
Usage: build-packs.py <pack-dir> <out-dir>   (pack-dir: scratch, created; out-dir: docs/website-releases)
"""
import os, shutil, subprocess, sys, html

PACK, OUT = sys.argv[1], sys.argv[2]
REPO = '/home/user/wt-relpacks'

def sh(cmd, cwd=PACK):
    return subprocess.run(cmd, shell=True, cwd=cwd, check=True, capture_output=True, text=True).stdout

shutil.rmtree(PACK, ignore_errors=True); os.makedirs(PACK)
sh('git init -q && git config user.email a@b && git config user.name x')
sh(f'git -C {REPO} archive origin/app website | tar -x -C {PACK}')
# website/ -> repo root
for name in os.listdir(f'{PACK}/website'):
    shutil.move(f'{PACK}/website/{name}', f'{PACK}/{name}')
os.rmdir(f'{PACK}/website')
sh('git add -A && git commit -q -m base')

def rd(p): return open(f'{PACK}/{p}', encoding='utf-8').read()
def wr(p, s): open(f'{PACK}/{p}', 'w', encoding='utf-8').write(s)
def sub(p, old, new, count=1):
    s = rd(p)
    n = s.count(old)
    assert n == count, f'{p}: expected {count} of {old[:70]!r}, found {n}'
    wr(p, s.replace(old, new))

# ---------- markup helpers (the site's own classes; no new CSS) ----------
def img(name, alt, sizes, small=False):
    return (f'<img src="/assets/app/{name}.webp" srcset="/assets/app/{name}-390.webp 390w, /assets/app/{name}.webp 780w" '
            f'sizes="{sizes}" width="780" height="1688" loading="lazy" decoding="async" alt="{alt}">')

def phones(big, small=None):
    out = ['            <div class="sec__phones">']
    out.append(f'              <div class="tm-phone">{img(big[0], big[1], "(max-width:768px) 60vw, 300px")}</div>')
    if small:
        out.append(f'              <div class="tm-phone tm-phone--sm tm-phone--blue">{img(small[0], small[1], "170px")}</div>')
    out.append('            </div>')
    return '\n'.join(out)

def band(n, title, sub):
    return (f'                <div class="tm-band tm-band--step"><span class="tm-band__num">{n:02d}</span><span class="tm-band__body">'
            f'<span class="tm-band__title">{title}</span><span class="tm-band__sub">{sub}</span></span></div>')

def block(bid, label, bands, ph):
    rows = '\n'.join(band(i + 1, t, s) for i, (t, s) in enumerate(bands))
    return f'''          <div class="sec__grid sec__grid--arcade" id="{bid}">
            <div class="sec__copy">
              <p class="tm-eyebrow sec__label">{label}</p>
              <div class="tm-bands">
{rows}
              </div>
            </div>
{ph}
          </div>
'''

MARK = '          <!-- keep-going:end -->'

def add_blocks(blocks):
    sub('features.html', MARK, '\n'.join(blocks) + '\n' + MARK)

# ---------- FAQ helpers ----------
def faq_item(q, a):
    return (f'      <div class="faq-item">\n        <div class="faq-item__q"><span>{q}</span><span class="faq-item__plus">+</span></div>\n'
            f'        <div class="faq-item__a"><p>{a}</p></div>\n      </div>\n')

def faq_ld(q, a):
    t = html.unescape(a).replace('"', '\\"')
    return f'    {{"@type": "Question", "name": "{html.unescape(q)}", "acceptedAnswer": {{"@type": "Answer", "text": "{t}"}}}},\n'

LD_ANCHOR = '    {"@type": "Question", "name": "Will there be a game?"'
FAQ_ANCHOR = '      <div class="faq-item">\n        <div class="faq-item__q"><span>Will there be a game?</span>'

def add_faq(items):
    sub('faq.html', LD_ANCHOR, ''.join(faq_ld(q, a) for q, a in items) + LD_ANCHOR)
    sub('faq.html', FAQ_ANCHOR, ''.join(faq_item(q, a) for q, a in items) + FAQ_ANCHOR)

def commit(msg, prev, name):
    sh('git add -A && git commit -q -m "%s"' % msg)
    d = f'{OUT}/{name}'
    os.makedirs(d, exist_ok=True)
    diff = sh(f'git diff --no-color {prev} HEAD')
    open(f'{d}/patch.diff', 'w', encoding='utf-8').write(diff)
    return sh('git rev-parse HEAD').strip()

# =====================================================================
# RELEASE 1 · 2027-01 · weekly streak (Today's Bout, 1UPs) + favourites (YOUR GO-TOS)
# =====================================================================
R = '2027-01'
base = sh('git rev-parse HEAD').strip()

sub('features.html', 'Combat Conditioning circuits and the Ranks &amp; XP ladder.">',
    'Combat Conditioning circuits, the Ranks &amp; XP ladder and the weekly streak.">')
sub('features.html', 'Fight Conditioning and Ranks &amp; XP. Six sections, every one verified before it pays XP.',
    'Fight Conditioning, Ranks &amp; XP and the weekly streak. Seven sections, every session verified before it pays XP.')
sub('features.html', '<p>Six sections. Every one of them verified before it pays XP.</p>',
    '<p>Seven sections. Every session verified before it pays XP.</p>')
sub('features.html', '<script src="/js/features.js"></script>', f'<script src="/js/features.js?v={R}"></script>')
sub('js/features.js', "var ids = ['fit', 'fight', 'arcade', 'camp', 'combat', 'progression'];",
    "var ids = ['fit', 'fight', 'arcade', 'camp', 'combat', 'progression', 'momentum'];")
sub('features.html',
    '<a class="tm-disc__tab is-ranks" href="#progression" data-sec="progression" data-tone="ranks"><b>RANKS &amp; XP</b><i class="tm-disc__bar"></i></a>\n',
    '<a class="tm-disc__tab is-ranks" href="#progression" data-sec="progression" data-tone="ranks"><b>RANKS &amp; XP</b><i class="tm-disc__bar"></i></a>\n'
    '      <a class="tm-disc__tab is-ranks" href="#momentum" data-sec="momentum" data-tone="ranks"><b>KEEP GOING</b><i class="tm-disc__bar"></i></a>\n')
sub('features.html', '<div class="progchip__t">DAILY STREAK</div><div class="progchip__s">SHOW UP DAILY</div>',
    '<div class="progchip__t">WEEKLY STREAK</div><div class="progchip__s">HIT YOUR WEEK</div>')

section = f'''      <!-- ===================== 07 · KEEP GOING ===================== -->
      <section id="momentum" class="dossier dossier--momentum" style="--tone:192,132,252;--tone-accent:#c084fc">
        <div class="dossier__body">
          <p class="stage__num">SECTION 07 <small>· KEEP GOING</small></p>
          <h2 class="dossier__h2">SHOW UP. KEEP GOING.</h2>
          <p class="dossier__lead">Reasons to come back tomorrow, and next week.</p>

{MARK}

          <div class="sec__cta"><span class="tm-cta-glow"><a class="tm-cta" href="https://apptrainingmode.com/" data-install>START FREE</a></span><a class="tm-link" href="#top">BACK TO TOP ↑</a></div>
        </div>
      </section>

'''
sub('features.html', '      </section>\n\n    </div>\n  </div>\n\n  <!-- CTA -->',
    '      </section>\n\n' + section + '    </div>\n  </div>\n\n  <!-- CTA -->')

add_blocks([
    block('week', 'YOUR WEEK', [
        ('WEEKLY STREAK', 'Pick how many days a week you train, 2 to 6 (it starts at 4). Hit your days and the week counts. Your streak is the weeks in a row. A week chip on Home shows where you stand.'),
        ("TODAY'S BOUT", 'One card on Home, picked when the day starts and kept all day. Finish a session you start from it for +25 XP, once a day. SURPRISE ME swaps it for something new.'),
        ('1UP', 'A spare life for your streak. If a week falls short, a 1UP covers it and the streak survives. You start with one, earn another after 4 weeks on target, and can hold two.'),
        ('AFTER EVERY SESSION', 'A strip in YOUR PROGRESS shows your training day and how the week is going, and tells you when you hit your target.'),
    ], phones(('retention-week-home-2027-01', 'Home screen: the week chip with a 9 week streak and a 1UP, and the Today&#39;s Bout card with START and +25 XP'),
              ('retention-week-end-2027-01', 'Session complete screen: Training day 3 of 4, streak kept, the week chip and Today&#39;s Bout +25 XP'))),
    block('gotos', 'HOME SHORTCUTS', [
        ('YOUR GO-TOS', 'Home&#39;s three shortcut tiles follow what you trained most last week. They appear after two weeks and six sessions, and change once a week, never in the middle of one.'),
        ('ONE TAP', 'Tap a tile to start that mode straight from Home. Combo Coach, Cardio, Fight Focus: whatever you reach for most.'),
    ], phones(('retention-gotos-2027-01', 'Home screen with a YOUR GO-TOS row of three tiles: Combo Coach, Fight Focus and Cardio'))),
])

sub('index.html', '<b>NO PLANNING</b>One tap builds today’s workout.', '<b>NO PLANNING</b>One tap builds today’s workout. Or take Today&#39;s Bout.')

add_faq([
    ('How does the weekly streak work?', 'You choose how many days a week to train, from 2 to 6. Hit that number and the week counts; weeks in a row make your streak. A week chip on Home shows where you stand.'),
    ("What is Today&#39;s Bout?", 'A card at the top of Home with today&#39;s pick, usually what you did last time or something fresh. It is chosen when the day starts and stays all day. Finish a session you started from it and you earn +25 XP, once a day.'),
    ('What is a 1UP?', 'A spare life for your weekly streak. If a week falls short of your target, a 1UP is used and your streak stays. You start with one, earn another every 4 weeks on target, and can hold two.'),
    ('What are Your Go-Tos?', 'Three shortcut tiles on Home that follow what you trained most last week. They appear after your first two weeks and six sessions, and change once a week.'),
])
c1 = commit('Release 2027-01', base, R)

# =====================================================================
# RELEASE 2 · 2027-spring · path + stars, near-miss retry, POWER / RUSTY / REVIVE
# =====================================================================
R = '2027-spring'
sub('features.html', '<span class="tm-band__title">THE LADDER</span><span class="tm-band__sub">Ten nodes up a spine. Locked nodes say CLEAR N, your current node pulses gold, cleared nodes show ✓. The boss waits at the top.</span>',
    '<span class="tm-band__title">THE PATH</span><span class="tm-band__sub">Ten nodes up a road. Locked nodes say CLEAR N, your current node pulses gold, cleared nodes show their stars. The boss waits at the top.</span>')
sub('features.html', 'XP banked, campaign badge earned, next node unlocks.', 'XP banked, stars earned, campaign badge earned, next node unlocks.')
sub('index.html', 'Every round done and verified. XP banked. Next stage unlocks.', 'Every round done and verified. XP banked, stars earned. Next stage unlocks.')
sub('index.html', '<b>KEEP CLIMBING</b>Each clear unlocks the next stage.', '<b>KEEP CLIMBING</b>Each clear unlocks the next stage and earns stars.')
sub('index.html', '<b>A PATH TO THE TITLE</b>12 camp levels up to a Title Fight.', '<b>A PATH TO THE TITLE</b>12 camp levels, stars on the way, a Title Fight at the top.')

add_blocks([
    block('path', 'PATH AND STARS', [
        ('A ROAD, NOT A LIST', 'Arcade sagas and Training Camp open as a road you climb one stage at a time, with the boss or the Title Fight at the top. Tap a cleared stage to replay it.'),
        ('STARS', 'Clear a stage and it earns stars, up to three. A faster time, more paths cleared or a clean camp run earns more. The header counts the stars you have.'),
        ('CHASE THE NEXT STAR', 'Tap a cleared stage and the replay sheet shows what the next star needs and how far off you were. Replays keep your best result.'),
        ('NEXT UP', "After a saga or camp session, Today's Bout on Home picks the climb back up at your current stage."),
    ], phones(('retention-path-saga-2027-spring', 'Arcade saga as a climbing path: stage 6 pulsing with START, cleared stages below with their stars, a star count at the top'),
              ('retention-path-camp-2027-spring', 'Training Camp as a climbing road: level 5 current with S1 done, levels 1 to 4 cleared with stars'))),
    block('close', 'HOW CLOSE', [
        ('HOW CLOSE', 'Stop a session partway and the end screen shows how close you were: &quot;2 rounds to go&quot;, or seconds off the next star.'),
        ('RETRY OR COME BACK', 'RETRY runs the same session again. COME BACK FRESH TOMORROW is the other choice. Both buttons are the same size.'),
        ("WHEN A RETRY ISN'T SAFE", 'After a boss stage, a second try or a third session in a day, it skips the retry, tells you when to come back and offers DONE FOR TODAY.'),
    ], phones(('retention-nearmiss-2027-spring', 'Session complete screen after a stopped Fight Focus: a HOW CLOSE panel reading 2 rounds to go, with RETRY and COME BACK FRESH TOMORROW'))),
    block('power', 'POWER AND REVIVE', [
        ('POWER', 'A slim POWER line shows on Home once you have been away. Your fighter stays at full for 3 days after a session, then it drains slowly.'),
        ('RUSTY', 'After a month away your fighter shows RUSTY: a greyed, dusty portrait, and a pop-up that welcomes you back.'),
        ('REVIVE', 'One finished session REVIVES your fighter to full POWER.'),
        ('NOTHING IS TAKEN', 'Time away never costs XP, levels, badges or stars. POWER only shows how long it has been.'),
    ], phones(('retention-power-2027-spring', 'Home screen with a POWER line under the header showing the fighter below full power'),
              ('retention-rusty-2027-spring', 'RUSTY pop-up: a greyed, dusty fighter portrait, 34 days since your last session, a gold REVIVE button and LATER'))),
])

add_faq([
    ('How do stars work?', 'Clearing a stage in an Arcade saga or Training Camp earns stars, up to three. Faster times, more paths cleared (Fit, Fight, both) or a clean camp run earn more. Replay a cleared stage to go for the next star.'),
    ('What is the HOW CLOSE panel?', 'If you stop a session partway, the end screen shows how close you were, like &quot;2 rounds to go&quot;. You can RETRY the same session or come back fresh tomorrow. After a boss, a second try or a third session in a day, it skips the retry and tells you when to come back.'),
    ('What are POWER and RUSTY?', 'POWER shows on Home when you have been away: full for 3 days after a session, then it drains slowly. After a month your fighter looks RUSTY until one finished session REVIVES it. Your XP, level, badges and stars are never taken away.'),
])
c2 = commit('Release 2027-spring', c1, R)

# =====================================================================
# RELEASE 3 · 2027-aug-oct · Rush mode (Surprise Rush), ghost stakes + sounds, Coach's Tapes
# =====================================================================
R = '2027-aug-oct'
sub('index.html', '<b>A COACH IN YOUR EAR</b>Combos called out loud, at your pace.', '<b>A COACH IN YOUR EAR</b>Combos called out loud, plus a surprise burst now and then.')
sub('index.html', '<b>RACE A GHOST</b>Your best run, or a friend’s.', '<b>RACE A GHOST</b>Your best run, or a friend’s. Take the fight and it pays, win or lose.')

add_blocks([
    block('rush', 'RUSH MODE', [
        ('SURPRISE RUSH', 'Once in a coached Fight Focus or Combo Coach session, the coach calls a burst. A RUSH MODE card, one strike line, then GO! GO! and you throw a short flurry. At most one a session.'),
        ('NEVER AT A BAD MOMENT', 'Not in a round&#39;s first seconds or its last stretch, and not in camp, Arcade, boss or ghost sessions.'),
        ('YOUR CALL', 'Switch Surprise bursts off any time in Settings.'),
    ], phones(('retention-rush-2027-aug-oct', 'Fight Focus round with a RUSH MODE card and the coach&#39;s call: Body hooks, non-stop'))),
    block('ghost', 'GHOST STAKES', [
        ('TAKE THE FIGHT', 'A ghost challenge shows what is on the line before you choose: WIN, LOSE or DECLINE.'),
        ('PAYS EVEN IF YOU LOSE', 'Fight the ghost and you earn XP even if you lose (40 XP while the challenge is fresh), plus the win bonus if you beat it.'),
        ('DECLINING COSTS A LITTLE', 'Say no and it costs 10 XP, once per challenge, never enough to drop you a level. The ghost waits until it is beaten.'),
        ('GHOST SOUNDS', 'The ghost has its own sounds: when it appears, when you accept, when you decline and when you defeat it.'),
    ], phones(('retention-ghost-stakes-2027-aug-oct', 'Ghost challenge screen: a friend&#39;s ghost, 312 strikes, 3 by 3:00 rounds, WIN +90 XP, LOSE +40 XP, DECLINE minus 10 XP, FIGHT THE GHOST'))),
    block('tapes', "COACH'S TAPES", [
        ('FOLLOW ALONG', "Pick a tape, tap PLAY and train along with the coach on YouTube. Come back and tell the app how it went."),
        ('XP ON YOUR WORD', 'Tapes pay about 3 XP a minute, up to two paid tapes a day. They run on your word, not verified like a live session.'),
        ('FIT AND FIGHT', 'A shelf of fit and fight tapes, with the gear each one needs listed on its card.'),
    ], phones(('retention-tapes-2027-aug-oct', "Coach's Tapes shelf: follow-along workouts with their length, gear and XP"))),
])

add_faq([
    ('What is Surprise Rush?', 'Once in a coached Fight Focus or Combo Coach session, the coach calls a short burst: a RUSH MODE card, a strike line, then GO! GO! You throw a flurry. At most one per session, and you can switch it off in Settings.'),
    ('What happens if I decline a ghost challenge?', 'Declining costs 10 XP, once per challenge, and never drops you a level. Taking the fight pays XP even if you lose, and more if you win.'),
    ("What are Coach&#39;s Tapes?", "Follow-along workouts filmed by the coach on YouTube. Tap PLAY, train along, then tell the app how it went. Tapes pay about 3 XP a minute, up to two a day, on your word."),
])
c3 = commit('Release 2027-aug-oct', c2, R)
print(c1[:8], c2[:8], c3[:8])
