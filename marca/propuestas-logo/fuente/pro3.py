# Versions 19-21: flower within the flower, connected network, graphite.
# Usage: python3 fuente/pro3.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs 19 20 21 comparacion-9
import pro2
from pro2 import *
def m19(y, ink, sm=False):  # flower within the flower: the leaf loops become a second, deeper flower
    L = 'M0,-12 C21,-28 20,-55 0,-74 C-20,-55 -21,-28 0,-12Z'; g = 9 if sm else 6; stem = f'<path d="M0,0V76" stroke="#000" stroke-width="{11 if sm else 7}" stroke-linecap="round"/><circle r="{14 if sm else 10}"/>'
    out = cut(f'<g fill="{y}">{SIX(PT)}</g>', f'<g stroke="#000" stroke-width="{2*g}" stroke-linejoin="round">{at(f"<path d=\'{L}\'/>", FIVE)}</g>' + stem)
    dots = '' if sm else at('<circle cy="-52" r="7.5"/>', FIVE)
    return out + cut(f'<g fill="{"#FF9F00" if y == Y else y}">{at(f"<path d=\'{L}\'/>", FIVE)}</g>', dots + f'<circle r="{14 if sm else 10}"/>')
def m20(y, ink, sm=False):  # connected: the five nodes are linked to the centre and to each other
    w = 9 if sm else 6; pt = lambda a: (56*math.sin(math.radians(a)), -56*math.cos(math.radians(a))); A = (240, 300, 0, 60, 120); q = [pt(a) for a in A]
    arc = 'M%.1f,%.1f' % q[0] + ''.join(' L%.1f,%.1f' % p for p in q[1:])
    h = f'<g fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round"><path d="{arc}"/>' + ('' if sm else at('<path d="M0,0V-54"/>', FIVE)) + '<path d="M0,0V80"/></g>' + at(f'<circle cy="-56" r="{13 if sm else 11.5}"/>', FIVE) + f'<circle r="{16 if sm else 14}"/>'
    return cut(f'<g fill="{y}">{SIX(PT)}</g>', h)
def m21(y, ink, sm=False):  # graphite: dark flower with the plant in yellow; on dark backgrounds it flips to yellow
    if y != Y or ink != G: return cut(f'<g fill="{y}">{SIX(PT)}</g>', plant(sm, 1.05))
    return f'<g fill="{G}">{SIX(PT)}</g>' + plant(sm, 1.05).replace('stroke="#000"', f'stroke="{Y}"').replace('<circle ', f'<circle fill="{Y}" ')
pro2.M2 = {'19': (m19, 700, 700), '20': (m20, 700, 700), '21': (m21, 700, 700)}
pro2.N2 = {'19': ('Flor sobre flor', 'Las cinco hojitas de adentro se vuelven una segunda flor, en ámbar. Una nace de la otra: ideas que hacen florecer.'),
      '20': ('Conectada', 'Los cinco nodos se unen con el centro y también entre sí. Es tu flor, y dentro de ella una red completa.'),
      '21': ('En grafito', 'La flor va en el gris oscuro de la palabra y la planta en amarillo. Sobre fondo oscuro, la flor pasa a amarillo.')}
make('comparacion-9', 'Tu flor de siempre: otras tres opciones')
