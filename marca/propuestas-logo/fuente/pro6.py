# Versions 30-32: three more interiors for today's logo (outside untouched, see pro5.py).
# Usage: python3 fuente/pro6.py ; NODE_PATH=$(npm root -g) node fuente/pro.cjs 30 31 32 comparacion-12
import math, pro2, pro5
from pro5 import *
pol = lambda a, r: '%.1f,%.1f' % (r*math.sin(math.radians(a)), -r*math.cos(math.radians(a)))
def i30(c):  # one line: it goes up the stem, draws the five petals without lifting and comes back
    d = 'M0,70 V40 C0,33 ' + pol(-163, 27) + ' ' + pol(-150, 24)
    for a in (-120, -60, 0, 60, 120): d += f' C{pol(a-34, 44)} {pol(a-17, 58)} {pol(a, 70)} C{pol(a+17, 58)} {pol(a+34, 44)} {pol(a+30, 24)}'
    return g_(c, 5.4, f'<path d="{d} C{pol(163, 27)} 0,33 0,40"/>', at('<circle cy="-46" r="7.5"/>', FIVE) + '<circle r="9.5"/>')
def i31(c):  # drops: node and line become one single shape
    return g_(c, 6, '<path d="M0,20V70"/>', at('<path d="M0,-15 C2.5,-30 12.5,-45 12.5,-58 A12.5,12.5 0 0 0 -12.5,-58 C-12.5,-45 -2.5,-30 0,-15Z"/>', FIVE) + '<circle r="8.5"/><circle cy="20" r="3"/>')
def i32(c):  # sprouts: two small leaves open in each petal and hold the node
    leaf = '<path d="M0,-12 C-4,-26 -17,-32 -16.5,-54 C-6,-46 -1,-34 0,-12Z M0,-12 C4,-26 17,-32 16.5,-54 C6,-46 1,-34 0,-12Z"/>'
    return g_(c, 6, '<path d="M0,0V70"/>', at(leaf + '<circle cy="-66" r="9"/>', FIVE) + '<circle r="9"/>')
IV.clear(); IV.update({'30': i30, '31': i31, '32': i32})
pro2.M2 = IV
pro2.N2 = {'30': ('De una sola línea', 'La línea sube por el tallo, dibuja los cinco pétalos de adentro sin levantarse y vuelve. Cada uno guarda su nodo.'),
      '31': ('En gotas', 'Cada nodo y su línea se funden en una sola gota. Son cinco gotas, el centro y el tallo: lo más simple posible.'),
      '32': ('Brotes', 'En cada pétalo se abren dos hojitas que sostienen un nodo, como un brote que apenas nace.')}
pro2.make('comparacion-12', 'Tu logo de hoy: otros tres interiores')
