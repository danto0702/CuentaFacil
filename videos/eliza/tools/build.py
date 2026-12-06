# Builds "ELIZA, el primer chatbot": hook (1966, a secretary asked her boss to leave so she could talk to a computer),
# how ELIZA worked, the ELIZA effect, and PascalIA WhatsApp assistants (with human handoff) only at the end.
# Facts (checked 2026-12-06): Joseph Weizenbaum, MIT, ELIZA (CACM, Jan 1966), named "like the Eliza of Pygmalion fame";
# DOCTOR script imitated a Rogerian therapist by keyword matching; the secretary anecdote is Weizenbaum's own account
# (her identity is unknown), hence "según contó su creador"; Weizenbaum spent his later life warning about over-trust in AI.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'; GN = '#39FF7A'; RD = '#E5484D'
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.crt{{position:absolute;left:110px;right:110px;border-radius:40px;background:#0A120C;box-shadow:inset 0 0 0 16px #2A2A30,inset 0 0 80px rgba(57,255,122,.18),0 30px 60px -20px rgba(0,0,0,.8);padding:60px 56px;overflow:hidden}}
.crt:after{{content:"";position:absolute;inset:16px;border-radius:26px;background:repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 2px,transparent 2px 5px);pointer-events:none}}
.crt p{{margin:0 0 22px;font:700 40px/1.3 "DejaVu Sans Mono",monospace;color:{GN};text-shadow:0 0 12px rgba(57,255,122,.6);white-space:pre-wrap}}
.crt p.u{{color:#CFEFD8}}
.crt .kw{{background:rgba(255,193,7,.35);color:#FFE58A;border-radius:6px;padding:0 6px}}
.cur{{display:inline-block;width:22px;height:40px;background:{GN};vertical-align:-6px}}
.logo{{position:absolute;left:0;right:0;text-align:center;font:700 170px/1 "DejaVu Sans Mono",monospace;color:{GN};text-shadow:0 0 30px rgba(57,255,122,.7);letter-spacing:.1em}}
.who{{position:absolute;text-align:center;font-size:170px;line-height:1}}
.who small{{display:block;margin-top:14px;font:800 32px/1.1 "Montserrat",sans-serif;color:#fff}}
.bub{{position:absolute;padding:24px 30px;border-radius:30px 30px 30px 6px;background:#fff;color:#1F1F1F;font:800 40px/1.15 "Montserrat",sans-serif;box-shadow:0 16px 30px -10px rgba(0,0,0,.6)}}
.door{{position:absolute;left:720px;top:470px;width:250px;height:470px;border-radius:14px 14px 0 0;background:linear-gradient(90deg,#6B4A2E,#8A6240);box-shadow:inset 0 0 0 8px #4A3220}}
.door:after{{content:"";position:absolute;left:30px;top:230px;width:22px;height:22px;border-radius:50%;background:{Y}}}
.card{{position:absolute;left:90px;right:90px;padding:34px 40px;border-radius:34px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;display:flex;align-items:center;gap:30px}}
.card i{{flex:none;font-size:110px;font-style:normal;line-height:1}}
.card b{{display:block;font:800 46px/1.1 "Montserrat",sans-serif;color:#fff}}
.card small{{display:block;margin-top:10px;font:700 30px/1.25 "Inter",sans-serif;color:#BFBFC6}}
.card.y{{box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.25)}}
.src{{position:absolute;left:0;right:0;text-align:center;font:700 30px/1 "Inter",sans-serif;color:#9A9AA2}}
.eff{{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:50px;font-size:170px;line-height:1}}
.eff em{{font:800 90px/1 "Montserrat",sans-serif;color:{Y};font-style:normal}}
.def{{position:absolute;left:110px;right:110px;padding:40px;border-radius:36px;background:#fff;text-align:center;font:800 54px/1.2 "Montserrat",sans-serif;color:#1F1F1F}}
.def em{{font-style:normal;background:linear-gradient(transparent 58%,{Y} 58%,{Y} 92%,transparent 92%)}}
.warn{{position:absolute;left:0;right:0;text-align:center;font-size:220px;line-height:1;filter:drop-shadow(0 0 30px rgba(229,72,77,.5))}}
.wa{{position:absolute;left:120px;right:120px;border-radius:40px;background:#0B141A;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.6);border:10px solid #1F1F1F}}
.wa .top{{display:flex;align-items:center;gap:16px;padding:22px 24px;background:#1F2C34;color:#E9EDEF;font:700 32px/1 "Inter",sans-serif}}
.wa .top i{{width:60px;height:60px;border-radius:50%;background:{Y};display:grid;place-items:center;font-style:normal;font-size:34px}}
.wa .top small{{display:block;font:500 22px/1.2 "Inter",sans-serif;color:#8696A0;margin-top:4px}}
.wa .body{{padding:24px;display:flex;flex-direction:column;gap:16px}}
.m{{max-width:86%;padding:18px 22px;border-radius:20px;font:500 32px/1.3 "Inter",sans-serif;color:#E9EDEF;background:#1F2C34;align-self:flex-start}}
.m.me{{background:#005C4B;align-self:flex-end}}
.m.sys{{align-self:center;background:#182229;color:#FFD279;font-size:26px;border-radius:12px}}
.chips{{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:16px}}
.chips span{{padding:16px 24px;border-radius:999px;background:{Y};color:#111;font:800 32px/1 "Montserrat",sans-serif}}
.endlg{{position:absolute;left:150px;top:190px;width:560px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:560px;font:800 58px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:780px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

S = []
S.append(('z01', 'dk', .3, """
#X-t{top:200px;font-size:96px}
#X-s{left:110px;top:640px}
#X-b{left:80px;top:470px}
#X-j{left:770px;top:640px}
""", '<h1 id="X-t" class="q"><em>1966</em></h1>'
 + '<div class="door" id="X-d"></div>'
 + '<div id="X-s" class="who">👩‍💼<small>La secretaria</small></div><div id="X-b" class="bub" data-layout-allow-overlap>¿Me deja a solas con el computador?</div>'
 + '<div id="X-j" class="who" data-layout-allow-overlap>🚶‍♂️<small>Su jefe</small></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.4,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-s",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .15:.2f});
tl.from("#X-b",{{opacity:0,scale:.3,transformOrigin:"10% 100%",duration:.35,ease:"back.out(2.5)"}},{s + d * .35:.2f});
tl.from("#X-d",{{opacity:0,duration:.3}},{s + d * .5:.2f});
tl.from("#X-j",{{opacity:0,x:-160,duration:.35}},{s + d * .55:.2f});
tl.to("#X-j",{{x:220,opacity:0,duration:.6,ease:"power2.in"}},{s + d * .8:.2f});"""))

S.append(('z02', 'dk', .3, """
#X-l{top:520px}
#X-t{top:240px;font-size:66px}
#X-p{top:900px}
""", '<h1 id="X-t" class="q">El primer <em>chatbot</em><br>de la historia</h1><p id="X-l" class="logo">ELIZA<span class="cur" id="X-cu"></span></p>'
 + '<p id="X-p" class="pill y"><span>Y lo que pasó… todavía nos pasa 👀</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-l",{{clipPath:"inset(0 100% 0 0)",duration:.9,ease:"steps(5)"}},{s + d * .2:.2f});
tl.to("#X-cu",{{opacity:0,duration:.01,yoyo:true,repeat:{max(1, int(D / .45))},repeatDelay:.44}},0);
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .6:.2f});"""))

S.append(('z03', 'dk', .3, """
#X-t{top:220px;font-size:70px}
#X-k1{top:480px}#X-k2{top:760px}
""", '<h1 id="X-t" class="q">¿Por qué se<br>llamaba <em>ELIZA</em>?</h1>'
 + '<div id="X-k1" class="card"><i>👨‍💻</i><div><b>Joseph Weizenbaum</b><small>MIT · 1966</small></div></div>'
 + '<div id="X-k2" class="card y"><i>🎭</i><div><b>Eliza Doolittle</b><small>Protagonista de «Pigmalión»: le enseñan a hablar como otra persona</small></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-k1",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .05:.2f});
tl.from("#X-k2",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .35:.2f});"""))

S.append(('z04', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-cr{top:430px}
""", '<h1 id="X-t" class="q">No entendía <em>nada</em></h1>'
 + '<div id="X-cr" class="crt"><p class="u" id="X-q">&gt; ESTOY <span class="kw" id="X-k">TRISTE</span></p><p id="X-a">¿POR QUÉ ESTÁS TRISTE?</p><p class="u" id="X-q2">&gt; MI JEFE ME REGAÑÓ</p><p id="X-a2">CUÉNTAME MÁS DE TU JEFE.</p></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-cr",{{opacity:0,scale:.9,duration:.45,ease:"power3.out"}},.1);
tl.from("#X-q",{{clipPath:"inset(0 100% 0 0)",duration:.6,ease:"steps(14)"}},{s + d * .3:.2f});
tl.from("#X-k",{{backgroundColor:"rgba(255,193,7,0)",duration:.3}},{s + d * .42:.2f});
tl.from("#X-a",{{clipPath:"inset(0 100% 0 0)",duration:.6,ease:"steps(20)"}},{s + d * .55:.2f});
tl.from("#X-q2",{{clipPath:"inset(0 100% 0 0)",duration:.5,ease:"steps(16)"}},{s + d * .75:.2f});
tl.from("#X-a2",{{clipPath:"inset(0 100% 0 0)",duration:.5,ease:"steps(20)"}},{s + d * .86:.2f});"""))

S.append(('z05', 'dk', .3, """
#X-t{top:220px;font-size:70px}
#X-s{left:140px;top:560px}
#X-b{left:390px;top:540px;width:560px}
#X-sr{top:1100px}
""", '<h1 id="X-t" class="q">Y aun así, le contaban<br>sus <em>secretos</em> 🤫</h1>'
 + '<div id="X-s" class="who">👩‍💼<small>Sabía que era<br>una máquina</small></div><div id="X-b" class="bub" data-layout-allow-overlap>«Por favor, déjeme a solas con ELIZA»</div>'
 + '<p id="X-sr" class="src">Según contó Joseph Weizenbaum</p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-s",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .3:.2f});
tl.from("#X-b",{{opacity:0,scale:.3,transformOrigin:"0% 100%",duration:.4,ease:"back.out(2.2)"}},{s + d * .6:.2f});
tl.from("#X-sr",{{opacity:0,duration:.4}},{s + d * .4:.2f});"""))

S.append(('z06', 'dk', .3, """
#X-t{top:220px;font-size:76px}
#X-e{top:470px}
#X-df{top:780px}
""", '<h1 id="X-t" class="q">El <em>efecto ELIZA</em></h1>'
 + '<div id="X-e" class="eff"><span>🧑</span><em>❤️</em><span>💻</span></div>'
 + '<div id="X-df" class="def">Creer que una máquina <em>nos entiende</em>… solo porque nos responde</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.3,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-e span",{{opacity:0,scale:.4,duration:.4,ease:"back.out(2)",stagger:.15}},{s + d * .15:.2f});
tl.from("#X-e em",{{opacity:0,scale:0,duration:.35,ease:"back.out(3)"}},{s + d * .35:.2f});
tl.to("#X-e em",{{scale:1.2,duration:.25,yoyo:true,repeat:3}},{s + d * .45:.2f});
tl.from("#X-df",{{opacity:0,y:40,duration:.45,ease:"power3.out"}},{s + d * .4:.2f});"""))

S.append(('z07', 'dk', .3, """
#X-t{top:220px;font-size:66px}
#X-w{top:500px}
#X-c{top:820px}
""", '<h1 id="X-t" class="q">Su creador<br>se <em>preocupó</em></h1><p id="X-w" class="warn">⚠️</p>'
 + '<div id="X-c" class="card"><i>👨‍💻</i><div><b>Dedicó su vida a advertir</b><small>los riesgos de confiar demasiado en las máquinas</small></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-w",{{opacity:0,scale:.3,duration:.45,ease:"back.out(2.5)"}},{s + d * .2:.2f});
tl.to("#X-w",{{rotation:8,duration:.12,yoyo:true,repeat:5}},{s + d * .4:.2f});
tl.from("#X-c",{{opacity:0,y:60,duration:.45,ease:"power3.out"}},{s + d * .45:.2f});"""))

S.append(('z08', 'dk', .3, """
#X-t{top:210px;font-size:72px}
#X-wa{top:440px}
#X-ch{top:1110px}
""", '<h1 id="X-t" class="q"><em>60 años</em> después</h1>'
 + '<div id="X-wa" class="wa"><div class="top"><i>🌼</i><div>Asistente del restaurante<small>en línea</small></div></div><div class="body">'
 + '<div id="X-m1" class="m me">¿Tienen mesa para 4 a las 8?</div><div id="X-m2" class="m">¡Sí! Te reservo para las 8:00 p. m. ¿A nombre de quién?</div><div id="X-m3" class="m me">De Andrea 🙌</div><div id="X-m4" class="m">Listo, Andrea ✓ Te esperamos.</div></div></div>'
 + '<p id="X-ch" class="chips"><span>Responde</span><span>Toma pedidos</span><span>Agenda</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-wa",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.1);
tl.from(["#X-m1","#X-m2","#X-m3","#X-m4"],{{opacity:0,y:30,duration:.3,stagger:{d * .14:.2f}}},{s + d * .15:.2f});
tl.from("#X-ch span",{{opacity:0,scale:.5,duration:.3,ease:"back.out(2.2)",stagger:.15}},{s + d * .55:.2f});"""))

S.append(('z09', 'dk', .3, """
#X-t{top:210px;font-size:66px}
#X-wa{top:470px}
""", '<h1 id="X-t" class="q">Sabe cuándo pasarte<br>con una <em>persona</em></h1>'
 + '<div id="X-wa" class="wa"><div class="top"><i>🌼</i><div>Asistente del negocio<small>en línea</small></div></div><div class="body">'
 + '<div id="X-m1" class="m me">Tengo un problema con mi pedido 😟</div><div id="X-m2" class="m">Lo siento. Te paso ya con alguien del equipo para resolverlo.</div><div id="X-m3" class="m sys">👩 Laura, del equipo, se unió a la conversación</div><div id="X-m4" class="m">Hola, soy Laura. Cuéntame qué pasó 🙂</div></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-wa",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.1);
tl.from(["#X-m1","#X-m2"],{{opacity:0,y:30,duration:.3,stagger:{d * .14:.2f}}},{s + d * .2:.2f});
tl.from("#X-m3",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2.2)"}},{s + d * .6:.2f});
tl.from("#X-m4",{{opacity:0,y:30,duration:.3}},{s + d * .75:.2f});"""))

S.append(('z10', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Asistentes por <em>WhatsApp</em> para tu negocio</p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1190px"><span style="font-size:30px">📤 Mándaselo a quien le cuenta todo a su chatbot</span></p><div id="X-fl" class="flashw"></div>',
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
