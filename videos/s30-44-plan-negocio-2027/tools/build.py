# Idea 44 · Plan de negocio 2027 en una pagina. Business and goals invented.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Plan de negocio 2027<br>con IA'
S = [hook('e1', T, 'Tu plan cabe en<br><em>una página</em>', 'marcela-celebra'), hook('e2', T, 'Antes de que<br>arranque <em>enero</em>…', 'cohete', ft=700, fh=680),
 ('e3', 'dk', .2, 'Responde 4 cosas', CSS, ''.join(f'<div class="row y" id="X-r{k}" style="top:{410 + k * 238}px;height:212px"><div class="ci" style="width:140px;height:140px">{ico(i, 92)}</div><div><b style="font-size:54px">{t}</b></div></div>' for k, (i, t) in enumerate([('tienda', '¿Qué vendes?'), ('personas', '¿A quién?'), ('grafica', '¿Cuánto quieres vender?'), ('idea', '¿Qué vas a cambiar?')])),
  lambda D, s, d: TT + ''.join(side(f'r{k}', at(s, d, f)) for k, f in enumerate((.3, .45, .55, .75)))),
 typing('e4', 'Copia esta instrucción', 'Con esto, hazme un plan de negocio de una página, con una meta por trimestre.', 'Cuéntame de tu negocio', size=56),
 sheet('e5', 'Una página que sí lees', '<h3>Plan 2027 · Mi pastelería</h3>' + table([('Ene – Mar', 'Catálogo nuevo'), ('Abr – Jun', 'Pedidos por WhatsApp'), ('Jul – Sep', 'Clientes empresa'), ('Oct – Dic', 'Temporada navideña')]) + '<p style="font-size:30px;color:#6B6B6B;margin-top:24px">Plan de ejemplo</p>', tail=.4, who='rosa-pulgar', ft=1040, fh=350),
 hook('e6', 'Una vez al mes', 'Revísala<br><em>cada mes</em>', 'calendario', ft=740, fh=580, tail=.3)]
if __name__ == '__main__': run(P, S, 'Planea con IA')
