# Six SIMPLE versions of the PascalIA logo: plain circles and arcs, no masks, gradients or inner lines. Usage: python3 fuente/simple.py ; then node fuente/png.cjs 7 8 9 10 11 12 comparacion-5 comparacion-6
from actual import *
P = lambda r, a: f'{r*math.sin(math.radians(a)):.2f},{-r*math.cos(math.radians(a)):.2f}'
LENS = 'M0,-23 A50,50 0 0 1 0,-108 A50,50 0 0 1 0,-23Z'
def s7(y, ink): return f'<g fill="{y}">{at(f"<path d=\'{LENS}\'/>", ALL)}</g>'
def s8(y, ink):
    d = f'M{P(108, 0)}' + ''.join(f'A56,56 0 0 1 {P(65, a + 30)}A56,56 0 0 1 {P(108, a + 60)}' for a in ALL) + 'Z'
    return f'<path fill="{y}" fill-rule="evenodd" d="{d}M0,-20A20,20 0 1 0 0,20A20,20 0 1 0 0,-20Z"/>'
def s9(y, ink): return f'<g fill="{y}">{at("<circle cy=\'-73\' r=\'32\'/>", ALL)}</g><circle r="32" fill="{ink}"/>'
# three petals, one per service, opening from one point
BUD = 'M0,78 A118,118 0 0 1 0,-96 A118,118 0 0 1 0,78Z'
def s10(y, ink): return f'<g fill="{y}"><path d="{BUD}"/>' + ''.join(f'<path d="M{m*9},78 C{m*62},66 {m*104},22 {m*100},-52 C{m*66},-44 {m*52},-22 {m*47},-2 C{m*42},34 {m*28},58 {m*9},78Z"/>' for m in (-1, 1)) + '</g>'
def s11(y, ink):  # coin: the flower is what the circle leaves empty
    k = .76; Q = lambda r, a: P(r * k, a); d = f'M{Q(108, 0)}' + ''.join(f'A{56*k:.1f},{56*k:.1f} 0 0 1 {Q(65, a + 30)}A{56*k:.1f},{56*k:.1f} 0 0 1 {Q(108, a + 60)}' for a in ALL) + 'Z'
    return f'<path fill="{y}" fill-rule="evenodd" d="M0,-106A106,106 0 1 1 0,106A106,106 0 1 1 0,-106Z{d}"/><circle r="17" fill="{y}"/>'
def s12(y, ink): return f'<g fill="{y}">{at(f"<path d=\'{WIDE}\'/>", (0, 120, 180, 240, 300))}</g><path d="{WIDE}" transform="rotate(60)" fill="{ink}"/>'
WIDE = 'M0,-14 C27,-32 42,-70 0,-108 C-42,-70 -27,-32 0,-14Z'
MS = {'7': s7, '8': s8, '9': s9, '10': s10, '11': s11, '12': s12}
NS = {'7': ('Seis pétalos', 'Una sola hoja repetida seis veces. Nada más. Son los mismos pétalos en punta de tu flor, sin líneas adentro.', '1 hoja × 6'),
      '8': ('Flor y punto', 'La silueta de tu flor en una sola pieza, con un punto en el centro. Se corta en vinilo o se borda de una pasada.', '1 silueta + 1 punto'),
      '9': ('Siete círculos', 'Seis círculos alrededor de uno. Es la flor y también la red de nodos. Cualquiera la dibuja con una moneda.', '1 círculo × 7'),
      '10': ('Tres pétalos', 'La flor abriéndose, vista de lado. Un pétalo por cada servicio: consultoría, desarrollo y capacitación.', '3 pétalos'),
      '11': ('Sello', 'Tu flor calada dentro de un círculo. Ya viene lista para foto de perfil, sticker, sello o botón.', '1 círculo + 1 flor'),
      '12': ('Un pétalo distinto', 'Seis pétalos iguales, uno de ellos en gris oscuro: es la tarea que ya no tienes que hacer. Ese detalle la hace tuya.', '1 pétalo × 6')}
def ic(k, ink=G, y=Y): return svg(MS[k](y, ink), 224, 224, '-112 -112 224 224')
def ho(k, ink, y=Y):
    S = 72; p1, x1 = word('Pascal', S, 118, 75.5); p2, x2 = word('IA', S, x1 + 1.5, 75.5)
    return svg(f'<g transform="translate(50 50) scale(.446)">{MS[k](y, ink)}</g><path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/>', x2 + 3, 100)
def guide(k):  # how it is built: compass lines over the mark
    ln = 'fill="none" stroke="#1F1F1F" stroke-width="1.6" stroke-dasharray="5 4"'
    ax = f'<path d="M0,-104V86M-104,78H104" {ln}/>' if k == '10' else at(f'<path d="M0,0V-112" {ln}/>', ALL); rings = {'7': (23, 108), '8': (20, 65, 108), '9': (73,), '10': (), '11': (82, 106), '12': (14, 108)}[k]
    return svg(f'<g opacity=".45">{MS[k](Y, G)}</g>{ax}' + ''.join(f'<circle r="{r}" {ln}/>' for r in rings), 224, 224, '-114 -114 228 228')
for k in MS:
    o = f'{D}/simple-{k}'; os.makedirs(o, exist_ok=True)
    for n_, s in (('logo-horizontal', ho(k, G)), ('logo-horizontal-blanco', ho(k, W)), ('logo-una-tinta', ho(k, G, G)), ('simbolo', ic(k)), ('simbolo-sobre-oscuro', ic(k, W))): open(f'{o}/{n_}.svg', 'w').write(s + '\n')
    app = lambda bg, ink: f'<div class="app" style="background:{bg};{"border:2px solid #E9E9E9" if bg == W else ""}">{ic(k, ink)}</div>'
    sm = ''.join(f'<div class="t"><div style="width:{s}px;margin:0 auto 12px">{ic(k)}</div>{s} px</div>' for s in (80, 48, 32, 16))
    open(f'{D}/fuente/{k}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div class="top"><div class="n">{k}</div><div><h1>{NS[k][0]}</h1><p>{NS[k][1]}</p></div></div><div class="g"><div class="c l"><div class="h">{ho(k, G)}</div></div><div class="c d"><div class="h">{ho(k, W)}</div></div><div class="c k"><div class="t"><div style="width:210px;margin:0 auto 10px">{guide(k)}</div>{NS[k][2]}</div>{app(W, G)}{app(G, W)}</div><div class="c l">{sm}<div style="width:230px">{ho(k, G, G)}</div></div></div>')
for name, title, ks in (('comparacion-5', 'Tu logo, en versión simple', ('7', '8', '9')), ('comparacion-6', 'Versión simple: tres más', ('10', '11', '12'))):
    open(f'{D}/fuente/{name}.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>{title}</h1></div>' + big('Hoy', flor[0], *cur) + ''.join(big(f'{k} · {NS[k][0]} <span style="font:400 26px I;color:#5C5C5C">({NS[k][2]})</span>', ic(k), ho(k, G), ho(k, W)) for k in ks))
open(f'{D}/fuente/simples.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>Las seis versiones simples</h1></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:36px 24px;padding:0 70px 60px">' + ''.join(cell(f'{k} · {NS[k][0]}', ho(k, G), ho(k, W)) for k in MS) + '</div>')
