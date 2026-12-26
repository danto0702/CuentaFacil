# Versions 27-29: today's logo files untouched (petals, colours, lettering); only the interior is redrawn.
# Usage: python3 fuente/pro5.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs 27 28 29 comparacion-11
import math, re, pro2
from pro2 import *
K = f'{D}/../kit-marca-pascalia/logos'
IN = re.compile(r'  <g fill="none" stroke="(#\w+)".*?</g>\n  <g fill="\1">.*?</g>\n', re.S)
def g_(c, w, lines, solid): return f'  <g fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{lines}</g>\n  <g fill="{c}">{solid}</g>\n'
def small(c): return g_(c, 9, at('<path d="M0,0V-60"/>', FIVE) + '<path d="M0,0V66"/>', at('<circle cy="-64" r="13"/>', FIVE) + '<circle r="15"/>')
def i27(c):  # tidy: same loops, one per petal, starting outside the centre
    return g_(c, 4.8, at('<path d="M0,-17 C16,-28 15,-46 0,-60 C-15,-46 -16,-28 0,-17Z"/>', FIVE) + '<path d="M0,0V66"/>', at('<circle cy="-65" r="9"/>', FIVE) + '<circle r="10.5"/>')
def i28(c):  # solid leaves: each loop becomes a full leaf with its vein, and the node crowns it
    leaf = '<path fill-rule="evenodd" d="M0,-13 C17,-25 16,-43 0,-57 C-16,-43 -17,-25 0,-13Z M0,-21 C-1.8,-28 -1.8,-38 0,-45 C1.8,-38 1.8,-28 0,-21Z"/>'
    return g_(c, 5.5, '<path d="M0,0V66"/>', at(leaf + '<circle cy="-70" r="8"/>', FIVE) + '<circle r="8.5"/>')
def i29(c):  # stamens: tapered filaments that rise from the stem and open towards each petal
    def fil(a, w0=3.4, w1=1.5):
        x, y = 65*math.sin(math.radians(a)), -65*math.cos(math.radians(a)); up = abs(a) < 90; s = 26 if up else 66; P = [(0, s), (0, s - 34), (x*.38, y + (6 if up else 2)), (x, y)]
        if a == 0: P = [(0, 26), (0, 0), (0, -30), (x, y)]
        L, R = [], []
        for n in range(25):
            t = n/24; u = 1 - t; q = [u**3*P[0][i] + 3*u*u*t*P[1][i] + 3*u*t*t*P[2][i] + t**3*P[3][i] for i in (0, 1)]
            d = [3*u*u*(P[1][i]-P[0][i]) + 6*u*t*(P[2][i]-P[1][i]) + 3*t*t*(P[3][i]-P[2][i]) for i in (0, 1)]; m = math.hypot(*d) or 1; w = w0 + (w1 - w0)*t
            L.append((q[0] - d[1]/m*w, q[1] + d[0]/m*w)); R.append((q[0] + d[1]/m*w, q[1] - d[0]/m*w))
        return '<path d="M' + 'L'.join('%.1f,%.1f' % p for p in L + R[::-1]) + 'Z"/>' + f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9.5"/>'
    return g_(c, 6.8, '<path d="M0,20V70"/>', ''.join(fil(a) for a in (0, 60, -60, 120, -120)))
IV = {'27': i27, '28': i28, '29': i29}
def swap(file, fn):
    s = open(f'{K}/{file}.svg').read(); a_ = re.search(r'fill-opacity="([\d.]+)"', s); y_ = re.search(r'<g fill="(#\w+)"', s).group(1)
    heart = f'  <circle r="15.5" fill="{y_}"' + (f' fill-opacity="{a_.group(1)}"' if a_ else '') + '/>\n'  # closes the star-shaped gap the petals leave in the middle
    out, n = IN.subn(lambda m: heart + fn(m.group(1)), s); assert n == 1, file
    a, b = IN.split(s)[0], IN.split(s)[-1]; assert out.startswith(a) and out.endswith(b)  # everything else stays byte for byte
    i = uid(); out = re.sub(r'(<svg[^>]*?) width="[\d.]+" height="[\d.]+"', r'\1', out)
    return out.replace('"petal"', f'"{i}"').replace('#petal"', f'#{i}"')
pro2.cur = [re.sub(r' width="[\d.]+" height="[\d.]+"', '', c, count=1) for c in pro2.cur]
pro2.ic2 = lambda k, y=Y, ink=G, small_=False, **o: swap('flor' if ink == G else 'flor-sobre-oscuro', small if o.get('small', small_) else IV[k])
pro2.ho2 = lambda k, ink, y=Y: swap('logo-horizontal-una-tinta' if y != Y else 'logo-horizontal' if ink == G else 'logo-horizontal-blanco', IV[k])
pro2.M2 = IV
pro2.N2 = {'27': ('Interior ordenado', 'Las mismas hojitas, ahora una por pétalo y todas al mismo ángulo, con el centro despejado y la línea más firme.'),
      '28': ('Hojitas llenas', 'Las hojitas pasan de línea a forma llena, con su nervadura, y cada nodo las corona. Se distingue desde más lejos.'),
      '29': ('Estambres', 'Del tallo suben cinco estambres, uno hacia cada pétalo: gruesos en la base y finos en la punta, como en una flor real.')}
if __name__ == '__main__': pro2.make('comparacion-11', 'Tu logo de hoy, con el interior mejorado')
