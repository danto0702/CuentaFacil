# Video 08 (miércoles 16, 12:30 p. m.) · Mismo post, con y sin IA. ~35 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 08).
# The restaurant (Sazón de la Abuela), its dish and price are invented examples; the posts are generic mockups without social-network logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:400px;width:780px;height:960px'
def at(s, d, f): return f'{s + d * f:.2f}'

A_TXT = 'Hoy tenemos almuerzos. Los esperamos.'
B_TXT = ('Hoy, <u id="X-w0">sancocho de gallina</u> con arroz y jugo natural, <u id="X-w1">$15.000</u>, <u id="X-w2">hasta las 2</u>. '
         'Llega antes de que se acabe. 🍲')

CSS = '''
.po{position:absolute;border-radius:28px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);overflow:hidden;color:#1F1F1F}
.po .hd{display:flex;align-items:center;gap:16px;padding:22px 26px}
.po .hd b{flex:none;width:64px;height:64px;border-radius:50%;background:#1F1F1F;color:#FFC107;display:grid;place-items:center;font:800 26px/1 "Montserrat",sans-serif}
.po .hd span{font:800 30px/1.1 "Montserrat",sans-serif}
.po .hd small{display:block;font:500 22px/1.2 "Inter",sans-serif;color:#5E5E5E}
.po .im{height:420px;display:grid;place-items:center}
.po .im.g{background:#D6D6D6;color:#5E5E5E;font:800 40px/1 "Montserrat",sans-serif}
.po .im.f{background:radial-gradient(60% 60% at 50% 55%,#FFE08A,#F2A93B 70%,#C9702A);font-size:220px;line-height:1}
.po .tx{padding:24px 28px 30px;font:500 34px/1.35 "Inter",sans-serif}
.po u{text-decoration:none;border-radius:6px;padding:0 3px;margin:0 -3px}
.po .tg{position:absolute;right:20px;top:20px;width:76px;height:76px;border-radius:50%;display:grid;place-items:center;font:800 44px/1 "Montserrat",sans-serif}
.tA{background:#5E5E5E;color:#fff}.tB{background:#FFC107;color:#1F1F1F}
.sm{width:470px;top:430px}.sm .hd{padding-right:100px}.sm .hd span{font-size:24px}.sm .tg{width:64px;height:64px;font-size:36px}.sm .im{height:300px}.sm .tx{font-size:28px}.sm .im.f{font-size:150px}.sm .im.g{font-size:30px}
.bg{left:140px;right:140px;top:400px}
.gr{filter:grayscale(1)}
.q{position:absolute;padding:18px 26px;border-radius:22px;background:#FFC107;color:#1F1F1F;font:800 40px/1 "Montserrat",sans-serif;box-shadow:0 20px 40px -10px rgba(0,0,0,.8)}
.ck{position:absolute;left:0;right:0;top:1250px;display:flex;justify-content:center;gap:20px}
.ck span{padding:16px 24px;border-radius:20px;background:#1F1F1F;color:#fff;font:800 36px/1 "Montserrat",sans-serif;box-shadow:inset 0 0 0 4px #FFC107}
.ck span b{color:#FFC107}
.u.on{background:#FFC107}
.ab{position:absolute;left:0;right:0;top:600px;text-align:center;font:800 240px/1 "Montserrat",sans-serif;color:#fff;letter-spacing:-.03em}
.ab em{font-style:normal;color:#FFC107;text-shadow:0 0 50px rgba(255,193,7,.45)}
.ab small{font:800 90px/1 "Montserrat",sans-serif;color:#BDBDBD;margin:0 40px;vertical-align:middle}
.mv{position:absolute;left:150px;right:150px;top:1000px;padding:30px 34px;border-radius:30px;background:#2A2A2A;box-shadow:inset 0 0 0 3px #3A3A3A;text-align:center;font:600 38px/1.35 "Inter",sans-serif;color:#E9E9E9}
.mv b{color:#FFC107;font-family:"Montserrat",sans-serif;font-weight:800}
'''

def post(kind, cls, style='', gray=False, id_='X-po'):
    hd = '<div class="hd"><b>SA</b><span>Sazón de la Abuela<small>Restaurante · hace 1 h</small></span></div>'
    if kind == 'A':
        body = f'<div class="im g">Almuerzos</div><div class="tx">{A_TXT}</div>'
    else:
        body = f'<div class="im f" id="{id_}-im">🍲</div><div class="tx" id="{id_}-tx">{B_TXT}</div>'
    return (f'<div class="po {cls}{" gr" if gray else ""}" id="{id_}" style="{style}">{hd}{body}'
            f'<div class="tg t{kind}">{kind}</div></div>')

PROMPT = 'Reescribe este post con el plato del día, el precio y una razón para venir hoy: "Hoy tenemos almuerzos. Los esperamos."'
S = []
# i1 · A vs B
S.append(('i1', 'dk', .3, '¿Cuál vende más?', CSS,
  post('A', 'sm', 'left:60px', id_='X-pa') + post('B', 'sm', 'right:60px', id_='X-pb'),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-pa",{{x:-600,rotation:-8,duration:.45,ease:"power3.out"}},.1);
tl.from("#X-pb",{{x:600,rotation:8,duration:.45,ease:"power3.out"}},{at(s, d, .3)});'''))
# i2 · A says nothing
QS = [('¿Qué hay?', 'left:90px;top:1150px'), ('¿Cuánto vale?', 'left:560px;top:1210px'), ('¿Hasta qué hora?', 'left:250px;top:1310px')]
S.append(('i2', 'dk', .3, 'A: no dice nada', CSS,
  post('A', 'bg', gray=True) + ''.join(f'<div class="q" id="X-q{i}" style="{st}">{t}</div>' for i, (t, st) in enumerate(QS)),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-po",{{opacity:0,scale:.9,duration:.4,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-q{i}",{{opacity:0,scale:.4,duration:.3,ease:"back.out(2)"}},{at(s, d, .5 + i * .15)});' for i in range(3))))
# i3 · the prompt
S.append(('i3', 'dk', .3, 'B: plato, precio y hora', CSS,
  chat('X-ph', [('me', PROMPT, 'X-m1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},{at(s, d, .15)});'''))
# i4 · post B builds
S.append(('i4', 'dk', .3, 'B: plato, precio y hora', CSS,
  post('B', 'bg'),
  lambda D, s, d: f'''tl.from("#X-po",{{opacity:0,y:200,duration:.4,ease:"power3.out"}},0);
tl.from("#X-po-im",{{opacity:0,scale:1.2,duration:.5,ease:"power2.out"}},.2);
tl.from("#X-po-tx",{{opacity:0,y:30,duration:.4}},{at(s, d, .2)});'''))
# i5 · three checks
S.append(('i5', 'dk', .3, 'Plato · precio · hora', CSS,
  post('B', 'bg') + '<div class="ck"><span id="X-k0"><b>✓</b> Plato</span><span id="X-k1"><b>✓</b> Precio</span><span id="X-k2"><b>✓</b> Hora</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
''' + ''.join(f'tl.to("#X-w{i}",{{backgroundColor:"#FFC107",duration:.2}},{at(s, d, .1 + i * .2)});'
              f'tl.from("#X-k{i}",{{opacity:0,scale:.5,duration:.25,ease:"back.out(2)"}},{at(s, d, .1 + i * .2)});' for i in range(3))))
# i6 · A or B? + MesaViva
S.append(('i6', 'dk', .5, '¿A o B?', CSS,
  '<p class="ab" id="X-ab"><span id="X-a">A</span><small>o</small><em id="X-b">B</em></p>'
  '<div class="mv" id="X-mv">¿Quieres vender más en cada mesa?<br>Mira <b>MesaViva</b> en nuestro perfil</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-a",{{opacity:0,x:-200,duration:.35,ease:"power3.out"}},.1);
tl.from("#X-b",{{opacity:0,x:200,duration:.35,ease:"power3.out"}},.25);
tl.from("#X-mv",{{opacity:0,y:60,duration:.4,ease:"power3.out"}},{at(s, d, .45)});'''))

S.append(sm.contact(pascal=False))

if __name__ == '__main__':
    P.build(S)
