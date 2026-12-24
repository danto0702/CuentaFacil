#!/bin/bash
# Renders renders/bateria-documento-vivo.mp4 (1080x1920) and renders/bateria-documento-vivo-horizontal.mp4 (1920x1080, native 3D). Usage: render.sh <tmp dir>
set -e; cd "$(dirname "$0")/.."; T=$1; export NODE_PATH=$(npm root -g); N=$(python3 -c "import json;print(round(json.load(open('tools/timing.json'))['total']*30))")
for f in "v 1080 1920 bateria-documento-vivo" "h 1920 1080 bateria-documento-vivo-horizontal"; do set -- $f; rm -rf $T/$1; Q=$(( (N + 3) / 4 ))
  for k in 0 1 2 3; do node tools/render.js $T/$1 $2 $3 30 $((k * Q)) $(( (k + 1) * Q )) & done; wait
  [ $(ls $T/$1 | wc -l) -eq $N ] || { echo "missing frames in $1"; exit 1; }
  ffmpeg -nostdin -v error -y -framerate 30 -i $T/$1/f%05d.jpg -i renders/audio.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest renders/$4.mp4; echo "$4 ok"
done; rm renders/audio.wav
