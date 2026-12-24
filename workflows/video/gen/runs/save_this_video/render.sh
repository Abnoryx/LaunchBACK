#!/bin/bash
# render.sh <engine dir> <scene.json> <footage> <out dir> [width|full] : 56 frames, 25 fps, 8 blur samples, 2 at a time; finished chunks are kept
export E=$(realpath $1) P=$(realpath $2) F=$(realpath $3) W=${5:-480} H=$(cd $(dirname $0); pwd); mkdir -p $4; export O=$(realpath $4)
chunk() { f=$O/c_$(printf %03d $1).mp4; [ -f $f.ok ] && return; b=$(($1 + 4)); p=(); [ $W = full ] || p=(--preview $W)
  (cd $E/.. && node $E/render.mjs --project $P --footage $F --comp "scam for s tier" --cache $O/cache --modelopts $H/modelopts.json "${p[@]}" --from $(python3 -c "print(26.36+$1/25)") --to $(python3 -c "print(26.36+$b/25)") --fps 25 --samples 8 --out $f) > $O/$1.log 2>&1
  k=$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $f); [ "$k" = 4 ] && touch $f.ok || echo "chunk $1: $k frames"; }
export -f chunk; seq 0 4 52 | xargs -P ${JOBS:-2} -I@ bash -c 'chunk @'
for a in $(seq 0 4 52); do f=$O/c_$(printf %03d $a).mp4; [ -f $f.ok ] || { echo "missing $a"; exit 1; }; echo "file $f"; done > $O/list.txt; ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $O/all.mp4; ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $O/all.mp4
