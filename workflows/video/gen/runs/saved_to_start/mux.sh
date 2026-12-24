#!/bin/bash
# mux.sh <all.mp4> <mix.wav> <out.mp4>
ffmpeg -v error -y -i $1 -i $2 -map 0:v -map 1:a -vf "scale=in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709" -c:v libx264 -crf 15 -preset slow -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart $3
