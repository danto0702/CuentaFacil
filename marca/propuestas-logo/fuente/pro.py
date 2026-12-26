# Three more versions that keep the CURRENT flower (six petals, five leaf veins with nodes, stem) with a more professional finish.
# Usage: python3 fuente/pro.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs
from actual import *
MW[600] = TTFont(f'{K}/fuentes/montserrat-latin-600-normal.woff2')
AMB = '#FFA300'
SHAPE = 'M0,-6 C41,-33 44,-78 0,-108 C-44,-78 -41,-33 0,-6Z'  # today's petal
SIX = lambda P: at(f'<path d="{P}"/>', ALL)
def m13(y, small=False):  # stencil: petals set apart, leaf and node cut out as one solid bold piece
    P = 'M0,-17 C33,-40 41,-78 0,-108 C-41,-78 -33,-40 0,-17Z'
    drop = 'M0,-30 C4,-45 12.5,-54 12.5,-67 A12.5,12.5 0 0 0 -12.5,-67 C-12.5,-54 -4,-45 0,-30Z'
    return cut(f'<g fill="{y}">{SIX(P)}</g>', at(f'<path d="{drop}"/>', FIVE) + f'<path d="M0,10V74" stroke="#000" stroke-width="{11 if small else 8}" stroke-linecap="round"/>')
def m14(y, small=False):  # sprouting: one stem, and five stamens that curve out of it to their nodes, mirrored left and right
    w = 10 if small else 6.5; n = 13 if small else 10; P = 'M0,4 C46,-28 45,-79 0,-108 C-45,-79 -46,-28 0,4Z'
    side = lambda m: f'<path d="M0,4 C{m*2},-23 {m*24},-34 {m*57},-34"/><path d="M0,72 C{m*2},45 {m*24},34 {m*57},34"/>'
    dots = '<circle cy="-67" r="N"/>' + ''.join(f'<circle cx="{m*58}" cy="{v}" r="N"/>' for m in (-1, 1) for v in (-34, 34))
    return cut(f'<g fill="{y}">{SIX(P)}</g>', f'<g fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round"><path d="M0,-66V82"/>{side(-1)}{side(1)}</g>' + dots.replace('"N"', f'"{n}"'))
def m15(y, small=False):  # layered: three petals in front, three behind in a deeper tone, tapered plant on top
    back = AMB if y == Y else y; tri = lambda A: at(f'<path d="{WIDE_}"/>', A)
    st = f'<path d="M-{5 if small else 3.4},0 L-{4 if small else 1.8},-62 H{4 if small else 1.8} L{5 if small else 3.4},0Z"/><circle cy="-66" r="{13 if small else 9.5}"/>'
    plant = at(st, FIVE) + f'<path d="M0,0V72" stroke="#000" stroke-width="{10 if small else 6.5}" stroke-linecap="round"/><circle r="{17 if small else 13}"/>'
    gap = '' if y == Y else f'<g fill="none" stroke="#000" stroke-width="6">{tri((60,180,300))}</g>'
    if y == Y: return cut(f'<g fill="{back}">{tri((0,120,240))}</g><g fill="{y}">{tri((60,180,300))}</g>', plant)
    i = uid(); return cut(f'<g fill="{y}"><g mask="url(#{i})">{tri((0,120,240))}</g>{tri((60,180,300))}</g>', plant, f'<mask id="{i}" maskUnits="userSpaceOnUse" x="-112" y="-112" width="224" height="224"><rect x="-112" y="-112" width="224" height="224" fill="#fff"/><g stroke="#000" stroke-width="10">{tri((60,180,300))}</g></mask>')
WIDE_ = 'M0,4 C52,-26 49,-79 0,-108 C-49,-79 -52,-26 0,4Z'
MP = {'13': (m13, 700, 700), '14': (m14, 600, 800), '15': (m15, 700, 700)}
NP = {'13': ('Calada', 'Los seis pétalos se separan con una línea pareja. Cada hojita se une con su nodo en una sola forma, calada y firme, que se ve bien hasta en pequeño.'),
      '14': ('Que brota', 'Un solo tallo sube por el centro y de él salen las ramas hasta los cinco nodos. Donde hoy hay dos líneas por pétalo, ahora hay una sola, más firme.'),
      '15': ('En dos capas', 'Tres pétalos adelante y tres atrás, en un ámbar más profundo. La red de adentro queda recta, limpia y centrada.')}
def icp(k, y=Y, small=False): return svg(MP[k][0](y, small), 224, 224, '-112 -112 224 224')
def hop(k, ink, y=Y):  # larger flower, slightly smaller and lighter word, letters less tight
    m, w1, w2 = MP[k]; S = 66; p1, x1 = word('Pascal', S, 124, 73.2, w1, -.018); p2, x2 = word('IA', S, x1 + 2.2, 73.2, w2, -.018)
    return svg(f'<g transform="translate(50 50) scale(.46)">{m(y)}</g><path fill="{ink}" d="{p1}"/><path fill="{AMB if k == "15" and y == Y else y}" d="{p2}"/>', x2 + 3, 100)
if __name__ == '__main__':
    for k in MP:
        o = f'{D}/pro-{k}'; os.makedirs(o, exist_ok=True)
        for n_, s in (('logo-horizontal', hop(k, G)), ('logo-horizontal-blanco', hop(k, W)), ('logo-una-tinta', hop(k, G, G)), ('simbolo', icp(k)), ('simbolo-pequeno', icp(k, small=True))): open(f'{o}/{n_}.svg', 'w').write(s + '\n')
        app = lambda bg: f'<div class="app" style="background:{bg};{"border:2px solid #E9E9E9" if bg == W else ""}">{icp(k)}</div>'
        sm = ''.join(f'<div class="t"><div style="width:{s}px;margin:0 auto 12px">{icp(k, small=s < 40)}</div>{s} px</div>' for s in (80, 48, 32, 16))
        open(f'{D}/fuente/{k}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div class="top"><div class="n">{k}</div><div><h1>{NP[k][0]}</h1><p>{NP[k][1]}</p></div></div><div class="g"><div class="c l"><div class="h">{hop(k, G)}</div></div><div class="c d"><div class="h">{hop(k, W)}</div></div><div class="c k">{app(W)}{app(G)}</div><div class="c l">{sm}<div style="width:230px">{hop(k, G, G)}</div></div></div>')
    open(f'{D}/fuente/comparacion-7.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>Tu flor de siempre, más profesional</h1></div>' + big('Hoy', flor[0], *cur) + ''.join(big(f'{k} · {NP[k][0]}', icp(k), hop(k, G), hop(k, W)) for k in MP))
