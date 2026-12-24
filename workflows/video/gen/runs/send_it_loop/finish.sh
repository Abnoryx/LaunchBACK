#!/bin/bash
# finish.sh <base.mp4 from the engine, 122 frames> <dir with cards_NNN.png> <out.mp4> : sheets over the scene, BT.601 -> BT.709, muted
W=$(ffprobe -v error -show_entries stream=width -of csv=p=0 $1)
ffmpeg -v error -y -i $1 -framerate 30 -start_number 72 -i $2/cards_%03d.png -filter_complex "[0:v]scale=in_color_matrix=bt601,format=gbrp[b];[1:v]setpts=PTS+72/30/TB,format=gbrap[c];[b][c]overlay=eof_action=pass:format=gbrp,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709" -an -r 30 -c:v libx264 -crf 14 -preset slow -movflags +faststart $3
