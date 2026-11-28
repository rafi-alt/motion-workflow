#!/bin/bash
# Re-mix one video's audio (after voice_clean.py or a mix change) and re-deliver it; the picture is copied, not
# re-encoded. Then check the delivered audio (transcript per shot, level spread, air at joins).
# Usage: bash remix.sh NN
set -e
v=$1
cd "<project>"
PY="<scratch>"
S="<scratch>"
export MHSP_VIDEO=$v
while ! mkdir render.lock 2>/dev/null; do sleep 15; done
trap 'rmdir render.lock' EXIT
"$PY" -I pilot_audio.py 2>&1 | grep -E "^voice |^shot |music jump|LUFS integrated|stems:"
"$PY" -I pilot_finish.py 2>&1 | tail -2
"$PY" -I "$S/check_master.py" $v 2>&1 | grep "^\["
"$PY" -I "$S/level_jumps.py" $v 2>&1 | grep "^$v"
echo "### $v remixed"
