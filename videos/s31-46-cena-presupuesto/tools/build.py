# Idea 46 · La cena del 31. Menu and prices invented (total 180.000).
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Mercado con<br>presupuesto e IA'
S = [hook('b1', T, 'La cena del 31,<br><em>sin pasarte</em>', 'rosa-bienvenida'), hook('b2', T, 'Antes de ir<br>al <em>mercado</em>…', 'camila-compras'),
 typing('b3', 'Copia y cambia los datos', 'Somos 6 personas y tengo $180.000. Dame un menú sencillo para el 31, y la lista de mercado en una tabla.', '¡Hola! ¿En qué te ayudo?', size=50),
 sheet('b4', 'Menú y lista de mercado', '<h3>Pollo al horno, papas y ensalada</h3>' + table([('Pollo', '$60.000'), ('Papa y arroz', '$30.000'), ('Ensalada', '$25.000'), ('Postre', '$30.000'), ('Bebidas', '$25.000'), ('Imprevistos', '$10.000')], ('Total', '$180.000')) + '<p style="font-size:30px;color:#6B6B6B;margin-top:20px">Precios de ejemplo</p>', top=400, tail=.9),
 hook('b5', 'Los precios cambian', 'Compáralos<br><em>en la plaza</em>', 'rosa-pedidos'), hook('b6', '¡Feliz año 2027!', '¿Sobró comida?<br><em>Otra receta</em>', 'julian-familia', ft=680, fh=690, tail=.5)]
if __name__ == '__main__': run(P, S, 'La IA en tu día a día')
