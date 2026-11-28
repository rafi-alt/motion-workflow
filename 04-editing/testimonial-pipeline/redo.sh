#!/bin/bash
# Rebuild one video after a re-cut: framing, graphics and captions now; then, one video at a time (render.lock),
# encode, mix, deliver, and check the delivered audio (transcript per shot, level spread, air at joins).
# Usage: bash redo.sh NN
set -e
v=$1
cd "<project>"
PY="<scratch>"
S="<scratch>"
export MHSP_VIDEO=$v
"$PY" -I pilot_setup.py 2>&1 | grep -E "crop" | cut -c1-100
"$PY" -I pilot_gfx.py > /dev/null 2>&1
"$PY" -I pilot_captions.py 2>&1 | tail -1
while ! mkdir render.lock 2>/dev/null; do sleep 15; done
trap 'rmdir render.lock' EXIT
"$PY" -I pilot_build.py --encode 2>&1 | tail -1
"$PY" -I pilot_audio.py 2>&1 | grep -E "^shot |music jump|LUFS integrated"
"$PY" -I pilot_finish.py 2>&1 | tail -2
"$PY" -I "$S/check_master.py" $v 2>&1 | grep "^\["
"$PY" -I "$S/level_jumps.py" $v 2>&1 | grep "^$v"
"$PY" -I "$S/join_gaps.py" $v 2>&1 | grep "^$v"
echo "### $v done"
