# Trims each print PDF to its exact 1:10 size (the browser rounds the page up, which leaves a white hairline). Needs: pip install pypdf
import json
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
for p in json.load(open('piezas.json'))['pieces']:
    if not p['pdf']: continue
    f = f"../../kit-marca-pascalia/{'piezas/' + p['path']}-escala-1-10.pdf"; w = PdfWriter(clone_from=PdfReader(f)); g = w.pages[0]; H = float(g.mediabox.height); x, y = p['w'] / 10 * 72 / 25.4, p['h'] / 10 * 72 / 25.4
    for b in ('mediabox', 'cropbox', 'trimbox', 'bleedbox', 'artbox'): setattr(g, b, RectangleObject((0, H - y, x, H)))
    w.write(f)
