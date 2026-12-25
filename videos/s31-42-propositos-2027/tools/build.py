# Idea 42 · Truco 9: propositos 2027. General walking plan; says to consult a doctor.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Propósitos 2027<br>con IA'
S = [hook('a1', T, 'De propósito<br>a <em>plan</em>', 'julian-trofeo'), hook('a2', T, 'Antes de escribir<br>tu <em>lista</em>…', 'valentina-notas'),
 ('a3', 'dk', .2, 'Un deseo no es un plan', CSS, '<div class="sheet" id="X-a" style="top:440px;text-align:center"><s style="font:800 60px/1.2 Montserrat;color:#8A8A8A">Quiero hacer ejercicio</s></div><div class="sheet" id="X-b" style="top:760px;text-align:center;background:#FFC107;padding:60px 46px"><b style="font:800 76px/1.12 Montserrat">Lunes, miércoles y viernes · 15 min</b></div>',
  lambda D, s, d: TT + up('a', 0) + slam('b', at(s, d, .68))),
 typing('a4', 'Copia y cambia tu meta', 'Quiero caminar tres veces por semana. Hazme un plan de 12 semanas, que empiece fácil.', '¿Cuál es tu meta?', size=54),
 ('a5', 'dk', .5, 'Tu plan de 12 semanas', CSS, ''.join(f'<div id="X-b{k}" style="position:absolute;left:{130 + k * 290}px;width:240px;top:{1330 - h}px;height:{h}px;border-radius:30px 30px 0 0;background:#FFC107;color:#1F1F1F;text-align:center;padding-top:30px;font:800 76px/1 Montserrat,sans-serif;transform-origin:50% 100%">{m}<br><span style="font:600 34px/1.4 Inter,sans-serif">minutos</span><br><span style="font:800 36px/2 Montserrat,sans-serif">Sem. {w}</span></div>' for k, (h, m, w) in enumerate([(300, 15, 1), (560, 30, 6), (840, 45, 12)])),
  lambda D, s, d: TT + ''.join(f'tl.from("#X-b{k}",{{scaleY:0,opacity:0,duration:.4,ease:"back.out(1.3)"}},{at(s, d, f)});' for k, f in enumerate((.02, .35, .66)))),
 hook('a6', 'Cuida tu salud', 'Consulta primero<br><em>a tu médico</em>', 'hernando-pulgar'), truco('a7', 9, '¿Y el tuyo?')]
if __name__ == '__main__': run(P, S, 'Cumple tus metas')
