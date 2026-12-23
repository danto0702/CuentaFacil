#!/bin/bash
# Extracts the platform clips into assets/cuadros/<clip>/f0001.jpg... at 30 fps (ignored by git; the scene draws them on the 3D screens).
cd "$(dirname "$0")/../assets"; for c in plataforma/*.mp4; do n=$(basename $c | cut -c1); mkdir -p cuadros/$n; ffmpeg -nostdin -v error -y -i $c -q:v 2 cuadros/$n/f%04d.jpg & done; wait; du -sh cuadros
