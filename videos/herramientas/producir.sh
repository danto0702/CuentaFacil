#!/bin/bash
# Renders one week-series project: build -> music -> vertical -> loudness -> horizontal. Usage (from videos/): producir.sh <project> <key shift> "<horizontal title>"
set -e; P=$1; python3 $P/tools/build.py; python3 herramientas/musica_semana.py $P $2 >/dev/null; python3 $P/tools/build.py >/dev/null
(cd $P && npx --yes hyperframes@0.8.173 render --workers 2 --quiet -o renders/raw.mp4 </dev/null 2>&1 | tail -2
 ffmpeg -nostdin -v error -y -i renders/raw.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 renders/$P.mp4; rm renders/raw.mp4)
python3 herramientas/horizontal.py $P "$3" "Trucos de IA para negocios y contratistas"; echo "$P LISTO"
