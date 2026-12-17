# Short (~30 s) · Cómo usar la IA para ayudar a tus hijos con las tareas sin hacérselas. Screens + voice-over.
# Requested by the owner on 17 Dec 2026. The homework, the chat and the child's words are invented; generic mockups, no logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT, lead=.1)
PH = 'left:150px;top:330px;width:780px;height:1000px'
def at(s, d, f): return f'{s + d * f:.2f}'

CSS = '''
mark{background:#1F1F1F;color:#FFC107;padding:2px 8px;border-radius:8px;font-weight:700}
.gr{color:#616161}
.no{position:absolute;left:0;right:0;top:930px;text-align:center;z-index:20}
.no span{display:inline-block;padding:14px 40px;border:10px solid #E53935;border-radius:22px;color:#E53935;background:rgba(255,255,255,.94);
  font:800 92px/1 "Montserrat",sans-serif;transform:rotate(-9deg)}
.ws{position:absolute;left:80px;right:80px;top:420px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8);padding:60px 50px;text-align:center}
.ws .q{font:600 46px/1.35 "Inter",sans-serif;color:#fff;font-style:italic}
.ws .ic{font-size:110px;line-height:1;margin-bottom:30px}
.ws .ok{margin-top:44px;font:800 58px/1.15 "Montserrat",sans-serif;color:#FFC107}
.ws .ok small{display:block;margin-top:18px;font:600 36px/1.3 "Inter",sans-serif;color:#E9E9E9}
'''

S = []
# t1 · the AI did the homework
S.append(('t1', 'dk', .1, '¿Tarea con IA?', CSS,
  chat('X-ph', [('me', 'Hazme la tarea de fracciones 😴', 'X-m1'),
                ('ai', '<span class="gr">1. 1/2 + 1/4 = 3/4<br>2. 2/3 + 1/6 = 5/6<br>3. 3/5 + 1/10 = 7/10</span>', 'X-m2')], style=PH) +
  '<div class="no" id="X-no"><span>Así no aprende</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:500,duration:.4,ease:"power3.out"}},0);
tl.from("#X-m2",{{opacity:0,y:30,duration:.25}},.35);
tl.from("#X-no",{{opacity:0,scale:2.2,duration:.25,ease:"power4.in"}},{at(s, d, .55)});'''))
# t2 · the prompt
PROMPT = ('Explícale a mi hijo de 10 años cómo sumar fracciones, paso a paso y con un ejemplo. '
          '<mark id="X-mk">No le des la respuesta.</mark>')
S.append(('t2', 'dk', .1, 'Este pedido', CSS, chat('X-ph', [('me', PROMPT, 'X-m1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:40,duration:.3}},{at(s, d, .15)});
tl.from("#X-mk",{{backgroundColor:"rgba(0,0,0,0)",color:"#1F1F1F",duration:.2}},{at(s, d, .7)});'''))
# t3 · questions, he solves it
S.append(('t3', 'dk', .1, 'Que piense él', CSS,
  chat('X-ph', [('ai', 'Para sumar 1/2 + 1/4, ¿qué tienen que tener igual las dos fracciones? 🤔', 'X-m1'),
                ('me', '¡El número de abajo!', 'X-m2'),
                ('ai', '¡Exacto! Ahora hazlo tú: ¿cuánto da?', 'X-m3'),
                ('me', '3/4 ✏️', 'X-m4')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-m{i}",{{opacity:0,y:30,duration:.25}},{at(s, d, f)});' for i, f in ((1, .05), (2, .35), (3, .55), (4, .8)))))
# t4 · let him explain it
S.append(('t4', 'dk', .1, 'Que te lo explique', CSS,
  '<div class="ws" id="X-ws"><p class="ic">🧒</p><p class="q">«Primero se igualan los de abajo, y después se suman los de arriba.»</p>'
  '<p class="ok" id="X-ok">Si lo explica, lo aprendió ✓</p></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ws",{{scale:.8,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-ok",{{opacity:0,y:30,duration:.3}},{at(s, d, .55)});'''))
# t5 · check the AI
S.append(('t5', 'dk', .1, 'Revisa siempre', CSS,
  '<div class="ws" id="X-ws"><p class="ic">⚠️</p><p class="ok" style="margin-top:0">La IA también se equivoca'
  '<small>Compáralo con el cuaderno o el libro del colegio</small></p></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ws",{{scale:.8,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);'''))
S.append(sm.contact(tail=.1))

if __name__ == '__main__':
    P.build(S, end_dur=.8)
