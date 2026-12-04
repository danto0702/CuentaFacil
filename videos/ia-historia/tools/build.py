# Builds "Los problemas que ha resuelto la IA": hook (AlphaFold solved a 50-year problem and won a Nobel), a timeline from
# 1956 to today, and PascalIA only at the end. Facts (checked 2026-12-04): Dartmouth workshop (1956); LeCun's check reader,
# ~1 in 10 US checks per its creators; Deep Blue beats Kasparov (1997); Gmail blocks >99.9% of spam (Google's figure);
# IDx-DR, first FDA-authorized autonomous AI diagnostic (2018); AlphaFold2 (2020), 2 M+ users in 190 countries and the
# 2024 Nobel Prize in Chemistry (Nobel press release). Same visual system as videos/firma-garabato.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
YEARS = ['1956', '90s', '1997', 'Spam', '2018', '2020']
def ychip(i, label):
    dots = ''.join(f'<i class="{"on" if j <= i else ""}"></i>' for j in range(len(YEARS)))
    return f'<div id="X-dch" class="dch"><span><b>{YEARS[i]}</b>{label}</span><em>{dots}</em></div>'

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'; RD = '#E5484D'; GR = '#25A55F'
# a protein-like ribbon (helix + loops), viewBox 0 0 600 400
RIB = ("M40 300 C80 120 140 120 160 240 C180 360 230 360 250 220 C270 80 330 80 350 220 C370 360 420 360 440 220 "
       "C460 90 520 100 560 160 M60 340 C200 380 380 380 540 320")
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.medal{{position:absolute;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFE58A,#FFC107 45%,#B8860B);box-shadow:0 0 0 10px rgba(255,193,7,.25),0 0 80px rgba(255,193,7,.6);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#3A2A00;text-align:center}}
.medal b{{font:800 54px/1 "Montserrat",sans-serif}}.medal small{{margin-top:8px;font:800 30px/1 "Montserrat",sans-serif}}
.big50{{position:absolute;left:0;right:0;text-align:center;font:800 110px/1 "Montserrat",sans-serif;color:#fff}}
.big50 em{{font-style:normal;color:{Y}}}
.tline2{{position:absolute;left:90px;right:90px;top:780px;height:8px;border-radius:4px;background:rgba(255,255,255,.18)}}
.tyr{{position:absolute;top:740px;width:150px;margin-left:-75px;text-align:center}}
.tyr i{{display:block;width:88px;height:88px;margin:0 auto 14px;border-radius:50%;background:#1A1A1A;box-shadow:inset 0 0 0 5px #4A4A4A}}
.tyr b{{font:800 34px/1 "Montserrat",sans-serif;color:#fff}}
.tyr.hot i{{background:{Y};box-shadow:0 0 40px rgba(255,193,7,.7)}}
.old{{position:absolute;left:290px;top:430px;width:500px;height:380px;border-radius:24px;background:#2A2A30;box-shadow:inset 0 0 0 6px #3A3A44}}
.old .lt{{position:absolute;width:26px;height:26px;border-radius:50%}}
.old .rl{{position:absolute;bottom:40px;width:120px;height:120px;border-radius:50%;background:#1C1C22;box-shadow:inset 0 0 0 10px #4A4A52}}
.qbub{{position:absolute;left:110px;right:110px;top:900px;padding:34px;border-radius:36px 36px 36px 8px;background:#fff;text-align:center;font:800 54px/1.15 "Montserrat",sans-serif;color:#1F1F1F}}
.chk{{position:absolute;left:90px;right:90px;top:470px;height:420px;border-radius:24px;background:linear-gradient(160deg,#EAF3EC,#D3E6D7);box-shadow:0 30px 60px -20px rgba(0,0,0,.7);padding:40px 46px;color:#1E3A28}}
.chk .bk{{font:800 34px/1 "Montserrat",sans-serif;letter-spacing:.06em}}
.chk .ln{{height:4px;background:rgba(30,58,40,.35);margin:30px 0}}
.chk .amt{{position:absolute;right:60px;top:150px;display:flex;gap:10px;font:italic 400 110px/1 "Liberation Serif","DejaVu Serif",serif;color:#1B2A6B}}
.chk .amt span{{position:relative;padding:0 6px}}
.chk .amt span.bx{{outline:5px solid {Y};outline-offset:4px;border-radius:8px;background:rgba(255,193,7,.18)}}
.board{{position:absolute;left:240px;top:420px;width:600px;height:600px;display:grid;grid-template-columns:repeat(8,1fr);border-radius:16px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.board i{{background:#EAD7B5}}.board i.d{{background:#8B5E3C}}
.piece{{position:absolute;font:400 170px/1 "DejaVu Sans",sans-serif;color:#111;text-shadow:0 0 3px #fff,0 0 2px #fff,0 0 1px #fff;filter:drop-shadow(0 10px 14px rgba(0,0,0,.6))}}
.inbox{{position:absolute;left:110px;right:110px;top:440px;border-radius:30px;background:#fff;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.inbox .hd{{padding:22px 28px;background:#F1F3F4;font:800 32px/1 "Montserrat",sans-serif;color:#1F1F1F}}
.inbox .m{{display:flex;align-items:center;gap:18px;padding:22px 28px;border-top:2px solid #EEE;font:700 30px/1.2 "Inter",sans-serif;color:#1F1F1F}}
.inbox .m i{{flex:none;width:52px;height:52px;border-radius:50%;background:#DDE3EA}}
.inbox .m.sp{{color:#B42318}}.inbox .m.sp i{{background:#FAD4D4}}
.shield{{position:absolute;left:0;right:0;top:1040px;text-align:center}}
.shield span{{display:inline-flex;align-items:center;gap:14px;padding:20px 34px;border-radius:999px;background:{GR};color:#fff;font:800 40px/1 "Montserrat",sans-serif}}
.eye2{{position:absolute;left:290px;top:430px;width:500px;height:500px;border-radius:50%;background:radial-gradient(circle,#3A1A12 0 18%,#B5452A 19% 40%,#E9A07A 41% 62%,#F6E6DC 63%);box-shadow:0 0 0 10px #2A2A30,0 0 80px rgba(229,72,77,.35);overflow:hidden}}
.scan{{position:absolute;left:0;right:0;height:10px;background:linear-gradient(90deg,transparent,{Y},transparent);box-shadow:0 0 30px {Y}}}
.rib{{position:absolute;left:90px;top:440px;width:900px;height:600px}}
.stat{{position:absolute;left:0;right:0;text-align:center;font:800 46px/1.2 "Montserrat",sans-serif;color:#fff}}
.stat em{{font-style:normal;color:{Y}}}
.steps{{position:absolute;left:80px;right:80px;top:500px;display:grid;gap:26px}}
.steps div{{display:flex;align-items:center;gap:26px;padding:30px 34px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.steps i{{flex:none;width:100px;height:100px;border-radius:50%;background:{Y};display:grid;place-items:center;font-size:54px;font-style:normal}}
.steps b{{font:800 44px/1.1 "Montserrat",sans-serif;color:#fff}}
.steps em{{margin-left:auto;font:800 50px/1 "Montserrat",sans-serif;color:{GR};font-style:normal}}
.endlg{{position:absolute;left:150px;top:190px;width:560px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:560px;font:800 60px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:760px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

S = []
S.append(('i01', 'dk', .3, """
#X-t{top:210px;font-size:74px}
#X-rb{left:90px;top:520px;width:900px;height:600px}
#X-md{left:740px;top:440px}
#X-n{top:1130px}
""", '<h1 id="X-t" class="q">La IA resolvió un reto<br>de <em>50 años</em>…</h1>'
 + svg_sig('X-rb', d=RIB, color='#FFC107', sw=14, style='', vb='0 0 600 400')
 + '<div id="X-md" class="medal" data-layout-allow-overlap><b>Nobel</b><small>2024</small></div>'
 + '<p id="X-n" class="pill w"><span>…y sus creadores ganaron el Nobel</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.25,duration:.45,ease:"power3.out"}},.05);
{draw('#X-rb', .3, 2.2)}
tl.from("#X-md",{{opacity:0,scale:0,rotation:-180,duration:.6,ease:"back.out(1.8)"}},{s + d * .65:.2f});
tl.from("#X-n",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .7:.2f});"""))

POS = [130, 290, 450, 610, 770, 930]
S.append(('i02', 'dk', .3, """
#X-t{top:280px;font-size:84px}
#X-p{top:1000px}
""", '<h1 id="X-t" class="q"><em>70 años</em><br>resolviendo problemas</h1><div id="X-ln" class="tline2"></div>'
 + ''.join(f'<div id="X-y{j}" class="tyr{" hot" if j == 5 else ""}" style="left:{x}px"><i></i><b>{y}</b></div>' for j, (x, y) in enumerate(zip(POS, ['1956', '90s', '1997', '2000s', '2018', 'Hoy'])))
 + '<p id="X-p" class="pill y"><span>Desde el principio 👇</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ln",{{scaleX:0,transformOrigin:"0 50%",duration:.6,ease:"power2.out"}},{s + d * .3:.2f});
tl.from(["#X-y0","#X-y1","#X-y2","#X-y3","#X-y4","#X-y5"],{{opacity:0,scale:0,duration:.3,ease:"back.out(2.5)",stagger:.12}},{s + d * .35:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .75:.2f});"""))

S.append(('i03', 'dk', .3, """
#X-t{top:230px;font-size:70px}
""", ychip(0, 'Nace el nombre') + '<h1 id="X-t" class="q">«Inteligencia<br><em>artificial</em>»</h1>'
 + '<div id="X-oc" class="old">' + ''.join(f'<i class="lt" style="left:{40 + k * 60}px;top:{40 + (k % 2) * 40}px;background:{["#E5484D","#FFC107","#25A55F"][k % 3]}"></i>' for k in range(7))
 + '<i class="rl" style="left:60px"></i><i class="rl" style="left:320px"></i></div>'
 + '<div id="X-qb" class="qbub">¿Puede una máquina aprender? 🤔</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-oc",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.15);
tl.to("#X-oc .rl",{{rotation:360,duration:{D:.2f},ease:"none"}},0);
tl.to("#X-oc .lt",{{opacity:.2,duration:.15,yoyo:true,repeat:{max(1, int(D / .3))},stagger:.07}},0);
tl.from("#X-qb",{{opacity:0,scale:.5,duration:.45,ease:"back.out(2)"}},{s + d * .7:.2f});"""))

S.append(('i04', 'dk', .3, """
#X-t{top:230px;font-size:70px}
#X-p{top:1020px}
""", ychip(1, 'Leer a mano') + '<h1 id="X-t" class="q">Leer números<br><em>escritos a mano</em></h1>'
 + '<div id="X-ck" class="chk"><p class="bk">BANCO · CHEQUE</p><div class="ln" style="margin-top:220px"></div><div class="ln" style="width:60%"></div>'
 + '<div class="amt">$<span id="X-a0">1</span><span id="X-a1">2</span><span id="X-a2">5</span><span id="X-a3">0</span></div></div>'
 + '<p id="X-p" class="pill y"><span>≈ 1 de cada 10 cheques en EE. UU.</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ck",{{opacity:0,y:200,rotation:-3,duration:.5,ease:"power3.out"}},.15);
""" + ''.join(f'tl.set("#X-a{k}",{{className:"bx"}},{s + d * (.3 + k * .07):.2f});\n' for k in range(4))
 + f'tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .62:.2f});'))

S.append(('i05', 'dk', .3, """
#X-t{top:230px;font-size:70px}
#X-k{left:470px;top:640px}
#X-p{top:1080px}
""", ychip(2, 'Ajedrez') + '<h1 id="X-t" class="q">Una máquina vence<br>al <em>campeón mundial</em></h1>'
 + '<div class="board">' + ''.join(f'<i class="{"d" if (r + c) % 2 else ""}"></i>' for r in range(8) for c in range(8)) + '</div>'
 + '<p id="X-k" class="piece">♚</p>'
 + '<p id="X-p" class="pill y"><span>🏆 Deep Blue vs. Kasparov · 1997</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(".board",{{opacity:0,scale:.85,duration:.45,ease:"power3.out"}},.15);
tl.from("#X-k",{{opacity:0,y:-200,duration:.4,ease:"bounce.out"}},{s + d * .2:.2f});
tl.to("#X-k",{{rotation:90,y:40,x:30,duration:.5,ease:"power2.in"}},{s + d * .55:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .5:.2f});"""))

MAILS = [('Mamá', 'Llegué bien ❤️', False), ('¡GANASTE UN IPHONE!', 'Haz clic aquí', True), ('Trabajo', 'Reunión a las 3', False), ('Herencia de un príncipe', 'Envía tus datos', True), ('Banco falso', 'Confirma tu clave', True)]
S.append(('i06', 'dk', .3, """
#X-t{top:230px;font-size:72px}
""", ychip(3, 'Tu correo') + '<h1 id="X-t" class="q">Adiós al <em>spam</em></h1>'
 + '<div class="inbox"><p class="hd">📥 Recibidos</p>' + ''.join(f'<p id="X-m{k}" class="m{" sp" if sp else ""}"><i></i><span><b>{a}</b> · {b}</span></p>' for k, (a, b, sp) in enumerate(MAILS)) + '</div>'
 + '<p id="X-sh" class="shield"><span>🛡️ +99,9 % bloqueado · según Google</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(".inbox",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.15);
""" + ''.join(f'tl.to("#X-m{k}",{{x:900,opacity:0,duration:.4,ease:"power2.in"}},{s + d * (.4 + i * .1):.2f});\n' for i, k in enumerate((1, 3, 4)))
 + f'tl.from("#X-sh",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .7:.2f});'))

S.append(('i07', 'dk', .3, """
#X-t{top:230px;font-size:70px}
#X-sc{top:0}
#X-p{top:1020px}
""", ychip(4, 'Salud') + '<h1 id="X-t" class="q">Diagnosticar<br><em>sin especialista</em></h1>'
 + '<div id="X-ey" class="eye2"><div id="X-sc" class="scan"></div></div>'
 + '<p id="X-p" class="pill y"><span>👁️ Retinopatía diabética · aprobada en 2018</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ey",{{opacity:0,scale:.6,duration:.5,ease:"back.out(1.8)"}},.15);
tl.fromTo("#X-sc",{{y:0}},{{y:490,duration:1.4,ease:"sine.inOut",yoyo:true,repeat:3}},{s + d * .2:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .6:.2f});"""))

S.append(('i08', 'dk', .3, """
#X-t{top:230px;font-size:70px}
#X-rb{left:90px;top:430px;width:900px;height:600px}
#X-md{left:400px;top:560px}
#X-s1{top:1060px}
""", ychip(5, 'AlphaFold') + '<h1 id="X-t" class="q">La forma de<br>las <em>proteínas</em></h1>'
 + svg_sig('X-rb', d=RIB, color='#FFC107', sw=14, style='', vb='0 0 600 400')
 + '<div id="X-md" class="medal" data-layout-allow-overlap><b>Nobel</b><small>Química 2024</small></div>'
 + '<p id="X-s1" class="stat">+2 millones de personas · <em>190 países</em></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
{draw('#X-rb', .2, 1.6)}
tl.from("#X-s1",{{opacity:0,y:30,duration:.4,ease:"power3.out"}},{s + d * .45:.2f});
tl.from("#X-md",{{opacity:0,scale:0,rotation:-180,duration:.6,ease:"back.out(1.8)"}},{s + d * .78:.2f});"""))

S.append(('i09', 'dk', .3, """
#X-t{top:250px;font-size:80px}
""", '<h1 id="X-t" class="q">¿Y <em>hoy</em>?</h1>'
 + '<div class="steps"><div id="X-s1"><i>💬</i><b>Responder mensajes</b><em>✓</em></div><div id="X-s2"><i>📂</i><b>Ordenar documentos</b><em>✓</em></div><div id="X-s3"><i>📊</i><b>Sacar informes</b><em>✓</em></div></div>'
 + '<p id="X-p" class="pill y" style="top:1080px"><span>Las tareas que te roban el día</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.3,duration:.4,ease:"power3.out"}},.05);
tl.from("#X-s1",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .25:.2f});
tl.from("#X-s2",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .38:.2f});
tl.from("#X-s3",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .5:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .7:.2f});"""))

S.append(('i10', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">La IA, en los problemas de <em>tu negocio</em></p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1180px"><span style="font-size:30px">📤 Mándaselo a quien cree que la IA es cosa del futuro</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-lg",{{opacity:0,y:-40,duration:.45,ease:"back.out(2)"}},.1);
tl.from("#X-tg",{{opacity:0,x:-80,duration:.45,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-ps",{{opacity:0,x:300,duration:.55,ease:"back.out(1.4)"}},{s + d * .15:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .4:.2f});
tl.from("#X-ak",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .7:.2f});"""))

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
