# Idea 31 · Trabajos que la IA va a cambiar. Opinion piece, no figures.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA y tu trabajo'
S = [hook('e1', T, 'La IA no te va a<br><em>quitar el trabajo</em>', 'valentina-notas'), hook('e2', T, '¿Preocupación por<br>tu <em>empleo</em>?', 'hernando-confundido'),
 ('e3', 'dk', .2, 'Esto ya está cambiando', CSS, ''.join(f'<div class="row y" id="X-r{k}" style="top:{410 + k * 238}px;height:212px"><div class="ci" style="width:140px;height:140px">{ico(i, 92)}</div><div><b style="font-size:56px">{t}</b></div></div>' for k, (i, t) in enumerate([('correo', 'Redactar correos'), ('mic', 'Transcribir reuniones'), ('contrato', 'Hacer resúmenes'), ('chat', 'Responder lo mismo')])),
  lambda D, s, d: TT + ''.join(side(f'r{k}', at(s, d, f)) for k, f in enumerate((.26, .42, .57, .7)))),
 rows('e4', 'Esto cambia<br>más despacio', [('manos', 'Trabajo con las manos', '', .3), ('personas', 'Trato con la gente', '', .52), ('balanza', 'Decidir y responder', 'Alguien da la cara', .72)]),
 hook('e5', 'Empieza por una', 'Una tarea,<br><em>esta semana</em>', 'marcela-idea'),
 hook('e6', '¿En qué lista<br>está el tuyo?', 'Cuéntame en los<br><em>comentarios</em>', 'andres-escribe', tail=.3)]
if __name__ == '__main__': run(P, S, 'IA para tu trabajo')
