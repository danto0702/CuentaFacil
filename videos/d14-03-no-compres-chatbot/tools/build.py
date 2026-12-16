# Video 03 (lunes 14, 7:30 p. m.) · No compres un chatbot para tu negocio (todavía). ~37 s, opinion, voice-over with scenes
# (the face-to-camera option needs Danilo's own recording; this is the voice-over alternative the doc allows).
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 03).
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:170px;top:400px;width:740px;height:900px'
def at(s, d, f): return f'{s + d * f:.2f}'

CSS = '''
.buy{position:absolute;left:140px;right:140px;top:520px;height:560px;border-radius:40px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);color:#1F1F1F;padding:44px}
.buy h3{font:800 52px/1.1 "Montserrat",sans-serif;margin-bottom:18px}
.buy p{font:500 34px/1.35 "Inter",sans-serif;color:#4A4A4A}
.buy .btn{position:absolute;left:44px;right:44px;bottom:44px;height:110px;border-radius:30px;background:#1F1F1F;color:#fff;display:grid;place-items:center;font:800 44px/1 "Montserrat",sans-serif}
.hand{position:absolute;left:700px;top:1180px;font-size:150px;line-height:1}
.stop{position:absolute;left:640px;top:900px;width:300px;height:300px;border-radius:50%;background:#FFC107;box-shadow:0 0 0 14px #1F1F1F,0 0 0 20px #FFC107,0 30px 60px rgba(0,0,0,.7);
  display:grid;place-items:center;font:800 76px/1 "Montserrat",sans-serif;color:#1F1F1F}
.ad{position:absolute;padding:24px 32px;border-radius:30px;background:#fff;color:#1F1F1F;font:800 40px/1.15 "Montserrat",sans-serif;box-shadow:0 24px 50px -18px rgba(0,0,0,.8)}
.chk{position:absolute;left:150px;right:150px;display:grid;gap:30px}
.chk div{display:flex;align-items:center;gap:26px;padding:26px 30px;border-radius:30px;background:#2A2A2A;box-shadow:inset 0 0 0 3px #3F3F3F;font:800 42px/1.15 "Montserrat",sans-serif;color:#fff}
.chk i{flex:none;width:78px;height:78px;border-radius:18px;background:#1F1F1F;box-shadow:inset 0 0 0 5px #FFC107;display:grid;place-items:center;font-style:normal;font-size:50px;color:#1F1F1F}
.chk i.on{background:#FFC107}
.nb{position:absolute;left:150px;right:150px;top:420px;height:900px;border-radius:24px;background:#FFF8E1;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);
  background-image:linear-gradient(#FFF8E1 0 120px,transparent 120px),repeating-linear-gradient(#FFF8E1 0 98px,#D9CDA8 98px 101px);overflow:hidden}
.nb:before{content:"";position:absolute;left:96px;top:0;bottom:0;width:4px;background:#E7A3A3}
.nb h4{position:absolute;left:130px;top:40px;font:800 42px/1 "Montserrat",sans-serif;color:#1F1F1F}
.nb p{position:absolute;left:130px;font:700 58px/1 "Montserrat",sans-serif;color:#2B3A67;font-style:italic}
.pl{position:absolute;left:120px;right:120px;top:430px;border-radius:30px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);padding:40px 44px;color:#1F1F1F}
.pl h4{font:800 46px/1 "Montserrat",sans-serif;margin-bottom:24px}
.pl div{display:flex;justify-content:space-between;align-items:center;padding:24px 0;border-top:2px solid #EEE;font:500 38px/1.2 "Inter",sans-serif}
.pl s{position:relative;color:#6A6A6A;text-decoration:none}
.pl s:after{content:"";position:absolute;left:-6px;right:-6px;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:#1F1F1F;transform-origin:0 50%;transform:scaleX(var(--k,0))}
.pl b{margin-left:18px;padding:6px 14px;border-radius:12px;background:#FFC107;font:800 38px/1.2 "Montserrat",sans-serif}
.pl em{font-style:normal;display:flex;align-items:center}
.hp{position:absolute;left:0;right:0;top:1330px;text-align:center}
.hp span{display:inline-block;padding:16px 30px;border-radius:999px;background:#FFC107;color:#1F1F1F;font:800 38px/1 "Montserrat",sans-serif}
.q{position:absolute;left:80px;right:80px;top:1010px;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}
.q em{font-style:normal;color:#FFC107}
'''

ASKS = ['¿Qué te preguntan?', '¿Quién lo actualiza?', '¿Y cuando no sabe?']
def checks(id_, top, on=False, labels=True):
    return (f'<div class="chk" id="{id_}" style="top:{top}px">' + ''.join(
        f'<div id="{id_}{i}"><i class="{"on" if on else ""}" id="{id_}i{i}">{"✓" if on else ""}</i>{ASKS[i] if labels else f"Pregunta {i + 1}"}</div>'
        for i in range(3)) + '</div>')

S = []
# c1 · hook: about to buy, stop
S.append(('c1', 'dk', .3, 'No compres un chatbot (todavía)', CSS,
  '<div class="buy" id="X-b"><h3>Chatbot con IA para tu negocio</h3><p>Responde solo, día y noche. Oferta de diciembre.</p><div class="btn">Comprar ahora</div></div>'
  '<div class="hand" id="X-h">👆</div><div class="stop" id="X-s">ALTO</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-b",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-h",{{x:240,y:400,duration:{d * .45:.2f},ease:"power2.out"}},.2);
tl.from("#X-s",{{scale:0,rotation:-30,duration:.35,ease:"back.out(2.2)"}},{at(s, d, .55)});
tl.to("#X-h",{{y:120,duration:.3,ease:"power2.out"}},{at(s, d, .6)});'''))
# c2 · many offers, three empty boxes
S.append(('c2', 'dk', .3, '3 preguntas antes de pagar', CSS,
  '<div class="ad" id="X-a1" style="left:100px;top:420px;transform:rotate(-4deg)">🤖 ¡Tu chatbot en 1 día!</div>'
  '<div class="ad" id="X-a2" style="left:330px;top:560px;transform:rotate(3deg)">Atiende 24/7 sin empleados</div>'
  '<div class="ad" id="X-a3" style="left:160px;top:700px;transform:rotate(-2deg)">Oferta de diciembre 🎄</div>'
  + checks('X-k', 900, labels=False),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-a1,#X-a2,#X-a3",{{opacity:0,scale:.5,duration:.3,stagger:.22,ease:"back.out(2)"}},.1);
tl.to("#X-a1,#X-a2,#X-a3",{{opacity:.35,duration:.3}},{at(s, d, .5)});
tl.from("#X-k0,#X-k1,#X-k2",{{opacity:0,x:-120,duration:.3,stagger:.15,ease:"power3.out"}},{at(s, d, .55)});'''))
# c3 · 1. what do customers ask
NB = ['¿Precio?', '¿Horario?', '¿Hacen domicilios?']
S.append(('c3', 'dk', .3, '1. ¿Qué te preguntan?', CSS,
  '<div class="nb" id="X-n"><h4>Lo que me preguntan:</h4>' + ''.join(f'<p id="X-p{i}" style="top:{150 + 100 * i}px">{t}</p>' for i, t in enumerate(NB)) + '</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-n",{{y:700,rotation:4,duration:.45,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-p{i}",{{opacity:0,x:-40,duration:.3}},{at(s, d, .08 + .1 * i)});' for i in range(3))))
# c4 · 2. who keeps it updated
PL = [('Pan aliñado', '$1.500', '$1.800'), ('Almojábana', '$2.000', '$2.300'), ('Cierra', '7:00 p. m.', '8:00 p. m.')]
S.append(('c4', 'dk', .3, '2. ¿Quién lo actualiza?', CSS,
  '<div class="pl" id="X-l"><h4>Lista de precios</h4>' + ''.join(
      f'<div><span>{a}</span><em><s id="X-s{i}">{o}</s><b id="X-b{i}">{n}</b></em></div>' for i, (a, o, n) in enumerate(PL)) + '</div>'
  '<div class="hp" id="X-hp"><span>✍️ Alguien tiene que cambiarlo</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-l",{{y:700,duration:.45,ease:"power3.out"}},0);
''' + ''.join(f'tl.to("#X-s{i}",{{"--k":1,duration:.25}},{at(s, d, .4 + .1 * i)});tl.from("#X-b{i}",{{opacity:0,scale:.4,duration:.25,ease:"back.out(2.5)"}},{at(s, d, .45 + .1 * i)});' for i in range(3))
  + f'tl.from("#X-hp",{{opacity:0,y:40,duration:.3,ease:"back.out(2)"}},{at(s, d, .78)});'))
# c5 · 3. what if it doesn't know
S.append(('c5', 'dk', .3, '3. ¿Y cuando no sabe?', CSS,
  chat('X-ph', [('ai', '¿Tienen domicilio a la vereda?', 'X-m1'),
                ('me', 'No tengo ese dato. Te comunico con una persona.', 'X-m2')], title='Chat del negocio', style=PH)
  + '<div class="hp" id="X-hp"><span>✓ Pasa la conversación, no inventa</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:40,duration:.3}},.4);
tl.from("#X-m2",{{opacity:0,y:40,duration:.3}},{at(s, d, .35)});
tl.from("#X-hp",{{opacity:0,y:40,duration:.3,ease:"back.out(2)"}},{at(s, d, .55)});'''))
# c6 · three answers → worth it; question to the audience
S.append(('c6', 'dk', .6, '¿Ya te ofrecieron uno?', CSS,
  checks('X-k', 420, on=True) + '<p class="q" id="X-q">Ahí sí <em>vale la pena</em></p>'
  '<div class="hp" id="X-hp" style="top:1220px"><span>💬 Cuéntame en los comentarios</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ki0,#X-ki1,#X-ki2",{{scale:0,duration:.25,stagger:.15,ease:"back.out(2.5)"}},.15);
tl.from("#X-q",{{opacity:0,scale:.7,duration:.35,ease:"back.out(2)"}},{at(s, d, .2)});
tl.from("#X-hp",{{opacity:0,y:40,duration:.3,ease:"back.out(2)"}},{at(s, d, .6)});'''))

S.append(sm.contact(pascal=False))

if __name__ == '__main__':
    P.build(S)
