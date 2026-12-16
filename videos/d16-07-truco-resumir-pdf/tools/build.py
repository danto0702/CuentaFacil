# Video 07 (miércoles 16, 7:00 a. m.) · Truco #3: resume un PDF largo en 3 puntos. ~25 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 07).
# The PDF ("Informe de gestión 2026") and its contents are invented; chat and PDF viewer are generic mockups without logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:380px;width:780px;height:980px'
def at(s, d, f): return f'{s + d * f:.2f}'

POINTS = [('El presupuesto se ejecutó por trimestres.', 12), ('El mayor gasto fue el transporte.', 37), ('Proponen 3 mejoras para 2027.', 64)]

CSS = '''
.vw{position:absolute;left:110px;right:110px;top:400px;height:980px;border-radius:26px;background:#3A3A3A;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);overflow:hidden}
.vw .bar{position:absolute;left:0;right:0;top:0;height:76px;background:#2A2A2A;display:flex;align-items:center;justify-content:space-between;padding:0 28px;font:600 28px/1 "Inter",sans-serif;color:#E9E9E9;z-index:2}
.vw .bar b{padding:8px 16px;border-radius:12px;background:#FFC107;color:#1F1F1F;font:800 26px/1 "Montserrat",sans-serif}
.vw .pg{position:absolute;left:50px;right:50px;top:110px}
.pp{height:1100px;margin-bottom:40px;border-radius:6px;background:#fff;padding:60px 56px}
.pp i{display:block;height:18px;border-radius:9px;background:#D9D9D9;margin:22px 0}
.pp h5{font:800 34px/1.1 "Montserrat",sans-serif;color:#1F1F1F;margin-bottom:30px}
.pp p{font:500 30px/1.5 "Inter",sans-serif;color:#3A3A3A;margin:20px 0}
.pp p.hl{background:#FFC107;color:#1F1F1F;padding:8px 14px;border-radius:8px;margin:20px -14px}
.cnt{position:absolute;right:30px;bottom:30px;z-index:2;padding:14px 22px;border-radius:16px;background:#1F1F1F;color:#fff;font:800 36px/1 "Montserrat",sans-serif;box-shadow:inset 0 0 0 3px #FFC107}
.cnt span{display:none}
.att{display:flex;align-items:center;gap:16px;margin-bottom:14px;padding:14px 18px;border-radius:14px;background:rgba(31,31,31,.12);font:600 28px/1.2 "Inter",sans-serif}
.att b{flex:none;width:58px;height:70px;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 3px #1F1F1F;display:grid;place-items:center;font:800 18px/1 "Montserrat",sans-serif;color:#1F1F1F}
.pt{display:flex;gap:14px;margin:14px 0;align-items:flex-start}
.pt em{flex:none;width:44px;height:44px;border-radius:50%;background:#1F1F1F;color:#FFC107;display:grid;place-items:center;font:800 26px/1 "Montserrat",sans-serif;font-style:normal}
.pt mark{background:#FFC107;color:#1F1F1F;padding:2px 10px;border-radius:8px;font-weight:700;white-space:nowrap}
.ok{position:absolute;left:0;right:0;top:1190px;text-align:center;z-index:3}
.ok span{display:inline-block;padding:20px 34px;border-radius:24px;background:#FFF8E1;color:#1F1F1F;box-shadow:inset 0 0 0 4px #FFC107,0 20px 40px -10px rgba(0,0,0,.8);font:800 44px/1.2 "Montserrat",sans-serif}
.c1{left:140px;top:440px;width:800px;height:820px}
.n1{top:560px}
.lbl{position:absolute;left:0;right:0;top:960px;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}
.lbl em{font-style:normal;color:#FFC107}
'''

def blank_page(k):
    return '<div class="pp">' + f'<h5>Informe de gestión 2026 · pág. {k}</h5>' + ''.join(
        f'<i style="width:{w}%"></i>' for w in (96, 88, 92, 70, 95, 84, 90, 60, 93, 86, 78, 91, 66, 89, 94, 72, 85, 90, 58, 80)) + '</div>'
PAGES = ''.join(blank_page(k) for k in range(1, 7))
PAGE37 = ('<div class="pp"><h5>4. Gastos de operación</h5>'
          '<p>Durante el año, los recursos se distribuyeron entre personal, insumos, transporte y mantenimiento de equipos.</p>'
          '<p class="hl" id="X-hl">El rubro con mayor gasto fue el transporte, por el aumento de visitas a las sedes rurales.</p>'
          '<p>En el segundo semestre se renegociaron los contratos de suministro para reducir costos.</p></div>')
COUNT = ''.join(f'<span id="X-c{k}">{k} / 80</span>' for k in (1, 9, 17, 26, 34, 43, 51, 60, 68, 80))

PROMPT = 'Dame los 3 puntos más importantes y la página donde está cada uno.'
ANSWER = ''.join(f'<div class="pt" id="X-p{i}"><em>{i + 1}</em><span>{t} <mark>pág. {p}</mark></span></div>' for i, (t, p) in enumerate(POINTS))

S = []
# h1 · an endless PDF
S.append(('h1', 'dk', .3, '¿80 páginas?', CSS,
  f'<div class="vw" id="X-vw"><div class="bar"><span>Informe_de_gestion_2026.pdf</span><b>80 págs.</b></div>'
  f'<div class="pg" id="X-pg">{PAGES}</div><div class="cnt">{COUNT}</div></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-vw",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.to("#X-pg",{{y:-5200,duration:{d - .3:.2f},ease:"power1.in"}},.3);
''' + ''.join(f'tl.set("#X-c{k}",{{display:"inline"}},{.3 + i * (d - .4) / 10:.2f});' + (f'tl.set("#X-c{k}",{{display:"none"}},{.3 + (i + 1) * (d - .4) / 10:.2f});' if k != 80 else '')
               for i, k in enumerate((1, 9, 17, 26, 34, 43, 51, 60, 68, 80)))))
# h2 · upload + prompt, three points with page numbers
S.append(('h2', 'dk', .35, '3 puntos + la página', CSS,
  chat('X-ph', [('me', f'<div class="att"><b>PDF</b>Informe_de_gestion_2026.pdf · 80 págs.</div>{PROMPT}', 'X-m1'),
                ('ai', ANSWER, 'X-a1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},.35);
tl.from("#X-a1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},{at(s, d, .55)});
tl.to("#X-ph-b",{{y:-40,duration:.4,ease:"power2.inOut"}},{at(s, d, .6)});
tl.from("#X-p0,#X-p1,#X-p2",{{opacity:0,x:-30,duration:.25,stagger:.35}},{at(s, d, .6)});
tl.from("#X-p0 mark,#X-p1 mark,#X-p2 mark",{{scale:1.5,duration:.25,stagger:.35,ease:"back.out(2)"}},{at(s, d, .62)});'''))
# h3 · open page 37 and check
S.append(('h3', 'dk', .1, 'Comprueba la página', CSS,
  f'<div class="vw" id="X-vw"><div class="bar"><span>Informe_de_gestion_2026.pdf</span><b>pág. 37</b></div>'
  f'<div class="pg">{PAGE37}</div></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-vw",{{opacity:0,scale:.92,duration:.4,ease:"power3.out"}},0);
tl.from("#X-hl",{{backgroundColor:"rgba(255,193,7,0)",duration:.5}},{at(s, d, .45)});'''))
# h4 · it matches
S.append(('h4', 'dk', .3, 'Comprueba la página', CSS,
  f'<div class="vw"><div class="bar"><span>Informe_de_gestion_2026.pdf</span><b>pág. 37</b></div>'
  f'<div class="pg">{PAGE37}</div></div><div class="ok" id="X-ok"><span>✓ Sí lo dice</span></div>',
  lambda D, s, d: f'''tl.from("#X-ok",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2)"}},.15);'''))
# h5 · 1 truco al día · #3
S.append(('h5', 'dk', .5, '1 truco al día · #3', CSS,
  '<div class="card c1" id="X-cd"></div><p class="big n1" id="X-n">#3</p><p class="lbl" id="X-l">1 truco al día<br><em>Mañana: el #4</em></p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-cd",{{scale:.7,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-n",{{scale:2.4,opacity:0,duration:.35,ease:"power4.in"}},.15);
tl.from("#X-l",{{opacity:0,y:40,duration:.3}},{at(s, d, .4)});'''))

S.append(sm.contact(pascal=False))

if __name__ == '__main__':
    P.build(S)
