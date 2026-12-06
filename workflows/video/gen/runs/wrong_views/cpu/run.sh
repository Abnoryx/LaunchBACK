#!/bin/bash
cd /home/user/LaunchBACK/workflows/video
R=gen/runs/wrong_views
run(){ node engine/render.mjs --project $R/wv_tpl.json --footage library/assets --comp WV --from $1 --to $2 --samples 1 --preview 540 --out $R/cpu/c$3.mp4 > $R/cpu/c$3.log 2>&1; echo done $3 >> $R/cpu/progress.txt; }
rm -f $R/cpu/progress.txt
for i in 0 1 2 3; do run $((i*4)) $((i*4+4)) $i & done; wait
for i in 4 5 6 7; do a=$((i*4)); b=$((a+4)); [ $i = 7 ] && b=31.8333; run $a $b $i & done; wait
echo ALL >> $R/cpu/progress.txt
