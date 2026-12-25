# Idea 1 · Truco 4: nota de voz a cotizacion. Items and prices invented (3x120.000 + 400.000 + 50.000 = 810.000).
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'IA para cotizar<br>en tu negocio'
import math
bars = ''.join(f'<rect class="br" x="{k*22}" y="{70-h}" width="12" height="{2*h}" rx="6" fill="#1F1F1F"/>' for k in range(26) for h in [10 + 54 * abs(math.sin(k * .7 + 1) * math.sin(k * .23 + .5))])
rec = f'<div class="bub y" id="X-q" style="top:400px;padding:34px 40px"><svg width="572" height="140" viewBox="0 0 572 140">{bars}</svg></div>'
S = [('a1', 'dk', .1, T, CSS, rec + fig('p', 'julian-sale', 700, 690), lambda D, s, d: 'tl.from("#X-p",{opacity:0,x:-200,duration:.4,ease:"power3.out"},0);' + pop('q', .1) + f'tl.fromTo("#X-q .br",{{scaleY:.3,transformOrigin:"50% 50%"}},{{scaleY:1,duration:.22,stagger:{{each:.03,repeat:{int(D/.44)},yoyo:true}}}},.2);'),
 hook('a2', T, 'Otra noche<br><em>cotizando a mano</em>', 'julian-noche', ft=760, fh=600),
 ('a3', 'dk', .1, 'Toca el micrófono<br>y dicta', CSS, f'<div id="X-m" style="position:absolute;left:290px;top:560px;width:500px;height:500px;border-radius:50%;background:#FFC107;display:grid;place-items:center">{ico("mic", 300, "#1F1F1F")}</div><div id="X-r" style="position:absolute;left:290px;top:560px;width:500px;height:500px;border-radius:50%;border:8px solid #FFC107"></div>',
  lambda D, s, d: TT + pop('m', .1) + 'tl.fromTo("#X-r",{scale:1,opacity:.9},{scale:1.5,opacity:0,duration:1,repeat:3,ease:"power1.out"},.5);'),
 typing('a4', 'Dicta y pide la tabla', '🎙️ Tres sillas a $120.000, una mesa a $400.000 y transporte, $50.000. Arma la cotización en una tabla, con el total.', '¡Hola! ¿En qué te ayudo?'),
 sheet('a5', 'De tu voz a la cotización', '<h3>Cotización</h3>' + table([('3 sillas × $120.000', '$360.000'), ('1 mesa', '$400.000'), ('Transporte', '$50.000')], ('Total', '$810.000')), tail=.8, who='marcela-celebra'),
 rows('a6', 'Antes de enviarla', [('lista', 'Revisa las sumas', 'Y los precios', 0), ('personas', 'Datos del cliente', 'Que estén bien escritos', .2), ('idea', 'La IA arma, tú confirmas', '', .6)], tail=.3),
 truco('a7', 4, 'Mañana: el #5')]
if __name__ == '__main__': run(P, S, 'Cotiza más rápido')
