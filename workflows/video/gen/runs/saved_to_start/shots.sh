#!/bin/bash
# shots.sh <engine dir> <scene.json> <footage> <out dir> <width> <frame ...> : stills without blur, 4 at a time (look before you render)
E=$1 P=$2 F=$3 O=$4 W=$5; shift 5; mkdir -p $O; export E P F O W; H=$(cd $(dirname $0); pwd); export H
one() { t=$(python3 -c "print($1/30+.0001)"); u=$(python3 -c "print($1/30+.034)"); f=$(printf %03d $1); (cd $E/.. && timeout 100 node $E/render.mjs --project $P --footage $F --comp SV --cache $O/cache --modelopts $H/modelopts.json --from $t --to $u --fps 30 --samples 1 --preview $W --out $O/$f.mp4) > $O/$f.log 2>&1; ffmpeg -v error -y -i $O/$f.mp4 -frames:v 1 $O/$f.png; }
export -f one; printf '%s\n' "$@" | xargs -P 4 -I@ bash -c 'one @'
