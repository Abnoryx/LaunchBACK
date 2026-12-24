#!/bin/bash
# draft.sh <engine dir> <scene.json> <footage> <out dir> <width> : the whole scene without blur, 4 parts at once
E=$1 P=$2 F=$3 O=$4 W=$5; H=$(cd $(dirname $0); pwd); mkdir -p $O; rm -f $O/p?.mp4
for k in 0 1 2 3; do a=$((k*44)); b=$((a+44)); [ $b -gt 174 ] && b=174
 (cd $E/.. && node $E/render.mjs --project $P --footage $F --comp SV --cache $O/cache --modelopts $H/modelopts.json --from $(python3 -c "print($a/30)") --to $(python3 -c "print($b/30)") --fps 30 --samples 1 --preview $W --out $O/p$k.mp4 > $O/p$k.log 2>&1) & done; wait
for k in 0 1 2 3; do echo "file p$k.mp4"; done > $O/l.txt; ffmpeg -v error -y -f concat -safe 0 -i $O/l.txt -c copy $O/all.mp4; ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $O/all.mp4
