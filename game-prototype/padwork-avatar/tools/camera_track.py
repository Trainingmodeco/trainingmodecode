#!/usr/bin/env python3
"""Camera tracking for every discipline (owner, 2026-12-21: "make sure the camera mapping is in ... map to the user to the
highest quality"). Puts tools/camera_track.js into the Pad Work pages as <script data-tm="track"> and makes the few
one-token edits it needs in the page's main script. See CAMERA-TRACKING.md and the harness in harness/.

  python3 -I tools/camera_track.py [dist-dir]

Run it AFTER tools/discipline.py (which also runs thai_clips.py and intro_fail.py). Idempotent: the block is replaced, the
edits are skipped when already in place. What it changes:
  - every pad cue in a camera round (Boxing, Kickboxing, Muay Thai, MMA) is scored by TM-TRACK: the called strike's shape
    by the called limb (camera_track.js), in place of the fist-through-the-ring rule;
  - the bent-knee check reads the knee from the filtered image landmarks;
  - Kickboxing, Muay Thai and MMA frame head to feet (knees and feet in view) like Kick Checks;
  - text: the kick framing tip and the pace helper no longer say Kickboxing or boxing in the other disciplines.
No spoken line is added: the framing prompts that the optional setup voice reads are unchanged (only their tips, which are
shown, not spoken, are reworded)."""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'dist'
PAGES = ['index.html', 'boxing/index.html', 'combo/index.html', 'defense/index.html', 'kickboxing/index.html', 'technique/index.html']
ANCHOR = '<script data-tm="award">'

# (old texts, new text): one of the old texts must occur once, unless the new text is already there.
EDITS = [
    # pad cues: TM-TRACK decides when it knows the cue (every Boxing, kick, knee and elbow cue); else the old rule runs
    (["function scorePad(){\n  if(!active||!active.pad||now>active.until||now-active.at<32)return;"],
     "function scorePad(){\n  if(window.TMTrackScore&&TMTrackScore(now))return;\n  if(!active||!active.pad||now>active.until||now-active.at<32)return;"),
    # kick disciplines frame head to feet, like Kick Checks
    (["const legsNeeded=()=>drill==='kickcheck';"],
     "const legsNeeded=()=>drill==='kickcheck'||!!(window.TMDisc&&TMDisc.round()&&TMDisc.kicks);"),
    (["'Back up or tilt the phone down. Kickboxing tracks you from head to feet.'"],
     "'Step back until your whole body is in the frame, head to feet. Kicks and knees are read from your legs.'"),
    (["'Back up or tilt the phone down until your knees and feet are in the picture.'"],
     "'Step back until your whole body is in the frame, head to feet. Kicks and knees are read from your legs.'"),
    (["status('FRAME HEAD TO FEET · KNEES AND FEET REQUIRED FOR KICKBOXING.')"], "status('FRAME HEAD TO FEET · KNEES AND FEET REQUIRED FOR KICKS.')"),
    (["(drill==='kickcheck'?'HEAD TO FEET TRACKING · ':'UPPER BODY TRACKING · ')"], "(legsNeeded()?'HEAD TO FEET TRACKING · ':'UPPER BODY TRACKING · ')"),
    (["hint:'Regular boxing practice pace.'"], "hint:'Regular practice pace.'"),
    # the consent box
    (["Kickboxing needs both knees and both feet in frame. Shadowbox in the air with room to move. Camera checks are experimental; Touch Test works without the camera."],
     "Kicks, knees and checks need both knees and both feet in frame. Strike in the air with room to move. Camera scoring is experimental; touch works without the camera."),
    (["For pad cues, move the gold fist marker through the lit ring. The jab and cross use the head-level target."],
     "For pad cues, throw the called strike with the called hand: the camera reads the shape of the strike, not where it lands on screen."),
]


def main(dist=DIST):
    js = (ROOT / 'tools' / 'camera_track.js').read_text(encoding='utf8').replace('if(typeof module!==\'undefined\')module.exports=TMTrackCore;\n', '')
    assert '</script' not in js
    block = '<script data-tm="track">' + js + '</script>'
    for rel in PAGES:
        f = pathlib.Path(dist) / rel
        t = f.read_text(encoding='utf8')
        for olds, new in EDITS:
            if new in t:
                continue
            old = next((o for o in olds if t.count(o) == 1), None)
            if old is None:
                sys.exit(f'{rel}: none of {[o[:50] for o in olds]} found once')
            t = t.replace(old, new)
        t = re.sub(r'<script data-tm="track">.*?</script>', '', t, flags=re.S)
        if t.count(ANCHOR) != 1:
            sys.exit(f'{rel}: no award anchor')
        t = t.replace(ANCHOR, block + ANCHOR)
        f.write_text(t, encoding='utf8')
        print('camera track', rel)


if __name__ == '__main__':
    main()
