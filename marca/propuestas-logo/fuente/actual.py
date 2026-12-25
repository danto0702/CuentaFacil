# Three refinements of the CURRENT PascalIA logo (same flower, veins, nodes, stem and word). Usage: python3 fuente/actual.py ; then node fuente/png.cjs 1 2 3 comparacion-3
from build import *
MW = {w: TTFont(f'{K}/fuentes/montserrat-latin-{w}-normal.woff2') for w in (700, 800)}
def word(s, size, x, base, w=800, track=-.03):
    F = MW[w]; g_, c_, u, h = F.getGlyphSet(), F.getBestCmap(), F['head'].unitsPerEm, F['hmtx']; k = size / u; d = []
    for ch in s:
        g = c_[ord(ch)]; p = SVGPathPen(g_); g_[g].draw(TransformPen(p, (k, 0, 0, -k, x, base))); d.append(p.getCommands()); x += h[g][0] * k + track * size
    return ' '.join(d), x - track * size
at = lambda el, A: ''.join(f'<g transform="rotate({a})">{el}</g>' for a in A)
ALL, FIVE = range(0, 360, 60), (0, 60, 120, 240, 300)
def cut(body, holes, extra=''):
    i = uid(); return f'<defs>{extra}<mask id="{i}" maskUnits="userSpaceOnUse" x="-112" y="-112" width="224" height="224"><rect x="-112" y="-112" width="224" height="224" fill="#fff"/>{holes}</mask></defs><g mask="url(#{i})">{body}</g>'
PET = 'M0,4 C46,-28 45,-79 0,-108 C-45,-79 -46,-28 0,4Z'
LEAF = 'M0,-13 C15,-27 14,-45 0,-60 C-14,-45 -15,-27 0,-13Z'
def m1(y, small=False):  # faithful: five leaf-shaped veins and the stem, now on the axis of each petal
    sw = 10 if small else 5; vein = f'<path d="M0,-8V-58" stroke="#000" stroke-width="{sw}"/>' if small else f'<path d="{LEAF}" fill="none" stroke="#000" stroke-width="{sw}"/>'
    h = at(vein + f'<circle cy="-66" r="{13 if small else 9}"/>', FIVE) + f'<path d="M0,0V72" stroke="#000" stroke-width="{sw+1}" stroke-linecap="round"/><circle r="{15 if small else 10}"/>'
    return cut(f'<g fill="{y}">{at(f"<path d=\'{PET}\'/>", ALL)}</g>', h)
def m2(y, small=False):  # airy: petals set apart by a fine line, one open leaf and node in each
    P = 'M0,-15 C31,-37 38,-78 0,-108 C-38,-78 -31,-37 0,-15Z'; h = '' if small else at('<path d="M0,-28 C11,-40 11,-52 0,-65 C-11,-52 -11,-40 0,-28Z" fill="none" stroke="#000" stroke-width="4.5"/>', ALL)
    h += at(f'<circle cy="{-68 if small else -70}" r="{13 if small else 8.5}"/>', ALL); return cut(f'<g fill="{y}">{at(f"<path d=\'{P}\'/>", ALL)}<circle r="{11 if small else 9}"/></g>', h)
def m3(y, small=False):  # folded: every petal has a light and a deep half, drawn with the brand gradient tones
    lo, hi = ('#FFB300', '#FFD54F') if y == Y else (y, y); L, R = 'M0,2 C-46,-28 -45,-79 0,-108Z', 'M0,2 C46,-28 45,-79 0,-108Z'
    sw = 9 if small else 5; h = at(f'<path d="M0,0V-60" stroke="#000" stroke-width="{sw}"/><circle cy="-64" r="{13 if small else 9.5}"/>', FIVE) + f'<path d="M0,0V74" stroke="#000" stroke-width="{sw}" stroke-linecap="round"/><circle r="{16 if small else 13}"/>'
    return cut(at(f'<path d="{L}" fill="{hi}"/><path d="{R}" fill="{lo}"/>', ALL) + f'<path d="{L}" fill="{hi}"/>', h)  # last half closes the overlap all the way round
MK = {'1': (m1, 800), '2': (m2, 700), '3': (m3, 800)}
def ico(k, y=Y, small=False): return svg(MK[k][0](y, small), 224, 224, '-112 -112 224 224')
def hor(k, ink, y=Y):  # flower optically centred on the capitals; a hair of air between the l and the I, which look alike
    m, w = MK[k]; S = 72; p1, x1 = word('Pascal', S, 118, 75.5, w); p2, x2 = word('IA', S, x1 + 1.5, 75.5, w)
    return svg(f'<g transform="translate(50 50) scale(.446)">{m(y)}</g><path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/>', x2 + 3, 100)
N = {'1': ('Tu logo, bien dibujado', 'El mismo dibujo de hoy: cinco hojitas con su nodo y el tallo. Ahora cada una cae justo en el centro de su pétalo, el trazo es parejo y el amarillo es pleno.'),
     '2': ('Más ligero', 'Una línea fina separa los pétalos y cada uno lleva su hojita con nodo. La letra es un punto más delgada. Se siente más fino y moderno.'),
     '3': ('Con volumen', 'Cada pétalo tiene una mitad clara y otra más intensa, como si estuviera doblado. Usa los dos tonos del degradado que ya tiene tu marca.')}
css = CSS.replace('../kit', '../../kit')
for k in '123':
    o = f'{D}/actual-{k}'; os.makedirs(o, exist_ok=True)
    for n_, s in (('logo-horizontal', hor(k, G)), ('logo-horizontal-blanco', hor(k, W)), ('logo-una-tinta', hor(k, G, G)), ('simbolo', ico(k)), ('simbolo-pequeno', ico(k, small=True))): open(f'{o}/{n_}.svg', 'w').write(s + '\n')
    app = lambda bg: f'<div class="app" style="background:{bg};{"border:2px solid #E9E9E9" if bg == W else ""}">{ico(k)}</div>'
    sm = ''.join(f'<div class="t"><div style="width:{s}px;margin:0 auto 12px">{ico(k, small=s < 40)}</div>{s} px</div>' for s in (80, 48, 32, 16))
    open(f'{D}/fuente/{k}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div class="top"><div class="n">{k}</div><div><h1>{N[k][0]}</h1><p>{N[k][1]}</p></div></div><div class="g"><div class="c l"><div class="h">{hor(k, G)}</div></div><div class="c d"><div class="h">{hor(k, W)}</div></div><div class="c k">{app(W)}{app(G)}</div><div class="c l">{sm}<div style="width:230px">{hor(k, G, G)}</div></div></div>')
flor = [open(f'{K}/logos/{x}.svg').read() for x in ('flor', 'flor-sobre-oscuro')]
big = lambda t, a, b, c: f'<div style="font:800 30px M;padding:0 70px 16px">{t}</div><div style="display:grid;grid-template-columns:300px 1fr 1fr;gap:24px;padding:0 70px 36px"><div class="c k" style="height:260px"><div style="width:200px">{a}</div></div><div class="c l" style="height:260px"><div style="width:460px">{b}</div></div><div class="c d" style="height:260px"><div style="width:460px">{c}</div></div></div>'
open(f'{D}/fuente/comparacion-3.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>Tu logo actual, mejor estilizado</h1></div>' + big('Hoy', flor[0], *cur) + ''.join(big(f'{k} · {N[k][0]}', ico(k), hor(k, G), hor(k, W)) for k in '123'))
