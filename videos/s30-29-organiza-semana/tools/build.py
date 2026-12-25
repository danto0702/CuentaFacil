# Idea 29 · Organiza tu semana. Tasks invented (8 = 2 today + 3 this week + 3 can wait).
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Organiza tu semana<br>con IA'
tasks = ['Enviar informe', 'Llamar al proveedor', 'Pagar la luz', 'Organizar fotos', 'Cotizar sillas', 'Responder correos', 'Actualizar precios', 'Limpiar el Drive']
def grp(i, top, t, items, y=False): return f'<div class="row{" y" if y else ""}" id="X-{i}" style="top:{top}px;display:block;padding:34px 46px;height:auto"><b style="font-size:52px">{t}</b><small style="font-size:40px;line-height:1.4">' + '<br>'.join('· ' + x for x in items) + '</small></div>'
S = [hook('b1', T, '¿Todo es<br><em>urgente</em>?', 'andres-notificaciones'), hook('b2', T, 'Antes de abrir tus<br><em>pendientes</em>…', 'papeles', ft=700, fh=670),
 sheet('b3', 'Escríbelos sin orden', '<h3>Mis pendientes</h3>' + ''.join(f'<div class="li" style="padding:13px 0;border-bottom:3px solid #E6E6E6">{t}</div>' for t in tasks), tail=.5),
 typing('b4', 'Copia esta instrucción', 'Organízalo en tres grupos: hacer hoy, hacer esta semana, y puede esperar.', 'Pega aquí tu lista', size=58),
 ('b5', 'dk', .7, 'Hoy, solo 2', CSS, grp('g0', 400, 'Hacer hoy', ['Enviar informe', 'Pagar la luz'], True) + grp('g1', 690, 'Esta semana', ['Llamar al proveedor', 'Cotizar sillas', 'Responder correos']) + grp('g2', 1040, 'Puede esperar', ['Organizar fotos', 'Actualizar precios', 'Limpiar el Drive']),
  lambda D, s, d: TT + side('g0', .1) + side('g1', at(s, d, .3)) + side('g2', at(s, d, .5)) + f'tl.to("#X-g0",{{scale:1.05,duration:.25,yoyo:true,repeat:1}},{at(s, d, .75)});'),
 hook('b6', 'Revisa y agenda', 'Pásalos a tu<br><em>calendario</em>', 'calendario', ft=740, fh=580, tail=.3)]
if __name__ == '__main__': run(P, S, 'Organiza tu trabajo')
