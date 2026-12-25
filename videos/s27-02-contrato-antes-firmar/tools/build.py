# Idea 2 · Truco 5: contrato. Sample lease invented; says AI does not replace a lawyer.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA para leer<br>contratos'
S = [hook('a1', T, '¡No firmes<br><em>todavía</em>!', 'marcela-factura'), hook('a2', T, 'Antes de firmar tu<br><em>contrato de 2027</em>', 'hernando-papeles'),
 sheet('a3', 'Quita los datos personales', '<h3>Contrato</h3>Entre <span class="hl k">[arrendador]</span> y <span class="hl k">[arrendatario]</span>, con cédula <span class="hl k">[número]</span>, se acuerda lo siguiente…', who='pascal-seguro', ft=860, fh=530),
 typing('a4', 'Copia esta pregunta', 'Explícame este contrato en palabras sencillas y dime qué cláusulas me pueden afectar.', 'Pega aquí el texto', size=54),
 sheet('a5', 'Llegas con preguntas claras', '<h3>En palabras sencillas</h3>' + li('Plazo', '12 meses') + li('Multa por salir antes', '2 meses de arriendo') + li('<span class="hl">Se renueva solo</span>', 'si no avisas 3 meses antes') + '<p style="font-size:30px;color:#6B6B6B;margin-top:24px">Contrato de ejemplo</p>'),
 hook('a6', 'No reemplaza a un abogado', '¿Hay mucho en juego?<br><em>Consulta uno</em>', 'marcela-acuerdo'), truco('a7', 5, 'Mañana: el #6')]
if __name__ == '__main__': run(P, S, 'Documentos con IA')
