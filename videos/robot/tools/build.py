# Builds "La palabra robot": hook ("robot" means forced labour), R.U.R. (1920) by Karel Čapek, robota = serf labour,
# the first robots were made of flesh, they rebel; lesson (tech takes the real forced labour); reveal kept for the end:
# the word was coined by his brother Josef, a painter, with a brush in his mouth. A lock chip promises the reveal.
# Facts (checked 2026-12-06): MIT Press Reader, Britannica, NPR (2025), PopSci, Czech MFA (100 years of "robot"),
# Lidové noviny article where Karel credits Josef. Asimov/"robotics" left out (not verified). Same visual system.
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, svg_sig, draw = fg.page, fg.chunks, fg.svg_sig, fg.draw
LOCK = '<div id="X-lk" class="lock"><span>🔒 Al final: quién inventó la palabra</span></div>'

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
ROBO = (f'<svg viewBox="0 0 200 240" style="width:100%;height:100%" fill="none" stroke="{Y}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">'
        '<path d="M100 10 V34"/><circle cx="100" cy="10" r="8" fill="#FFC107"/><rect x="40" y="34" width="120" height="86" rx="18"/>'
        '<circle cx="75" cy="74" r="12" fill="#FFC107"/><circle cx="125" cy="74" r="12" fill="#FFC107"/><path d="M75 102 H125"/>'
        '<rect x="30" y="132" width="140" height="80" rx="16"/><path d="M30 150 H8 V196 M170 150 H192 V196 M70 212 V236 M130 212 V236"/></svg>')
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.lock{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.lock span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#111;box-shadow:inset 0 0 0 2px {Y};color:#fff;font:800 28px/1 "Montserrat",sans-serif}}
.word{{position:absolute;left:0;right:0;text-align:center;font:800 190px/1 "Montserrat",sans-serif;color:#fff;letter-spacing:.04em}}
.word2{{position:absolute;left:0;right:0;text-align:center;font:800 100px/1.05 "Montserrat",sans-serif;color:{RD};text-shadow:0 0 30px rgba(229,72,77,.45)}}
.rbt{{position:absolute;width:300px;height:360px}}
.curt{{position:absolute;top:400px;width:540px;height:760px;background:repeating-linear-gradient(90deg,#8E1B1B 0 40px,#B42323 40px 80px);box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.big{{position:absolute;left:0;right:0;text-align:center;font:800 180px/1 "Montserrat",sans-serif;color:{Y};text-shadow:0 0 40px rgba(255,193,7,.5)}}
.big small{{display:block;margin-top:14px;font:800 46px/1 "Montserrat",sans-serif;color:#fff;letter-spacing:0}}
.env{{position:absolute;left:290px;width:500px;height:300px;border-radius:24px;background:#16161B;box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center}}
.env i{{font-size:110px;font-style:normal;line-height:1}}
.env b{{font:800 38px/1.15 "Montserrat",sans-serif;color:#fff}}
.poster{{position:absolute;left:250px;top:430px;width:580px;height:760px;border-radius:12px;background:linear-gradient(180deg,#F1E3C2,#D9C49A);box-shadow:0 30px 60px -20px rgba(0,0,0,.8);text-align:center;padding:60px 40px;color:#3A2A1C}}
.poster .tt{{font:800 140px/1 "Liberation Serif","DejaVu Serif",serif;letter-spacing:.06em;color:#8E1B1B}}
.poster .st{{margin-top:20px;font:700 34px/1.25 "Liberation Serif","DejaVu Serif",serif}}
.poster .au{{position:absolute;left:0;right:0;bottom:60px;font:700 40px/1 "Liberation Serif","DejaVu Serif",serif}}
.poster .fc{{margin:50px auto 0;font-size:140px;line-height:1}}
.dict{{position:absolute;left:100px;right:100px;padding:50px 50px;border-radius:30px;background:#FBFAF6;color:#1F1F1F;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.dict b{{display:block;font:700 90px/1 "Liberation Serif","DejaVu Serif",serif}}
.dict i{{display:block;margin-top:10px;font:400 italic 36px/1 "Liberation Serif","DejaVu Serif",serif;color:#6A6A72}}
.dict p{{margin-top:30px;font:700 44px/1.3 "Inter",sans-serif}}
.dict p em{{font-style:normal;background:linear-gradient(transparent 58%,{Y} 58%,{Y} 92%,transparent 92%)}}
.chain{{position:absolute;left:0;right:0;text-align:center;font-size:150px;line-height:1}}
.vs{{position:absolute;left:80px;right:80px;top:470px;display:grid;grid-template-columns:1fr 1fr;gap:30px}}
.vs>div{{height:540px;border-radius:36px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;text-align:center;position:relative}}
.vs>div.on{{box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.3)}}
.vs .ic{{width:220px;height:260px;font-size:200px;line-height:1}}
.vs b{{font:800 44px/1.1 "Montserrat",sans-serif;color:#fff}}
.vs .x{{position:absolute;left:30px;right:30px;top:50%;height:14px;border-radius:7px;background:{RD};transform:rotate(-20deg)}}
.crowd{{position:absolute;left:0;right:0;text-align:center;font-size:130px;line-height:1.1;letter-spacing:10px}}
.red{{position:absolute;inset:0;background:radial-gradient(70% 40% at 50% 55%,rgba(229,72,77,.35),transparent 75%)}}
.tasks{{position:absolute;left:80px;right:80px;top:470px;display:grid;gap:24px}}
.tasks>div{{display:flex;align-items:center;gap:24px;padding:28px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.tasks i{{flex:none;width:90px;height:90px;border-radius:50%;background:#2A2A33;display:grid;place-items:center;font-size:48px;font-style:normal}}
.tasks b{{font:800 36px/1.1 "Montserrat",sans-serif;color:#fff}}
.tasks em{{margin-left:auto;font:800 34px/1 "Montserrat",sans-serif;color:{GR};font-style:normal}}
.you{{position:absolute;left:0;right:0;text-align:center}}
.you span{{display:inline-flex;align-items:center;gap:14px;padding:20px 36px;border-radius:999px;background:{Y};color:#111;font:800 42px/1 "Montserrat",sans-serif}}
.bros{{position:absolute;left:70px;right:70px;top:470px;display:grid;grid-template-columns:1fr 1fr;gap:30px}}
.bros>div{{height:420px;border-radius:36px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}}
.bros>div.on{{box-shadow:inset 0 0 0 5px {Y},0 0 60px rgba(255,193,7,.4)}}
.bros i{{font-size:150px;font-style:normal;line-height:1}}
.bros b{{font:800 46px/1 "Montserrat",sans-serif;color:#fff}}
.bros small{{font:700 30px/1 "Inter",sans-serif;color:#BFBFC6}}
.say{{position:absolute;left:140px;right:140px;padding:34px 36px;border-radius:36px 36px 8px 36px;background:#fff;text-align:center;font:800 56px/1.15 "Montserrat",sans-serif;color:#1F1F1F;box-shadow:0 20px 40px -14px rgba(0,0,0,.7)}}
.unl{{position:absolute;left:0;right:0;top:110px;text-align:center}}
.unl span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:{Y};color:#111;font:800 30px/1 "Montserrat",sans-serif}}
.endlg{{position:absolute;left:150px;top:190px;width:560px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:560px;font:800 58px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:780px;width:320px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 30px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
"""

S = []
S.append(('r01', 'dk', .4, """
#X-r{left:390px;top:300px}
#X-w{top:720px}
#X-w2{top:960px}
""", f'<div id="X-r" class="rbt">{ROBO}</div><p id="X-w" class="word">ROBOT</p><p id="X-w2" class="word2">= trabajo<br>forzado</p>',
 lambda D, s, d: f"""tl.from("#X-r",{{opacity:0,scale:.4,duration:.45,ease:"back.out(2)"}},.05);
tl.from("#X-w",{{opacity:0,y:40,duration:.4,ease:"back.out(2)"}},.2);
tl.from("#X-w2",{{opacity:0,scale:1.4,duration:.4,ease:"power3.out"}},{s + d * .55:.2f});
tl.to("#X-r",{{rotation:-6,duration:.1,yoyo:true,repeat:5}},{s + d * .6:.2f});"""))

S.append(('r02', 'dk', .3, """
#X-c1{left:0}#X-c2{right:0}
#X-b{top:420px}
#X-e{top:870px}
""", '<div id="X-c1" class="curt"></div><div id="X-c2" class="curt"></div>'
 + '<p id="X-b" class="big">+100<small>años · nació en el teatro 🎭</small></p>'
 + '<div id="X-e" class="env"><i>🔒</i><b>¿Quién la inventó?<br>Te lo cuento al final</b></div>',
 lambda D, s, d: f"""tl.fromTo("#X-c1",{{x:0}},{{x:-560,duration:.9,ease:"power2.inOut"}},.05);
tl.fromTo("#X-c2",{{x:0}},{{x:560,duration:.9,ease:"power2.inOut"}},.05);
tl.from("#X-b",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},.5);
tl.from("#X-e",{{opacity:0,y:60,duration:.45,ease:"back.out(2)"}},{s + d * .55:.2f});
tl.to("#X-e",{{rotation:3,duration:.1,yoyo:true,repeat:5}},{s + d * .75:.2f});"""))

S.append(('r03', 'dk', .3, """
""", LOCK + '<div id="X-p" class="poster"><p class="tt">R.U.R.</p><p class="st">Una fábrica de trabajadores artificiales</p><p class="fc">🏭</p><p class="au">Karel Čapek · 1920</p></div>',
 lambda D, s, d: f"""tl.from("#X-lk",{{opacity:0,y:-30,duration:.35}},.05);
tl.from("#X-p",{{opacity:0,y:200,rotation:-4,duration:.55,ease:"power3.out"}},{s:.2f});
tl.from("#X-p .fc",{{opacity:0,scale:.3,duration:.4,ease:"back.out(2.5)"}},{s + d * .6:.2f});"""))

S.append(('r04', 'dk', .3, """
#X-d{top:440px}
#X-ch{top:1010px}
""", LOCK + '<div id="X-d" class="dict"><b>robota</b><i>(checo)</i><p>Trabajo <em>obligatorio</em> que los siervos le debían a su señor.</p></div><p id="X-ch" class="chain">⛓️</p>',
 lambda D, s, d: f"""tl.from("#X-d",{{opacity:0,y:120,duration:.5,ease:"power3.out"}},{s:.2f});
tl.from("#X-ch",{{opacity:0,scale:.3,duration:.4,ease:"back.out(2.5)"}},{s + d * .55:.2f});
tl.to("#X-ch",{{rotation:10,duration:.12,yoyo:true,repeat:5}},{s + d * .65:.2f});"""))

S.append(('r05', 'dk', .3, """
#X-t{top:220px;font-size:70px}
""", LOCK + '<h1 id="X-t" class="q" style="top:200px">No eran de <em>metal</em></h1>'
 + f'<div class="vs"><div id="X-a"><div class="ic">{ROBO}</div><b>Metal</b><span id="X-x" class="x"></span></div><div id="X-b" class="on"><div class="ic">🧍</div><b>Carne, casi humanos</b></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-a",{{opacity:0,x:-160,duration:.4,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-x",{{scaleX:0,duration:.3,ease:"power2.out"}},{s + d * .3:.2f});
tl.from("#X-b",{{opacity:0,x:160,duration:.4,ease:"power3.out"}},{s + d * .4:.2f});"""))

S.append(('r06', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-cr{top:540px}
#X-p{top:1020px}
""", '<div id="X-rd" class="red"></div>' + LOCK + '<h1 id="X-t" class="q">Los robots<br>se <em>rebelan</em></h1>'
 + '<p id="X-cr" class="crowd">🧍🧍🧍🧍🧍<br>🧍🧍🧍🧍🧍</p>'
 + '<p id="X-p" class="pill w"><span>😱 Hace 100 años ya teníamos miedo</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.3,duration:.4,ease:"power3.out"}},.05);
tl.from("#X-cr",{{opacity:0,y:120,duration:.5,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-rd",{{opacity:0,duration:.6}},{s + d * .25:.2f});
tl.to("#X-cr",{{y:-20,duration:.25,yoyo:true,repeat:5,ease:"sine.inOut"}},{s + d * .3:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .6:.2f});"""))

TASKS = [('📋', 'Copiar datos'), ('💬', 'Responder lo mismo 50 veces'), ('📊', 'Rehacer el mismo informe')]
S.append(('r07', 'dk', .3, """
#X-t{top:200px;font-size:62px}
#X-y{top:1120px}
""", LOCK + '<h1 id="X-t" class="q">El trabajo forzado<br><em>de verdad</em></h1>'
 + '<div class="tasks">' + ''.join(f'<div id="X-k{j}"><i>{e}</i><b>{t}</b><em id="X-e{j}">🤖 ✓</em></div>' for j, (e, t) in enumerate(TASKS)) + '</div>'
 + '<p id="X-y" class="you"><span>Y tú, lo importante</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-k{j}",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * (.35 + j * .12):.2f});tl.from("#X-e{j}",{{opacity:0,scale:.4,duration:.3,ease:"back.out(2.5)"}},{s + d * (.5 + j * .1):.2f});\n' for j in range(3))
 + f'tl.from("#X-y",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .82:.2f});'))

S.append(('r08', 'dk', .3, """
#X-sy{top:960px}
""", '<div id="X-ul" class="unl"><span>🔓 ¿Quién inventó la palabra?</span></div>'
 + '<div class="bros"><div id="X-ka"><i>✍️</i><b>Karel</b><small>el escritor</small></div><div id="X-jo"><i>🎨</i><b>Josef</b><small>su hermano, pintor</small></div></div>'
 + '<div id="X-sy" class="say">🖌️ «Pues llámalos <span style="color:#B8860B">robots</span>»</div>',
 lambda D, s, d: f"""tl.from("#X-ul",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},.05);
tl.from("#X-ka",{{opacity:0,x:-160,duration:.4,ease:"power3.out"}},{s + d * .1:.2f});
tl.from("#X-jo",{{opacity:0,x:160,duration:.4,ease:"power3.out"}},{s + d * .35:.2f});
tl.set("#X-jo",{{className:"on"}},{s + d * .4:.2f});
tl.from("#X-sy",{{opacity:0,scale:.4,duration:.45,ease:"back.out(2.2)"}},{s + d * .75:.2f});"""))

BR = "M30 170 C120 60 220 60 300 130 C380 200 470 190 590 80"
S.append(('r09', 'dk', .3, """
#X-t{top:260px;font-size:70px}
#X-st{left:90px;top:620px;width:900px;height:335px}
""", '<h1 id="X-t" class="q">La palabra más famosa<br>salió de una <em>pincelada</em></h1>'
 + svg_sig('X-st', d=BR, color='#FFC107', sw=36, style='', vb='0 0 620 230'),
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
{draw('#X-st', s + d * .3, 1.1, 'power2.inOut')}"""))

S.append(('r10', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="endlg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Que la tecnología haga el <em>trabajo forzado</em></p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-pascalia.svg" alt=""><b>pascalia.lat</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1190px"><span style="font-size:30px">📤 Mándaselo a quien le tiene miedo a los robots</span></p><div id="X-fl" class="flashw"></div>',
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
