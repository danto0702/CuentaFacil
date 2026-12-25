# Idea 17 · Descripcion de producto. Bicycle and texts invented.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
T = 'Descripciones que<br>venden con IA'
bike = '<svg id="X-bk" viewBox="0 0 640 400" style="width:640px;display:block;margin:0 auto" fill="none" stroke="#1F1F1F" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"><circle cx="140" cy="270" r="105"/><circle cx="500" cy="270" r="105"/><path stroke="#E0A800" d="M140 270L240 120H430L310 270H140M240 120L310 270M430 120L500 270M430 120L415 70"/><path d="M200 105H275M240 120L232 105M415 70H470"/><circle cx="310" cy="270" r="20"/></svg>'
def ad(txt, cls=''): return f'<div style="background:#F3E7C0;border-radius:26px;padding:34px 0 24px;margin-bottom:28px">{bike}</div>{txt}'
S = [sheet('b1', T, ad('<b style="font:800 58px/1.1 Montserrat">Se vende, en buen estado</b>') , top=400, tail=.2, extra='<div id="X-no" style="position:absolute;left:0;right:0;top:760px;text-align:center"><span style="display:inline-block;padding:16px 40px;border:10px solid #E53935;border-radius:22px;color:#E53935;background:#fff;font:800 92px/1 Montserrat,sans-serif;transform:rotate(-8deg)">NO VENDE</span></div>', js=lambda D, s, d: slam('no', at(s, d, .72))),
 hook('b2', T, 'Antes de subir<br>tu <em>producto</em>…', 'andres-notificaciones'),
 rows('b3', 'Dale 3 datos a la IA', [('tienda', '¿Qué es?', 'Tipo, tamaño y estado', .5), ('personas', '¿Para quién sirve?', 'Quién lo va a usar', .66), ('estrella', '¿Qué lo hace diferente?', 'Lo que otros no tienen', .82)], True),
 typing('b4', 'Copia y cambia los datos', 'Escribe una descripción corta para vender esta bicicleta. Rin 26, recién ajustada, ideal para ir al trabajo.', '¡Hola! ¿Qué vas a vender?', size=50),
 sheet('b5', 'Mira el cambio', ad('<b style="font:800 50px/1.12 Montserrat">Llega al trabajo sin trancones</b><br><span style="display:block;margin-top:18px">Bicicleta rin 26, <span class="hl">recién ajustada</span> y lista para rodar. <span class="hl">Ideal para ir al trabajo</span> todos los días.</span>'), top=400),
 rows('b6', 'Antes de publicar', [('ojo', 'Solo la verdad', 'Cuenta también los detalles', .12), ('precio', 'El precio', '', .55), ('tarjeta', 'Zona de entrega', '', .78)])]
if __name__ == '__main__': run(P, S, 'Vende mejor con IA')
