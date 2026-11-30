# Builds "Las empresas que se adaptan y las que se quedan en el pasado": hook (Kodak invented the digital camera and the
# digital camera ended Kodak), three cautionary stories, one that adapted, the lesson, and PascalIA only at the end.
# Facts (checked 2026-11-30): Steven Sasson's prototype at Kodak (1975), Kodak Chapter 11 (Jan 2012); Netflix offered
# itself to Blockbuster for USD 50 M (2000), "laughed" per co-founder Marc Randolph, Blockbuster bankruptcy (2010);
# Nokia ~49% of all phones sold (2007), Microsoft bought its phone unit (announced Sept 2013); Netflix DVD by mail (1998),
# streaming (2007). No brand logos are reproduced, only names. Same visual system as videos/firma-garabato.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
dchip = lambda n, l: fg.dchip(n, l).replace(f'<b>DATO {n}</b>', f'<b>HISTORIA {n}</b>')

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
CAM = (f'<svg viewBox="0 0 200 150" style="width:100%;height:100%" fill="none" stroke="{Y}" stroke-width="8" stroke-linejoin="round">'
       '<rect x="10" y="35" width="180" height="105" rx="16"/><path d="M60 35 L75 12 H125 L140 35"/><circle cx="100" cy="88" r="32"/><circle cx="100" cy="88" r="14"/></svg>')
FILM = (f'<svg viewBox="0 0 120 150" style="width:100%;height:100%" fill="none" stroke="#CFCFCF" stroke-width="7" stroke-linejoin="round">'
        '<rect x="20" y="25" width="70" height="100" rx="10"/><rect x="40" y="8" width="30" height="17" rx="4"/><path d="M90 50 H115 V100 H90"/>'
        '<path d="M97 58 h10 M97 72 h10 M97 86 h10"/></svg>')
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.q2{{position:absolute;left:60px;right:60px;text-align:center;font:800 80px/1.05 "Montserrat",sans-serif;color:{RD};letter-spacing:-.02em}}
.ico{{position:absolute;width:300px;height:240px}}
.split{{position:absolute;left:60px;right:60px;top:460px;display:grid;grid-template-columns:1fr 1fr;gap:30px}}
.split div{{height:520px;border-radius:40px;text-align:center;padding:50px 20px}}
.split .ok{{background:rgba(37,165,95,.14);box-shadow:inset 0 0 0 4px {GR}}}
.split .ko{{background:#16161B;box-shadow:inset 0 0 0 4px #3A3A44}}
.split i{{display:block;font:800 200px/1 "Montserrat",sans-serif;font-style:normal}}
.split .ok i{{color:{GR}}}.split .ko i{{color:#6A6A72}}
.split b{{display:block;margin-top:40px;font:800 50px/1.1 "Montserrat",sans-serif;color:#fff}}
.tl{{position:absolute;left:80px;right:80px;display:flex;align-items:center;gap:26px;padding:26px 30px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.tl .yr{{flex:none;width:170px;font:800 64px/1 "Montserrat",sans-serif;color:{Y}}}
.tl p{{font:700 36px/1.2 "Inter",sans-serif;color:#fff}}
.tl.bad{{box-shadow:inset 0 0 0 4px {RD}}}.tl.bad .yr{{color:{RD}}}
.tl.good{{box-shadow:inset 0 0 0 4px {GR}}}.tl.good .yr{{color:{GR}}}
.stmp{{position:absolute;padding:16px 28px;border:9px solid {RD};border-radius:20px;color:{RD};background:rgba(10,10,13,.88);font:800 64px/1 "Montserrat",sans-serif;transform:rotate(-10deg)}}
.stmp.g{{border-color:{GR};color:{GR}}}
.vs2{{position:absolute;left:70px;right:70px;top:430px;display:flex;align-items:center;justify-content:space-between}}
.cardx{{width:400px;height:330px;border-radius:34px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center}}
.cardx b{{font:800 52px/1 "Montserrat",sans-serif}}
.cardx small{{font:700 30px/1.2 "Inter",sans-serif}}
.vsx{{font:800 70px/1 "Montserrat",sans-serif;color:#8A8A94}}
.offer{{position:absolute;left:0;right:0;top:820px;text-align:center}}
.offer span{{display:inline-flex;align-items:center;gap:16px;padding:22px 40px;border-radius:26px;background:#fff;color:#111;font:800 56px/1 "Montserrat",sans-serif;box-shadow:0 20px 40px -14px rgba(0,0,0,.7)}}
.laugh{{position:absolute;right:50px;top:370px;padding:18px 28px;border-radius:30px 30px 30px 6px;background:{Y};color:#111;font:800 44px/1 "Montserrat",sans-serif;box-shadow:0 16px 30px -10px rgba(0,0,0,.6)}}
.ph1{{position:absolute;width:230px;height:420px;border-radius:40px;background:#26262C;box-shadow:inset 0 0 0 8px #3A3A44}}
.ph1 .sc{{position:absolute;left:30px;right:30px;top:40px;height:120px;border-radius:12px;background:#9FB59A}}
.ph1 .kp{{position:absolute;left:30px;right:30px;top:190px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}}
.ph1 .kp i{{height:38px;border-radius:10px;background:#4A4A52}}
.ph2{{position:absolute;width:230px;height:420px;border-radius:44px;background:#0E0E12;box-shadow:inset 0 0 0 8px #3A3A44,0 0 50px rgba(255,193,7,.35)}}
.ph2 .sc{{position:absolute;inset:16px;border-radius:32px;background:linear-gradient(160deg,#FFC107,#FF8A00)}}
.bar{{position:absolute;left:100px;right:100px;height:70px;border-radius:35px;background:#1F1F25;overflow:hidden}}
.bar i{{position:absolute;left:0;top:0;bottom:0;width:49%;background:{Y};border-radius:35px}}
.barl{{position:absolute;left:0;right:0;text-align:center;font:800 38px/1 "Montserrat",sans-serif;color:#fff}}
.env{{position:absolute;width:300px;height:200px;border-radius:20px;background:#F4F1EA;box-shadow:0 20px 40px -16px rgba(0,0,0,.7)}}
.env:before{{content:"";position:absolute;left:0;right:0;top:0;height:0;border-left:150px solid transparent;border-right:150px solid transparent;border-top:110px solid #E3DED2}}
.env b{{position:absolute;left:0;right:0;bottom:24px;text-align:center;font:800 34px/1 "Montserrat",sans-serif;color:{RD}}}
.scr{{position:absolute;width:380px;height:250px;border-radius:24px;background:#111;box-shadow:inset 0 0 0 8px #3A3A44,0 0 60px rgba(229,72,77,.35);display:grid;place-items:center;font:800 120px/1 "Montserrat",sans-serif;color:{RD}}}
.arr{{position:absolute;font:800 100px/1 "Montserrat",sans-serif;color:{Y}}}
.say{{position:absolute;left:110px;right:110px;top:560px;padding:50px 40px;border-radius:40px 40px 40px 8px;background:#fff;text-align:center;font:800 64px/1.15 "Montserrat",sans-serif;color:#1F1F1F;box-shadow:0 30px 60px -20px rgba(0,0,0,.7)}}
.say s{{position:absolute;left:20px;right:20px;top:50%;height:12px;margin-top:-6px;border-radius:6px;background:{RD};transform:rotate(-10deg);transform-origin:50% 50%}}
.steps{{position:absolute;left:80px;right:80px;top:560px;display:grid;gap:26px}}
.steps div{{display:flex;align-items:center;gap:26px;padding:30px 34px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.steps i{{flex:none;width:100px;height:100px;border-radius:50%;background:{Y};display:grid;place-items:center;font-size:54px;font-style:normal}}
.steps b{{font:800 44px/1.1 "Montserrat",sans-serif;color:#fff}}
.endlg{{position:absolute;left:150px;top:190px;width:560px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:560px;font:800 62px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:760px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

S = []
S.append(('d01', 'dk', .4, """
#X-t{top:230px;font-size:80px}
#X-r{top:1080px}
#X-c{left:390px;top:560px}
""", '<h1 id="X-t" class="q">Kodak inventó la<br><em>cámara digital</em>…</h1>'
 + f'<div id="X-c" class="ico">{CAM}</div>'
 + '<h2 id="X-r" class="q2">…y la cámara digital<br>acabó con Kodak</h2>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-c",{{opacity:0,scale:.4,duration:.45,ease:"back.out(2)"}},.2);
tl.from("#X-r",{{opacity:0,scale:1.3,duration:.4,ease:"power3.out"}},{s + d * .5:.2f});
tl.to("#X-c",{{x:10,duration:.06,yoyo:true,repeat:7}},{s + d * .55:.2f});"""))

S.append(('d02', 'dk', .3, """
#X-t{top:230px;font-size:72px}
#X-p{top:1060px}
""", '<h1 id="X-t" class="q">¿De cuáles<br>eres <em>tú</em>?</h1>'
 + '<div class="split"><div id="X-a" class="ok"><i>↗</i><b>Se adaptan</b></div><div id="X-b" class="ko"><i>↘</i><b>Se quedan en el pasado</b></div></div>'
 + '<p id="X-p" class="pill y"><span>La última historia podría ser la tuya 👀</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-a",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .15:.2f});
tl.from("#X-b",{{opacity:0,x:200,duration:.4,ease:"power3.out"}},{s + d * .3:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .55:.2f});"""))

S.append(('d03', 'dk', .3, """
#X-t{top:220px;font-size:80px}
#X-c{left:180px;top:380px;width:250px;height:200px}
#X-f{left:640px;top:380px;width:200px;height:220px}
#X-t1{top:660px}#X-t2{top:840px}#X-t3{top:1020px}
#X-st{left:560px;top:1000px}
""", dchip(1, 'Kodak') + '<h1 id="X-t" class="q">Kodak</h1>'
 + f'<div id="X-c" class="ico">{CAM}</div><div id="X-f" class="ico">{FILM}</div>'
 + '<div id="X-t1" class="tl"><span class="yr">1975</span><p>Steven Sasson crea la primera cámara digital</p></div>'
 + '<div id="X-t2" class="tl"><span class="yr">📦</span><p>No la lanzan: su negocio eran los rollos</p></div>'
 + '<div id="X-t3" class="tl bad"><span class="yr">2012</span><p>Kodak se declara en bancarrota</p></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-c",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2)"}},{s + d * .1:.2f});
tl.from("#X-f",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2)"}},{s + d * .45:.2f});
tl.from("#X-t1",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .15:.2f});
tl.from("#X-t2",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .45:.2f});
tl.from("#X-t3",{{opacity:0,scale:1.2,duration:.35,ease:"power3.out"}},{s + d * .78:.2f});
tl.to("#X-t3",{{x:10,duration:.06,yoyo:true,repeat:5}},{s + d * .82:.2f});"""))

S.append(('d04', 'dk', .3, """
#X-t{top:220px;font-size:68px}
#X-st{left:150px;top:1060px}
""", dchip(2, 'Blockbuster') + '<h1 id="X-t" class="q">Netflix quiso<br><em>venderse</em> a Blockbuster</h1>'
 + '<div class="vs2"><div id="X-n" class="cardx" style="background:#2A0E10;box-shadow:inset 0 0 0 4px #E5484D"><b style="color:#E5484D">Netflix</b><small style="color:#F2B8BA">DVD por correo</small></div>'
 + '<span class="vsx">→</span><div id="X-b" class="cardx" style="background:#0E1A3A;box-shadow:inset 0 0 0 4px #FFC107"><b style="color:#FFC107">Blockbuster</b><small style="color:#BFD0FF">tiendas de video</small></div></div>'
 + '<p id="X-o" class="offer"><span>💵 USD 50 millones · año 2000</span></p>'
 + '<div id="X-l" class="laugh" data-layout-allow-overlap>😂 Se rieron</div>'
 + '<div id="X-st" class="stmp">2010 · QUIEBRA</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-n",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-b",{{opacity:0,x:200,duration:.4,ease:"power3.out"}},{s + d * .15:.2f});
tl.from("#X-o",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .35:.2f});
tl.from("#X-l",{{opacity:0,scale:.3,duration:.35,ease:"back.out(2.5)"}},{s + d * .62:.2f});
tl.from("#X-st",{{opacity:0,scale:2.4,duration:.3,ease:"power4.in"}},{s + d * .82:.2f});"""))

S.append(('d05', 'dk', .3, """
#X-t{top:220px;font-size:80px}
#X-p1{left:200px;top:440px}#X-p2{left:650px;top:440px}
#X-br{top:960px}
#X-st{left:190px;top:1080px}
""", dchip(3, 'Nokia') + '<h1 id="X-t" class="q">Nokia</h1>'
 + '<div id="X-p1" class="ph1"><div class="sc"></div><div class="kp">' + '<i></i>' * 12 + '</div></div>'
 + '<span id="X-ar" class="arr" style="left:490px;top:600px">→</span><div id="X-p2" class="ph2"><div class="sc"></div></div>'
 + '<p id="X-bl" class="barl" style="top:900px">2007 · casi 1 de cada 2 celulares era Nokia</p><div id="X-br" class="bar"><i id="X-bi"></i></div>'
 + '<div id="X-st" class="stmp" style="font-size:50px">2013 · VENDE SUS CELULARES</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-p1",{{opacity:0,y:120,duration:.4,ease:"back.out(1.8)"}},{s:.2f});
tl.from(["#X-br","#X-bl"],{{opacity:0,duration:.3}},{s + d * .05:.2f});tl.from("#X-bi",{{width:0,duration:.8,ease:"power2.out"}},{s + d * .08:.2f});
tl.from(["#X-ar","#X-p2"],{{opacity:0,x:100,duration:.45,ease:"back.out(1.8)"}},{s + d * .42:.2f});
tl.to("#X-p1",{{opacity:.35,duration:.4}},{s + d * .55:.2f});
tl.from("#X-st",{{opacity:0,scale:2.2,duration:.3,ease:"power4.in"}},{s + d * .8:.2f});"""))

S.append(('d06', 'dk', .3, """
#X-t{top:220px;font-size:76px}
#X-e{left:100px;top:520px}#X-s{left:600px;top:500px}
#X-g1{top:850px}#X-g2{top:1020px}
""", dchip(4, 'Netflix') + '<h1 id="X-t" class="q">La que se <em>adaptó</em></h1>'
 + '<div id="X-e" class="env"><b>DVD 📀</b></div><span id="X-ar" class="arr" style="left:440px;top:560px">→</span><div id="X-s" class="scr">▶</div>'
 + '<div id="X-g1" class="tl"><span class="yr">1998</span><p>Alquila DVD por correo</p></div>'
 + '<div id="X-g2" class="tl good"><span class="yr">2007</span><p>Se atreve a cambiar su propio negocio: streaming</p></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(["#X-e","#X-g1"],{{opacity:0,x:-160,duration:.4,ease:"power3.out"}},{s + d * .05:.2f});
tl.from("#X-ar",{{opacity:0,x:-40,duration:.3}},{s + d * .35:.2f});
tl.from(["#X-s","#X-g2"],{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},{s + d * .4:.2f});
tl.to("#X-s",{{scale:1.06,duration:.25,yoyo:true,repeat:3}},{s + d * .7:.2f});"""))

S.append(('d07', 'dk', .3, """
#X-t{top:240px;font-size:70px}
""", '<h1 id="X-t" class="q">La tecnología<br><em>no quiebra</em> empresas</h1>'
 + '<div id="X-sy" class="say">«Así siempre lo hemos hecho»<s id="X-x"></s></div>'
 + '<p id="X-p" class="pill y" style="top:1020px"><span>Las quiebra esta frase</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-sy",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},{s + d * .45:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .55:.2f});
tl.from("#X-x",{{scaleX:0,duration:.35,ease:"power2.out"}},{s + d * .85:.2f});"""))

S.append(('d08', 'dk', .3, """
#X-t{top:240px;font-size:76px}
""", '<h1 id="X-t" class="q">La última historia…<br>es <em>la tuya</em></h1>'
 + '<div class="steps"><div id="X-s1"><i>💬</i><b>Responder por WhatsApp</b></div><div id="X-s2"><i>🌐</i><b>Tener tu página</b></div><div id="X-s3"><i>📄</i><b>Dejar el papel</b></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-s1",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .55:.2f});
tl.from("#X-s2",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .7:.2f});
tl.from("#X-s3",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .82:.2f});"""))

S.append(('d09', 'qx', 2.6, """
#X-fl{opacity:0}
#X-ak{top:1180px}
#X-ak span{font-size:30px}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Da el primer paso, <em>a tu medida</em></p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1180px"><span>📤 Mándaselo a quien dice «así siempre lo hemos hecho»</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-lg",{{opacity:0,y:-40,duration:.45,ease:"back.out(2)"}},.1);
tl.from("#X-tg",{{opacity:0,x:-80,duration:.45,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-ps",{{opacity:0,x:300,duration:.55,ease:"back.out(1.4)"}},{s + d * .15:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .4:.2f});
tl.from("#X-ak",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .68:.2f});"""))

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
