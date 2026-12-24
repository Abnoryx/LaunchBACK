#!/bin/bash
# finish.sh <render.mp4|.png> <tex dir> <reel.mp3|-> <out> : the reel's own finishing pass (lib/noupfront/batch/final): grunge soft light 45 %, smoke screen 7 %, vignette PI/4.4, luma grain 13 at 1080p (7 at 480p, same look), reel audio 26.36-28.60 s
SZ=$(ffprobe -v error -select_streams v -show_entries stream=width,height -of csv=p=0:s=x $1)
C="scale=in_color_matrix=bt601:out_range=full,format=gbrp"; [[ $1 = *.png ]] && C="format=gbrp"
FX="[0:v]${C}[v];[1:v]scale=${SZ/x/:},format=gbrp[g];[2:v]crop=iw:ih/3:0:0,scale=${SZ/x/:},format=gbrp[s];[v][g]blend=all_mode=softlight:all_opacity=${G:-.45}:shortest=1[a];[a][s]blend=all_mode=screen:all_opacity=.07:shortest=1[b];[b]format=yuv444p,vignette=${VG:-PI/4.4},noise=c0s=${GR:-7}:c0f=t"
if [[ $4 = *.png ]]; then ffmpeg -v error -y -i $1 -i $2/grunge.png -i $2/smoke.png -filter_complex "$FX" -frames:v 1 $4
else ffmpeg -v error -y -i $1 -loop 1 -i $2/grunge.png -loop 1 -i $2/smoke.png -ss 26.36 -t 2.24 -i "$3" -filter_complex "$FX,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709[o]" -map "[o]" -map 3:a -frames:v 56 -c:v libx264 -crf 15 -preset slow -c:a aac -b:a 256k -movflags +faststart $4; fi
