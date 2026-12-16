# Video 06 (martes 15, 7:30 p. m.) · Los 5 mensajes de WhatsApp que todo negocio debería tener listos. ~38 s, screens + VO.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 06).
# The business (Tienda Mi Estilo), its prices and address are invented; the chat is a generic mockup without WhatsApp logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:400px;width:780px;height:960px'
def at(s, d, f): return f'{s + d * f:.2f}'

MSG = [('Bienvenida', '¡Hola! Bienvenida a Tienda Mi Estilo 👋 ¿Qué estás buscando hoy?'),
       ('Precios', 'Blusas desde $35.000 y jeans desde $70.000. Te envío el catálogo.'),
       ('Horario', 'Lunes a sábado, 9:00 a. m. a 7:00 p. m. · Calle 8 # 4-12.'),
       ('Confirmado', '¡Pedido confirmado! 1 blusa talla M. Te llega el jueves.'),
       ('Seguimiento', '¿Te llegó bien tu pedido? Cuéntanos cómo te fue 😊')]
SHIFT = [0, 0, 0, 150, 290]  # chat scroll when the 4th and 5th messages arrive

CSS = '''
.nb{display:flex;align-items:flex-start;gap:14px}
.nb b{flex:none;width:48px;height:48px;border-radius:50%;background:#1F1F1F;color:#FFC107;display:grid;place-items:center;font:800 28px/1 "Montserrat",sans-serif}
.dots{position:absolute;left:0;right:0;top:300px;display:flex;justify-content:center;gap:14px}
.dots i{width:64px;height:64px;border-radius:50%;background:#2A2A2A;box-shadow:inset 0 0 0 3px #4A4A4A;display:grid;place-items:center;font:800 32px/1 "Montserrat",sans-serif;color:#BDBDBD;font-style:normal}
.dots i.on{background:#FFC107;color:#1F1F1F;box-shadow:none}
.cnt{position:absolute;left:0;right:0;top:420px;height:300px;text-align:center}
.cnt span{position:absolute;left:0;right:0;font:800 280px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.04em;text-shadow:0 0 50px rgba(255,193,7,.45);opacity:0}
.cnt small{position:absolute;left:0;right:0;top:300px;font:800 52px/1 "Montserrat",sans-serif;color:#fff}
.inc{position:absolute;padding:20px 28px;border-radius:30px 30px 30px 8px;background:#fff;color:#1F1F1F;font:600 38px/1 "Inter",sans-serif;box-shadow:0 20px 40px -14px rgba(0,0,0,.8)}
.qr{position:absolute;left:130px;right:130px;top:430px;border-radius:30px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);color:#1F1F1F;overflow:hidden}
.qr h4{background:#1F1F1F;color:#FFC107;padding:26px 32px;font:800 42px/1 "Montserrat",sans-serif}
.qr div{display:flex;align-items:center;gap:20px;padding:24px 32px;border-top:2px solid #EEE;font:500 34px/1.2 "Inter",sans-serif}
.qr code{flex:none;padding:8px 14px;border-radius:12px;background:#FFC107;font:800 30px/1 "Montserrat",sans-serif;color:#1F1F1F}
.kw{position:absolute;left:140px;right:140px;top:440px;height:640px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8)}
.kwt{position:absolute;left:0;right:0;top:540px;text-align:center;font:800 54px/1.1 "Montserrat",sans-serif;color:#fff}
.kwb{position:absolute;left:0;right:0;top:640px;text-align:center;font:800 230px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.03em;text-shadow:0 0 50px rgba(255,193,7,.45)}
.kws{position:absolute;left:190px;right:190px;top:910px;text-align:center;font:600 38px/1.3 "Inter",sans-serif;color:#E9E9E9}
'''

def bubbles(upto):
    return [('me', f'<span class="nb"><b>{i + 1}</b><span>{t}</span></span>', f'X-b{i}') for i, (_, t) in enumerate(MSG[:upto + 1])]

def dots(k):
    return '<div class="dots" id="X-ds">' + ''.join(f'<i class="{"on" if j <= k else ""}" id="X-d{j}">{j + 1}</i>' for j in range(5)) + '</div>'

S = []
# g1 · hook: five stacked messages
S.append(('g1', 'dk', .3, '5 mensajes listos', CSS,
  chat('X-ph', bubbles(4), title='Tienda Mi Estilo', style=PH),
  lambda D, s, d: '''tl.from("#X-tt",{opacity:0,y:-40,duration:.3,ease:"power3.out"},0);
tl.from("#X-ph",{y:700,duration:.45,ease:"power3.out"},0);
tl.set("#X-ph-b",{y:-330},0);
tl.from("#X-b0,#X-b1,#X-b2,#X-b3,#X-b4",{opacity:0,x:120,duration:.25,stagger:.18,ease:"back.out(1.6)"},.3);'''))
# g2 · same answer 20 times a day: counter
inc = ''.join(f'<div class="inc" id="X-q{i}" style="left:{x}px;top:{y}px">¿Precio? 🙋</div>' for i, (x, y) in enumerate(
    [(90, 860), (560, 900), (180, 1020), (600, 1060), (120, 1180), (520, 1210)]))
nums = ''.join(f'<span id="X-n{n}">{n}</span>' for n in range(1, 21))
S.append(('g2', 'dk', .3, 'Lo mismo, 20 veces al día', CSS,
  f'<div class="cnt">{nums}<small>veces al día</small></div>{inc}',
  lambda D, s, d: '''tl.from("#X-tt",{opacity:0,y:-40,duration:.3,ease:"power3.out"},0);
''' + ''.join(f'tl.set("#X-n{n}",{{opacity:1}},{.2 + (n - 1) * d * .8 / 20:.2f});' + (f'tl.set("#X-n{n}",{{opacity:0}},{.2 + n * d * .8 / 20:.2f});' if n < 20 else '') for n in range(1, 21))
  + ''.join(f'tl.from("#X-q{i}",{{opacity:0,scale:.4,duration:.2,ease:"back.out(2)"}},{.3 + i * d * .12:.2f});' for i in range(6))))
# g3..g7 · one message per line, accumulating in the chat
for k, n in enumerate(['g3', 'g4', 'g5', 'g6', 'g7']):
    S.append((n, 'dk', .25, f'{k + 1}. {MSG[k][0]}', CSS,
      dots(k) + chat('X-ph', bubbles(k), title='Tienda Mi Estilo', style=PH),
      (lambda k: lambda D, s, d: (('tl.from("#X-tt",{opacity:0,y:-40,duration:.3,ease:"power3.out"},0);'
          'tl.from("#X-ph",{y:700,duration:.45,ease:"power3.out"},0);tl.from("#X-ds",{opacity:0,duration:.3},0);') if k == 0 else
          'tl.from("#X-tt span",{opacity:0,x:-40,duration:.25,ease:"power3.out"},0);')
        + (f'tl.set("#X-ph-b",{{y:-{SHIFT[k - 1]}}},0);tl.to("#X-ph-b",{{y:-{SHIFT[k]},duration:.35,ease:"power2.out"}},.05);' if SHIFT[k] else '')
        + f'tl.from("#X-b{k}",{{opacity:0,x:140,duration:.3,ease:"back.out(1.6)"}},{s + .1:.2f});'
        + f'tl.from("#X-d{k}",{{scale:1.6,duration:.3,ease:"back.out(2)"}},{s + .1:.2f});')(k)))
# g8 · ask the AI for them, then save them as quick replies
ASK = ('Vendo ropa para mujer en mi barrio, a clientas de 30 a 55 años, y les hablo de tú, con cariño. '
       'Escríbeme 5 mensajes: bienvenida, precios, horario, pedido confirmado y seguimiento.')
QR = [('/hola', 'Bienvenida'), ('/precios', 'Precios o catálogo'), ('/horario', 'Horario y ubicación'), ('/listo', 'Pedido confirmado'), ('/gracias', 'Seguimiento')]
S.append(('g8', 'dk', .3, 'Pídelos a la IA', CSS,
  chat('X-ph', [('me', ASK, 'X-m1')], style=PH)
  + '<div class="qr" id="X-qr"><h4>⚡ Respuestas rápidas</h4>' + ''.join(f'<div><code>{c}</code>{t}</div>' for c, t in QR) + '</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35}},.3);
tl.to("#X-ph",{{opacity:0,scale:.9,duration:.3}},{at(s, d, .58)});
tl.from("#X-qr",{{opacity:0,y:200,duration:.4,ease:"back.out(1.4)"}},{at(s, d, .62)});'''))
# g9 · CTA: comment GUÍA
S.append(('g9', 'dk', .5, 'Comenta GUÍA', CSS,
  '<div class="kw" id="X-k"></div><p class="kwt" id="X-t">Comenta</p><p class="kwb" id="X-b">GUÍA</p>'
  '<p class="kws" id="X-s">y te mando los 5 mensajes listos para adaptar</p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-k",{{opacity:0,scale:.7,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-t",{{opacity:0,y:30,duration:.3}},.15);
tl.from("#X-b",{{opacity:0,scale:2.2,duration:.35,ease:"power4.in"}},.3);
tl.from("#X-s",{{opacity:0,y:30,duration:.3}},{at(s, d, .4)});'''))

S.append(sm.contact(pascal=False))

if __name__ == '__main__':
    P.build(S)
