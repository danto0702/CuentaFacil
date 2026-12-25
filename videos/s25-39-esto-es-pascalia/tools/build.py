# Idea 39 (Fri 25 Dec, 8 a. m.) · Esto es PascalIA en 30 segundos. Pinned intro: topic, audience and what we build.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import at, up, pop, side, slam, zoom, shake, ico, row, TT, CSS
P = sm.Project(ROOT, lead=.1); S = []
C = CSS + '''
.clk{position:absolute;left:240px;top:440px;width:600px;height:600px}.clk text{font:800 210px "Montserrat",sans-serif}
.lg{position:absolute;left:190px;top:1130px;width:700px}
.pas{position:absolute;left:330px;top:660px;height:820px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}
.qb{position:absolute;left:90px;right:90px;top:400px;padding:44px 40px;border-radius:44px;background:#fff;color:#1F1F1F;text-align:center;font:800 68px/1.1 "Montserrat",sans-serif}
.qb:after{content:"";position:absolute;left:470px;bottom:-46px;border:24px solid transparent;border-top-color:#fff}.qb em{font-style:normal;box-shadow:inset 0 -.38em 0 #FFC107}
'''
S.append(('p1', 'dk', .1, 'Trucos de IA para negocios y contratistas', C,
  '<svg class="clk" viewBox="0 0 600 600" id="X-ck"><circle cx="300" cy="300" r="250" fill="none" stroke="#3A3A3A" stroke-width="34"/><circle id="X-ar" cx="300" cy="300" r="250" fill="none" stroke="#FFC107" stroke-width="34" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 300 300)"/><text x="300" y="350" text-anchor="middle" fill="#fff">30</text><text x="300" y="430" text-anchor="middle" fill="#FFC107" style="font-size:54px">segundos</text></svg><img class="lg" id="X-lg" src="assets/brand/logo-horizontal-blanco.png">',
  lambda D, s, d: pop('ck', 0) + f'tl.to("#X-ar",{{attr:{{"stroke-dashoffset":0}},duration:{D - .3:.2f},ease:"power1.inOut"}},.15);' + up('lg', .35)))
S.append(('p2', 'dk', .1, 'Trucos de IA para negocios y contratistas', C,
  '<div class="qb" id="X-q">¿Qué vas a <em>aprender</em> aquí?</div><img class="pas" id="X-p" src="assets/chars/pascal-celular.webp">',
  lambda D, s, d: side('p', 0, 260) + pop('q', .3) + 'tl.to("#X-p",{rotation:1.5,duration:.6,yoyo:true,repeat:3,ease:"sine.inOut"},.5);'))
S.append(('p3', 'dk', .1, 'Trucos de inteligencia artificial para…', C,
  row('a', 420, 'tienda', 'Pequeños negocios', 'Tiendas, restaurantes, talleres') + row('b', 730, 'idea', 'Emprendedores', 'Vender y organizarse mejor') + row('e', 1040, 'carpeta', 'Contratistas', 'Documentos sin enredos'),
  lambda D, s, d: TT + side('a', at(s, d, .38)) + side('b', at(s, d, .62)) + side('e', at(s, d, .8))))
S.append(('p4', 'dk', .1, 'Aquí vas a aprender a…', C,
  row('a', 420, 'precio', 'Cotizar rápido', 'De una nota de voz a la cotización') + row('b', 730, 'chat', 'Escribir mejor', 'Mensajes que suenan a ti') + row('e', 1040, 'contrato', 'Leer un contrato', 'Antes de firmarlo'),
  lambda D, s, d: TT + side('a', at(s, d, 0)) + side('b', at(s, d, .3)) + side('e', at(s, d, .62))))
S.append(('p5', 'dk', .1, 'Y también lo<br>construimos por ti', C,
  row('a', 420, 'web', 'Páginas web', 'Pascal Web', 1) + row('b', 730, 'firma', 'Firma de documentos', 'Pascal Sign', 1) + row('e', 1040, 'chat', 'Asistentes por WhatsApp', 'A la medida de tu negocio', 1),
  lambda D, s, d: TT + side('a', at(s, d, .36), 120) + side('b', at(s, d, .52), 120) + side('e', at(s, d, .78), 120)))
S.append(('p6', 'dk', .25, 'Nuestra regla', C,
  '<p class="big2" id="X-a" style="top:560px">La IA ayuda.</p><p class="big2" id="X-b" style="top:760px;font-size:150px"><em>Tú decides.</em></p>',
  lambda D, s, d: TT + up('a', at(s, d, .36)) + slam('b', at(s, d, .68))))
S.append(sm.contact(pascal=True, tt='Síguenos'))
if __name__ == '__main__': P.build(S)
