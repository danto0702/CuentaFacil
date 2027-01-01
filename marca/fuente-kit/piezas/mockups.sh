#!/bin/sh
# Renders every mockup at full quality. PY=python-with-bpy ./mockups.sh
for s in papeleria pantallas objetos evento fachada valla pasacalle; do ${PY:-python3} mockups.py $s 1 64 > /tmp/mockup-$s.log 2>&1 && echo "$s listo" || { echo "$s FALLÓ"; tail -3 /tmp/mockup-$s.log; }; done
