# Idea 37 · Tres tareas para automatizar primero.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Automatiza<br>tu negocio'
S = [hook('e1', T, '¿Lo repites<br><em>todos los días</em>?', 'rosa-agobiada'), hook('e2', T, 'Antes de contratar<br><em>más manos</em>…', 'marcela-esceptica'),
 ('e3', 'dk', .2, '1. Preguntas repetidas', CSS, chat('X-ph', [('ai', '¿A qué hora abren?', 'X-m0'), ('me', 'Abrimos de 8 a. m. a 6 p. m. 😊', 'X-m1'), ('ai', '¿Qué precio tiene?', 'X-m2'), ('me', 'Te comparto la lista de precios 👇', 'X-m3'), ('ai', '¿Dónde quedan?', 'X-m4'), ('me', 'Aquí tienes la ubicación 📍', 'X-m5')], title='Tu negocio', style=PH), lambda D, s, d: TT + 'tl.from("#X-ph",{y:300,opacity:0,duration:.3},0);' + ''.join(pop(f'm{k}', at(s, d, .16 + k * .13)) for k in range(6))),
 rows('e4', '2. Pasar datos', [('contrato', 'Del papel', '', .3), ('datos', 'al Excel', '', .5), ('grafica', 'y al informe', '', .78)], True),
 rows('e5', '3. Recordar', [('calendario', 'Citas', '', .3), ('precio', 'Pagos', '', .5), ('tienda', 'Entregas', '', .7)], True),
 hook('e6', 'Empieza por una sola', 'La que más<br><em>tiempo te quita</em>', 'reloj', ft=740, fh=580, tail=.3)]
if __name__ == '__main__': run(P, S, 'Automatiza tu negocio')
