# Video 09 (miércoles 16, 7:30 p. m.) · Acta de reunión en 1 minuto. ~32 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 09).
# The meeting, names, dates and tasks are invented; chat and document are generic mockups without logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:380px;width:780px;height:980px'
def at(s, d, f): return f'{s + d * f:.2f}'

NOTES = ('reunión martes 15 dic, 9am<br>laura, andrés, paola y yo<br>inventario: faltan cajas otra vez<br>'
         'toca pedir 200 al proveedor nuevo??<br>sí, se decide pedir<br>andrés cotiza, antes del viernes 18<br>'
         'paola revisa precios de envío<br>próxima reunión lunes 21')
PROMPT = ('Con estas notas, arma el acta con fecha, asistentes, temas, decisiones, responsables y fechas de entrega. '
          '<mark id="X-mk">No agregues nada que no esté en las notas.</mark>')
TASKS = [('Cotizar 200 cajas con el proveedor nuevo', 'Andrés', '18 dic'), ('Revisar precios de envío', 'Paola', 'Por definir')]

CSS = '''
.clk{position:absolute;left:0;right:0;top:520px;text-align:center}
.clk .n{position:absolute;left:0;right:0;font:800 300px/1 "Montserrat",sans-serif;color:#fff;letter-spacing:-.04em}
.clk .n.y{color:#FFC107;text-shadow:0 0 50px rgba(255,193,7,.45)}
.clk small{position:absolute;left:0;right:0;top:330px;font:800 64px/1 "Montserrat",sans-serif;color:#E9E9E9}
.ring{position:absolute;left:290px;top:430px;width:500px;height:500px}
.nt{font:500 31px/1.45 "Inter",sans-serif}
mark{background:#1F1F1F;color:#FFC107;padding:2px 8px;border-radius:8px;font-weight:700}
.ac{position:absolute;left:70px;right:70px;top:360px;border-radius:24px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);padding:40px 44px;color:#1F1F1F}
.ac h4{font:800 46px/1 "Montserrat",sans-serif;margin-bottom:18px}
.ac .mt{font:500 31px/1.5 "Inter",sans-serif;color:#3A3A3A}
.ac .mt b{font-weight:700;color:#1F1F1F}
.ac h5{font:800 33px/1 "Montserrat",sans-serif;color:#8A6500;margin:26px 0 10px}
.ac p{font:500 32px/1.4 "Inter",sans-serif}
.ac table{width:100%;border-collapse:collapse;margin-top:10px;font:500 29px/1.3 "Inter",sans-serif}
.ac th{background:#1F1F1F;color:#FFC107;text-align:left;padding:12px 12px;font:800 24px/1 "Montserrat",sans-serif}
.ac td{padding:12px;border-bottom:2px solid #E6E6E6;vertical-align:middle}.ac td+td{white-space:nowrap}
.ac .ok{display:inline-block;width:40px;height:40px;margin-left:8px;border-radius:50%;background:#FFC107;color:#1F1F1F;text-align:center;font:800 26px/40px "Montserrat",sans-serif;vertical-align:middle}
.snd{position:absolute;left:0;right:0;top:1230px;text-align:center}
.snd span{display:inline-block;padding:22px 46px;border-radius:999px;background:#FFC107;color:#1F1F1F;font:800 44px/1 "Montserrat",sans-serif;box-shadow:0 20px 40px -10px rgba(0,0,0,.8)}
.kw{position:absolute;left:140px;right:140px;top:440px;height:640px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8)}
.kwt{position:absolute;left:0;right:0;top:540px;text-align:center;font:800 54px/1.1 "Montserrat",sans-serif;color:#fff}
.kwb{position:absolute;left:0;right:0;top:640px;text-align:center;font:800 230px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.03em;text-shadow:0 0 50px rgba(255,193,7,.45)}
.kws{position:absolute;left:190px;right:190px;top:910px;text-align:center;font:600 38px/1.3 "Inter",sans-serif;color:#E9E9E9}
'''

def acta(checks=False):
    ok = '<span class="ok">✓</span>' if checks else ''
    rows = ''.join(f'<tr><td>{t}</td><td id="X-r{i}">{r}{ok}</td><td id="X-f{i}">{f}{ok}</td></tr>' for i, (t, r, f) in enumerate(TASKS))
    return ('<div class="ac" id="X-ac"><h4>Acta de reunión</h4>'
            f'<div class="mt"><b>Fecha:</b> martes 15 de diciembre, 9:00 a. m.{ok}<br><b>Asistentes:</b> Laura, Andrés, Paola y [tu nombre]{ok}</div>'
            '<h5 id="X-h1">Temas</h5><p>Faltante de cajas en el inventario.</p>'
            '<h5 id="X-h2">Decisiones</h5><p>Pedir 200 cajas al proveedor nuevo.</p>'
            '<h5 id="X-h3">Compromisos</h5>'
            f'<table id="X-tb"><tr><th>Tarea</th><th>Responsable</th><th>Fecha</th></tr>{rows}</table>'
            '<h5>Próxima reunión</h5><p>Lunes 21 de diciembre.</p></div>')

S = []
# j1 · 60 min → 1 min
S.append(('j1', 'dk', .3, 'Acta en 1 minuto', CSS,
  '<svg class="ring" viewBox="0 0 500 500"><circle cx="250" cy="250" r="220" fill="none" stroke="#3A3A3A" stroke-width="26"/>'
  '<circle id="X-arc" cx="250" cy="250" r="220" fill="none" stroke="#FFC107" stroke-width="26" stroke-linecap="round" stroke-dasharray="1382" stroke-dashoffset="0" transform="rotate(-90 250 250)"/></svg>'
  '<div class="clk"><span class="n" id="X-a">60</span><span class="n y" id="X-b">1</span><small id="X-s1">minutos</small><small id="X-s2">minuto</small></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.set("#X-b,#X-s2",{{opacity:0}},0);
tl.to("#X-arc",{{attr:{{"stroke-dashoffset":1360}},duration:{d * .55:.2f},ease:"power2.in"}},.3);
tl.to("#X-a",{{opacity:0,scale:.6,duration:.2}},{at(s, d, .6)});
tl.to("#X-b,#X-s2",{{opacity:1,duration:.01}},{at(s, d, .62)});tl.to("#X-s1",{{opacity:0,duration:.01}},{at(s, d, .62)});
tl.from("#X-b",{{scale:2,duration:.3,ease:"back.out(2)"}},{at(s, d, .62)});'''))
# j2 · paste the loose notes
S.append(('j2', 'dk', .3, '1. Pega tus notas', CSS,
  chat('X-ph', [('me', f'<span class="nt">{NOTES}</span>', 'X-m1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:80,duration:.4,ease:"power2.out"}},.4);'''))
# j3 · the prompt
S.append(('j3', 'dk', .1, '2. Este pedido', CSS,
  chat('X-ph', [('me', '📝 <b>Notas de la reunión</b> (8 líneas)', 'X-m1'), ('me', PROMPT, 'X-m2')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt span",{{opacity:0,x:-40,duration:.25,ease:"power3.out"}},0);
tl.from("#X-m2",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},.3);
tl.from("#X-mk",{{backgroundColor:"rgba(31,31,31,0)",color:"#1F1F1F",duration:.3}},{at(s, d, .92)});'''))
# j4 · the minutes come out ordered
S.append(('j4', 'dk', .3, '2. Este pedido', CSS,
  acta(),
  lambda D, s, d: f'''tl.from("#X-ac",{{opacity:0,y:200,duration:.4,ease:"power3.out"}},0);
tl.from("#X-h1,#X-h2,#X-h3",{{opacity:0,x:-30,duration:.2,stagger:.25}},.3);
tl.from("#X-tb",{{opacity:0,y:30,duration:.3}},1.0);'''))
# j5 · check names and dates, send
S.append(('j5', 'dk', .3, '3. Revisa y envía', CSS,
  acta(checks=True) + '<div class="snd" id="X-sd"><span>Enviar acta ➤</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ac .ok",{{opacity:0,scale:.3,duration:.25,stagger:.25,ease:"back.out(2)"}},.3);
tl.from("#X-sd",{{opacity:0,y:40,duration:.3,ease:"back.out(1.6)"}},{at(s, d, .72)});
tl.to("#X-sd span",{{scale:.92,duration:.1,yoyo:true,repeat:1}},{at(s, d, .9)});'''))
# j6 · CTA
S.append(('j6', 'dk', .5, 'Comenta ACTA', CSS,
  '<div class="kw" id="X-k"></div><p class="kwt" id="X-t">Comenta</p><p class="kwb" id="X-b">ACTA</p>'
  '<p class="kws" id="X-s">y te paso la plantilla y el pedido</p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-k",{{opacity:0,scale:.7,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-t",{{opacity:0,y:30,duration:.3}},.15);
tl.from("#X-b",{{opacity:0,scale:2.2,duration:.35,ease:"power4.in"}},.3);
tl.from("#X-s",{{opacity:0,y:30,duration:.3}},{at(s, d, .4)});'''))

S.append(sm.contact(pascal=True))

if __name__ == '__main__':
    P.build(S)
