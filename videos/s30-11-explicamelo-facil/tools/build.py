# Idea 11 · Truco 8: explicamelo facil. Inflation example simplified.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA para<br>entender fácil'
candy = '<svg width="300" height="200" viewBox="0 0 150 100"><path d="M8 20L45 50 8 80zM142 20L105 50l37 30z" fill="#E53935"/><circle cx="75" cy="50" r="36" fill="#FF6B5E"/><path d="M58 28q20 20 34 44" stroke="#fff" stroke-width="7" fill="none"/></svg>'
S = [hook('a1', T, '¿No entendiste<br><em>nada</em>?', 'hernando-portatil'), hook('a2', T, 'Antes de<br><em>rendirte</em>…', 'andres-notificaciones'),
 typing('a3', 'Copia esta frase', 'Explícamelo como a un niño de 10 años, con un ejemplo de la vida diaria.', '¿Qué quieres entender?', size=58),
 ('a4', 'dk', .3, '¿Qué es la inflación?', CSS, f'<div class="sheet" id="X-a" style="top:400px;height:400px;text-align:center"><h3>Antes, con $1.000</h3><div style="margin-top:26px">{candy}&nbsp;&nbsp;{candy}</div></div><div class="sheet" id="X-b" style="top:870px;height:400px;text-align:center;box-shadow:0 0 0 7px #FFC107"><h3>Ahora, con $1.000</h3><div style="margin-top:26px">{candy}</div></div>',
  lambda D, s, d: TT + up('a', at(s, d, .3)) + up('b', at(s, d, .68))),
 rows('a5', 'Sirve para…', [('idea', 'Estudiar', '', .12), ('contrato', 'Un trámite', '', .35), ('ojo', 'Una noticia', '', .65)], True),
 hook('a6', '¿Es importante?', 'Verifica<br><em>la fuente</em>', 'lupa', ft=740, fh=580), truco('a7', 8, 'Mañana: el #9')]
if __name__ == '__main__': run(P, S, 'Aprende con IA')
