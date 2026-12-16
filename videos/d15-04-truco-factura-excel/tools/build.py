# Video 04 (martes 15, 7:00 a. m.) · Truco #2: de foto de factura a tabla de Excel. ~25 s, screens + voice-over.
# Script, on-screen text and images follow "Guiones y prompts: videos de PascalIA, 14 al 20 de diciembre" (video 04).
# The invoice and its values are invented (Ferretería El Tornillo); chat and spreadsheet are generic mockups without logos.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
from semana import chat

P = sm.Project(ROOT)
PH = 'left:150px;top:380px;width:780px;height:980px'
def at(s, d, f): return f'{s + d * f:.2f}'

ROWS = [('10/12/2026', 'Tornillos 2"', '50', '$15.000'), ('10/12/2026', 'Pintura blanca, galón', '2', '$96.000'),
        ('10/12/2026', 'Brocha 3"', '3', '$18.000'), ('10/12/2026', 'Cinta de enmascarar', '4', '$14.000'),
        ('10/12/2026', 'Lija N.º 100', '10', '$8.000')]
HDR = ('Fecha', 'Concepto', 'Cant.', 'Valor')

CSS = '''
.inv{position:absolute;left:200px;top:430px;width:680px;height:860px;border-radius:10px;background:#FBFAF4;box-shadow:0 40px 80px -20px rgba(0,0,0,.85);
  padding:44px 46px;color:#2B2B2B;transform:rotate(-3deg);font:500 30px/1.3 "Inter",sans-serif}
.inv h4{font:800 38px/1.1 "Montserrat",sans-serif;text-align:center}
.inv .sm{text-align:center;color:#555;font-size:26px;margin:8px 0 22px}
.inv .ln{display:flex;justify-content:space-between;padding:14px 0;border-bottom:2px dashed #CFCFCF}
.inv .tot{display:flex;justify-content:space-between;padding-top:22px;font:800 34px/1 "Montserrat",sans-serif}
.cam{position:absolute;left:150px;top:400px;width:780px;height:920px;border-radius:30px;box-shadow:inset 0 0 0 6px #FFC107}
.cam i{position:absolute;width:70px;height:70px;border-color:#fff;border-style:solid}
.shut{position:absolute;left:470px;top:1330px;width:140px;height:140px;border-radius:50%;background:#fff;box-shadow:0 0 0 10px rgba(255,255,255,.35)}
.flash{position:absolute;inset:0;background:#fff;opacity:0}
.thumb{display:block;width:150px;height:180px;border-radius:12px;margin-bottom:14px;background:#FBFAF4;box-shadow:inset 0 0 0 2px rgba(0,0,0,.12);
  background-image:repeating-linear-gradient(#FBFAF4 0 30px,#D5D5D5 30px 33px);background-position:0 60px;background-repeat:no-repeat;background-size:100% 200px}
.tb{width:100%;border-collapse:collapse;font:500 25px/1.25 "Inter",sans-serif;color:#1F1F1F}
.tb th{background:#1F1F1F;color:#FFC107;font:800 24px/1 "Montserrat",sans-serif;padding:10px 8px;text-align:left}
.tb td{padding:9px 8px;border-bottom:1px solid #DDD}
.ss{position:absolute;left:70px;right:70px;top:420px;border-radius:24px;background:#fff;box-shadow:0 40px 80px -24px rgba(0,0,0,.85);overflow:hidden}
.ss .bar{height:70px;background:#E9E9E9;display:flex;align-items:center;gap:16px;padding:0 24px;font:600 28px/1 "Inter",sans-serif;color:#3A3A3A}
.ss .bar b{width:40px;height:40px;border-radius:8px;background:#1F1F1F;color:#FFC107;display:grid;place-items:center;font:800 24px/1 "Montserrat",sans-serif}
.grid{display:grid;grid-template-columns:60px 230px 1fr 110px 170px;font:500 29px/1 "Inter",sans-serif;color:#1F1F1F}
.grid>div{height:76px;display:flex;align-items:center;padding:0 12px;border-right:1px solid #E3E3E3;border-bottom:1px solid #E3E3E3;white-space:nowrap;overflow:hidden}
.grid>.gh{background:#F3F3F3;color:#5A5A5A;justify-content:center;font-weight:600}
.grid>.k{font:800 27px/1 "Montserrat",sans-serif}
.grid>.hot{background:#FFC107;box-shadow:inset 0 0 0 4px #1F1F1F;font-weight:600}
.nt{position:absolute;left:0;right:0;top:1170px;text-align:center}
.nt span{display:inline-block;padding:18px 30px;border-radius:24px;background:#FFF8E1;color:#1F1F1F;box-shadow:inset 0 0 0 4px #FFC107;font:800 40px/1.2 "Montserrat",sans-serif}
.c1{left:140px;top:440px;width:800px;height:820px}
.n1{top:560px}
.lbl{position:absolute;left:0;right:0;top:960px;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}
.lbl em{font-style:normal;color:#FFC107}
'''

INV = ('<div class="inv" id="X-iv"><h4>FERRETERÍA EL TORNILLO</h4><p class="sm">Factura de venta N.º 0458 · 10/12/2026</p>'
       + ''.join(f'<div class="ln"><span>{q} × {c}</span><span>{v}</span></div>' for _, c, q, v in ROWS)
       + '<div class="tot"><span>TOTAL</span><span>$151.000</span></div></div>')
TABLE = ('<table class="tb"><tr>' + ''.join(f'<th>{h}</th>' for h in HDR) + '</tr>'
         + ''.join(f'<tr id="X-r{i}">' + ''.join(f'<td>{x}</td>' for x in r) + '</tr>' for i, r in enumerate(ROWS)) + '</table>')
def sheet(hot=False):
    cells = '<div class="gh"></div>' + ''.join(f'<div class="gh">{c}</div>' for c in 'ABCD')
    cells += '<div class="gh">1</div>' + ''.join(f'<div class="k">{h}</div>' for h in HDR)
    for i, r in enumerate(ROWS):
        cells += f'<div class="gh">{i + 2}</div>' + ''.join(
            f'<div id="X-g{i}{j}" class="{"hot" if hot and i == 1 and j == 3 else ""}">{x}</div>' for j, x in enumerate(r))
    return f'<div class="ss" id="X-ss"><div class="bar"><b>▦</b>Compras de diciembre</div><div class="grid">{cells}</div></div>'

PROMPT = 'Pasa esta factura a una tabla con fecha, concepto, cantidad y valor.'
S = []
# d1 · photo of the invoice
S.append(('d1', 'dk', .3, 'De foto a Excel', CSS,
  INV + '<div class="cam" id="X-cam"><i style="left:-6px;top:-6px;border-width:8px 0 0 8px"></i><i style="right:-6px;top:-6px;border-width:8px 8px 0 0"></i>'
  '<i style="left:-6px;bottom:-6px;border-width:0 0 8px 8px"></i><i style="right:-6px;bottom:-6px;border-width:0 8px 8px 0"></i></div>'
  '<div class="shut" id="X-sh"></div><div class="flash" id="X-fl"></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-iv",{{y:600,rotation:-12,duration:.45,ease:"power3.out"}},0);
tl.from("#X-cam",{{opacity:0,scale:1.15,duration:.35,ease:"power2.out"}},.25);
tl.to("#X-sh",{{scale:.8,duration:.08,yoyo:true,repeat:1}},{at(s, d, .5)});
tl.to("#X-fl",{{opacity:.85,duration:.06,yoyo:true,repeat:1}},{at(s, d, .52)});'''))
# d2 · photo + prompt in chat, table answer
S.append(('d2', 'dk', .35, 'Foto + este pedido', CSS,
  chat('X-ph', [('me', f'<i class="thumb"></i>{PROMPT}', 'X-m1'), ('ai', TABLE, 'X-a1')], style=PH),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ph",{{y:700,duration:.45,ease:"power3.out"}},0);
tl.from("#X-m1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},.35);
tl.from("#X-a1",{{opacity:0,y:60,duration:.35,ease:"power2.out"}},{at(s, d, .72)});
tl.to("#X-ph-b",{{y:-150,duration:.5,ease:"power2.inOut"}},{at(s, d, .74)});
tl.from("#X-r0,#X-r1,#X-r2,#X-r3,#X-r4",{{opacity:0,duration:.12,stagger:.1}},{at(s, d, .76)});'''))
# d3 · pasted into a spreadsheet
S.append(('d3', 'dk', .1, 'Revisa los valores', CSS,
  sheet(),
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-ss",{{y:700,duration:.45,ease:"power3.out"}},0);
''' + ''.join(f'tl.from("#X-g{i}0,#X-g{i}1,#X-g{i}2,#X-g{i}3",{{opacity:0,duration:.1}},{at(s, d, .35 + .1 * i)});' for i in range(5))))
# d4 · check the values
S.append(('d4', 'dk', .3, 'Revisa los valores', CSS,
  sheet(hot=True) + '<div class="nt" id="X-nt"><span>¿$96.000 o $36.000?<br>Compáralo con la factura</span></div>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-g13",{{scale:1.6,duration:.3,ease:"back.out(2)"}},{at(s, d, .45)});
tl.from("#X-nt",{{opacity:0,y:40,duration:.35,ease:"back.out(1.8)"}},{at(s, d, .6)});'''))
# d5 · 1 truco al día · #2
S.append(('d5', 'dk', .5, '1 truco al día · #2', CSS,
  '<div class="card c1" id="X-cd"></div><p class="big n1" id="X-n">#2</p><p class="lbl" id="X-l">1 truco al día<br><em>Mañana: el #3</em></p>',
  lambda D, s, d: f'''tl.from("#X-tt",{{opacity:0,y:-40,duration:.3,ease:"power3.out"}},0);
tl.from("#X-cd",{{scale:.7,opacity:0,duration:.35,ease:"back.out(1.6)"}},0);
tl.from("#X-n",{{scale:2.4,opacity:0,duration:.35,ease:"power4.in"}},.15);
tl.from("#X-l",{{opacity:0,y:40,duration:.3}},{at(s, d, .4)});'''))

S.append(sm.contact(pascal=True))

if __name__ == '__main__':
    P.build(S)
