#!/bin/bash
# render.sh visor|scene <engine dir> <scene.json> <footage dir> <out dir> [width|full]     run "visor" first: "scene" reads its visor.mov
# 4 renders at a time is the limit on 16 GB (a 5th gets killed). Chunks already finished are kept, so a stopped run can be started again.
set -e; export END=225; export E=$(realpath $2) P=$(realpath $3) F=$(realpath $4) W=${6:-480} MODE=$1; mkdir -p $5; export O=$(realpath $5)
chunk() { a=$1; b=$(( a + STEP > END ? END : a + STEP )); f=$O/c_$(printf %03d $a).mp4; [ -f $f.ok ] && return
  sec() { python3 -c "print($1/30)"; }
  if [ $MODE = visor ]; then c=(--comp "visor world" --cache $O/cache); else c=(--comp S2 --cache $O/cache); [ $W = full ] || c+=(--preview $W); fi
  (cd $E/.. && node $E/render.mjs --project $P --footage $F "${c[@]}" --from $(sec $a) --to $(sec $b) --fps 30 --samples 1 --out $f) > $O/$a.log 2>&1
  n=$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $f); [ "$n" = $((b - a)) ] && touch $f.ok || echo "chunk $a: $n frames, see $O/$a.log"; }
export -f chunk; export STEP=$([ $MODE = visor ] && echo 14 || echo 10); FROM=$([ $MODE = visor ] && echo 172 || echo 0)
seq $FROM $STEP $((END - 1)) | xargs -P ${JOBS:-4} -I@ bash -c 'chunk @' || true
for a in $(seq $FROM $STEP $((END - 1))); do f=$O/c_$(printf %03d $a).mp4; [ -f $f.ok ] || { echo "missing $a"; exit 1; }; echo "file $f"; done > $O/list.txt
if [ $MODE = visor ]; then ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $F/visor.mov; else ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $O/all.mp4; fi
