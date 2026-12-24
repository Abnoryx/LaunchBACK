#!/bin/bash
# shots.sh <scene.json> <footage dirs> <out dir> <samples> <frame ...> : single 480p frames, 4 at a time
export P=$1 F=$2 O=$3 N=$4; shift 4; mkdir -p $O; rm -f $O/*.png
one() { node engine/render.mjs --project $P --footage "$F" --comp "scene 11" --from $(python3 -c "print($1/30)") --to $(python3 -c "print(($1+1)/30)") --fps 30 --samples $N --preview 480 --cache $O/c$1 --out $O/$1.mp4 >$O/$1.log 2>&1; ffmpeg -v error -y -i $O/$1.mp4 -frames:v 1 $O/$(printf %03d $1).png; }
export -f one; printf '%s\n' "$@" | xargs -P 4 -I@ bash -c 'one @'
