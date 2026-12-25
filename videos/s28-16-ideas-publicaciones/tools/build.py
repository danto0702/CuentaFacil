# Idea 16 · Ideas de publicaciones en 1 minuto. Business invented.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Ideas de contenido<br>con IA'
S = [hook('b1', T, '¿Qué publico<br><em>mañana</em>?', 'camila-duda'), hook('b2', T, '¿Otra vez<br><em>en blanco</em>?', 'hernando-confundido'),
 typing('b3', 'Copia esta pregunta', 'Tengo una peluquería de barrio. Dame 10 ideas de publicaciones para esta semana, que se puedan grabar con el celular.', '¡Hola! ¿En qué te ayudo?', size=50),
 rows('b4', 'Algunas de las 10 ideas', [('camara', 'Un antes y después', '', .05), ('alerta', 'El error más común', 'Al secarse el pelo', .36), ('video', 'Un día en el salón', '', .74)], True),
 hook('b5', 'Menos, pero mejor', 'Escoge 3,<br><em>no 10</em>', 'marcela-idea'),
 sheet('b6', 'Cámbiala por tu negocio', 'Tengo una <span class="hl">[tu negocio]</span>. Dame 10 ideas de publicaciones para esta semana, que se puedan grabar con el celular.', who='rosa-bienvenida', ft=830, fh=560)]
if __name__ == '__main__': run(P, S, 'Tus redes con IA')
