# Builds "El día que trabajas gratis" (CuentaFácil promo): hook = one day a month a contractor works unpaid (the day they
# assemble their documents to get paid); the pain list; 12 afternoons a year; Pascal on WhatsApp (text or voice note), sorts
# activities by contract obligations, reminds missing documents, never invents activities, approval in chat, one file to
# upload to SECOP; reveal kept for the end = real prices ($15.000 one-time setup, $50.000 per informe; PRODUCT.md 2026-10-15).
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
LOCK = '<div id="X-lk" class="lock"><span>🔒 Al final: cuánto cuesta</span></div>'

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'; RD = '#E5484D'; GR = '#25A55F'; WA = '#075E54'
CSS = fg.CSS + f"""
.lock{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.lock span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#111;box-shadow:inset 0 0 0 2px {Y};color:#fff;font:800 28px/1 "Montserrat",sans-serif}}
.unl{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.unl span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:{Y};color:#111;font:800 30px/1 "Montserrat",sans-serif}}
.cfb{{position:absolute;left:0;right:0;top:104px;text-align:center}}
.cfb span{{display:inline-flex;align-items:center;gap:14px;padding:10px 26px 10px 10px;border-radius:999px;background:#fff;color:#1F1F1F;font:800 32px/1 "Montserrat",sans-serif}}
.cfb img{{width:58px;height:58px;border-radius:14px}}
.cfcal{{position:absolute;left:110px;right:110px;top:470px;padding:30px;border-radius:34px;background:#FBF8EE;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.cfcal .hd{{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;font:800 40px/1 "Montserrat",sans-serif;color:#1F1F1F}}
.cfcal .hd i{{font-style:normal;color:#8A6100;font-size:30px}}
.cfcal .gr{{display:grid;grid-template-columns:repeat(7,1fr);gap:12px}}
.cfcal .gr>b{{height:92px;border-radius:16px;background:#ECE7D8;display:grid;place-items:center;font:800 34px/1 "Montserrat",sans-serif;color:#4A4A4A}}
.cfcal .gr>b.hot{{background:{RD};color:#fff;box-shadow:0 0 30px rgba(229,72,77,.7)}}
.cfst{{position:absolute;left:0;right:0;text-align:center}}
.cfst span{{display:inline-block;padding:16px 34px;border-radius:18px;border:6px solid {RD};color:{RD};font:800 56px/1 "Montserrat",sans-serif;background:rgba(10,10,13,.85);transform:rotate(-6deg)}}
.cfimg{{position:absolute;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.cfl{{position:absolute;left:80px;right:80px;display:grid;gap:22px}}
.cfl>div{{display:flex;align-items:center;gap:24px;padding:26px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.cfl>div.hl{{box-shadow:inset 0 0 0 4px {Y}}}
.cfl i{{flex:none;font-size:62px;font-style:normal;line-height:1}}
.cfl b{{font:800 40px/1.15 "Montserrat",sans-serif;color:#fff}}
.cfm{{position:absolute;left:0;right:0;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}}
.cfm em{{font-style:normal;color:{Y};font-size:120px;text-shadow:0 0 26px rgba(255,193,7,.5)}}
.cfg{{position:absolute;left:120px;right:120px;display:grid;grid-template-columns:repeat(6,1fr);gap:16px}}
.cfg>i{{height:120px;border-radius:24px;background:#1C1C22;display:grid;place-items:center;font-size:66px;font-style:normal}}
.cfph{{position:absolute;left:170px;width:740px;top:250px;height:1130px;border-radius:60px;background:#111;padding:18px;box-shadow:0 40px 80px -20px rgba(0,0,0,.9),inset 0 0 0 3px #333}}
.cfph .in{{position:absolute;inset:18px;border-radius:44px;overflow:hidden;background:#ECE5DD}}
.cfph .bar{{display:flex;align-items:center;gap:18px;height:130px;padding:20px 28px;background:{WA};color:#fff}}
.cfph .bar img{{width:80px;height:80px;border-radius:50%;background:#fff}}
.cfph .bar b{{display:block;font:800 36px/1.1 "Montserrat",sans-serif}}
.cfph .bar small{{display:block;margin-top:6px;font:600 26px/1 "Inter",sans-serif;color:#CFE9E4}}
.bb{{position:absolute;max-width:540px;padding:22px 26px;border-radius:26px;font:600 34px/1.3 "Inter",sans-serif;color:#111;box-shadow:0 3px 0 rgba(0,0,0,.08)}}
.bb.o{{right:28px;background:#DCF8C6;border-top-right-radius:6px}}
.bb.i{{left:28px;background:#fff;border-top-left-radius:6px}}
.bb .wv{{display:flex;align-items:center;gap:6px}}
.bb .wv u{{display:inline-block;width:8px;border-radius:4px;background:#4A7A5C;text-decoration:none}}
.cfob{{position:absolute;left:80px;right:80px;display:grid;gap:22px}}
.cfob>div{{padding:24px 30px;border-radius:28px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.cfob b{{display:block;font:800 36px/1 "Montserrat",sans-serif;color:#fff;margin-bottom:16px}}
.cfob s{{display:block;height:22px;border-radius:11px;background:#2A2A32;text-decoration:none;overflow:hidden}}
.cfob s>u{{display:block;height:100%;border-radius:11px;background:{Y};text-decoration:none}}
.cfrm{{position:absolute;left:60px;right:60px;display:flex;flex-wrap:wrap;justify-content:center;gap:18px}}
.cfrm>span{{display:inline-flex;align-items:center;gap:10px;padding:18px 26px;border-radius:999px;background:#fff;color:#111;font:800 32px/1 "Montserrat",sans-serif}}
.cfrm>span em{{font-style:normal;padding:6px 12px;border-radius:999px;background:{RD};color:#fff;font-size:22px}}
.cfsh{{position:absolute;left:0;right:0;text-align:center;font-size:200px;line-height:1}}
.cfap{{position:absolute;left:110px;right:110px;padding:34px;border-radius:34px;background:#ECE5DD}}
.cfap .bb{{position:relative;left:0;max-width:none}}
.cfap .bt{{display:flex;gap:20px;margin-top:24px}}
.cfap .bt>span{{flex:1;padding:24px 0;border-radius:22px;background:#fff;text-align:center;font:800 36px/1 "Montserrat",sans-serif;color:{WA}}}
.cfap .bt>span.ok{{background:{GR};color:#fff}}
.cfzip{{position:absolute;left:330px;top:520px;width:420px;height:460px;border-radius:30px;background:linear-gradient(180deg,#FFD54F,{Y});box-shadow:0 30px 60px -20px rgba(255,193,7,.5);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px}}
.cfzip i{{font-size:170px;font-style:normal;line-height:1}}
.cfzip b{{font:800 38px/1 "Montserrat",sans-serif;color:#1F1F1F}}
.cffl{{position:absolute;padding:16px 24px;border-radius:20px;background:#fff;color:#111;font:800 32px/1 "Montserrat",sans-serif}}
.cfpr{{position:absolute;left:110px;right:110px;padding:34px 40px;border-radius:34px;background:#16161B;box-shadow:inset 0 0 0 4px {Y};text-align:center}}
.cfpr b{{display:block;font:800 120px/1 "Montserrat",sans-serif;color:{Y};text-shadow:0 0 26px rgba(255,193,7,.45)}}
.cfpr small{{display:block;margin-top:14px;font:700 36px/1.2 "Inter",sans-serif;color:#fff}}
.cftx{{position:absolute;left:60px;right:60px;text-align:center;font:800 52px/1.2 "Montserrat",sans-serif;color:#fff}}
.cftx em{{font-style:normal;color:{Y}}}
.endcf{{position:absolute;left:90px;top:170px;width:230px;border-radius:44px;box-shadow:0 20px 50px -10px rgba(255,193,7,.45)}}
.endpa{{position:absolute;left:350px;top:265px;width:300px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:450px;width:600px;font:800 56px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:800px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 26px/1.15 "Montserrat",sans-serif;color:#1F1F1F}}
"""
CFB = '<div id="X-cb" class="cfb"><span><img src="assets/brand/cuentafacil-logo.webp" alt="">CuentaFácil</span></div>'
S = []
days = ''.join(f'<b id="X-d{k}"' + (' class="hot"' if k == 30 else '') + f'>{k}</b>' for k in range(1, 32))
S.append(('c01', 'dk', .35, """
#X-t{top:200px;font-size:80px}
#X-st{top:1230px}
""", '<h1 id="X-t" class="q">Un día al mes<br>trabajas <em>gratis</em></h1>'
 + f'<div id="X-cl" class="cfcal"><div class="hd">Tu mes <i>📅</i></div><div class="gr">{days}</div></div>'
 + '<p id="X-st" class="cfst"><span>$0 · SIN PAGO</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.3,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-cl",{{opacity:0,y:120,duration:.45,ease:"power3.out"}},.15);
tl.from("#X-d30",{{scale:.4,duration:.4,ease:"back.out(3)"}},{s + d * .55:.2f});
tl.from("#X-st",{{opacity:0,scale:2,duration:.35,ease:"power4.in"}},{s + d * .75:.2f});"""))

S.append(('c02', 'dk', .3, """
#X-t{top:220px;font-size:70px}
#X-j{left:110px;top:560px;width:860px}
#X-pp{left:760px;top:420px;width:240px}
""", LOCK + '<h1 id="X-t" class="q">El día de <em>armar<br>tus documentos</em></h1>'
 + '<img id="X-j" class="cfimg" src="assets/img/julian-noche.webp" alt="">'
 + '<img id="X-pp" class="cfimg" src="assets/img/papeles.webp" alt="" data-layout-allow-overlap>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-j",{{opacity:0,y:100,duration:.5,ease:"power3.out"}},.15);
tl.from("#X-pp",{{opacity:0,y:-200,rotation:15,duration:.5,ease:"bounce.out"}},{s + d * .3:.2f});
tl.from("#X-lk",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},{s + d * .72:.2f});
tl.to("#X-lk",{{scale:1.08,duration:.2,yoyo:true,repeat:3}},{s + d * .8:.2f});"""))

items = [('📝', 'Informe de actividades'), ('🏥', 'Planilla de seguridad social'), ('🔎', 'Antecedentes'), ('📄', 'Certificados de afiliación'), ('🤔', '¿Qué hice el día 4?')]
S.append(('c03', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-l{top:400px}
""", LOCK + '<h1 id="X-t" class="q">La lista de <em>siempre</em></h1><div id="X-l" class="cfl">'
 + ''.join(f'<div id="X-i{k}"' + (' class="hl"' if k == 4 else '') + f'><i>{e}</i><b>{t}</b></div>' for k, (e, t) in enumerate(items)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-i{k}",{{opacity:0,x:{-180 if k % 2 == 0 else 180},duration:.35,ease:"power3.out"}},{s + d * f:.2f});\n' for k, f in enumerate([.02, .2, .4, .52, .72]))
 + f'tl.to("#X-i4",{{rotation:-2,duration:.1,yoyo:true,repeat:5}},{s + d * .85:.2f});'))

S.append(('c04', 'dk', .3, """
#X-m1{top:220px}
#X-m2{top:320px}
#X-g{top:520px}
#X-j{left:290px;top:830px;width:500px}
""", LOCK + '<p id="X-m1" class="cfm">1 tarde × 12 meses</p><p id="X-m2" class="cfm"><em>= 12 tardes</em></p>'
 + '<div id="X-g" class="cfg">' + ''.join(f'<i id="X-g{k}">🌇</i>' for k in range(12)) + '</div>'
 + '<img id="X-j" class="cfimg" src="assets/img/julian-familia.webp" alt="">',
 lambda D, s, d: f"""tl.from("#X-m1",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-g{k}",{{opacity:0,scale:.3,duration:.25,ease:"back.out(3)"}},{s + d * (.12 + k * .025):.2f});\n' for k in range(12))
 + f"""tl.from("#X-m2",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},{s + d * .42:.2f});
tl.from("#X-j",{{opacity:0,y:120,duration:.5,ease:"power3.out"}},{s + d * .62:.2f});"""))

wave = ''.join(f'<u style="height:{h}px"></u>' for h in [14, 30, 22, 44, 18, 36, 26, 48, 20, 34, 16, 40, 24, 30, 14, 26])
S.append(('c05', 'dk', .3, """
#X-b1{top:50px}
#X-b2{top:230px}
#X-b3{top:390px}
""", CFB + '<div id="X-ph" class="cfph"><div class="in"><div class="bar"><img src="assets/img/pascal-senala.webp" alt="" style="object-fit:cover;object-position:50% 4%"><div><b>Pascal</b><small>CuentaFácil · en línea</small></div></div>'
 + '<div style="position:relative">'
 + '<div id="X-b1" class="bb o">Hoy hice 3 visitas y el reporte semanal ✍️</div>'
 + f'<div id="X-b2" class="bb o"><span class="wv">▶️ {wave} <small style="margin-left:10px">0:24</small></span></div>'
 + '<div id="X-b3" class="bb i">¡Anotado! ✅ Ya lo tengo en tu informe del mes.</div></div></div></div>',
 lambda D, s, d: f"""tl.from("#X-cb",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ph",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.1);
tl.from("#X-b1",{{opacity:0,y:30,scale:.8,duration:.35,ease:"back.out(2)"}},{s + d * .35:.2f});
tl.from("#X-b2",{{opacity:0,y:30,scale:.8,duration:.35,ease:"back.out(2)"}},{s + d * .72:.2f});
tl.from("#X-b3",{{opacity:0,y:30,scale:.8,duration:.35,ease:"back.out(2)"}},{s + d * .9:.2f});"""))

S.append(('c06', 'dk', .3, """
#X-t{top:220px;font-size:68px}
#X-o{top:400px}
#X-r{top:1020px}
""", CFB + '<h1 id="X-t" class="q">Ordena y te <em>recuerda</em></h1><div id="X-o" class="cfob">'
 + ''.join(f'<div><b>Obligación {k + 1}</b><s><u id="X-u{k}" style="width:{w}%"></u></s></div>' for k, w in enumerate([92, 78, 86]))
 + '</div><div id="X-r" class="cfrm"><span id="X-r0">📋 Planilla <em>Falta</em></span><span id="X-r1">🔎 Antecedentes <em>Falta</em></span><span id="X-r2">📄 Certificados <em>Falta</em></span></div>',
 lambda D, s, d: f"""tl.from("#X-cb",{{opacity:0,duration:.3}},.05);
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-o",{{opacity:0,y:80,duration:.4,ease:"power3.out"}},.15);
""" + ''.join(f'tl.from("#X-u{k}",{{width:"0%",duration:.7,ease:"power2.out"}},{s + d * (.1 + k * .12):.2f});\n' for k in range(3))
 + ''.join(f'tl.from("#X-r{k}",{{opacity:0,y:40,scale:.6,duration:.35,ease:"back.out(2.2)"}},{s + d * f:.2f});\n' for k, f in enumerate([.55, .68, .8]))))

S.append(('c07', 'dk', .3, """
#X-t{top:220px;font-size:68px}
#X-sh{top:420px}
#X-ap{top:680px}
#X-pl{top:1200px}
""", CFB + '<h1 id="X-t" class="q">Nunca <em>inventa</em><br>actividades</h1><p id="X-sh" class="cfsh">🛡️</p>'
 + '<div id="X-ap" class="cfap"><div class="bb i">Este es tu informe del mes. ¿Lo apruebas?</div><div class="bt"><span id="X-ok" class="ok">✅ Aprobar</span><span>✏️ Corregir</span></div></div>'
 + '<p id="X-pl" class="pill y"><span>Tú tienes la última palabra</span></p>',
 lambda D, s, d: f"""tl.from("#X-cb",{{opacity:0,duration:.3}},.05);
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-sh",{{opacity:0,scale:.3,duration:.45,ease:"back.out(2.5)"}},.2);
tl.from("#X-ap",{{opacity:0,y:100,duration:.45,ease:"power3.out"}},{s + d * .4:.2f});
tl.to("#X-ok",{{scale:1.08,duration:.18,yoyo:true,repeat:3}},{s + d * .7:.2f});
tl.from("#X-pl",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .78:.2f});"""))

fl = [('X-f0', 'Informe', 80, 470), ('X-f1', 'Planilla', 790, 520), ('X-f2', 'Antecedentes', 60, 900), ('X-f3', 'Certificados', 740, 930)]
S.append(('c08', 'dk', .3, """
#X-t{top:220px;font-size:66px}
#X-pl{top:1150px}
""", CFB + '<h1 id="X-t" class="q">Todo listo,<br><em>en un solo archivo</em></h1><div id="X-z" class="cfzip"><i>📦</i><b>documentos.zip</b></div>'
 + ''.join(f'<p id="{i}" class="cffl" style="left:{x}px;top:{y}px" data-layout-allow-overlap>📄 {t}</p>' for i, t, x, y in fl)
 + '<p id="X-pl" class="pill w"><span>⬆️ Listo para cargar en SECOP</span></p>',
 lambda D, s, d: f"""tl.from("#X-cb",{{opacity:0,duration:.3}},.05);
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-z",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},.15);
""" + ''.join(f'tl.from("#{i}",{{opacity:0,scale:.5,duration:.3,ease:"back.out(2)"}},{.25 + k * .15:.2f});tl.to("#{i}",{{x:{430 - x},y:{700 - y},opacity:0,scale:.4,duration:.45,ease:"power2.in"}},{s + d * (.25 + k * .1):.2f});\n' for k, (i, t, x, y) in enumerate(fl))
 + f"""tl.to("#X-z",{{scale:1.06,duration:.15,yoyo:true,repeat:1}},{s + d * .62:.2f});
tl.from("#X-pl",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .7:.2f});"""))

S.append(('c09', 'dk', .3, """
#X-t{top:220px;font-size:76px}
#X-p1{top:420px}
#X-p2{top:740px}
#X-tx{top:1110px}
""", '<div id="X-ul" class="unl"><span>🔓 Cuánto cuesta</span></div><h1 id="X-t" class="q">¿Y cuánto <em>cuesta</em>?</h1>'
 + '<div id="X-p1" class="cfpr"><b>$15.000</b><small>Una sola vez · configuras tu contrato</small></div>'
 + '<div id="X-p2" class="cfpr"><b>$50.000</b><small>Por cada informe</small></div>'
 + '<p id="X-tx" class="cftx">Tú decides cuánto vale<br><em>esa tarde</em> 🌇</p>',
 lambda D, s, d: f"""tl.from("#X-ul",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},.05);
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.1);
tl.from("#X-p1",{{opacity:0,x:-200,duration:.45,ease:"power3.out"}},{s + d * .18:.2f});
tl.from("#X-p2",{{opacity:0,x:200,duration:.45,ease:"power3.out"}},{s + d * .52:.2f});
tl.from("#X-tx",{{opacity:0,y:40,duration:.4,ease:"power3.out"}},{s + d * .78:.2f});"""))

S.append(('c10', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endcf" src="assets/brand/cuentafacil-logo.webp" alt="CuentaFácil">'
 + '<img id="X-pa" class="endpa" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Tus documentos de cada mes, <em>listos por WhatsApp</em></p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-cuentafacil-wa.svg" alt=""><b>Escríbele a Pascal</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1200px"><span style="font-size:28px">📤 Etiqueta a quien siempre entrega a última hora</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-lg",{{opacity:0,scale:.5,duration:.45,ease:"back.out(2)"}},.1);
tl.from("#X-pa",{{opacity:0,x:-40,duration:.4,ease:"power3.out"}},.3);
tl.from("#X-tg",{{opacity:0,x:-80,duration:.45,ease:"power3.out"}},{s + d * .08:.2f});
tl.from("#X-ps",{{opacity:0,x:300,duration:.55,ease:"back.out(1.4)"}},{s + d * .12:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .3:.2f});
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
