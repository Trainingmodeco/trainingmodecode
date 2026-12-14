#!/bin/bash
SP=/tmp/claude-0/-home-user-trainingmodecode/52346ed0-e562-5cd3-9c38-16af9f8a62dd/scratchpad
REL=/home/user/wt-relpacks/docs/website-releases
rm -rf $SP/vsite $SP/vshots; mkdir -p $SP/vsite
cd /home/user/wt-relpacks && git archive origin/app website | tar -x -C $SP/vsite
cd $SP/vsite/website
for r in 2027-01 2027-spring 2027-aug-oct; do
  git apply --check $REL/$r/patch.diff && git apply $REL/$r/patch.diff || { echo "APPLY FAILED $r"; exit 1; }
  cp -r $REL/$r/assets .
  echo "== $r applied"
  (cd $SP && NODE_PATH=/home/user/wt-relpacks/node_modules node verify-site.mjs $SP/vsite/website $SP/vshots $r) || echo "CHECK FAILED $r"
done
