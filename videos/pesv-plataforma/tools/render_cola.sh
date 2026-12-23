#!/bin/bash
# Re-renders only from a given frame on and rebuilds both MP4s. Usage: render_cola.sh <tmp dir with v/ and h/ frames> <first frame>
set -e; cd "$(dirname "$0")/.."; T=$1; A=$2; export NODE_PATH=$(npm root -g); N=$(python3 -c "import json;print(round(json.load(open('tools/timing.json'))['total']*30))"); python3 tools/audio.py
for f in "v 1080 1920 pesv-plataforma" "h 1920 1080 pesv-plataforma-horizontal"; do set -- $f; Q=$(( (N - A + 3) / 4 ))
  for k in 0 1 2 3; do node tools/render.js $T/$1 $2 $3 30 $((A + k * Q)) $(( A + (k + 1) * Q )) & done; wait
  [ $(ls $T/$1 | wc -l) -eq $N ] || { echo "missing frames in $1"; exit 1; }
  ffmpeg -nostdin -v error -y -framerate 30 -i $T/$1/f%05d.jpg -i renders/audio.wav -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:v libx264 -preset medium -crf 19 -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest renders/$4.mp4; echo "$4 ok"
done; rm renders/audio.wav
