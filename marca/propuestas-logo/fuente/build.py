# Draws the three PascalIA logo proposals (SVG) and their comparison boards (HTML). Usage: python3 fuente/build.py ; then node fuente/png.cjs
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = os.path.join(D, '..', 'kit-marca-pascalia')
f = TTFont(f'{K}/fuentes/montserrat-latin-800-normal.woff2'); gs, cmap, upm, hm = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm, f['hmtx']
Y, G, W = '#FFC107', '#1F1F1F', '#FFFFFF'
def text(s, size, x, base, track=-.03):
    k = size / upm; d = []
    for ch in s:
        g = cmap[ord(ch)]; p = SVGPathPen(gs); gs[g].draw(TransformPen(p, (k, 0, 0, -k, x, base))); d.append(p.getCommands()); x += hm[g][0] * k + track * size
    return ' '.join(d), x - track * size
n = [0]
def uid(): n[0] += 1; return f'm{n[0]}'
six = lambda el, skip=(): ''.join(f'<g transform="rotate({a})">{el}</g>' for a in range(0, 360, 60) if a not in skip)
# A: same flower, six veins and nodes aligned with the six petals, cut through so any background shows
def mark_a(ink, y=Y):
    i = uid(); petal = '<path d="M0,6 C46,-30 44,-80 0,-108 C-44,-80 -46,-30 0,6Z"/>'
    return f'<defs><mask id="{i}" maskUnits="userSpaceOnUse" x="-112" y="-112" width="224" height="224"><rect x="-112" y="-112" width="224" height="224" fill="#fff"/><g stroke="#000" stroke-width="7" stroke-linecap="round">{six("<path d=\'M0,0V-62\'/>")}</g>{six("<circle cy=\'-64\' r=\'11\'/>")}<circle r="15"/></mask></defs><g fill="{y}" mask="url(#{i})">{six(petal)}</g>'
# B: flower as the dial of the Pascaline: six rounded petals around a hub, one of them turned on
def mark_b(ink, y=Y):
    petal = '<path d="M-9,-31 L-24,-66 A25.5,25.5 0 1 1 24,-66 L9,-31 A33,33 0 0 0 -9,-31Z" stroke-width="7" stroke-linejoin="round"/>'
    return f'<g transform="scale(1.02)"><g fill="{y}" stroke="{y}">{six(petal, (60,))}</g><g transform="rotate(60)" fill="{ink}" stroke="{ink}">{petal}</g><circle r="18" fill="{ink}"/></g>'
# C: the P that blooms: the stem of the letter is the stem of the flower
def mark_c(ink, y=Y):
    i = uid(); petal = '<path d="M0,4 C33,-20 40,-58 0,-84 C-40,-58 -33,-20 0,4Z"/>'
    return f'<defs><mask id="{i}" maskUnits="userSpaceOnUse" x="-120" y="-120" width="260" height="260"><rect x="-120" y="-120" width="260" height="260" fill="#fff"/><rect x="-120" y="-120" width="99" height="240"/><circle cx="32" cy="-26" r="17"/></mask></defs><g mask="url(#{i})"><g transform="translate(32 -26) rotate(30)" fill="{y}">{six(petal)}</g></g><path d="M-76,-103 H-30 V103 H-76Z" fill="{ink}"/>'
MARK = {'a': mark_a, 'b': mark_b, 'c': mark_c}
def svg(body, w, h, vb=None): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb or f"0 0 {w:.1f} {h:.1f}"}" role="img" aria-label="PascalIA">{body}</svg>'
def icon(k, ink, y=Y): return svg(MARK[k](ink, y), 224, 224, '-92 -112 224 224' if k == 'c' else '-112 -112 224 224')
def horiz(k, ink, y=Y, on=G):
    S = 72
    if k == 'c':  # the mark is the first letter of the word
        s = .3; base = 78; m = f'<g transform="translate({78*s:.1f} {base-103*s:.1f}) scale({s})">{mark_c(ink, y)}</g>'; x0 = 56
        p1, x1 = text('ascal', S, x0, base); p2, x2 = text('IA', S, x1 - .03 * S, base)
        return svg(m + f'<path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/>', x2 + 3, 96)
    m = f'<g transform="translate(50 50) scale(.446)">{MARK[k](ink, y)}</g>'; p1, x1 = text('Pascal', S, 116, 76)
    if k == 'b':
        p2, x2 = text('IA', 58, x1 + 20, 71); return svg(m + f'<path fill="{ink}" d="{p1}"/><rect x="{x1+7:.1f}" y="19" width="{x2-x1+6:.1f}" height="62" rx="15" fill="{y}"/><path fill="{on}" d="{p2}"/>', x2 + 14, 100)
    p2, x2 = text('IA', S, x1 - .03 * S, 76); return svg(m + f'<path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/>', x2 + 3, 100)
NAME = {'a': ('A', 'La flor-red, afinada'), 'b': ('B', 'La flor Pascalina'), 'c': ('C', 'La P que florece')}
WHY = {'a': 'La flor de hoy, corregida: seis trazos y seis nodos, uno por pétalo, y el centro limpio. Nadie tiene que volver a aprender la marca.',
       'b': 'Los pétalos giran como el dial de la Pascalina, la calculadora que Pascal inventó para aliviar el trabajo de su padre. El pétalo distinto es el paso que ya hicimos por ti.',
       'c': 'El tallo de la flor es el palo de la P. Letra y símbolo son una sola pieza, y la P sola sirve de ícono.'}
for k in 'abc':
    o = f'{D}/{NAME[k][0]}'; os.makedirs(o, exist_ok=True)
    for name, s in (('logo-horizontal', horiz(k, G)), ('logo-horizontal-blanco', horiz(k, W)), ('logo-una-tinta', horiz(k, G, G, W)), ('simbolo', icon(k, G)), ('simbolo-sobre-oscuro', icon(k, W))): open(f'{o}/{name}.svg', 'w').write(s + '\n')
CSS = '''@font-face{font-family:M;font-weight:800;src:url("../kit-marca-pascalia/fuentes/montserrat-latin-800-normal.woff2")}@font-face{font-family:I;src:url("../kit-marca-pascalia/fuentes/inter-latin-400-normal.woff2")}
*{margin:0;box-sizing:border-box}body{width:1600px;background:#fff;color:#1F1F1F;font:400 27px/1.45 I}svg{display:block}h1{font:800 54px/1.1 M;letter-spacing:-.02em}
.top{display:flex;gap:30px;align-items:center;padding:56px 70px 40px}.n{flex:none;width:92px;height:92px;border-radius:50%;background:#FFC107;display:grid;place-items:center;font:800 50px/1 M}.top p{max-width:1220px;color:#5C5C5C;margin-top:10px}
.g{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:0 70px 60px}.c{height:330px;border-radius:28px;display:flex;align-items:center;justify-content:center;gap:36px}.l{border:2px solid #E9E9E9}.d{background:#1F1F1F}.k{background:#FFF8E1}.t{flex:none}.c .h{width:560px}.t{font-size:22px;color:#5C5C5C;text-align:center}.app{width:180px;height:180px;border-radius:42px;padding:26px}'''
def tile(k):
    app = lambda bg, ink: f'<div class="app" style="background:{bg};{"border:2px solid #E9E9E9" if bg == W else ""}">{icon(k, ink)}</div>'
    small = ''.join(f'<div class="t"><div style="width:{s}px;margin:0 auto 12px">{icon(k, G)}</div>{s} px</div>' for s in (80, 48, 32, 16))
    return f'<div class="g"><div class="c l"><div class="h">{horiz(k, G)}</div></div><div class="c d"><div class="h">{horiz(k, W)}</div></div><div class="c k">{app(W, G)}{app(G, W)}</div><div class="c l">{small}<div style="width:230px">{horiz(k, G, G, W)}</div></div></div>'
for k in 'abc': open(f'{D}/fuente/{NAME[k][0]}.html', 'w').write(f'<meta charset="utf-8"><base href="../fuente/"><style>{CSS.replace("../kit", "../../kit")}</style><div class="top"><div class="n">{NAME[k][0]}</div><div><h1>{NAME[k][1]}</h1><p>{WHY[k]}</p></div></div>{tile(k)}')
cur = open(f'{K}/logos/logo-horizontal.svg').read(), open(f'{K}/logos/logo-horizontal-blanco.svg').read()
row = lambda t, a, b: f'<div class="t" style="text-align:left;font:800 30px M;color:#1F1F1F;padding:0 70px 16px">{t}</div><div class="g" style="padding-bottom:36px"><div class="c l" style="height:230px"><div class="h" style="width:520px">{a}</div></div><div class="c d" style="height:230px"><div class="h" style="width:520px">{b}</div></div></div>'
open(f'{D}/fuente/comparacion.html', 'w').write(f'<meta charset="utf-8"><style>{CSS.replace("../kit", "../../kit")}</style><div style="padding:56px 70px 36px"><h1>Logo de PascalIA: hoy y tres propuestas</h1></div>' + row('Hoy', *cur) + ''.join(row(f'{NAME[k][0]} · {NAME[k][1]}', horiz(k, G), horiz(k, W)) for k in 'abc'))
print('ok')
