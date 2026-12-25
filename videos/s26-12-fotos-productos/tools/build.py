# Idea 12 · Fotos de productos con IA. Illustrative before/after with the bank mug; labelled as an example, not a real AI edit.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Fotos de productos<br>con IA'
mug = asset('taza-logo')
C = CSS + '''
.fr{position:absolute;left:140px;top:400px;width:800px;height:900px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 12px #fff,0 40px 80px -20px rgba(0,0,0,.9)}
.fr .s{position:absolute;inset:0}.fr img{position:absolute;left:150px;top:260px;width:500px}
.an{background:radial-gradient(circle at 20% 15%,#6a5a44,transparent 45%),repeating-linear-gradient(8deg,#4a3b2a 0 60px,#3f3223 60px 124px)}.an img{filter:brightness(.55) saturate(.6) blur(3px);transform:rotate(-7deg)}
.an i{position:absolute;border-radius:12px;background:#5d5a55;opacity:.8}
.de{background:radial-gradient(80% 60% at 30% 20%,#FFF8E1,#F1E3BC 70%,#DFCB95)}.de img{filter:drop-shadow(0 40px 30px rgba(90,60,0,.35))}
.lb{position:absolute;top:28px;padding:14px 28px;border-radius:999px;font:800 42px/1 "Montserrat",sans-serif;background:#1F1F1F;color:#fff}
.ln{position:absolute;top:0;bottom:0;width:10px;background:#FFC107}
.ej{position:absolute;left:0;right:0;top:1318px;text-align:center;font:500 28px/1 "Inter",sans-serif;color:#CFCFCF}
'''
def photo(clip='100%'):
    return (f'<div class="fr" id="X-f"><div class="s an"><i style="left:40px;top:640px;width:180px;height:200px"></i><i style="left:620px;top:120px;width:150px;height:330px"></i><img src="{mug}"><b class="lb" style="left:28px">Antes</b></div>'
            f'<div class="s de" id="X-de" style="clip-path:inset(0 0 0 {clip})"><img src="{mug}"><b class="lb" style="right:28px;background:#FFC107;color:#1F1F1F">Después</b></div><div class="ln" id="X-ln" style="left:{clip}"></div></div><p class="ej">Imagen de ejemplo</p>')
def wipe(t, a, b, dur): return f'tl.fromTo("#X-de",{{clipPath:"inset(0% 0% 0% {a}%)"}},{{clipPath:"inset(0% 0% 0% {b}%)",duration:{dur},ease:"power2.inOut"}},{t});tl.fromTo("#X-ln",{{left:"{a}%"}},{{left:"{b}%",duration:{dur},ease:"power2.inOut"}},{t});'
S = [('b1', 'dk', .1, T, C, photo(), lambda D, s, d: wipe(.4, 100, 50, 1.1) + f'tl.to("#X-de",{{clipPath:"inset(0% 0% 0% 0%)",duration:.6}},{at(s, d, .72)});tl.to("#X-ln",{{left:"-2%",duration:.6}},{at(s, d, .72)});'),
 hook('b2', T, 'Antes de pagar<br>un <em>fotógrafo</em>…', 'rosa-pedidos'),
 ('b3', 'dk', .15, '1. Luz de ventana', CSS, f'<div id="X-w" style="position:absolute;left:190px;top:430px;width:700px;height:560px;border-radius:30px;background:linear-gradient(135deg,#FFF8E1,#FFD75E);box-shadow:0 0 120px rgba(255,193,7,.5);display:grid;place-items:center">{ico("ventana", 480, "#1F1F1F", 1)}</div>' + f'<div id="X-t" style="position:absolute;left:400px;top:900px"><img src="{mug}" style="width:320px"></div>'
   + '<div class="pill k" id="X-k" style="top:1270px"><span>De lado · Sin flash</span></div>', lambda D, s, d: TT + up('w', 0) + pop('t', at(s, d, .3)) + pop('k', at(s, d, .62))),
 typing('b4', '2. Mejora, no inventes', '📷 Mejora la luz, limpia el fondo y deja el producto tal como es.', 'Sube tu foto', size=56),
 ('b5', 'dk', .2, '3. Igual al producto real', C, photo('0%'), lambda D, s, d: TT + wipe(0, 0, 50, .9) + wipe(at(s, d, .5), 50, 0, .8)),
 rows('b6', 'Úsalo en…', [('lista', 'Tu menú', 'Platos y bebidas', .1), ('tienda', 'Tu tienda', 'Vitrina y promociones', .4), ('web', 'Tu catálogo', 'WhatsApp, redes y página web', .7)], True, tail=.4)]
if __name__ == '__main__': run(P, S, 'Mejores fotos')
