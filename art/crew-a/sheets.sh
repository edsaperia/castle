#!/bin/bash
# Draws every sheet: PY=python with bpy, SP=samples, FONTS=folder of a.ttf (IM Fell English) and c.ttf (Alegreya). Four at once.
cd "$(dirname "$0")"; mkdir -p out; export TH=1
{ for w in fox mouse bat dachshund; do
    echo "sheet.py $w turn"
    for i in 0 1 2 3 4 5; do echo "sheet.py $w faces $i"; echo "sheet.py $w cells $i"; done
  done
  for i in 0 1 2 3; do echo "crew.py phone$i"; done; } | grep -E "${ONLY:-.}" |
xargs -P 4 -I{} sh -c '${PY:-python3} {} 2>&1 | grep -E "Error|triangles"'
[ -n "$NOTORCH" ] || TH=4 ${PY:-python3} crew.py torch 2>&1 | grep Error
for w in fox mouse bat dachshund; do ${PY:-python3} sheet.py $w page; done; ${PY:-python3} crew.py phones
