# Video 01 (lunes 14, 7:00 a. m.) · Truco #1: haz que la IA te pregunte antes de responder. 25 s, screen + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 01).
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat, Y, G

P = sm.Project(ROOT)
PH = 'left:170px;top:380px;width:740px;height:980px'
ASK = 'Hazme un plan de ventas'
TRICK = 'Antes de responder, hazme 3 preguntas.'

def at(s, d, f): return f'{s + d * f:.2f}'

CSS = '''
.xx{position:absolute;left:420px;top:500px;width:480px;height:250px;overflow:visible}
.gen{color:#6B6B6B}
.gen mark{background:rgba(255,193,7,.0);color:#6B6B6B;border-radius:6px;padding:0 4px}
.stamp{position:absolute;left:0;right:0;top:1040px;text-align:center}
.stamp span{display:inline-block;padding:14px 30px;border-radius:16px;background:#1F1F1F;color:#FFC107;box-shadow:inset 0 0 0 4px #FFC107;
  font:800 52px/1 "Montserrat",sans-serif;letter-spacing:.08em;transform:rotate(-6deg)}
.wd{opacity:0}
.cur{display:inline-block;width:3px;height:34px;background:#1F1F1F;margin-left:4px;vertical-align:middle}
.nq{display:flex;align-items:center;gap:16px;font-weight:600}
.nq b{flex:none;width:52px;height:52px;border-radius:50%;background:#FFC107;color:#1F1F1F;display:grid;place-items:center;font:800 30px/1 "Montserrat",sans-serif}
.okp{position:absolute;left:0;right:0;top:1384px;text-align:center}
.okp span{display:inline-block;padding:16px 30px;border-radius:999px;background:#FFC107;color:#1F1F1F;font:800 40px/1 "Montserrat",sans-serif;box-shadow:0 14px 34px -10px rgba(255,193,7,.6)}
.n1{top:560px}
.lbl{position:absolute;left:0;right:0;top:960px;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}
.lbl em{font-style:normal;color:#FFC107}
.c1{left:140px;top:440px;width:800px;height:820px}
'''

GENERIC = ('¡Claro! Aquí tienes un plan de ventas completo: 1. Define tu <mark>público objetivo</mark>. 2. Crea una <mark>propuesta de valor única</mark>. '
           '3. Aprovecha las <mark>redes sociales</mark>. 4. Ofrece un <mark>servicio excepcional</mark>. 5. Mide tus resultados y '
           '<mark>optimiza tus procesos</mark>. Recuerda que <mark>la clave del éxito</mark> es la constancia y la innovación…')
words = TRICK.split()
TYPED = ' '.join(f'<span class="wd" id="X-w{i}">{w}</span>' for i, w in enumerate(words))

S = []
# a1 · Deja de escribirle así
S.append(('a1', 'dk', .3, 'Deja de escribirle así', CSS,
  chat('X-ph', [('me', ASK, 'X-m1')], style=PH)
  + '<svg class="xx" id="X-xx" viewBox="0 0 480 250"><path id="X-x1" d="M30 20 L450 230" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" stroke="#FFC107" stroke-width="30" stroke-linecap="round" fill="none"/>'
    '<path id="X-x2" d="M450 20 L30 230" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" stroke="#FFC107" stroke-width="30" stroke-linecap="round" fill="none"/></svg>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,scale:.6,transformOrigin:"100% 100%",duration:.3,ease:"back.out(2)"}},.3);
tl.to("#X-x1",{{attr:{{"stroke-dashoffset":0}},duration:.22,ease:"power2.in"}},{at(s, d, .45)});
tl.to("#X-x2",{{attr:{{"stroke-dashoffset":0}},duration:.22,ease:"power2.in"}},{at(s, d, .62)});
tl.to("#X-ph",{{x:-14,duration:.05,yoyo:true,repeat:5,ease:"none"}},{at(s, d, .7)});'''))
# a2 · Respuesta genérica
S.append(('a2', 'dk', .25, 'Respuesta genérica', CSS,
  chat('X-ph', [('me', ASK, 'X-m1'), ('ai', f'<span class="gen">{GENERIC}</span>', 'X-a1')], style=PH)
  + '<div class="stamp" id="X-st"><span>GENÉRICO</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-a1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},.05);
tl.to("#X-ph-b",{{y:-260,duration:{d * .8:.2f},ease:"none"}},.4);
tl.to("#X-a1 mark",{{backgroundColor:"rgba(255,193,7,.55)",color:"#1F1F1F",duration:.2,stagger:{d * .1:.2f}}},{at(s, d, .2)});
tl.from("#X-st",{{opacity:0,scale:2.2,duration:.25,ease:"power4.in"}},{at(s, d, .78)});'''))
# a3 · Agrega esta frase al final
S.append(('a3', 'dk', .1, 'Antes de responder, hazme 3 preguntas', CSS,
  chat('X-ph', [], inp=f'<span>{ASK}.&nbsp;</span><i class="cur" id="X-cu"></i>', style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.to("#X-cu",{{opacity:0,duration:.3,yoyo:true,repeat:{max(1, int(D / .3) - 1)},ease:"steps(1)"}},.3);'''))
# a4 · "Antes de responder, hazme tres preguntas." typed word by word
S.append(('a4', 'dk', .45, 'Antes de responder, hazme 3 preguntas', CSS,
  chat('X-ph', [], inp=f'<span>{ASK}. {TYPED}<i class="cur"></i></span>', style=PH),
  lambda D, s, d: ''.join(f'tl.set("#X-w{i}",{{opacity:1}},{s + d * .85 * i / len(words):.2f});' for i in range(len(words)))
  + f'tl.to("#X-ph-in",{{boxShadow:"inset 0 0 0 4px #FFC107",duration:.2}},{s + d:.2f});'))
# a5 · three questions
QS = [('1', '¿Qué vendes?'), ('2', '¿A quién se lo vendes?'), ('3', '¿Cuánto quieres vender al mes?')]
S.append(('a5', 'dk', .35, 'Antes de responder, hazme 3 preguntas', CSS,
  chat('X-ph', [('me', f'{ASK}. {TRICK}', 'X-m1')]
       + [('ai', f'<span class="nq"><b>{n}</b>{q}</span>', f'X-q{n}') for n, q in QS], style=PH)
  + '<div class="okp" id="X-ok"><span>✓ Ahora la respuesta es para ti</span></div>',
  lambda D, s, d: f'''tl.from("#X-m1",{{opacity:0,y:40,duration:.3}},0);
tl.from("#X-q1",{{opacity:0,x:-80,duration:.3,ease:"back.out(1.6)"}},{at(s, d, .12)});
tl.from("#X-q2",{{opacity:0,x:-80,duration:.3,ease:"back.out(1.6)"}},{at(s, d, .24)});
tl.from("#X-q3",{{opacity:0,x:-80,duration:.3,ease:"back.out(1.6)"}},{at(s, d, .36)});
tl.from("#X-ok",{{opacity:0,y:40,scale:.6,duration:.35,ease:"back.out(2)"}},{at(s, d, .62)});'''))
# a6 · 1 truco al día · #1
S.append(('a6', 'dk', .5, '1 truco al día · #1', CSS,
  '<div class="card c1" id="X-cd"></div><p class="big n1" id="X-n">#1</p>'
  '<p class="lbl" id="X-l">1 truco al día<br><em>Mañana: el #2</em></p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-cd",{{scale:.7,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-n",{{scale:2.4,opacity:0,duration:.35,ease:"power4.in"}},.15);
tl.from("#X-l",{{opacity:0,y:40,duration:.3}},{at(s, d, .4)});'''))

S.append(sm.contact(pascal=True))

if __name__ == '__main__':
    P.build(S)
