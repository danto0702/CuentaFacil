# Cómo se generan las piezas

1. `pip install segno && python3 piezas.py && NODE_PATH=$(npm root -g) node render.cjs [filtro] && python3 recorta.py` crea los PNG y los PDF (`recorta.py` usa pypdf).
2. `NODE_PATH=$(npm root -g) node salvapantallas.cjs` crea el video (usa ffmpeg).
3. `pip install bpy` en Python 3.11 o 3.13 y `PY=python ./mockups.sh` crea los mockups con Blender. Para un borrador rápido: `python mockups.py valla .5 24 /tmp/salida`.

`tex/` y `piezas.json` son temporales. El orden importa: los mockups usan las piezas ya generadas.
