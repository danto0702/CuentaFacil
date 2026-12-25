# Idea 7 · Truco 7: practica tu venta. Business and objections invented.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA para<br>practicar ventas'
S = [hook('a1', T, 'El cliente más pesado…<br><em>¡no existe!</em>', 'camila-molesta'), hook('a2', T, 'Antes de tu<br>próxima <em>reunión</em>…', 'andres-llamada'),
 typing('a3', 'Copia esta instrucción', 'Actúa como un cliente difícil. Vendo tortas por encargo. Ponme objeciones, una por una, y espera mi respuesta.', '¡Hola! ¿En qué te ayudo?', size=50),
 ('a4', 'dk', .2, 'Te pone objeciones', CSS, chat('X-ph', [('ai', '<b>Está muy caro.</b>', 'X-m0'), ('me', 'Te entiendo. Incluye decoración y domicilio…', 'X-m1'), ('ai', '<b>En otra parte me lo dejan en menos.</b>', 'X-m2'), ('me', '…', 'X-m3')], title='Cliente difícil (IA)', style=PH), lambda D, s, d: TT + pop('m0', at(s, d, .2)) + pop('m1', at(s, d, .42)) + pop('m2', at(s, d, .55)) + pop('m3', at(s, d, .9))),
 sheet('a5', 'Pide que te corrija', '<h3>Al final, pídele:</h3>“Dime <span class="hl">qué respondí bien</span> y <span class="hl">qué puedo mejorar</span>.”', who='pascal-pensando', ft=830, fh=560),
 hook('a6', 'Ya practicaste', 'Con la respuesta<br><em>lista</em>', 'andres-acuerdo'), truco('a7', 7, 'Mañana: el #8')]
if __name__ == '__main__': run(P, S, 'Vende mejor con IA')
