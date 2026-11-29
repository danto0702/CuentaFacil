# Builds "¿Qué hace PascalIA?": an explainer of the company (services, products, custom builds, public health, principle).
# Every claim comes from pascalia.lat and PRODUCT.md: no clients, metrics or testimonials; only products that exist;
# "documentos" instead of "cuenta de cobro" in videos (owner rule). Same visual system as videos/firma-garabato.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
dchip = lambda n, l: fg.dchip(n, l).replace(f'<b>DATO {n}</b>', f'<b>{n}</b>')

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.todo{{position:absolute;left:110px;right:110px;top:470px;padding:40px 44px;border-radius:36px;background:#fff;box-shadow:0 30px 60px -24px rgba(0,0,0,.8)}}
.todo h4{{margin:0 0 18px;font:800 40px/1 "Montserrat",sans-serif;color:#1F1F1F}}
.todo p{{position:relative;display:flex;align-items:center;gap:20px;margin:22px 0;font:700 36px/1.15 "Inter",sans-serif;color:#1F1F1F}}
.todo p i{{flex:none;width:46px;height:46px;border-radius:12px;box-shadow:inset 0 0 0 4px #1F1F1F;display:grid;place-items:center;font:800 30px/1 "Montserrat",sans-serif;color:#25A55F;font-style:normal}}
.todo p s{{position:absolute;left:66px;right:0;top:50%;height:6px;border-radius:3px;background:#E5484D;transform-origin:0 50%}}
.lgw{{position:absolute;left:190px;top:330px;width:700px}}
.words{{position:absolute;left:0;right:0;top:620px;display:flex;flex-direction:column;align-items:center;gap:22px}}
.words span{{padding:18px 36px;border-radius:999px;background:#16161B;box-shadow:inset 0 0 0 3px #3A3A44;font:800 50px/1 "Montserrat",sans-serif;color:#fff}}
.words span.res{{background:{Y};color:#111;box-shadow:0 0 50px rgba(255,193,7,.5)}}
.svc{{position:absolute;left:80px;right:80px;display:flex;align-items:center;gap:28px;padding:30px 34px;border-radius:34px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.svc i{{flex:none;width:110px;height:110px;border-radius:30px;background:{Y};display:grid;place-items:center;font-size:58px;font-style:normal}}
.svc b{{display:block;font:800 48px/1.05 "Montserrat",sans-serif;color:#fff}}
.svc small{{display:block;margin-top:10px;font:700 28px/1.2 "Inter",sans-serif;color:{Y}}}
.svc.on{{box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.3)}}
.wa{{position:absolute;left:140px;right:140px;top:600px;border-radius:40px;background:#0B141A;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.6);border:10px solid #1F1F1F}}
.wa .top{{display:flex;align-items:center;gap:16px;padding:22px 24px;background:#1F2C34;color:#E9EDEF;font:700 32px/1 "Inter",sans-serif}}
.wa .top img{{width:60px;height:60px;border-radius:50%}}
.wa .top small{{display:block;font:500 22px/1.2 "Inter",sans-serif;color:#8696A0;margin-top:4px}}
.wa .body{{padding:24px;display:flex;flex-direction:column;gap:16px}}
.bub{{max-width:88%;padding:18px 22px;border-radius:20px;font:500 32px/1.3 "Inter",sans-serif;color:#E9EDEF;background:#1F2C34;align-self:flex-start}}
.bub.me{{background:#005C4B;align-self:flex-end}}
.cflogo{{position:absolute;left:415px;top:330px;width:250px;height:250px;border-radius:60px;box-shadow:0 0 0 4px {Y},0 0 60px rgba(255,193,7,.45)}}
.prod{{position:absolute;top:470px;width:300px;text-align:center}}
.prod .im{{width:240px;height:240px;margin:0 auto 18px;border-radius:56px;overflow:hidden;box-shadow:0 0 0 4px {Y},0 0 50px rgba(255,193,7,.4);background:#111}}
.prod .im img{{width:100%;height:100%;object-fit:cover;object-position:50% 0}}
.prod b{{display:block;font:800 38px/1.1 "Montserrat",sans-serif;color:#fff}}
.prod small{{display:block;margin-top:10px;font:700 27px/1.25 "Inter",sans-serif;color:#CFCFCF}}
.chips{{position:absolute;left:70px;right:70px;top:440px;display:grid;grid-template-columns:1fr 1fr;gap:24px}}
.chips div{{height:200px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:0 16px}}
.chips i{{font-size:70px;font-style:normal;line-height:1}}
.chips b{{font:800 32px/1.1 "Montserrat",sans-serif;color:#fff}}
.health{{position:absolute;left:80px;right:80px;top:480px;display:grid;gap:24px}}
.health div{{display:flex;align-items:center;gap:26px;padding:28px 32px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.health i{{flex:none;width:100px;height:100px;border-radius:50%;background:rgba(255,193,7,.16);display:grid;place-items:center;font-size:54px;font-style:normal}}
.health b{{font:800 40px/1.15 "Montserrat",sans-serif;color:#fff}}
.rule{{position:absolute;left:60px;right:60px;top:430px;text-align:center}}
.rule .l1{{font:800 96px/1.05 "Montserrat",sans-serif;color:#CFCFCF}}
.rule .l2{{margin-top:30px;font:800 110px/1.05 "Montserrat",sans-serif;color:{Y};text-shadow:0 0 30px rgba(255,193,7,.5)}}
.appr{{position:absolute;left:0;right:0;top:960px;text-align:center}}
.appr span{{display:inline-flex;align-items:center;gap:16px;padding:24px 44px;border-radius:999px;background:#25A55F;color:#fff;font:800 46px/1 "Montserrat",sans-serif;box-shadow:0 20px 40px -14px rgba(37,165,95,.6)}}
.endlg{{position:absolute;left:150px;top:200px;width:560px}}
.pas{{position:absolute;right:30px;top:330px;height:1000px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:420px;width:560px;font:800 66px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:800px;width:330px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

TASKS = ['Copiar datos de un Excel a otro', 'Responder lo mismo 50 veces', 'Rehacer el mismo informe', 'Buscar ese archivo… otra vez']
S = []
S.append(('a01', 'dk', .3, """
#X-t{top:200px;font-size:76px}
""", '<h1 id="X-t" class="q">La IA no viene<br>por tu <em>trabajo</em>…</h1>'
 + '<div id="X-td" class="todo"><h4>📝 Tareas de hoy</h4>' + ''.join(f'<p><i id="X-k{j}"></i>{t}<s id="X-s{j}"></s></p>' for j, t in enumerate(TASKS)) + '</div>'
 + '<p id="X-p" class="pill y" style="top:1090px"><span>…viene por las tareas que te roban el día</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.25,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-td",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.2);
""" + ''.join(f'tl.from("#X-s{j}",{{scaleX:0,duration:.25,ease:"power2.out"}},{s + d * (.5 + j * .1):.2f});tl.set("#X-k{j}",{{textContent:"✓"}},{s + d * (.5 + j * .1):.2f});\n' for j in range(4))
 + f'tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .55:.2f});'))

S.append(('a02', 'dk', .3, """
""", '<img id="X-lg" class="lgw" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<div class="words"><span id="X-w1">Conocimiento</span><span id="X-w2">Tecnología</span><span id="X-w3">Personas</span><span id="X-w4" class="res">= Soluciones a la medida</span></div>',
 lambda D, s, d: f"""tl.from("#X-lg",{{opacity:0,scale:.7,duration:.5,ease:"back.out(1.8)"}},.05);
tl.from("#X-w1",{{opacity:0,x:-200,duration:.35,ease:"back.out(2)"}},{s + d * .25:.2f});
tl.from("#X-w2",{{opacity:0,x:200,duration:.35,ease:"back.out(2)"}},{s + d * .33:.2f});
tl.from("#X-w3",{{opacity:0,x:-200,duration:.35,ease:"back.out(2)"}},{s + d * .41:.2f});
tl.from("#X-w4",{{opacity:0,scale:.5,duration:.45,ease:"back.out(2.2)"}},{s + d * .65:.2f});"""))

SVCS = [('X-v1', '🔎', 'Consultoría', 'Analiza · Conecta · Transforma', 430), ('X-v2', '🛠️', 'Desarrollo', 'Automatiza · Integra · Escala', 680), ('X-v3', '🎓', 'Capacitación', 'Aprende · Aplica · Florece', 930)]
S.append(('a03', 'dk', .3, """
#X-t{top:220px;font-size:76px}
""", '<h1 id="X-t" class="q">Tres formas de<br><em>florecer</em></h1>'
 + ''.join(f'<div id="{i}" class="svc" style="top:{t}px"><i>{e}</i><div><b>{n}</b><small>{l}</small></div></div>' for i, e, n, l, t in SVCS),
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-v1",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .1:.2f});tl.set("#X-v1",{{className:"svc on"}},{s + d * .12:.2f});
tl.from("#X-v2",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .5:.2f});tl.set("#X-v1",{{className:"svc"}},{s + d * .5:.2f});tl.set("#X-v2",{{className:"svc on"}},{s + d * .52:.2f});
tl.from("#X-v3",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .7:.2f});tl.set("#X-v2",{{className:"svc"}},{s + d * .7:.2f});tl.set("#X-v3",{{className:"svc on"}},{s + d * .72:.2f});"""))

S.append(('a04', 'dk', .3, """
#X-t{top:180px;font-size:66px}
""", dchip(1, 'Para personas') + '<h1 id="X-t" class="q" style="top:230px">CuentaFácil</h1><img id="X-cf" class="cflogo" src="assets/brand/cuentafacil-logo.webp" alt="">'
 + '<div id="X-wa" class="wa" style="top:640px"><div class="top"><img src="assets/brand/cuentafacil-logo.webp" alt=""><div>Pascal · CuentaFácil<small>en línea</small></div></div><div class="body">'
 + '<div id="X-b1" class="bub">Tus documentos del mes están listos para revisar. ¿Los apruebas?</div><div id="X-b2" class="bub me">Sí, apruebo ✓</div></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-cf",{{opacity:0,scale:.5,duration:.45,ease:"back.out(2)"}},.15);
tl.from("#X-wa",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},{s + d * .25:.2f});
tl.from("#X-b1",{{opacity:0,y:30,duration:.3}},{s + d * .45:.2f});
tl.from("#X-b2",{{opacity:0,y:30,scale:.9,duration:.35,ease:"back.out(2)"}},{s + d * .75:.2f});"""))

S.append(('a05', 'dk', .3, """
#X-t{top:230px;font-size:72px}
#X-p1{left:50px}#X-p2{left:390px}#X-p3{left:730px}
""", dchip(2, 'Para negocios') + '<h1 id="X-t" class="q">Listos para<br>tu <em>negocio</em></h1>'
 + '<div id="X-p1" class="prod"><div class="im"><img src="assets/img/niebla.jpg" alt=""></div><b>Pascal Web</b><small>la página de tu restaurante, bar o consultorio</small></div>'
 + '<div id="X-p2" class="prod"><div class="im"><img src="assets/brand/pascalpdf-logo.png" alt=""></div><b>PascalPDF Studio</b><small>edita y firma tus PDF</small></div>'
 + '<div id="X-p3" class="prod"><div class="im"><img src="assets/brand/pascal-sign-logo.webp" alt=""></div><b>Pascal Sign</b><small>firma desde el celular</small></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-p1",{{opacity:0,y:120,scale:.8,duration:.45,ease:"back.out(1.8)"}},{s + d * .12:.2f});
tl.from("#X-p2",{{opacity:0,y:120,scale:.8,duration:.45,ease:"back.out(1.8)"}},{s + d * .5:.2f});
tl.from("#X-p3",{{opacity:0,y:120,scale:.8,duration:.45,ease:"back.out(1.8)"}},{s + d * .62:.2f});"""))

DEVS = [('💬', 'Asistentes por WhatsApp'), ('📊', 'Tableros de ventas e inventarios'), ('📄', 'Documentos que se generan solos'),
        ('📲', 'Tarjetas NFC'), ('📍', 'Apps que funcionan sin señal'), ('📅', 'Reservas y citas')]
S.append(('a06', 'dk', .3, """
#X-t{top:220px;font-size:68px}
""", dchip(3, 'A la medida') + '<h1 id="X-t" class="q">¿Necesitas algo<br><em>propio</em>? Lo construimos</h1>'
 + '<div class="chips">' + ''.join(f'<div id="X-c{j}x"><i>{e}</i><b>{t}</b></div>' for j, (e, t) in enumerate(DEVS)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-c{j}x",{{opacity:0,scale:.5,duration:.3,ease:"back.out(2.2)"}},{s + d * (.25 + j * .1):.2f});\n' for j in range(6))))

HEALTH = [('💉', 'Vacunación'), ('📈', 'Vigilancia epidemiológica'), ('🚑', 'Flota vehicular'), ('📑', 'Reportes en sus formatos')]
S.append(('a07', 'dk', .3, """
#X-t{top:220px;font-size:72px}
""", dchip(4, 'Salud pública') + '<h1 id="X-t" class="q">Para hospitales y<br><em>secretarías de salud</em></h1>'
 + '<div class="health">' + ''.join(f'<div id="X-h{j}"><i>{e}</i><b>{t}</b></div>' for j, (e, t) in enumerate(HEALTH)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(["#X-h0","#X-h1","#X-h2","#X-h3"],{{opacity:0,x:-160,duration:.35,ease:"power3.out",stagger:{d * .1:.2f}}},{s + d * .3:.2f});"""))

S.append(('a08', 'dk', .3, """
""", dchip(5, 'Nuestra regla') + '<div class="rule"><p id="X-l1" class="l1">La IA ayuda…</p><p id="X-l2" class="l2">las personas<br>deciden</p></div>'
 + '<p id="X-ap" class="appr"><span>✓ Tú apruebas</span></p>',
 lambda D, s, d: f"""tl.from("#X-l1",{{opacity:0,y:40,duration:.4,ease:"power3.out"}},{s + d * .2:.2f});
tl.from("#X-l2",{{opacity:0,scale:.6,duration:.5,ease:"back.out(2)"}},{s + d * .6:.2f});
tl.from("#X-ap",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .8:.2f});"""))

S.append(('a09', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Ideas que hacen <em>florecer</em> tu organización</p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-lg",{{opacity:0,y:-40,duration:.45,ease:"back.out(2)"}},.1);
tl.from("#X-tg",{{opacity:0,x:-80,duration:.45,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-ps",{{opacity:0,x:300,duration:.55,ease:"back.out(1.4)"}},{s + d * .2:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .5:.2f});"""))

BG = fg.BG
LEAD = .2

def build():
    fr = os.path.join(ROOT, 'compositions', 'frames'); os.makedirs(fr, exist_ok=True)
    t = 0.0; rows = []; timing = []
    for n, bg, tail, css, body, jsf in S:
        cid = f'f{n}'; d = round(dur(n), 2); s = LEAD; D = round(s + d + tail, 2)
        caps = ''; cj = ''
        parts = chunks(LINES[n], 40); tot = sum(len(p) for p in parts); c = s
        for j, part in enumerate(parts):
            pd = d * len(part) / tot
            caps += f'<div class="cap"><span id="{cid}-c{j}" style="background:#FFC107;color:#0B0B0F;box-shadow:0 0 24px rgba(255,193,7,.45)">{part}</span></div>'
            cj += f'tl.set("#{cid}-c{j}",{{opacity:1}},{c:.2f});\n'
            cj += f'tl.set("#{cid}-c{j}",{{opacity:0}},{min(D - .05, c + pd + (.3 if j == len(parts) - 1 else 0)):.2f});\n'
            c += pd
        X = cid
        js = jsf(D, s, d).replace('X_n', f'{X}_n')
        html = page(cid, (CSS + css).replace('X-', f'{X}-'), BG[bg] + body.replace('X-', f'{X}-') + caps, js.replace('X-', f'{X}-') + cj)
        html = html.replace('.cap{position:absolute;left:70px;right:70px;bottom:250px;', '.cap{position:absolute;left:70px;right:70px;bottom:290px;')
        open(os.path.join(fr, f'{cid}.html'), 'w').write(html)
        rows.append(f'      <div id="{cid}" class="clip" data-composition-id="{cid}" data-composition-src="compositions/frames/{cid}.html" data-start="{t:.2f}" data-duration="{D:.2f}" data-track-index="1" data-width="1080" data-height="1920"></div>')
        if os.path.exists(os.path.join(VO, f'{n}.wav')):
            rows.append(f'      <audio id="vo-{n}" src="assets/audio/vo/{n}.wav" data-start="{t + s:.2f}" data-duration="{d}" data-track-index="3" data-volume="1"></audio>')
        timing.append({'id': n, 'start': round(t, 2), 'dur': D, 'vo': [round(t + s, 2), d]})
        t = round(t + D, 2)
    if os.path.exists(os.path.join(ROOT, 'assets', 'audio', 'music.wav')):
        rows.append(f'      <audio id="music" src="assets/audio/music.wav" data-start="0" data-duration="{t}" data-track-index="4" data-volume="0.45"></audio>')
    json.dump({'total': t, 'scenes': timing, 'video': t, 'speech': [s_['vo'] for s_ in timing]}, open(os.path.join(ROOT, 'tools', 'timing.json'), 'w'), indent=1)
    open(os.path.join(ROOT, 'index.html'), 'w').write(f'''<!doctype html>
<html lang="es-CO">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: #0B0B0B; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{t}" data-width="1080" data-height="1920">
{chr(10).join(rows)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
''')
    print('total', t)

if __name__ == '__main__':
    build()
