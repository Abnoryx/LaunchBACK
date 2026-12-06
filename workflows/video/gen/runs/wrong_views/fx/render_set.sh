#!/bin/bash
# usage: render_set.sh <name:samples:end> ...   idempotent; 540p, 4 parallel chunks, stitched to fx/out/<name>.mp4 (no audio)
cd /home/user/LaunchBACK/workflows/video
R=gen/runs/wrong_views/fx; mkdir -p $R/out $R/tmp
for spec in "$@"; do IFS=: read n S END <<< "$spec"; [ -s $R/out/$n.mp4 ] && continue; w=$(python3 -c "print($END/4)")
 for i in 0 1 2 3; do a=$(python3 -c "print(round($i*$w,4))"); b=$(python3 -c "print(round(($i+1)*$w,4))")
  node engine/render.mjs --project $R/wv_$n.json --footage library/assets --comp WV --from $a --to $b --samples $S --preview 540 --out $R/tmp/${n}_$i.mp4 > $R/tmp/${n}_$i.log 2>&1 & done; wait
 : > $R/tmp/${n}.txt; for i in 0 1 2 3; do echo "file '$PWD/$R/tmp/${n}_$i.mp4'" >> $R/tmp/${n}.txt; done
 ffmpeg -loglevel error -y -f concat -safe 0 -i $R/tmp/${n}.txt -c copy -f mp4 $R/out/$n.mp4.part && mv $R/out/$n.mp4.part $R/out/$n.mp4; echo "done $n" >> $R/progress.txt
done; echo ALLSET >> $R/progress.txt
