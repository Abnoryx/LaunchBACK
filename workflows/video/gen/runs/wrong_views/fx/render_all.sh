#!/bin/bash
# renders each fx version in 4 parallel chunks at 540p, stitches to fx/out/<name>.mp4 (no audio)
cd /home/user/LaunchBACK/workflows/video
R=gen/runs/wrong_views/fx; mkdir -p $R/out $R/tmp; : > $R/progress.txt
rv(){ n=$1; S=$2; END=$3; w=$(python3 -c "print($END/4)")
 for i in 0 1 2 3; do a=$(python3 -c "print(round($i*$w,4))"); b=$(python3 -c "print(round(($i+1)*$w,4))")
  node engine/render.mjs --project $R/wv_$n.json --footage library/assets --comp WV --from $a --to $b --samples $S --preview 540 --out $R/tmp/${n}_$i.mp4 > $R/tmp/${n}_$i.log 2>&1 & done; wait
 : > $R/tmp/${n}.txt; for i in 0 1 2 3; do echo "file '$PWD/$R/tmp/${n}_$i.mp4'" >> $R/tmp/${n}.txt; done
 ffmpeg -loglevel error -y -f concat -safe 0 -i $R/tmp/${n}.txt -c copy $R/out/$n.mp4; echo "done $n" >> $R/progress.txt; }
for n in radial matchcut swipe texture heat; do rv $n 1 11.5333; done
rv mblur 4 11.5333
rv all 4 31.8333
echo ALL >> $R/progress.txt
