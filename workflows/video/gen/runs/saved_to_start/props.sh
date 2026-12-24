#!/bin/bash
# props.sh <footage dir> <work dir> : every prop; the phone screen as a .mov
cd $(dirname $0); F=$1; W=$2; mkdir -p $W
for n in streak glow bm bmred; do node props.mjs --name $n --from 0 --to 1 --dir $W/s && cp $W/s/${n}_0000.png $F/$n.png & done
for k in 0 1 2; do node props.mjs --name screen --from $((k*58)) --to $((k*58+58)) --dir $W/screen & done; wait
ffmpeg -v error -y -framerate 30 -i $W/screen/screen_%04d.png -c:v png -pix_fmt rgba $F/screen.mov; ffprobe -v error -show_entries stream=nb_frames,width,height -of csv=p=0 $F/screen.mov
