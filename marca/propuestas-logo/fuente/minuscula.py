# Wordmark with lowercase i + capital A ("PascaliA"), so the I is no longer read as an l. The flower is untouched.
# python3 fuente/minuscula.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs i-minuscula
import re, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = f'{D}/../kit-marca-pascalia'
f = TTFont(f'{K}/fuentes/montserrat-latin-800-normal.woff2'); gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm
def text(s, x, base, size=72, track=-.03):
    d = []; sc = size / upm
    for ch in s:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs); gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x, base))); d.append(pen.getCommands()); x += f['hmtx'][g][0] * sc + track * size
    return ' '.join(d), x
os.makedirs(f'{D}/i-minuscula', exist_ok=True); S = {}
for kind, x0, base, h in (('logo-horizontal', 114, 76, 100), ('logo-vertical', None, 236, 256), ('wordmark', 0, 58, 76)):
    for var in ('', '-blanco', '-una-tinta'):
        s = open(f'{K}/logos/{kind}{var}.svg').read(); tail = re.findall(r'<path fill="(#\w+)" d="M[^"]*"/>', s)[-2:]
        W0 = float(re.search(r'viewBox="0 0 ([\d.]+)', s)[1]); end = text('iA', text('Pascal', 0, 0)[1], 0)[1] + .03 * 72
        W = {'logo-horizontal': 114 + end + 4, 'wordmark': end + 2}.get(kind, W0); x = (W - end) / 2 if x0 is None else x0
        a, x1 = text('Pascal', x, base); b, _ = text('iA', x1, base)
        body = re.sub(r'(<path fill="#\w+" d="M[^"]*"/>\s*){1,2}</svg>', '', s)
        assert body != s and len(tail) in (1, 2)
        body = body + f'<path fill="{tail[0]}" d="{a}"/><path fill="{tail[-1]}" d="{b}"/>\n</svg>\n'
        S[kind + var] = body.replace('PascalIA', 'PascaliA').replace(f'viewBox="0 0 {W0:.0f} ', f'viewBox="0 0 {W:.0f} ').replace(f'width="{W0:.0f}"', f'width="{W:.0f}"', 1)
        open(f'{D}/i-minuscula/{kind}{var}.svg', 'w').write(S[kind + var])
new = lambda n, w: f'<img src="../i-minuscula/{n}.svg" style="width:{w}px">'
old = lambda n, w: f'<img src="../../kit-marca-pascalia/logos/{n}.svg" style="width:{w}px">'
def row(t, fn, name): return f'<section><h2>{t}</h2><div class="r"><div class="c" style="flex:1.7">{fn("logo-horizontal", 640)}</div><div class="c">{fn("logo-horizontal-una-tinta", 360)}</div></div></section>'
css = f"@font-face{{font-family:M;font-weight:800;src:url(../../kit-marca-pascalia/fuentes/montserrat-latin-800-normal.woff2)}}@font-face{{font-family:M;font-weight:600;src:url(../../kit-marca-pascalia/fuentes/montserrat-latin-600-normal.woff2)}}*{{box-sizing:border-box;margin:0}}body{{font:600 24px M;color:#1f1f1f;background:#fff;padding:60px 70px}}h1{{font:800 52px M;letter-spacing:-.02em}}h2{{font:600 26px M;margin:44px 0 16px}}.r{{display:flex;gap:24px}}.c{{flex:1;height:230px;border-radius:24px;box-shadow:inset 0 0 0 2px #e9e9e9;display:flex;align-items:center;justify-content:center;gap:44px}}"
open(f'{D}/fuente/i-minuscula.html', 'w').write(f'''<!doctype html><meta charset="utf-8"><style>{css}</style><h1>El nombre con «i» minúscula y «A» mayúscula</h1>{row("Hoy", old, "")}{row("Propuesta 2027", new, "")}
<h2>La propuesta en otros usos</h2><div class="r"><div class="c" style="height:340px;background:#1f1f1f">{new("logo-horizontal-blanco", 380)}</div><div class="c" style="height:340px;background:#FFF8E1">{new("logo-vertical", 210)}</div><div class="c" style="height:340px;flex-direction:column;gap:34px">{new("logo-horizontal", 240)}{new("logo-horizontal", 160)}{new("logo-horizontal", 120)}</div></div>
<h2>Escrito en un texto corriente (Arial)</h2><div class="r" style="font:400 44px Arial,'Liberation Sans'"><div class="c" style="height:130px">Escríbele a PascalIA</div><div class="c" style="height:130px">Escríbele a PascaliA</div></div>''')
