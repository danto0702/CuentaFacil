#!/bin/bash
# Scaffolds a week-series project from an existing one. Usage: nuevo.sh <project>   (run from videos/)
set -e; B=short-estafas; P=$1; mkdir -p $P/{tools,portada,renders,assets/audio/vo}
cp -r $B/assets/{brand,fonts,vendor} $P/assets/; cp $B/{AGENTS.md,CLAUDE.md,hyperframes.json,meta.json,package.json} $P/; [ -f $B/.gitignore ] && cp $B/.gitignore $P/
cp $B/tools/procesar_voz.sh $P/tools/; sed -i "s/$B/$P/g" $P/meta.json $P/package.json $P/AGENTS.md $P/CLAUDE.md
