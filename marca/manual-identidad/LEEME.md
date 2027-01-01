# Manual de identidad corporativa de PascaliA (versión 4, 2027)

- `Manual-de-identidad-PascaliA.pdf`: el manual, 70 páginas horizontales con proporción A4.
- `generar.py` crea `manual.html` a partir de los archivos de `../kit-marca-pascalia`; `pdf.cjs` lo convierte en PDF y revisa que nada se desborde.

Para actualizarlo: `pip install segno && python3 generar.py && python3 aligera.py && NODE_PATH=$(npm root -g) node pdf.cjs`

Por confirmar con el dueño: los valores CMYK son calculados y los Pantone (7548 C y 419 C) son aproximados, falta la prueba de imprenta. Son propuestas nuevas las guías de fotografía, papelería, uniformes, objetos y marcas aliadas, y los tamaños mínimos del logo vertical y del símbolo impreso.

Versión liviana para Drive (menos de 7,5 MB): después de `pdf.cjs`, corre `python liviano.py` (necesita pikepdf y pillow). Solo recomprime las fotos.
