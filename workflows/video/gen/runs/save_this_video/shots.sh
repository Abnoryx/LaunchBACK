#!/bin/bash
# shots.sh <engine dir> <scene.json> <footage> <out dir> <width> <samples> <frame ...> : single frames (25 fps, frame 0 = 26.36 s), 2 at a time (heavy scene)
export E=$1 P=$2 F=$3 O=$4 W=$5 N=$6 H=$(cd $(dirname $0); pwd); shift 6; mkdir -p $O
one() { a=$(python3 -c "print(26.36+$1/25+.0001)"); b=$(python3 -c "print(26.36+$1/25+.04)"); f=$(printf %03d $1); (cd $E/.. && timeout 170 node $E/render.mjs --project $P --footage $F --comp "scam for s tier" --cache $O/cache --modelopts $H/modelopts.json --from $a --to $b --fps 25 --samples $N --preview $W --out $O/$f.mp4) > $O/$f.log 2>&1; ffmpeg -v error -y -i $O/$f.mp4 -frames:v 1 $O/$f.png; }
export -f one; printf '%s\n' "$@" | xargs -P 2 -I@ bash -c 'one @'
