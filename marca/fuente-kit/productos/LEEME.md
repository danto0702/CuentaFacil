# Imágenes de producto

`originales/` guarda las imágenes que entregó el dueño, con el logo anterior. En orden:

1. `node logos.cjs` prepara los logos actuales (`.logo/`, temporal).
2. `python3 actualiza_logo.py` cambia el logo anterior por el actual en íconos y perfiles (opencv, numpy).
3. `python3 vectoriza.py` redibuja PascalDent y Kuadra en SVG (potracer, opencv, fonttools).
4. `node png.cjs` exporta esos SVG a PNG transparente.

Los fondos de pantalla se generan en `../piezas`.

`actualiza_pascal.py` pone el logo actual en la hoja de personaje y el avatar de `graficos/pascal/`, y recorta de la hoja el panel, el rostro y el guiño.
