# Idea 41 (Fri 25 Dec, 6 p. m.) · Mensaje de fin de ano a clientes con IA. Marta and the messages are invented; generic chat mockups.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import at, up, pop, side, slam, zoom, shake, ico, row, TT, CSS
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1); S = []
from semana import chat
PH = 'left:140px;top:380px;width:800px;height:1010px'
C = CSS + '''
.fw{font-size:27px;color:#4A3B00;display:block;margin-bottom:8px}
.st2{position:absolute;left:0;right:0;top:900px;text-align:center}.st2 span{display:inline-block;padding:16px 40px;border:10px solid #E53935;border-radius:22px;color:#E53935;background:#fff;font:800 84px/1 "Montserrat",sans-serif;transform:rotate(-8deg)}
.cmp{position:absolute;left:70px;right:70px;border-radius:40px;padding:38px 44px;font:500 43px/1.34 "Inter",sans-serif}.cmp b{display:block;font:800 42px/1 "Montserrat",sans-serif;margin-bottom:20px}
.cmp.n{background:#2A2A2A;color:#BDBDBD;box-shadow:inset 0 0 0 3px #454545}.cmp.s{background:#fff;color:#1F1F1F;box-shadow:0 0 0 7px #FFC107}.cmp mark{background:linear-gradient(#FFC107,#FFC107) no-repeat 0 0/0% 100%;color:inherit;border-radius:8px;padding:0 5px}
.pr{position:absolute;left:70px;right:70px;top:430px;border-radius:44px;background:#fff;color:#1F1F1F;padding:56px 52px;font:600 54px/1.38 "Inter",sans-serif}.pr u{text-decoration:none;background:#FFC107;border-radius:12px;padding:2px 14px;font-weight:700;display:inline-block}
.w{opacity:0}
'''
CAD = '✨ Que este nuevo año venga cargado de éxitos, salud y prosperidad para ti y toda tu familia. ¡Feliz Año! ✨'
T1 = 'Saludos a clientes<br>con IA'
def typed(txt):
    return ' '.join(f'<span class="w" id="X-w{i}">{w}</span>' for i, w in enumerate(txt.split()))
PRM = 'Escribe un saludo de Año Nuevo para Marta. Me compra las tortas de cumpleaños de sus hijos. Que suene cercano, en 3 líneas.'
S.append(('m1', 'dk', .1, T1, C, chat('X-ph', [('me', f'<span class="fw">Reenviado muchas veces</span>{CAD}', f'X-b{i}') for i in range(3)], title='Clientes', style=PH) + '<div class="st2" id="X-s"><span>LA MISMA</span></div>',
  lambda D, s, d: 'tl.from("#X-ph",{y:500,duration:.35,ease:"power3.out"},0);' + ''.join(pop(f'b{i}', .3 + i * .35) for i in range(3)) + slam('s', at(s, d, .5)) + shake('ph', at(s, d, .56))))
S.append(pz.hook('m2', T1, 'Antes de enviar tus <em>saludos</em>…', 'rosa-pedidos'))
S.append(('m3', 'dk', .05, 'Copia esta instrucción', C, chat('X-ph', [('ai', '¡Hola! ¿En qué te ayudo?', 'X-h')], style=PH), lambda D, s, d: TT + 'tl.from("#X-ph",{y:500,duration:.35,ease:"power3.out"},0);' + pop('h', .5)))
n = len(PRM.split())
S.append(('m4', 'dk', .3, 'Copia esta instrucción', C, chat('X-ph', [('ai', '¡Hola! ¿En qué te ayudo?', 'X-h'), ('me', f'<span style="font-size:46px;line-height:1.32">{typed(PRM)}</span>', 'X-p')], style=PH),
  lambda D, s, d: ''.join(f'tl.set("#X-w{i}",{{opacity:1}},{s + d * .96 * i / n:.2f});' for i in range(n))))
S.append(('m5', 'dk', .5, 'Mira la diferencia', C, f'<div class="cmp n" id="X-a" style="top:400px"><b>La cadena</b>{CAD}</div><div class="cmp s" id="X-b" style="top:790px"><b>El tuyo, con IA</b>¡Feliz Año, <mark>Marta</mark>! Gracias por dejarnos hacer las <mark>tortas de cumpleaños de tus hijos</mark>. Ojalá en 2027 volvamos a soplar velas con ustedes. Un abrazo de todo el equipo.</div>',
  lambda D, s, d: TT + up('a', 0) + up('b', at(s, d, .12)) + f'tl.to("#X-b mark",{{backgroundSize:"100% 100%",duration:.4,stagger:.45}},{at(s, d, .42)});'))
S.append(('m6', 'dk', .3, 'Úsala con cada cliente', C, '<div class="pr" id="X-p">Escribe un saludo de Año Nuevo para <u id="X-u1">[nombre]</u><br>Me compra <u id="X-u2">[qué te compra]</u><br>Que suene cercano, en 3 líneas.</div>'
  + row('a', 960, 'tienda', 'Un mensaje por cliente', 'Solo cambias lo amarillo', 1), lambda D, s, d: TT + up('p', 0) + f'tl.to("#X-u1",{{scale:1.12,duration:.2,yoyo:true,repeat:1}},{at(s, d, .15)});tl.to("#X-u2",{{scale:1.12,duration:.2,yoyo:true,repeat:1}},{at(s, d, .38)});' + pop('a', at(s, d, .55))))
S.append(('m7', 'dk', .3, 'Antes de enviar', C, row('a', 560, 'contrato', 'Revísalo', 'Que el dato y el nombre sean correctos') + row('b', 880, 'idea', 'Guarda este video', 'Y úsalo con tus clientes', 1), lambda D, s, d: TT + side('a', .1) + side('b', at(s, d, .58), 120)))
S.append(sm.contact(tt='IA para atender mejor'))
if __name__ == '__main__': P.build(S)
