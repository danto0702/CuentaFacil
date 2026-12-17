# Short (<= 30 s) · Cómo detectar estafas: mensajes falsos de bancos y de premios. Screens + voice-over.
# Requested by the owner on 17 Dec 2026. Messages, numbers, links and amounts are invented; no real bank or brand appears.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT, lead=.1)
def at(s, d, f): return f'{s + d * f:.2f}'

CSS = '''
.fon{position:absolute;left:150px;top:330px;width:780px;height:860px;border-radius:60px;background:#101010;padding:14px;
  box-shadow:0 40px 80px -24px rgba(0,0,0,.85),inset 0 0 0 3px #3A3A3A}
.fon .sc{position:absolute;inset:14px;border-radius:46px;overflow:hidden;background:#F4F4F2}
.fon .hd{height:130px;background:#fff;box-shadow:0 2px 0 #E2E2E2;display:flex;align-items:center;gap:20px;padding:24px 30px 0;color:#1F1F1F}
.fon .hd i{width:64px;height:64px;border-radius:50%;background:#616161;display:grid;place-items:center;font-style:normal;color:#fff;font:800 30px/1 "Montserrat",sans-serif}
.fon .hd b{font:800 36px/1.1 "Montserrat",sans-serif}
.fon .hd small{display:block;font:500 25px/1.2 "Inter",sans-serif;color:#5E5E5E}
.msg{margin:40px 30px 0;max-width:620px;padding:26px 30px;border-radius:30px;border-bottom-left-radius:8px;background:#fff;
  box-shadow:0 2px 0 #E0E0E0;font:500 38px/1.38 "Inter",sans-serif;color:#1F1F1F}
.msg .lk{color:#1565C0;text-decoration:underline;white-space:nowrap}
.msg .hl{border-radius:8px;padding:0 4px;margin:0 -4px}
.msg time{display:block;text-align:right;margin-top:10px;font:500 24px/1 "Inter",sans-serif;color:#8A8A8A}
.stp{position:absolute;left:0;right:0;top:880px;text-align:center}
.stp span{display:inline-block;padding:14px 44px;border:10px solid #E53935;border-radius:22px;color:#E53935;background:rgba(255,255,255,.92);
  font:800 110px/1 "Montserrat",sans-serif;letter-spacing:.04em;transform:rotate(-10deg)}
.sg{position:absolute;left:90px;right:90px;top:1230px;display:flex;justify-content:center;gap:18px}
.sg span{display:inline-flex;align-items:center;gap:12px;padding:16px 22px;border-radius:999px;background:#1F1F1F;color:#fff;
  box-shadow:inset 0 0 0 3px #FFC107;font:800 32px/1 "Montserrat",sans-serif;white-space:nowrap}
.sg b,.nm{display:inline-grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#FFC107;color:#1F1F1F;font:800 28px/1 "Montserrat",sans-serif}
.nm{width:40px;height:40px;font-size:24px;vertical-align:middle;margin-left:6px}
.ws{position:absolute;left:80px;right:80px;top:420px;border-radius:40px;background:#1F1F1F;box-shadow:inset 0 0 0 4px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8);padding:60px 50px;text-align:center}
.ws .no{font:800 76px/1.1 "Montserrat",sans-serif;color:#fff}
.ws .no s{text-decoration-color:#E53935;text-decoration-thickness:10px}
.ws .ic{font-size:120px;line-height:1;margin:40px 0 20px}
.ws .ok{font:800 58px/1.15 "Montserrat",sans-serif;color:#FFC107}
.ws .ok small{display:block;margin-top:18px;font:600 36px/1.3 "Inter",sans-serif;color:#E9E9E9}
.ai3{display:block;margin-top:10px}
'''

BANK = ('<b>BANCO:</b> Tu cuenta fue <b>BLOQUEADA</b>. Actívala <span class="hl" id="X-h1">en las próximas 24 h</span> '
        '<span class="hl" id="X-h2">con tu clave</span> aquí: <span class="lk hl" id="X-h3">tubanc0-seguro.top</span><time>7:42 a. m.</time>')

def phone(sender, sub, msg, av='?'):
    return (f'<div class="fon" id="X-fn"><div class="sc"><div class="hd"><i>{av}</i><div><b>{sender}</b><small>{sub}</small></div></div>'
            f'<div class="msg" id="X-ms">{msg}</div></div></div>')

STAMP = '<div class="stp" id="X-st"><span>ESTAFA</span></div>'

S = []
# k1 · the fake bank SMS
S.append(('k1', 'dk', .1, '¿Te llegó esto?', CSS, phone('891 234', 'Mensaje de texto', BANK, '✉') + STAMP,
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-fn",{{y:500,duration:.4,ease:"power3.out"}},0);
tl.from("#X-ms",{{opacity:0,scale:.8,transformOrigin:"0% 0%",duration:.3,ease:"back.out(1.6)"}},.3);
tl.from("#X-st",{{opacity:0,scale:2.2,duration:.25,ease:"power4.in"}},{at(s, d, .62)});'''))
# k2 · three signs
S.append(('k2', 'dk', .1, '3 señales', CSS,
  phone('891 234', 'Mensaje de texto', BANK, '✉') +
  '<div class="sg" id="X-sg"><span id="X-s1"><b>1</b>Te apura</span><span id="X-s2"><b>2</b>Pide tu clave</span><span id="X-s3"><b>3</b>Enlace raro</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
''' + ''.join(f'''tl.to("#X-h{i}",{{backgroundColor:"#FFC107",duration:.15}},{at(s, d, f)});
tl.from("#X-s{i}",{{opacity:0,y:40,duration:.25,ease:"back.out(1.8)"}},{at(s, d, f)});''' for i, f in ((1, .3), (2, .52), (3, .74)))))
# k3 · the "prize"
PRIZE = ('🎉 ¡Felicidades! Ganaste un celular nuevo. Para enviártelo, paga <span class="hl" id="X-pg">$25.000 de envío</span> aquí: '
         '<span class="lk">premios-gana.top</span><time>11:05 a. m.</time>')
S.append(('k3', 'dk', .1, '¿Un premio?', CSS, phone('Número desconocido', 'en línea', PRIZE, '?') + STAMP,
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-fn",{{x:-900,duration:.4,ease:"power3.out"}},0);
tl.to("#X-pg",{{backgroundColor:"#FFC107",duration:.15}},{at(s, d, .5)});
tl.from("#X-st",{{opacity:0,scale:2.2,duration:.25,ease:"power4.in"}},{at(s, d, .8)});'''))
# k4 · ask the AI
ANS = ('Tiene 3 señales de estafa:<span class="ai3">⚠️ Te apura (24 h)</span><span class="ai3">⚠️ Te pide tu clave</span>'
       '<span class="ai3">⚠️ El enlace no es del banco</span><b class="ai3">No lo abras.</b>')
S.append(('k4', 'dk', .1, 'Pregúntale a la IA', CSS,
  chat('X-ph', [('me', '📩 <b>Mensaje pegado</b><br>¿Qué señales de estafa tiene este mensaje?', 'X-m1'), ('ai', ANS, 'X-m2')],
       style='left:150px;top:330px;width:780px;height:1000px'),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:500,duration:.4,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:30,duration:.25}},{at(s, d, .2)});
tl.from("#X-m2",{{opacity:0,y:30,duration:.3}},{at(s, d, .6)});'''))
# k5 · when in doubt
S.append(('k5', 'dk', .1, 'Ante la duda', CSS,
  '<div class="ws" id="X-ws"><p class="no"><s>Abrir el enlace</s></p><p class="ic">📞</p>'
  '<p class="ok" id="X-ok">Llama a la línea oficial de tu banco<small>La que aparece en su página o al respaldo de tu tarjeta</small></p></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ws",{{scale:.8,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-ok",{{opacity:0,y:30,duration:.3}},{at(s, d, .45)});'''))
S.append(sm.contact(pascal=True, tail=.1))

if __name__ == '__main__':
    P.build(S, end_dur=.8)
