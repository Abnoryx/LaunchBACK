#!/bin/bash
# inner.sh <engine dir> <scene.json built with INNER=0> <footage> <work dir> : the phone's own video (comp "50% upfront ") once, full size, 6.60-7.90 s of it, then its last frame held (nothing moves after 7.8 s) -> <footage>/inner.mov
export E=$1 P=$2 F=$3 O=$4; mkdir -p $O
one() { (cd $E/.. && node $E/render.mjs --project $P --footage $F --comp "50% upfront " --cache $O/cache --from $(python3 -c "print(6.6+$1/30)") --to $(python3 -c "print(6.6+$(($1+$2))/30)") --fps 30 --samples $3 --out $O/i_$(printf %02d $1).mp4) > $O/$1.log 2>&1; }
export -f one; printf '%s\n' "0 3 4" "3 9 1" "12 9 1" "21 9 1" "30 9 1" | xargs -P 3 -I@ bash -c 'one @'
for a in 00 03 12 21 30; do echo "file $O/i_$a.mp4"; done > $O/l.txt
ffmpeg -v error -y -f concat -safe 0 -i $O/l.txt -vf "tpad=stop_mode=clone:stop=45,scale=in_color_matrix=bt601,format=rgb24" -r 30 -c:v png $F/inner.mov; ffprobe -v error -count_frames -show_entries stream=nb_read_frames,width,height -of csv=p=0 $F/inner.mov
