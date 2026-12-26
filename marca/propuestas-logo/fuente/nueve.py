# One sheet with versions 13-21, read from their SVG files. python3 fuente/nueve.py ; node fuente/pro.cjs las-nueve
import os, re
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = {13: 'Calada', 14: 'Que brota', 15: 'En dos capas', 16: 'Con luz', 17: 'De trazo grueso', 18: 'Emblema', 19: 'Flor sobre flor', 20: 'Conectada', 21: 'En grafito'}
im = lambda k, n: f'<img src="../pro-{k}/{n}.svg">'
F = '../../kit-marca-pascalia/fuentes/montserrat-latin-800-normal.woff2'
open(f'{D}/fuente/las-nueve.html', 'w').write(f'<!doctype html><meta charset="utf-8"><style>@font-face{{font-family:M;font-weight:800;src:url({F})}}*{{box-sizing:border-box;margin:0}}body{{width:1600px;padding:56px 70px;font:800 27px M;color:#1F1F1F}}h1{{font-size:50px;letter-spacing:-.02em;margin-bottom:36px}}.g{{display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px}}.a,.b{{height:170px;display:flex;align-items:center;justify-content:center}}.a{{border:2px solid #E9E9E9;border-bottom:0;border-radius:24px 24px 0 0;margin-top:12px}}.b{{background:#1F1F1F;border-radius:0 0 24px 24px}}img{{width:350px}}</style><h1>Las nueve que parten de tu flor</h1><div class="g">' + ''.join(f'<div>{k} · {n}<div class="a">{im(k, "logo-horizontal")}</div><div class="b">{im(k, "logo-horizontal-blanco")}</div></div>' for k, n in N.items()) + '</div>')
