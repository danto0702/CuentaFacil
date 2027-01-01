# Draws every PascaliA logo SVG of the kit as plain outlines (no masks, no strokes): logos.py <kit folder>. Needs fonttools, brotli, skia-pathops.
# Flower: proposal A (six petals, six straight lines, six nodes, cut out so the background shows). Word: Montserrat 800 with a lower i and dot.
import math, sys, pathops
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.misc.transform import Transform
K = sys.argv[1]; Y, G, W = '#FFC107', '#1F1F1F', '#FFFFFF'
LINE, NODE, NODE_AT, HUB = 7, 11, 64, 15   # line width, node radius, node distance, centre radius (224 grid)
STEM, DOT = 6, 4.3                         # how much the i stem and its dot go down, at size 72
f = TTFont(f'{K}/fuentes/montserrat-latin-800-normal.woff2'); gs, cmap, upm, hmtx = f.getGlyphSet(), f.getBestCmap(), f['head'].unitsPerEm, f['hmtx']
num = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.') if '.' in f'{v:.3f}' else str(v)
def svgpath(draw, t=(1, 0, 0, 1, 0, 0)): p = SVGPathPen(None, ntos=num); draw(TransformPen(p, t)); return p.getCommands()
def petal(p): p.moveTo((0, 6)); p.curveTo((46, -30), (44, -80), (0, -108)); p.curveTo((-44, -80), (-46, -30), (0, 6)); p.closePath()
def circle(cx, cy, r):
    k = r * .5522847
    def d(p):
        p.moveTo((cx, cy - r)); p.curveTo((cx + k, cy - r), (cx + r, cy - k), (cx + r, cy)); p.curveTo((cx + r, cy + k), (cx + k, cy + r), (cx, cy + r))
        p.curveTo((cx - k, cy + r), (cx - r, cy + k), (cx - r, cy)); p.curveTo((cx - r, cy - k), (cx - k, cy - r), (cx, cy - r)); p.closePath()
    return d
def bar(w, a, b):
    def d(p): p.moveTo((-w/2, -a)); p.lineTo((-w/2, -b)); p.lineTo((w/2, -b)); p.lineTo((w/2, -a)); p.closePath()
    return d
def union(shapes, each=range(0, 360, 60)):
    q = pathops.Path()
    for s in shapes:
        for a in each: s(TransformPen(q.getPen(), Transform().rotate(math.radians(a))))
    q.simplify(); return q
petals = union([petal]); cut = union([bar(LINE, 0, NODE_AT), circle(0, -NODE_AT, NODE), circle(0, 0, HUB)])
flower = pathops.op(petals, cut, pathops.PathOp.DIFFERENCE)
flor = lambda x, y, s: svgpath(flower.draw, (s/224, 0, 0, s/224, x + s/2, y + s/2))
def word(s, size, x0, base, track=-.03):
    sc = size / upm; x = x0; d = []
    for ch in s:
        g = cmap[ord(ch)]; rec = pathops.Path(); gs[g].draw(rec.getPen(glyphSet=gs))
        if ch == 'i':  # contours: stem (bottom at 0) and dot; y grows upwards in font units
            u = 72 / upm; out = pathops.Path()
            for c in rec.contours:
                dot = c.bounds[1] > 100; top = c.bounds[3]; pen = out.getPen()
                for verb, pts in c.segments:
                    pts = [(px, py - DOT / u) if dot else (px, py - STEM / u if py == top else py) for px, py in pts]; getattr(pen, verb)(*pts)
            rec = out
        d.append(svgpath(rec.draw, (sc, 0, 0, -sc, x, base))); x += hmtx[g][0] * sc + track * size
    return ' '.join(d), x - track * size
def write(name, body, w, h, label='PascaliA', box=None):
    open(f'{K}/logos/{name}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box or f"0 0 {w:.0f} {h:.0f}"}" width="{w:.0f}" height="{h:.0f}" role="img" aria-label="{label}">\n{body}\n</svg>\n')
path = lambda c, d: f'<path fill="{c}" d="{d}"/>'
S = 72; end = word('iA', S, word('Pascal', S, 0, 0)[1] - .03 * S, 0)[1]
def name(x, base, ink, ia): a, x1 = word('Pascal', S, x, base); return path(ink, a) + '\n' + path(ia, word('iA', S, x1 - .03 * S, base)[0])
for v, ink, ia, fl in (('', G, Y, Y), ('-blanco', W, Y, Y), ('-una-tinta', G, G, G)):
    write(f'logo-horizontal{v}', path(fl, flor(0, 0, 100)) + '\n' + name(114, 76, ink, ia), 114 + end + 4, 100)
    V = 323; write(f'logo-vertical{v}', path(fl, flor((V - 160) / 2, 0, 160)) + '\n' + name((V - end) / 2, 236, ink, ia), V, 256)
    write(f'wordmark{v}', name(0, 58, ink, ia), end + 2, 76)
c = svgpath(flower.draw)
for n in ('flor', 'flor-sobre-oscuro', 'favicon'): write(n, path(Y, c), 224, 224, 'Flor de PascaliA', '-112 -112 224 224')
inner = union([bar(2.5, 0, NODE_AT), circle(0, -NODE_AT, 7), circle(0, 0, 9)])
write('flor-contorno', f'<path fill="none" stroke="#D9D4C7" stroke-width="2.5" stroke-linejoin="round" d="{svgpath(petals.draw)}"/>\n' + path('#D9D4C7', svgpath(inner.draw)), 224, 224, 'Flor de PascaliA', '-112 -112 224 224')
print('ok')
