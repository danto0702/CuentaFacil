#!/bin/bash
# render.sh <w> <h> <name>: 4 parallel workers -> renders/<name>.mp4 (needs renders/audio.wav from tools/sonido.py)
set -e; cd "$(dirname "$0")/.."; export NODE_PATH=$(npm root -g); F=$(mktemp -d); N=$(python3 -c "import json;print(round(json.load(open('tools/timing.json'))['total']*30))"); K=$(((N+3)/4))
for i in 0 1 2 3; do node tools/render.js $F $1 $2 30 $((i*K)) $(((i+1)*K)) & done; wait
[ $(ls $F | wc -l) = $N ] || { echo "faltan cuadros"; exit 1; }
ffmpeg -v error -y -framerate 30 -i $F/f%05d.jpg -i renders/audio.wav -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000 -c:v libx264 -preset medium -crf 21 -maxrate 11M -bufsize 22M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest renders/$3.mp4; rm -r $F; ls -la renders/$3.mp4
