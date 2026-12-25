# Idea 43 · Balance del ano en 3 preguntas.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Balance del año<br>con IA'
S = [hook('e1', T, 'Antes de brindar…<br><em>3 preguntas</em>', 'marcela-esceptica'), hook('e2', T, 'El balance de<br><em>tu negocio</em>', 'pascal-tablet'),
 hook('e3', 'Pregunta 1', '¿Qué producto me dejó<br><em>más ganancia</em>?', 'rosa-cuenta'), hook('e4', 'Pregunta 2', '¿Qué cliente volvió,<br>y <em>por qué</em>?', 'camila-feliz'), hook('e5', 'Pregunta 3', '¿En qué se me<br>fue el <em>tiempo</em>?', 'reloj', ft=740, fh=580),
 typing('e6', 'Dale tus respuestas a la IA', 'Estas son mis 3 respuestas… Resume mi año y dime tres cambios para 2027.', 'Cuéntame cómo te fue', size=56),
 hook('e7', 'Tú decides', 'Tú conoces<br><em>tu negocio</em>', 'marcela-idea', tail=.3)]
if __name__ == '__main__': run(P, S, 'Haz crecer tu negocio')
