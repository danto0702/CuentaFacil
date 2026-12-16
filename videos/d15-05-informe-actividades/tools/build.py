# Video 05 (martes 15, 12:30 p. m.) · Informe de actividades del contratista en 5 minutos. ~33 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 05).
# Obligations and activities are invented and generic; the character (Julián) is the brand's generated illustration.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:380px;width:780px;height:980px'
def at(s, d, f): return f'{s + d * f:.2f}'

OBL = ['Apoyar la atención a usuarios en ventanilla.', 'Organizar y digitalizar el archivo de gestión.', 'Elaborar los informes que pida el supervisor.']
DID = 'atendí ventanilla casi todos los días, escaneé las carpetas de 2025, el 12 hice el informe de PQRS, organicé la bodega del archivo…'
REP = [('Obligación 1', 'Atención a usuarios en ventanilla durante el periodo.'),
       ('Obligación 2', 'Digitalización de las carpetas de 2025 y organización del archivo.'),
       ('Obligación 3', 'Informe de PQRS entregado el 12 de diciembre.')]
PROMPT = 'Arma el informe de actividades organizado por obligación, en lenguaje formal, <b class="hl">sin agregar nada que yo no haya escrito</b>.'

CSS = '''
.jul{position:absolute;left:40px;top:560px;width:1000px}
.pap{position:absolute;left:760px;top:380px;width:280px;transform:rotate(6deg)}
.clk{position:absolute;left:80px;top:420px;padding:16px 26px;border-radius:20px;background:#1F1F1F;box-shadow:inset 0 0 0 3px #3A3A3A;
  font:800 52px/1 "Montserrat",sans-serif;color:#FFC107}
.cal{position:absolute;left:110px;right:110px;top:400px;border-radius:30px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);overflow:hidden;color:#1F1F1F}
.cal h4{background:#1F1F1F;color:#FFC107;text-align:center;padding:24px;font:800 46px/1 "Montserrat",sans-serif}
.cal .g{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;padding:20px}
.cal .g span{height:84px;border-radius:12px;display:grid;place-items:center;font:600 32px/1 "Inter",sans-serif;background:#F3F3F3}
.cal .g span.w{background:none;color:#6A6A6A;font:800 26px/1 "Montserrat",sans-serif;height:40px}
.cal .g span.x{background:#FFC107;box-shadow:inset 0 0 0 4px #1F1F1F;font-weight:800}
.tag{position:absolute;left:0;right:0;top:1150px;text-align:center}
.tag span{display:inline-block;padding:18px 32px;border-radius:999px;background:#FFC107;color:#1F1F1F;font:800 44px/1 "Montserrat",sans-serif}
.blk b{display:block;margin-bottom:8px;font:800 28px/1.2 "Montserrat",sans-serif}
.blk ol{margin:0;padding-left:34px}
.hl{background:#1F1F1F;color:#FFC107;padding:0 6px;border-radius:6px;font-weight:600}
.rep b{display:block;margin-top:10px;font:800 28px/1.2 "Montserrat",sans-serif}
.rep b:first-child{margin-top:0}
.doc{position:absolute;left:120px;right:120px;top:400px;border-radius:24px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);padding:44px 46px;color:#1F1F1F}
.doc h3{font:800 44px/1.1 "Montserrat",sans-serif;margin-bottom:24px}
.doc h5{font:800 32px/1.2 "Montserrat",sans-serif;margin:22px 0 8px;display:flex;align-items:center;gap:14px}
.doc h5 i{width:46px;height:46px;border-radius:50%;background:#FFC107;display:grid;place-items:center;font-style:normal;font-size:28px}
.doc p{font:500 32px/1.35 "Inter",sans-serif}
.doc mark{background:rgba(255,193,7,.55);border-radius:6px;padding:0 4px}
.sig{margin-top:34px;padding-top:16px;border-top:3px solid #1F1F1F;width:380px;font:600 28px/1 "Inter",sans-serif;color:#5A5A5A}
.kw{position:absolute;left:140px;right:140px;top:420px;height:820px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8)}
.cfl{position:absolute;left:390px;top:470px;width:300px;height:300px;border-radius:44px}
.kwt{position:absolute;left:0;right:0;top:810px;text-align:center;font:800 50px/1.1 "Montserrat",sans-serif;color:#fff}
.kwb{position:absolute;left:0;right:0;top:880px;text-align:center;font:800 170px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.03em;text-shadow:0 0 50px rgba(255,193,7,.45)}
.kws{position:absolute;left:190px;right:190px;top:1080px;text-align:center;font:600 36px/1.3 "Inter",sans-serif;color:#E9E9E9}
'''

S = []
# e1 · hook: still doing it by hand, at night
S.append(('e1', 'dk', .3, '¿Informe a mano?', CSS,
  '<img class="pap" id="X-p" src="assets/img/papeles.webp" alt=""><img class="jul" id="X-j" src="assets/img/julian-noche.webp" alt="">'
  '<div class="clk" id="X-c">🌙 11:48 p. m.</div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-j",{{opacity:0,scale:1.1,duration:.5,ease:"power2.out"}},0);
tl.from("#X-p",{{y:-500,rotation:20,duration:.45,ease:"bounce.out"}},.2);
tl.from("#X-c",{{opacity:0,x:-60,duration:.3}},{at(s, d, .4)});'''))
# e2 · December, contract closing, 5 minutes
days = ''.join(f'<span class="w">{w}</span>' for w in 'LMMJVSD') + '<span style="visibility:hidden"></span>' + ''.join(
    f'<span class="{"x" if n == 18 else ""}" id="{"X-x" if n == 18 else ""}">{n}</span>' for n in range(1, 32))
S.append(('e2', 'dk', .3, 'Informe en 5 minutos', CSS,
  f'<div class="cal" id="X-cal"><h4>Diciembre</h4><div class="g">{days}</div></div><div class="tag" id="X-tg"><span>📌 Cierre de contrato</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-cal",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-x",{{scale:2,duration:.3,ease:"back.out(2)"}},{at(s, d, .25)});
tl.from("#X-tg",{{opacity:0,y:40,duration:.3,ease:"back.out(2)"}},{at(s, d, .32)});
tl.to("#X-tg span",{{backgroundColor:"#FFF8E1",duration:.2}},{at(s, d, .75)});'''))
# e3 · paste obligations + what you did
S.append(('e3', 'dk', .3, '1. Obligaciones + lo que hiciste', CSS,
  chat('X-ph', [('me', '<div class="blk"><b>Obligaciones del contrato:</b><ol>' + ''.join(f'<li>{o}</li>' for o in OBL) + '</ol></div>', 'X-m1'),
                ('me', f'<div class="blk"><b>Lo que hice en el mes:</b>{DID}</div>', 'X-m2')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35}},{at(s, d, .1)});
tl.from("#X-m2",{{opacity:0,y:60,duration:.35}},{at(s, d, .5)});'''))
# e4 · the prompt, then the report by obligation
S.append(('e4', 'dk', .3, '2. Sin inventar nada', CSS,
  chat('X-ph', [('me', PROMPT, 'X-m1'),
                ('ai', '<div class="rep">' + ''.join(f'<b>{t}</b>{x}' for t, x in REP) + '</div>', 'X-a1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35}},.1);
tl.from("#X-a1",{{opacity:0,y:60,duration:.4,ease:"power2.out"}},{at(s, d, .75)});
tl.to("#X-ph-b",{{y:-130,duration:.5,ease:"power2.inOut"}},{at(s, d, .78)});'''))
# e5 · read and sign
S.append(('e5', 'dk', .3, '3. Revisa y firma', CSS,
  '<div class="doc" id="X-doc"><h3>Informe de actividades</h3>' + ''.join(
      f'<h5><i id="X-k{i}">✓</i>{t}</h5><p>{x if i != 1 else "<mark>Digitalización de las carpetas de 2025</mark> y organización del archivo."}</p>'
      for i, (t, x) in enumerate(REP)) + '<div class="sig" id="X-s">Firma del contratista</div></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-doc",{{y:700,duration:.45,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-k{i}",{{scale:0,duration:.25,ease:"back.out(2.5)"}},{at(s, d, .2 + .15 * i)});' for i in range(3))
  + f'tl.from("#X-s",{{opacity:0,duration:.3}},{at(s, d, .75)});'))
# e6 · CTA CuentaFácil, comment CUENTA
S.append(('e6', 'dk', .5, 'Comenta CUENTA', CSS,
  '<div class="kw" id="X-k"></div><img class="cfl" id="X-l" src="assets/brand/cuentafacil-logo.webp" alt="CuentaFácil">'
  '<p class="kwt" id="X-t">Comenta</p><p class="kwb" id="X-b">CUENTA</p><p class="kws" id="X-s">y te paso el enlace de CuentaFácil</p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-k",{{opacity:0,scale:.7,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-l",{{opacity:0,scale:.5,rotation:-10,duration:.4,ease:"back.out(2)"}},.15);
tl.from("#X-t",{{opacity:0,y:30,duration:.3}},{at(s, d, .45)});
tl.from("#X-b",{{opacity:0,scale:2.2,duration:.35,ease:"power4.in"}},{at(s, d, .5)});
tl.from("#X-s",{{opacity:0,y:30,duration:.3}},{at(s, d, .7)});'''))

S.append(sm.contact(pascal=True))

if __name__ == '__main__':
    P.build(S)
