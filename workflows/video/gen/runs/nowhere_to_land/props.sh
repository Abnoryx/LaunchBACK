#!/bin/bash
# props.sh <footage dir> <work dir> [name:frames ...] : every animated prop as a .mov with alpha, 4 at a time
cd $(dirname $0); export F=$1 W=$2; shift 2; mkdir -p $W
mov() { ffmpeg -v error -y ${4:+-stream_loop $4} -framerate 30 -i $W/$1/$1_%04d.png -c:v png -pix_fmt rgba $F/$2.mov && rm -r $W/$1; echo "$2 $(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 $F/$2.mov)"; }
one() { n=${1%:*}; if [ $n = floater ]; then python3 -I puppet.py $F $W/floater 1000; mov floater floater x 3; else node props.mjs --name $n --from 0 --to ${1#*:} --dir $W/$n; mov $n $n; fi; }
export -f one mov; L="$*"; printf '%s\n' ${L:-floater:75 globe:225 ring:225 ringv:225 q0:225 q1:225 page:100 capout:70 capland:100 dust:28} | xargs -P 4 -I@ bash -c 'one @'
