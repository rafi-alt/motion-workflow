#!/usr/bin/env bash
# Render build/<name>.html to build/<name>.png at 2x with the gstack browser, and save the page's
# title (it carries the slot positions) to build/<name>.txt.
#   bash build/render_type.sh type_s07
name="$1"
cd "$(dirname "$0")/.." || exit 1
python build/layout.py > /dev/null || exit 1
B="$HOME/.claude/skills/gstack/browse/dist/browse"
"${B%/browse/*}/bin/gstack-browser-ensure" > /dev/null 2>&1
"$B" viewport 1080x1350 --scale 2 > /dev/null
"$B" goto "file:///$(pwd -W 2>/dev/null || pwd)/build/$name.html" > /dev/null
t=""
for i in $(seq 1 60); do          # the page sets its title to "ready ..." once the fonts are in
  t=$("$B" js "document.title" 2>/dev/null)
  case "$t" in *ready*) break;; esac
done
echo "$t" | grep ready > "build/$name.txt"
"$B" screenshot --viewport "build/$name.png" > /dev/null
head -c 300 "build/$name.txt"; echo
