# Versions 16-18: today's flower with light, as a bold line, and as an emblem.
# Usage: python3 fuente/pro2.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs 16 17 18 comparacion-8
from pro import *
PT = 'M0,4 C46,-28 45,-79 0,-108 C-45,-79 -46,-28 0,4Z'
def plant(sm, k=1):  # today's plant: five leaf loops, nodes and stem, bolder and centred on each petal
    if sm: return at('<path d="M0,-8V-58" stroke="#000" stroke-width="10"/><circle cy="-66" r="13"/>', FIVE) + '<path d="M0,0V72" stroke="#000" stroke-width="10" stroke-linecap="round"/><circle r="15"/>'
    leaf = 'M0,-18 C15,-31 14,-47 0,-60 C-14,-47 -15,-31 0,-18Z'
    return at(f'<path d="{leaf}" fill="none" stroke="#000" stroke-width="{6.5*k}" stroke-linejoin="round"/><circle cy="-67" r="{10.5*k}"/>', FIVE) + f'<path d="M0,0V76" stroke="#000" stroke-width="{7*k}" stroke-linecap="round"/><circle r="{11*k}"/>'
def m16(y, ink, sm=False):  # light: every petal goes from deep amber at the heart to bright yellow at the tip
    if y != Y: return cut(f'<g fill="{y}">{SIX(PT)}</g>', plant(sm))
    i = uid(); g = f'<radialGradient id="{i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="108"><stop offset=".12" stop-color="#FF9800"/><stop offset=".55" stop-color="#FFB908"/><stop offset="1" stop-color="#FFD54F"/></radialGradient>'
    return cut(f'<g fill="url(#{i})">{SIX(PT)}</g>', plant(sm), g)
def m17(y, ink, sm=False):  # bold line: the outline of the flower and the plant, all with one single stroke width
    w = 13 if sm else 10; i = uid(); P = 'M0,4 C41,-26 41,-72 0,-96 C-41,-72 -41,-26 0,4Z'
    ring = f'<mask id="{i}" maskUnits="userSpaceOnUse" x="-116" y="-116" width="232" height="232"><g fill="#fff" stroke="#fff" stroke-width="{2*w}" stroke-linejoin="round">{SIX(P)}</g><g fill="#000">{SIX(P)}</g></mask>'
    d = 13 if sm else 11.5; side = lambda m: f'<path d="M0,0 C{m*2},-21 {m*20},-29 {m*47},-29"/><path d="M0,58 C{m*2},37 {m*20},29 {m*47},29"/>'
    h = f'<g stroke="{y}" stroke-width="{w}" stroke-linecap="round" fill="none"><path d="M0,-54V98"/>{side(-1)}{side(1)}</g><g fill="{y}"><circle cy="-56" r="{d}"/>' + ''.join(f'<circle cx="{m*49}" cy="{v}" r="{d}"/>' for m in (-1, 1) for v in (-29, 29)) + '</g>'
    return f'<defs>{ring}</defs><rect x="-116" y="-116" width="232" height="232" fill="{y}" mask="url(#{i})"/>{h}'
def m18(y, ink, sm=False):  # emblem: the flower inside a solid disc that flips with the background
    disc, fl = (G, Y) if (y == Y and ink == G) else (Y, G) if y == Y else (y, None)
    f = f'<g transform="scale(.76)">%s</g>'
    if fl: return f'<circle r="108" fill="{disc}"/>' + f % cut(f'<g fill="{fl}">{SIX(PT)}</g>', plant(sm, 1.12))
    i = uid(); j = uid()  # one ink: the disc is cut by the flower and the plant is left in ink
    return f'<defs><mask id="{i}" maskUnits="userSpaceOnUse" x="-112" y="-112" width="224" height="224"><circle r="108" fill="#fff"/><g transform="scale(.76)"><g fill="#000">{SIX(PT)}</g><g fill="#fff">{plant(sm, 1.12).replace("#000", "#fff")}</g></g></mask></defs><circle r="108" fill="{y}" mask="url(#{i})"/>'
M2 = {'16': (m16, 700, 700), '17': (m17, 600, 600), '18': (m18, 700, 700)}
N2 = {'16': ('Con luz', 'Es tu flor de hoy, con las hojitas, los nodos y el tallo más firmes. El amarillo nace profundo en el centro y se aclara hacia las puntas.'),
      '17': ('De trazo grueso', 'El contorno de la flor, el tallo y los nodos llevan el mismo grosor de línea. La letra va a juego, sin contrastes.'),
      '18': ('Emblema', 'Tu flor completa dentro de un círculo sólido. El círculo cambia con el fondo, así que siempre contrasta.')}
def ic2(k, y=Y, ink=G, small=False): return svg(M2[k][0](y, ink, small), 224, 224, '-112 -112 224 224')
def ho2(k, ink, y=Y):
    m, w1, w2 = M2[k]; S = 66; p1, x1 = word('Pascal', S, 124, 73.2, w1, -.018); p2, x2 = word('IA', S, x1 + 2.2, 73.2, w2, -.018)
    return svg(f'<g transform="translate(50 50) scale(.46)">{m(y, ink)}</g><path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/>', x2 + 3, 100)
def make(name, title):  # SVG files, one board per version and the comparison board
  for k in M2:
      o = f'{D}/pro-{k}'; os.makedirs(o, exist_ok=True)
      for n_, s in (('logo-horizontal', ho2(k, G)), ('logo-horizontal-blanco', ho2(k, W)), ('logo-una-tinta', ho2(k, G, G)), ('simbolo', ic2(k)), ('simbolo-sobre-oscuro', ic2(k, ink=W)), ('simbolo-pequeno', ic2(k, small=True))): open(f'{o}/{n_}.svg', 'w').write(s + '\n')
      app = lambda bg: f'<div class="app" style="background:{bg};{"border:2px solid #E9E9E9" if bg == W else ""}">{ic2(k, ink=G if bg == W else W)}</div>'
      sm = ''.join(f'<div class="t"><div style="width:{s}px;margin:0 auto 12px">{ic2(k, small=s < 40)}</div>{s} px</div>' for s in (80, 48, 32, 16))
      open(f'{D}/fuente/{k}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div class="top"><div class="n">{k}</div><div><h1>{N2[k][0]}</h1><p>{N2[k][1]}</p></div></div><div class="g"><div class="c l"><div class="h">{ho2(k, G)}</div></div><div class="c d"><div class="h">{ho2(k, W)}</div></div><div class="c k">{app(W)}{app(G)}</div><div class="c l">{sm}<div style="width:230px">{ho2(k, G, G)}</div></div></div>')
  open(f'{D}/fuente/{name}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>{title}</h1></div>' + big('Hoy', flor[0], *cur) + ''.join(big(f'{k} · {N2[k][0]}', ic2(k), ho2(k, G), ho2(k, W)) for k in M2))
if __name__ == '__main__': make('comparacion-8', 'Tu flor de siempre: tres opciones más')
