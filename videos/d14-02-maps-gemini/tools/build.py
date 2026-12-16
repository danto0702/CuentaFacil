# Video 02 (lunes 14, 12:30 p. m.) · Tu negocio en Google Maps con ayuda de Gemini. ~42 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 02).
# All business data is invented (Panadería La Espiga); maps and listings are generic mockups without Google logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:170px;top:380px;width:740px;height:980px'
def at(s, d, f): return f'{s + d * f:.2f}'

CSS = '''
.map{position:absolute;inset:0;background:#E9E9E9;overflow:hidden}
.rd{position:absolute;background:#FFFFFF;box-shadow:0 0 0 2px #D6D6D6}
.blk{position:absolute;border-radius:14px;background:#DADADA}
.srch{position:absolute;left:24px;right:24px;top:26px;height:86px;border-radius:44px;background:#fff;box-shadow:0 8px 20px -8px rgba(0,0,0,.35);
  display:flex;align-items:center;gap:16px;padding:0 30px;font:500 34px/1 "Inter",sans-serif;color:#1F1F1F}
.pin{position:absolute;width:64px;height:64px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#FFC107;box-shadow:0 6px 12px rgba(0,0,0,.3)}
.pin:after{content:"";position:absolute;left:20px;top:20px;width:24px;height:24px;border-radius:50%;background:#1F1F1F}
.pin.gr{background:#9E9E9E}
.pin.gr:after{background:#F4F4F4}
.plab{position:absolute;padding:12px 18px;border-radius:16px;background:#fff;box-shadow:0 6px 16px -6px rgba(0,0,0,.4);font:600 28px/1.2 "Inter",sans-serif;color:#1F1F1F}
.plab small{display:block;font:500 24px/1.2 "Inter",sans-serif;color:#6A6A6A}
.fic{position:absolute;left:90px;right:90px;top:400px;height:900px;border-radius:40px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);overflow:hidden;color:#1F1F1F}
.fhd{position:absolute;left:0;right:0;top:0;height:362px;background:#fff;overflow:hidden}
.fic .ph0{height:240px;background:linear-gradient(135deg,#F1D9A6,#D9A55B);display:grid;place-items:center;font-size:120px}
.fic h3{margin:28px 36px 6px;font:800 48px/1.1 "Montserrat",sans-serif}
.fic .stars{margin:0 36px;font:600 32px/1 "Inter",sans-serif;color:#6A6A6A}
.fic .stars b{color:#A87A00;letter-spacing:4px}
.row{display:flex;align-items:center;gap:20px;margin:0 36px;padding:32px 0;border-top:2px solid #EEE;font:500 38px/1.2 "Inter",sans-serif}
.row i{flex:none;width:54px;font-style:normal;font-size:38px;text-align:center}
.row span{flex:1}
.row em{flex:none;width:52px;height:52px;border-radius:50%;background:#FFC107;color:#1F1F1F;display:grid;place-items:center;font:800 32px/1 "Montserrat",sans-serif;font-style:normal}
.bar{display:inline-block;height:24px;border-radius:12px;background:#E3E3E3;vertical-align:middle}
.steps{position:absolute;left:0;right:0;top:1376px;display:flex;justify-content:center;gap:24px}
.steps span{width:84px;height:84px;border-radius:50%;background:#1F1F1F;box-shadow:inset 0 0 0 4px #FFC107;color:#FFC107;display:grid;place-items:center;font:800 44px/1 "Montserrat",sans-serif}
.wd{display:none}
.rv{position:absolute;left:110px;right:110px;border-radius:34px;background:#fff;box-shadow:0 30px 60px -20px rgba(0,0,0,.8);padding:32px 36px;color:#1F1F1F}
.rv h4{display:flex;align-items:center;gap:18px;margin-bottom:16px;font:800 34px/1 "Montserrat",sans-serif}
.rv h4 i{width:60px;height:60px;border-radius:50%;background:#D9D9D9;display:grid;place-items:center;font-style:normal;font-size:30px}
.rv .st{font:600 40px/1 "Inter",sans-serif;color:#A87A00;letter-spacing:4px;margin-bottom:14px}
.rv .st s{color:#8E8E8E;text-decoration:none}
.rv p{font:500 34px/1.35 "Inter",sans-serif}
.rv.ans{background:#FFF8E1;box-shadow:inset 0 0 0 4px #FFC107,0 30px 60px -20px rgba(0,0,0,.8)}
.rv.ans h4 i{background:#FFC107}
.gal{position:absolute;left:90px;right:90px;top:420px;display:grid;grid-template-columns:1fr 1fr;gap:26px}
.gal div{height:420px;border-radius:30px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-size:150px;line-height:1;
  box-shadow:0 30px 50px -20px rgba(0,0,0,.8)}
.gal div b{font:800 36px/1 "Montserrat",sans-serif;color:#1F1F1F;background:#fff;padding:10px 20px;border-radius:14px}
.gal div.w{grid-column:1 / span 2;height:380px}
.cal{position:absolute;left:0;right:0;top:1340px;text-align:center}
.cal span{display:inline-block;padding:16px 30px;border-radius:999px;background:#FFC107;color:#1F1F1F;font:800 38px/1 "Montserrat",sans-serif}
.kw{position:absolute;left:140px;right:140px;top:460px;height:760px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8)}
.kwt{position:absolute;left:0;right:0;top:560px;text-align:center;font:800 54px/1.1 "Montserrat",sans-serif;color:#fff}
.kwb{position:absolute;left:0;right:0;top:680px;text-align:center;font:800 210px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.03em;text-shadow:0 0 50px rgba(255,193,7,.45)}
.kws{position:absolute;left:180px;right:180px;top:960px;text-align:center;font:600 38px/1.3 "Inter",sans-serif;color:#E9E9E9}
.bub{position:absolute;left:0;right:0;top:1100px;text-align:center;font-size:90px}
'''

MAP = ('<div class="map"><div class="rd" style="left:-40px;right:-40px;top:420px;height:46px;transform:rotate(-8deg)"></div>'
       '<div class="rd" style="left:300px;top:-60px;width:40px;bottom:-60px;transform:rotate(6deg)"></div>'
       '<div class="rd" style="left:-40px;right:-40px;top:720px;height:34px;transform:rotate(4deg)"></div>'
       '<div class="blk" style="left:30px;top:170px;width:220px;height:200px"></div><div class="blk" style="left:400px;top:150px;width:270px;height:220px"></div>'
       '<div class="blk" style="left:30px;top:520px;width:230px;height:150px"></div><div class="blk" style="left:400px;top:540px;width:260px;height:140px"></div>'
       '<div class="blk" style="left:60px;top:800px;width:560px;height:100px"></div></div>')

def fic(rows, filled):
    head = ('<div class="ph0">🥖</div><h3>Panadería La Espiga</h3><p class="stars"><b>★★★★★</b> 4,8 · 126 reseñas</p>' if filled else
            '<div class="ph0" style="background:#E3E3E3;font-size:0"></div><h3><span class="bar" style="width:420px;height:40px"></span></h3>'
            '<p class="stars"><span class="bar" style="width:260px"></span></p>')
    return head + rows

DATA = [('🏪', 'Panadería La Espiga'), ('🕕', 'Lun a sáb · 6:00 a. m. a 8:00 p. m.'), ('📞', '300 000 0000'), ('📍', 'Calle 10 # 5-23, barrio Centro')]
ROWS_EMPTY = ''.join(f'<div class="row"><i>{ic}</i><span><span class="bar" style="width:{w}px"></span></span></div>' for (ic, _), w in zip(DATA, (380, 440, 300, 400)))
ROWS_FULL = ''.join(f'<div class="row"><i>{ic}</i><span>{t}</span><em id="X-k{i}">✓</em></div>' for i, (ic, t) in enumerate(DATA))
PROMPT = 'Escribe la descripción de una panadería de barrio, cálida, en 600 caracteres, con lo que nos hace distintos.'
PW = PROMPT.split()
TYPED = ' '.join(f'<span class="wd" id="X-w{i}">{w}</span>' for i, w in enumerate(PW))

S = []
# b1 · hook: search "panadería cerca de mí", grey pin without data
S.append(('b1', 'dk', .25, '¿Tu negocio sale en Maps?', CSS,
  f'<div id="X-ph" class="ph" style="{PH}"><div class="in">{MAP}'
  '<div class="srch">🔍 <span id="X-q">panadería cerca de mí</span></div>'
  '<i class="pin gr" id="X-p0" style="left:330px;top:520px"></i>'
  '<div class="plab" id="X-l0" style="left:200px;top:610px">Panadería<small>Sin horario · Sin fotos</small></div>'
  '<i class="pin" id="X-p1" style="left:120px;top:260px"></i><i class="pin" id="X-p2" style="left:560px;top:300px"></i></div></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-q",{{opacity:0,duration:.3}},.4);
tl.from("#X-p1,#X-p2",{{y:-60,opacity:0,duration:.3,stagger:.12,ease:"back.out(2)"}},{at(s, d, .3)});
tl.from("#X-p0",{{y:-60,opacity:0,duration:.3,ease:"back.out(2)"}},{at(s, d, .5)});
tl.from("#X-l0",{{opacity:0,scale:.7,duration:.3,ease:"back.out(2)"}},{at(s, d, .62)});'''))
# b2 · listing that fills + 3 steps
S.append(('b2', 'dk', .25, '3 pasos', CSS,
  f'<div class="fic" id="X-f">{fic(ROWS_EMPTY, False)}<div class="fhd" id="X-f2" style="opacity:0">{fic("", True)}</div></div>'
  '<div class="steps" id="X-sp"><span>1</span><span>2</span><span>3</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-f",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.to("#X-f2",{{opacity:1,duration:.4}},{at(s, d, .35)});
tl.from("#X-sp span",{{scale:0,duration:.3,stagger:.15,ease:"back.out(2.2)"}},{at(s, d, .75)});'''))
# b3 · 1. complete data
S.append(('b3', 'dk', .25, '1. Datos completos', CSS,
  f'<div class="fic" id="X-f">{fic(ROWS_FULL, True)}</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-k{i}",{{scale:0,duration:.25,ease:"back.out(2.5)"}},{at(s, d, .25 + .12 * i)});' for i in range(4))))
# b4 · 2. ask Gemini for the description
S.append(('b4', 'dk', .1, '2. Descripción y reseñas con IA', CSS,
  chat('X-ph', [], inp='<span class="ph0">Escribe un mensaje…</span>', style=PH),
  lambda D, s, d: '''tl.from("#X-tt",{opacity:0,y:-40,duration:.3,ease:"power3.out"},0);
tl.from("#X-ph",{y:700,duration:.45,ease:"power3.out"},0);'''))
# b5 · the prompt, typed word by word, then sent with the start of a reply
S.append(('b5', 'dk', .45, '2. Descripción y reseñas con IA', CSS + '#X-a1{opacity:0}',
  chat('X-ph', [('me', TYPED, 'X-m1'), ('ai', 'En La Espiga horneamos desde las 6 de la mañana, con recetas de la casa y precios de barrio…', 'X-a1')], style=PH),
  lambda D, s, d: ''.join(f'tl.set("#X-w{i}",{{display:"inline"}},{s + d * .9 * i / len(PW):.2f});' for i in range(len(PW)))
  + f'tl.to("#X-a1",{{opacity:1,duration:.3}},{s + d:.2f});'))
# b6 · a 3-star review and a kind answer
S.append(('b6', 'dk', .3, '2. Descripción y reseñas con IA', CSS,
  '<div class="rv" id="X-r" style="top:400px"><h4><i>👤</i>Cliente</h4><p class="st">★★★<s>★★</s></p><p>El pan es muy bueno, pero me atendieron lento.</p></div>'
  '<div class="rv ans" id="X-a" style="top:830px"><h4><i>🥖</i>Respuesta del negocio</h4><p>¡Gracias por contarnos! Ya organizamos el turno de la mañana para atenderte más rápido. Te esperamos.</p></div>',
  lambda D, s, d: f'''tl.from("#X-r",{{opacity:0,x:-200,duration:.35,ease:"power3.out"}},0);
tl.from("#X-a",{{opacity:0,y:120,duration:.4,ease:"back.out(1.4)"}},{at(s, d, .4)});'''))
# b7 · 3. real photos
S.append(('b7', 'dk', .3, '3. Fotos reales', CSS,
  '<div class="gal"><div id="X-g1" style="background:linear-gradient(135deg,#F6D9A0,#D99A4E)">🥐<b>Pan</b></div>'
  '<div id="X-g2" style="background:linear-gradient(135deg,#FFF1C9,#E8C36B)">🍞<b>Vitrina</b></div>'
  '<div id="X-g3" class="w" style="background:linear-gradient(135deg,#F0E3CF,#C9A27A)">🏠<b>Fachada</b></div></div>'
  '<div class="cal" id="X-c"><span>📅 Renuévalas cada mes</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-g1,#X-g2,#X-g3",{{opacity:0,scale:.6,duration:.35,stagger:.18,ease:"back.out(1.8)"}},.1);
tl.from("#X-c",{{opacity:0,y:40,duration:.3,ease:"back.out(2)"}},{at(s, d, .72)});'''))
# b8 · CTA: comment MAPS
S.append(('b8', 'dk', .5, 'Comenta MAPS', CSS,
  '<div class="kw" id="X-k"></div><p class="kwt" id="X-t">Comenta</p><p class="kwb" id="X-b">MAPS</p>'
  '<p class="kws" id="X-s">y te paso los textos para tu descripción y tus reseñas</p><p class="bub" id="X-u">💬</p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-k",{{opacity:0,scale:.7,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-t",{{opacity:0,y:30,duration:.3}},.15);
tl.from("#X-b",{{opacity:0,scale:2.2,duration:.35,ease:"power4.in"}},.3);
tl.from("#X-s",{{opacity:0,y:30,duration:.3}},{at(s, d, .3)});
tl.from("#X-u",{{opacity:0,scale:0,duration:.35,ease:"back.out(2.5)"}},{at(s, d, .5)});'''))

S.append(sm.contact(pascal=False))

if __name__ == '__main__':
    P.build(S)
