# Traces the flat PascalDent and Kuadra wordmarks from the owner's images into clean SVG. Needs potracer, opencv, numpy.
import cv2, numpy as np, potrace, re
K = '../../kit-marca-pascalia'; S = K + '/sub-marcas'; NV, Y, G = '#00285A', '#FFC107', '#1F1F1F'
def path(mask, ox, oy, s):
    d = ''
    for c in potrace.Bitmap(~mask).trace(turdsize=60, alphamax=1.15, opttolerance=.5):
        f = lambda p: f'{(p.x - ox) * s:.1f} {(p.y - oy) * s:.1f}'; d += 'M' + f(c.start_point)
        for g in c.segments: d += f'L{f(g.c)}L{f(g.end_point)}' if g.is_corner else f'C{f(g.c1)} {f(g.c2)} {f(g.end_point)}'
        d += 'Z'
    return d
wm = open(K + '/logos/wordmark-una-tinta.svg').read(); WM = ''.join(re.findall(r' d="([^"]+)"', wm))
def svg(f, w, h, body, label):
    import os; os.makedirs(os.path.dirname(f'{S}/{f}'), exist_ok=True); open(f'{S}/{f}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">{body}</svg>')
P = lambda d, c: f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>'
# --- PascalDent
im = cv2.imread('originales/pascaldent.jpg').astype(int); ink = im[..., 2] > 128; x0, y0, s = 172, 900, .5; w, h = 858, 222
arc = np.zeros_like(ink); rows = ink.copy(); n, lab, st, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8)); big = [i for i in range(1, n) if st[i, 4] > 2000]
ar = max(big, key=lambda i: st[i, 2]); arc = lab == ar; letters = np.isin(lab, [i for i in big if i != ar and st[i, 1] + st[i, 3] < 1170]); cut = 1130
L = letters.copy(); L[:, cut:] = 0; R = letters.copy(); R[:, :cut] = 0; a, b, c = [path(m, x0, y0, s) for m in (L, R, arc)]
by = lambda col, x, y, k: f'<g transform="translate({x} {y}) scale({k})">' + P(WM, col) + '</g>'
from fontTools.ttLib import TTFont; from fontTools.pens.svgPathPen import SVGPathPen; from fontTools.pens.transformPen import TransformPen
ft = TTFont(K + '/fuentes/montserrat-latin-600-normal.woff2'); gs = ft.getGlyphSet(); pen = SVGPathPen(gs); x = 0
for ch in 'by': g = gs[ft.getBestCmap()[ord(ch)]]; g.draw(TransformPen(pen, (1, 0, 0, 1, x, 0))); x += g.width
BY = pen.getCommands()
for n, (p, q) in {'pascaldent-logo': (Y, NV), 'pascaldent-logo-azul': (NV, NV), 'pascaldent-logo-blanco': ('#FFFFFF', '#FFFFFF'), 'pascaldent-logo-sobre-amarillo': ('#FFFFFF', NV)}.items():
    svg(f'pascaldent/{n}', w, h, P(a, p) + P(b, q) + P(c, q), 'PascalDent')
    svg(f'pascaldent/{n}-firma', w, h + 42, P(a, p) + P(b, q) + P(c, q) + f'<path fill="{q}" transform="translate(272 236) scale(.045 -.045)" d="{BY}"/>' + by(q, 340, 199, .64), 'PascalDent by PascaliA')
# --- Kuadra
im = cv2.imread('originales/kuadra.jpg').astype(int); wh = im[..., 0] > 128; bk = im[..., 2] < 110; x0, y0 = 312, 840; w, h = 714, 268; a, c = path(wh, x0, y0, .5), path(bk, x0, y0, .5)
for n, (p, q) in {'kuadra-palabra-sobre-amarillo': ('#FFFFFF', '#000000'), 'kuadra-palabra': (G, Y), 'kuadra-palabra-blanco': ('#FFFFFF', Y)}.items(): svg(f'kuadra/{n}', w, h, P(a, p) + P(c, q), 'Kuadra')
