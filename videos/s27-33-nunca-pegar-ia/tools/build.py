# Idea 33 · Datos que no van en la IA.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Datos que no van<br>en la IA'
S = [hook('e1', T, '¡<em>Nunca</em> le des<br>esto a la IA!', 'hernando-niega'), hook('e2', T, 'Antes de subir<br>un <em>documento</em>…', 'valentina-papeles'),
 rows('e3', 'Esto no se pega', [('candado', 'Claves y códigos', 'Los que llegan al celular también', .02), ('tarjeta', 'Cédula, cuentas y tarjetas', '', .28), ('salud', 'Datos de salud y de clientes', 'Historias clínicas', .64)]),
 sheet('e4', 'Cambia los datos reales', '<h3 style="color:#8A8A8A">Antes</h3><s style="color:#8A8A8A">Señora Marta, su saldo es $350.000</s><h3 style="margin-top:44px">Así sí</h3>Señora <span class="hl">[cliente]</span>, su saldo es <span class="hl">[valor]</span>', who='pascal-explica', ft=890, fh=500),
 hook('e5', 'La ayuda es la misma', 'Tus datos se<br>quedan <em>contigo</em>', 'marcela-celebra'), hook('e6', '¿La usas en el trabajo?', 'Pregunta qué está<br><em>autorizado</em>', 'andres-llamada', tail=.3)]
if __name__ == '__main__': run(P, S, 'IA segura')
