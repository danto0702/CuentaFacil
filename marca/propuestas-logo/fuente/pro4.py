# Versions 22-26: the ORIGINAL shape untouched (same petal path, five leaf loops, nodes and stem); only the finish changes.
# Usage: python3 fuente/pro4.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs 22 23 24 25 26 comparacion-10
import pro2
from pro2 import *
OP = 'M0,-8 C40,-34 44,-78 0,-108 C-44,-78 -40,-34 0,-8Z'   # petal, exactly as in kit logos/flor.svg
OV = 'M0,-15 C15,-27 15,-46 0,-62 C-15,-46 -15,-27 0,-15Z'    # leaf loop, same curve, now starting outside the centre
BODY = f'{SIX(OP)}<circle r="14"/>'
def net_(line='#000', node='#000', sm=False):
    w, n, c = (9, 13, 15) if sm else (5, 9.5, 12)
    leaf = at('<path d="M0,-8V-58"/>', FIVE) if sm else at(f'<path d="{OV}"/>', FIVE)
    return (f'<g fill="none" stroke="{line}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{leaf}<path d="M0,0V64"/></g><g fill="{node}">' + at(f'<circle cy="-63" r="{n}"/>', FIVE) + f'<circle r="{c}"/></g>')
def solid(y, sm): return cut(f'<g fill="{y}">{BODY}</g>', net_(sm=sm))
def m22(y, ink, sm=False):  # crossings: the overlaps today's flower already has, now deliberate
    if y != Y: return solid(y, sm)
    ids = [uid() for _ in range(6)]; d = ''.join(f'<clipPath id="{q}"><path d="{OP}" transform="rotate({a})"/></clipPath>' for q, a in zip(ids, ALL))
    x = ''.join(f'<g clip-path="url(#{q})"><path d="{OP}" transform="rotate({a+60})" fill="#FFA000"/></g>' for q, a in zip(ids, ALL))
    return cut(f'<g fill="{Y}">{BODY}</g>{x}', net_(sm=sm), d)
def m23(y, ink, sm=False):  # brand gradient across the whole flower
    if y != Y: return solid(y, sm)
    i = uid(); g = f'<linearGradient id="{i}" gradientUnits="userSpaceOnUse" x1="-70" y1="-90" x2="70" y2="90"><stop offset="0" stop-color="#FFDB5C"/><stop offset=".5" stop-color="#FFC107"/><stop offset="1" stop-color="#FF9D00"/></linearGradient>'
    j = uid(); m = f'<mask id="{j}" maskUnits="userSpaceOnUse" x="-112" y="-112" width="224" height="224"><g fill="#fff">{BODY}</g>{net_(sm=sm)}</mask>'  # one gradient for the whole flower, not one per petal
    return f'<defs>{g}{m}</defs><rect x="-112" y="-112" width="224" height="224" fill="url(#{i})" mask="url(#{j})"/>'
def m24(y, ink, sm=False):  # heart: only the centre node takes the ink of the word
    if y != Y: return solid(y, sm)
    return solid(y, sm) + f'<circle r="{19 if sm else 15}" fill="{ink}"/>'
def m25(y, ink, sm=False):  # contour: same flower with a fine offset line around it
    w, gap = (0, 0) if sm else (4.5, 5); i = uid(); col = ink if y == Y else y
    if sm: return solid(y, sm)
    rim = f'<mask id="{i}" maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260"><g fill="#fff" stroke="#fff" stroke-width="{2*(gap+w)}" stroke-linejoin="round">{BODY}</g><g fill="#000" stroke="#000" stroke-width="{2*gap}" stroke-linejoin="round">{BODY}</g></mask>'
    return f'<g transform="scale(.915)"><defs>{rim}</defs><rect x="-130" y="-130" width="260" height="260" fill="{col}" mask="url(#{i})"/>{solid(y, sm)}</g>'
def m26(y, ink, sm=False): return solid(y, sm)  # plain yellow, for the version with the services line
base = pro2.ho2
def ho4(k, ink, y=Y):
    if k != '26': return base(k, ink, y)
    S = 62; p1, x1 = word('Pascal', S, 124, 61, 700, -.018); p2, x2 = word('IA', S, x1 + 2, 61, 700, -.018)
    t = 'Consultoría · Desarrollo · Capacitación'; s = 11.2; _, w0 = word(t, s, 0, 0, 600, 0); tr = (x2 - 126 - w0) / (len(t) - 1) / s
    p3, _ = word(t, s, 126, 83, 600, tr); c3 = {G: '#5C5C5C', W: '#CFCFCF'}[ink] if y == Y else ink
    return svg(f'<g transform="translate(50 50) scale(.46)">{m26(y, ink)}</g><path fill="{ink}" d="{p1}"/><path fill="{y}" d="{p2}"/><path fill="{c3}" d="{p3}"/>', x2 + 3, 100)
pro2.ho2 = ho4
pro2.M2 = {k: (f, 700, 700) for k, f in (('22', m22), ('23', m23), ('24', m24), ('25', m25), ('26', m26))}
pro2.N2 = {'22': ('Con sus cruces', 'La misma flor. Donde los pétalos se cruzan, el tono se intensifica: tu logo ya lo insinuaba y ahora se nota.'),
      '23': ('Con degradado', 'La misma flor, con el degradado de tu marca: clara arriba a la izquierda e intensa abajo a la derecha.'),
      '24': ('Corazón en grafito', 'La misma flor. El centro, de donde nace todo, toma el color de la palabra «Pascal» y une el símbolo con el nombre.'),
      '25': ('Con contorno', 'La misma flor, rodeada por una línea fina del color de la palabra. La define mejor sobre fondo blanco.'),
      '26': ('Con tus servicios', 'La misma flor en amarillo pleno, y debajo del nombre lo que haces: consultoría, desarrollo y capacitación.')}
pro2.make('comparacion-10', 'La misma forma de tu logo, cinco acabados')
