#!/bin/bash
# render.sh <engine dir> <scene.json> <footage dir> <out dir> [width|full] : blurred render, 3 at a time (a 4th runs out of memory); finished chunks are kept.
# Blur samples per frame range: most on the Launch (fastest), fewest on the hold.
export E=$(realpath $1) P=$(realpath $2) F=$(realpath $3) W=${5:-480} H=$(cd $(dirname $0); pwd); mkdir -p $4; export O=$(realpath $4)
chunk() { IFS=: read a b n <<< $1; f=$O/c_$(printf %03d $a).mp4; [ -f $f.ok ] && return; sec() { python3 -c "print($1/30)"; }; p=(); [ $W = full ] || p=(--preview $W)
  (cd $E/.. && node $E/render.mjs --project $P --footage $F --comp SV --cache $O/cache --modelopts $H/modelopts.json "${p[@]}" --from $(sec $a) --to $(sec $b) --fps 30 --samples $n --out $f) > $O/$a.log 2>&1
  k=$(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $f); [ "$k" = $((b - a)) ] && touch $f.ok || echo "chunk $a: $k frames, see $O/$a.log"; }
export -f chunk
L=$(python3 - <<'P'
R=[(0,10,1),(10,30,8),(30,72,6),(72,80,4),(80,96,16),(96,114,8),(114,130,3),(130,174,1)]
o=[]
for a,b,n in R:
    s=22 if n==1 else 8 if n<16 else 4
    o+=[(x,min(b,x+s),n) for x in range(a,b,s)]
o.sort(key=lambda c:-(c[1]-c[0])*c[2]); print(*[':'.join(map(str,c)) for c in o])
P
)
printf '%s\n' $L | xargs -P ${JOBS:-3} -I@ bash -c 'chunk @'
for c in $(printf '%s\n' $L | sort -n); do f=$O/c_$(printf %03d ${c%%:*}).mp4; [ -f $f.ok ] || { echo "missing $c"; exit 1; }; echo "file $f"; done > $O/list.txt; ffmpeg -v error -y -f concat -safe 0 -i $O/list.txt -c copy $O/all.mp4; ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $O/all.mp4
