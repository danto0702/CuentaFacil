# Builds "El primer bug": hook (1947, a top computer stopped because of an insect), the Harvard Mark II moth taped in the
# logbook (Smithsonian), Grace Hopper popularized it but did not find it, and the reveal kept for the end: the note says
# "First actual case of bug being found" — "bug" was already engineering slang (Edison, 1870s), so the moth was a joke.
# Facts (checked 2026-12-06): Smithsonian NMAH object record; Computer History Museum (Sept 9, 1947); National Geographic;
# JSTOR Daily "The bug in the computer bug story"; IEEE Spectrum (Edison); Wikipedia "Bug (engineering)". Same visual system.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
LOCK = '<div id="X-lk" class="lock"><span>🔒 Al final: la frase que lo cambia todo</span></div>'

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
MOTH = lambda w: (f'<svg viewBox="0 0 200 140" style="width:{w}px;height:{w * 7 // 10}px"><g fill="#8B7355" stroke="#4A3A28" stroke-width="3">'
                  '<path d="M100 70 C60 10 10 20 20 60 C25 85 70 85 100 72 Z"/><path d="M100 70 C140 10 190 20 180 60 C175 85 130 85 100 72 Z"/>'
                  '<path d="M100 74 C70 90 40 120 60 126 C78 130 92 104 100 80 Z"/><path d="M100 74 C130 90 160 120 140 126 C122 130 108 104 100 80 Z"/></g>'
                  '<ellipse cx="100" cy="76" rx="9" ry="30" fill="#3A2A1C"/><path d="M96 48 C88 30 80 24 74 22 M104 48 C112 30 120 24 126 22" stroke="#3A2A1C" stroke-width="3" fill="none"/>'
                  '<g fill="#6B5640" opacity=".7"><circle cx="55" cy="50" r="7"/><circle cx="145" cy="50" r="7"/></g></svg>')
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.lock{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.lock span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#111;box-shadow:inset 0 0 0 2px {Y};color:#fff;font:800 28px/1 "Montserrat",sans-serif}}
.unl{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.unl span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:{Y};color:#111;font:800 30px/1 "Montserrat",sans-serif}}
.scr{{position:absolute;left:190px;top:420px;width:700px;height:440px;border-radius:30px;background:#2A0B0D;box-shadow:inset 0 0 0 14px #2A2A30,0 0 80px rgba(229,72,77,.4);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}}
.scr b{{font:700 110px/1 "DejaVu Sans Mono",monospace;color:{RD};text-shadow:0 0 30px rgba(229,72,77,.7);letter-spacing:.08em}}
.scr small{{font:700 36px/1 "DejaVu Sans Mono",monospace;color:#F2B8BA}}
.mth{{position:absolute}}
.bugw{{position:absolute;left:0;right:0;text-align:center;font:800 130px/1 "Montserrat",sans-serif;color:#fff}}
.bugw em{{font-style:normal;color:{Y}}}
.book{{position:absolute;left:300px;width:480px;height:340px;border-radius:14px 24px 24px 14px;background:linear-gradient(90deg,#3A2A1C,#5A4028);box-shadow:inset 18px 0 0 #2A1D12,0 30px 60px -20px rgba(0,0,0,.8);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#F1E3C2;text-align:center}}
.book i{{font-size:100px;font-style:normal;line-height:1}}
.book b{{font:700 34px/1.2 "Liberation Serif","DejaVu Serif",serif}}
.mach{{position:absolute;left:80px;right:80px;top:440px;height:640px;border-radius:24px;background:#2C3036;box-shadow:inset 0 0 0 10px #3E434B,0 30px 60px -20px rgba(0,0,0,.8);padding:40px;display:grid;grid-template-columns:repeat(10,1fr);gap:16px}}
.mach i{{border-radius:8px;background:#5A6070;box-shadow:inset 0 -8px 0 rgba(0,0,0,.25)}}
.mach i.on{{background:{Y};box-shadow:0 0 18px rgba(255,193,7,.7)}}
.relay{{position:absolute;left:140px;right:140px;top:440px;height:560px;border-radius:30px;background:#1E2126;box-shadow:inset 0 0 0 6px #3E434B}}
.relay .ct{{position:absolute;left:70px;right:70px;height:40px;border-radius:12px;background:linear-gradient(180deg,#E8C27A,#B8862E)}}
.page{{position:absolute;left:150px;top:420px;width:780px;height:820px;border-radius:10px;background:#FBF8EE;box-shadow:0 30px 60px -20px rgba(0,0,0,.8);background-image:repeating-linear-gradient(180deg,transparent 0 58px,rgba(30,80,160,.18) 58px 60px);padding:60px 50px;color:#1B2A6B;font:italic 400 36px/60px "Liberation Serif","DejaVu Serif",serif}}
.page .tape{{position:absolute;left:250px;top:300px;width:300px;height:70px;background:rgba(255,248,200,.75);transform:rotate(-4deg);box-shadow:0 2px 6px rgba(0,0,0,.15)}}
.page .mt{{position:absolute;left:290px;top:250px}}
.page .nt{{position:absolute;left:60px;right:40px;top:560px;font:italic 700 44px/1.3 "Liberation Serif","DejaVu Serif",serif;color:#1B2A6B}}
.page .nt em{{font-style:italic;background:rgba(255,193,7,.55);border-radius:6px;padding:0 6px}}
.smth{{position:absolute;left:0;right:0;text-align:center}}
.smth span{{display:inline-flex;align-items:center;gap:12px;padding:16px 28px;border-radius:999px;background:#fff;color:#111;font:800 34px/1 "Montserrat",sans-serif}}
.card{{position:absolute;left:90px;right:90px;padding:34px 40px;border-radius:34px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;color:#fff}}
.card .hd{{display:flex;align-items:center;gap:26px;margin-bottom:22px}}
.card .hd i{{font-size:110px;font-style:normal;line-height:1}}
.card .hd b{{font:800 50px/1.1 "Montserrat",sans-serif}}
.card .hd small{{display:block;margin-top:8px;font:700 30px/1.2 "Inter",sans-serif;color:#BFBFC6}}
.card p{{display:flex;align-items:center;gap:18px;margin:16px 0;font:700 38px/1.2 "Inter",sans-serif}}
.card p span{{flex:none;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;font:800 34px/1 "Montserrat",sans-serif;color:#fff}}
.tr{{position:absolute;left:0;right:0;text-align:center;font:800 46px/1.25 "Montserrat",sans-serif;color:#fff}}
.tr em{{font-style:normal;color:{Y}}}
.tline{{position:absolute;left:90px;right:90px;display:grid;gap:22px}}
.tline>div{{display:flex;align-items:center;gap:26px;padding:26px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.tline .yr{{flex:none;width:200px;font:800 52px/1 "Montserrat",sans-serif;color:{Y}}}
.tline p{{font:700 34px/1.25 "Inter",sans-serif;color:#fff}}
.tline .jk{{box-shadow:inset 0 0 0 4px {Y}}}
.errs{{position:absolute;left:80px;right:80px;top:500px;display:grid;gap:24px}}
.errs>div{{display:flex;align-items:center;gap:24px;padding:28px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.errs i{{flex:none;font-size:70px;font-style:normal;line-height:1}}
.errs b{{font:800 42px/1.1 "Montserrat",sans-serif;color:#fff}}
.errs em{{margin-left:auto;font-size:60px;font-style:normal}}
.endlg{{position:absolute;left:150px;top:190px;width:560px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:560px;font:800 58px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:780px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

S = []
S.append(('b01', 'dk', .4, """
#X-t{top:200px;font-size:100px}
#X-m{left:390px;top:930px}
""", '<h1 id="X-t" class="q"><em>1947</em></h1><div id="X-sc" class="scr"><b>ERROR</b><small>la máquina se detuvo</small></div>'
 + f'<div id="X-m" class="mth">{MOTH(300)}</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.4,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-sc",{{opacity:0,scale:.85,duration:.4,ease:"power3.out"}},.2);
tl.to("#X-sc",{{x:12,duration:.05,yoyo:true,repeat:7}},.6);
tl.from("#X-m",{{opacity:0,y:-300,rotation:-30,duration:.6,ease:"back.out(1.6)"}},{s + d * .7:.2f});
tl.to("#X-m",{{rotation:8,duration:.15,yoyo:true,repeat:5,ease:"sine.inOut"}},{s + d * .85:.2f});"""))

S.append(('b02', 'dk', .3, """
#X-w{top:330px}
#X-bk{top:760px}
""", '<p id="X-w" class="bugw">BUG<br><em>= bicho</em> 🐛</p>'
 + '<div id="X-bk" class="book"><i>🔒</i><b>Una frase en la bitácora…<br>te la muestro al final</b></div>',
 lambda D, s, d: f"""tl.from("#X-w",{{opacity:0,y:-40,duration:.45,ease:"back.out(2)"}},.05);
tl.from("#X-bk",{{opacity:0,y:120,duration:.5,ease:"back.out(1.8)"}},{s + d * .45:.2f});
tl.to("#X-bk",{{rotation:3,duration:.1,yoyo:true,repeat:5}},{s + d * .7:.2f});"""))

S.append(('b03', 'dk', .3, """
#X-t{top:200px;font-size:70px}
""", LOCK + '<h1 id="X-t" class="q">Harvard <em>Mark II</em></h1>'
 + '<div class="mach">' + ''.join(f'<i id="X-r{j}"></i>' for j in range(80)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(".mach",{{opacity:0,scale:.9,duration:.45,ease:"power3.out"}},.15);
""" + ''.join(f'tl.set("#X-r{(j * 37) % 80}",{{className:"on"}},{s + d * (.15 + j * .03):.2f});tl.set("#X-r{(j * 37) % 80}",{{className:""}},{s + d * (.15 + j * .03) + .35:.2f});\n' for j in range(24))))

S.append(('b04', 'dk', .3, """
#X-t{top:200px;font-size:66px}
#X-m{left:390px;top:640px}
""", LOCK + '<h1 id="X-t" class="q">Una <em>polilla</em><br>dentro del relé</h1>'
 + '<div class="relay"></div><div class="relay" style="background:none;box-shadow:none"><div id="X-k1" class="ct" style="top:120px"></div><div id="X-k2" class="ct" style="top:400px"></div></div>'
 + f'<div id="X-m" class="mth">{MOTH(300)}</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(".relay",{{opacity:0,scale:.9,duration:.4,ease:"power3.out"}},.1);
tl.from("#X-m",{{opacity:0,scale:0,rotation:-90,duration:.5,ease:"back.out(2)"}},{s + d * .55:.2f});
tl.to("#X-k1",{{y:60,duration:.12,yoyo:true,repeat:5}},{s + d * .3:.2f});"""))

S.append(('b05', 'dk', .3, """
#X-sm{top:1300px}
""", LOCK + f'<div id="X-pg" class="page"><span>Sept. 9 · 1947</span><br>Relay … tested<div class="mt" id="X-m">{MOTH(220)}</div><div class="tape" id="X-tp"></div></div>'
 + '<p id="X-sm" class="smth" style="top:1270px"><span>🏛️ Hoy está en el museo Smithsonian</span></p>',
 lambda D, s, d: f"""tl.from("#X-pg",{{opacity:0,y:200,rotation:-3,duration:.5,ease:"power3.out"}},.1);
tl.from("#X-m",{{opacity:0,scale:1.4,duration:.4,ease:"power2.out"}},{s + d * .1:.2f});
tl.from("#X-tp",{{scaleX:0,transformOrigin:"0 50%",duration:.35,ease:"power2.out"}},{s + d * .2:.2f});
tl.from("#X-sm",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .6:.2f});"""))

S.append(('b06', 'dk', .3, """
#X-c{top:430px}
""", LOCK + '<div id="X-c" class="card"><div class="hd"><i>👩‍💻</i><div><b>Grace Hopper</b><small>Pionera de la programación</small></div></div>'
 + '<p id="X-p1"><span style="background:#25A55F">✓</span>Era parte del equipo</p><p id="X-p2"><span style="background:#25A55F">✓</span>Popularizó la historia</p><p id="X-p3"><span style="background:#E5484D">✕</span>No fue quien la encontró</p></div>',
 lambda D, s, d: f"""tl.from("#X-c",{{opacity:0,y:120,duration:.5,ease:"power3.out"}},.1);
tl.from("#X-p1",{{opacity:0,x:-80,duration:.3}},{s + d * .4:.2f});
tl.from("#X-p2",{{opacity:0,x:-80,duration:.3}},{s + d * .55:.2f});
tl.from("#X-p3",{{opacity:0,x:-80,duration:.3}},{s + d * .78:.2f});"""))

S.append(('b07', 'dk', .3, """
#X-tr{top:1300px}
""", '<div id="X-ul" class="unl"><span>🔓 La frase</span></div>'
 + f'<div id="X-pg" class="page"><span>Sept. 9 · 1947</span><div class="mt">{MOTH(220)}</div><div class="tape"></div><p class="nt" id="X-nt">First <em id="X-ac">actual</em> case of bug being found.</p></div>'
 + '<p id="X-tr" class="tr">«Primer caso <em>real</em> de un bug encontrado»</p>',
 lambda D, s, d: f"""tl.from("#X-ul",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},.05);
tl.from("#X-pg",{{opacity:0,scale:.92,duration:.4,ease:"power3.out"}},.1);
tl.from("#X-nt",{{clipPath:"inset(0 100% 0 0)",duration:1.2,ease:"steps(36)"}},{s + d * .2:.2f});
tl.from("#X-tr",{{opacity:0,y:30,duration:.4,ease:"power3.out"}},{s + d * .45:.2f});
tl.to("#X-ac",{{backgroundColor:"rgba(229,72,77,.6)",duration:.25,yoyo:true,repeat:3}},{s + d * .65:.2f});"""))

S.append(('b08', 'dk', .3, """
#X-t{top:220px;font-size:66px}
#X-tl{top:470px}
""", '<div id="X-ul" class="unl"><span>🔓 Ya existía la palabra</span></div><h1 id="X-t" class="q">Fue un <em>chiste</em>…<br>que se volvió leyenda</h1>'
 + '<div id="X-tl" class="tline"><div id="X-a"><span class="yr">1870s</span><p>💡 Thomas Edison ya llamaba «bug» a las fallas de sus inventos</p></div>'
 + '<div id="X-b" class="jk"><span class="yr">1947</span><p>🦋 La polilla de Harvard: el bug «real»</p></div>'
 + '<div id="X-c"><span class="yr">Hoy</span><p>🐛 Todos los errores son «bugs»</p></div></div>',
 lambda D, s, d: f"""tl.from("#X-ul",{{opacity:0,duration:.3}},.05);
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.1);
tl.from("#X-a",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .05:.2f});
tl.from("#X-b",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .55:.2f});
tl.from("#X-c",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .75:.2f});"""))

S.append(('b09', 'dk', .3, """
#X-t{top:220px;font-size:62px}
""", '<h1 id="X-t" class="q">Los errores pequeños<br>se <em>esconden</em></h1>'
 + '<div class="errs"><div id="X-e1"><i>📋</i><b>Un dato mal copiado</b><em>🔍</em></div><div id="X-e2"><i>📅</i><b>Una fecha equivocada</b><em>🔍</em></div><div id="X-e3"><i>📦</i><b>Un pedido que se perdió</b><em>🔍</em></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-e1",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .45:.2f});
tl.from("#X-e2",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .62:.2f});
tl.from("#X-e3",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .78:.2f});"""))

S.append(('b10', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Herramientas que <em>revisan y validan</em> por ti</p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1190px"><span style="font-size:28px">📤 Mándaselo a quien dice «no es un error, es una función»</span></p><div id="X-fl" class="flashw"></div>',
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
