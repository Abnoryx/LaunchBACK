#!/bin/bash
# render.sh <scene.json> <footage dir> <out dir> <from> <to> <samples> [width|full] : 4 chunks at a time, 30 fps
export P=$(realpath $1) F=$(realpath "$2") SM=$6 W=${7:-480} V=$(cd $(dirname $0)/../../..; pwd); mkdir -p $3; export O=$(realpath $3) A=$4 B=$5
chunk() { e=$(($1 + ST > B ? B : $1 + ST)); f=$O/c_$(printf %03d $1).mp4; p=(--preview $W); [ $W = full ] && p=()
  (cd $V && node engine/render.mjs --project $P --footage "$F" --comp "scene 11" --cache $O/cache$(($1 / ST % 4)) "${p[@]}" --from $(python3 -c "print($1/30)") --to $(python3 -c "print($e/30)") --fps 30 --samples $SM --out $f) > $O/$1.log 2>&1 || echo "failed $1"; }
export ST=${STEP:-$(((B - A + 3) / 4))}; export -f chunk; seq $A $ST $((B - 1)) | xargs -P 4 -I@ bash -c 'chunk @'
for a in $(seq $A $ST $((B - 1))); do echo "file $O/c_$(printf %03d $a).mp4"; done > $O/list.txt; ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $O/all.mp4; ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $O/all.mp4
