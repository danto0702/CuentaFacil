# Builds "La escritura nació para contar cerveza": a general-information short (5 verified facts about writing) with a hook,
# a retention promise (the last fact is in your hands) and PascalPDF Studio + Pascal Sign only at the end.
# Same format as videos/firma-garabato (reuses its CSS and helpers). Everything drawn with code.
# Facts (checked 2026-11-28): proto-cuneiform (Uruk, c. 3300–3000 BC) began as accounting — beer rations, grain, sheep
# (British Museum, The Met); writing invented independently at least four times (Mesopotamia, Egypt, China, Mesoamerica);
# Enheduanna, high priestess of Ur (c. 2300 BC), first author known by name, signed her work; ñ from the medieval "nn"
# abbreviated with a small mark above (RAE); QWERTY first documented in Sholes' US patent 207,559 (1878).
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks, dchip, svg_sig, draw = fg.page, fg.chunks, fg.dchip, fg.svg_sig, fg.draw

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'; INK = '#5A3A1E'

# pictographs pressed into clay (stroke-only SVG, 100x100 boxes)
BEER = '<path d="M30 20 H70 L64 70 Q50 92 36 70 Z M38 34 H62"/>'           # jar with pointed base
GRAIN = '<path d="M50 90 V20 M50 35 l-14 -10 M50 35 l14 -10 M50 52 l-14 -10 M50 52 l14 -10 M50 69 l-14 -10 M50 69 l14 -10"/>'
SHEEP = '<path d="M20 40 Q50 10 80 40 Q86 70 50 80 Q14 70 20 40 Z M34 46 h2 M64 46 h2 M30 28 q-10 -8 -14 4 M70 28 q10 -8 14 4"/>'
def picto(d, size=150, color='rgba(70,38,12,.8)', w=7):
    return f'<svg viewBox="0 0 100 100" style="width:{size}px;height:{size}px" fill="none" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'
def notches(n):
    return ''.join('<i class="nt"></i>' for _ in range(n))

CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.tab2{{position:absolute;left:150px;top:470px;width:780px;height:640px;border-radius:70px 90px 80px 60px;background:radial-gradient(90% 70% at 35% 30%,#E2B585,#B98656 70%,#9C6E43);box-shadow:inset 0 -18px 30px rgba(80,45,15,.45),inset 0 14px 24px rgba(255,235,200,.35),0 40px 70px -20px rgba(0,0,0,.7);display:grid;grid-template-rows:repeat(3,1fr);padding:30px 50px}}
.tab2 .rw{{display:flex;align-items:center;gap:40px;border-bottom:4px solid rgba(100,60,25,.3)}}
.tab2 .rw:last-child{{border-bottom:0}}
.tab2 .nts{{display:flex;gap:14px}}
.nt{{display:block;width:38px;height:38px;border-radius:50%;background:rgba(100,60,25,.35);box-shadow:inset 0 6px 8px rgba(70,38,12,.55)}}
.beer{{position:absolute;left:0;right:0;top:420px;text-align:center}}
.beer .jar{{display:inline-block;padding:40px;border-radius:60px;background:radial-gradient(90% 70% at 35% 30%,#E2B585,#B98656 70%,#9C6E43);box-shadow:0 0 0 6px {Y},0 0 90px rgba(255,193,7,.45)}}
.four{{position:absolute;left:70px;right:70px;top:420px;display:grid;grid-template-columns:1fr 1fr;gap:28px}}
.four>div{{height:390px;border-radius:36px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;text-align:center;padding:34px 20px}}
.four .gl{{height:170px;display:grid;place-items:center;font:400 130px/1 "WenQuanYi Zen Hei",sans-serif;color:{Y}}}
.four b{{display:block;margin-top:18px;font:800 44px/1 "Montserrat",sans-serif;color:#fff}}
.four small{{display:block;margin-top:12px;font:700 30px/1 "Inter",sans-serif;color:#BFBFC6}}
.four .us{{box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.3)}}
.parch2{{position:absolute;left:120px;top:440px;width:840px;height:560px;border-radius:18px;background:linear-gradient(160deg,#F6E9C8,#E3CC98);box-shadow:inset 0 0 40px rgba(140,95,40,.35),0 30px 60px -20px rgba(0,0,0,.7);padding:60px 70px;color:{INK}}}
.parch2 .tt{{font:700 46px/1.25 "Liberation Serif","DejaVu Serif",serif}}
.parch2 .pl{{height:12px;border-radius:6px;background:rgba(110,70,30,.25);margin:22px 0}}
.parch2 .gsig{{left:380px;top:330px;width:420px;height:156px}}
.parch2 .nm{{position:absolute;left:380px;top:480px;font:700 32px/1 "Liberation Serif","DejaVu Serif",serif;color:{INK}}}
.letters{{position:absolute;left:0;right:0;top:560px;height:400px;font:700 300px/1 "Liberation Serif","DejaVu Serif",serif;color:{INK}}}
.letters span{{position:absolute;top:60px}}
.kb{{position:absolute;left:60px;right:60px;top:520px;padding:30px 20px;border-radius:36px;background:#1C1C22;box-shadow:inset 0 0 0 3px #2E2E36}}
.kb .r{{display:flex;justify-content:center;gap:10px;margin:12px 0}}
.kb .k{{width:82px;height:100px;border-radius:14px;background:#2E2E36;display:grid;place-items:center;font:700 44px/1 "Inter",sans-serif;color:#fff;box-shadow:0 4px 0 #111}}
.kb .k.hi{{background:{Y};color:#111;box-shadow:0 4px 0 #9A7400,0 0 30px rgba(255,193,7,.5)}}
.pat{{position:absolute;left:0;right:0;top:1060px;text-align:center}}
.pat span{{display:inline-flex;gap:14px;align-items:center;padding:16px 28px;border-radius:999px;background:#fff;color:#111;font:800 36px/1 "Montserrat",sans-serif}}
.evo{{position:absolute;left:70px;right:70px;top:520px;display:flex;align-items:center;justify-content:space-between}}
.evo div{{width:260px;height:340px;border-radius:36px;display:grid;place-items:center;font-size:150px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.evo div.now{{box-shadow:inset 0 0 0 4px {Y},0 0 50px rgba(255,193,7,.35)}}
.evo em{{font:800 70px/1 "Montserrat",sans-serif;color:{Y};font-style:normal}}
.evl{{position:absolute;left:70px;right:70px;top:890px;display:flex;justify-content:space-between;font:800 34px/1 "Montserrat",sans-serif;color:#CFCFCF}}
.evl span{{width:260px;text-align:center}}
.apps{{position:absolute;left:0;right:0;top:200px;display:flex;justify-content:center;gap:60px}}
.apps div{{width:300px;text-align:center}}
.apps img{{display:block;width:230px;height:230px;margin:0 auto 16px;border-radius:56px;box-shadow:0 0 0 4px {Y},0 0 60px rgba(255,193,7,.5)}}
.apps b{{display:block;font:800 38px/1.1 "Montserrat",sans-serif;color:#fff}}
.apps small{{display:block;margin-top:8px;font:700 30px/1.1 "Inter",sans-serif;color:{Y}}}
"""

S = []
S.append(('k01', 'dk', .3, """
#X-t{top:1000px;font-size:84px}
#X-x{top:250px}
""", '<p id="X-x" class="pill k"><span>✍️ No fue para escribir poemas…</span></p>'
 + f'<div id="X-bj" class="beer"><span class="jar">{picto(BEER, 300, "rgba(70,38,12,.85)", 6)}</span></div>'
 + '<h1 id="X-t" class="q">La escritura nació<br>para contar <em>cerveza</em></h1>',
 lambda D, s, d: f"""tl.from("#X-x",{{opacity:0,y:-30,duration:.35,ease:"back.out(2)"}},.05);
tl.from("#X-bj",{{opacity:0,scale:.3,rotation:-20,duration:.5,ease:"back.out(1.8)"}},{s + d * .45:.2f});
tl.to("#X-bj",{{scale:1.08,duration:.15,yoyo:true,repeat:3}},{s + d * .9:.2f});
tl.from("#X-t",{{opacity:0,scale:1.3,duration:.45,ease:"power3.out"}},{s + d * .55:.2f});"""))

S.append(('k02', 'dk', .3, """
#X-t{top:300px;font-size:82px}
#X-ln{top:719px}
#X-k{top:930px}
""", '<h1 id="X-t" class="q"><em>5</em> datos sobre<br>la escritura</h1><div id="X-ln" class="tline"></div>'
 + ''.join(f'<div id="X-d{j}" class="tdot{" hot" if j == 5 else ""}" style="left:{130 + (j - 1) * 205}px;top:664px">{"📱" if j == 5 else j}</div>' for j in range(1, 6))
 + '<p id="X-k" class="note">El <b>dato 5</b> lo tienes en tus manos ahora mismo</p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ln",{{scaleX:0,transformOrigin:"0 50%",duration:.5,ease:"power2.out"}},{s + d * .1:.2f});
tl.from(["#X-d1","#X-d2","#X-d3","#X-d4"],{{opacity:0,scale:0,duration:.3,ease:"back.out(2.5)",stagger:.1}},{s + d * .15:.2f});
tl.from("#X-d5",{{opacity:0,scale:0,rotation:-90,duration:.45,ease:"back.out(2.5)"}},{s + d * .5:.2f});
tl.to("#X-d5",{{scale:1.15,duration:.25,yoyo:true,repeat:3,ease:"sine.inOut"}},{s + d * .65:.2f});
tl.from("#X-k",{{opacity:0,y:30,duration:.4,ease:"power2.out"}},{s + d * .5:.2f});"""))

S.append(('k03', 'clay', .3, """
#X-t{top:240px;font-size:76px}
#X-lb{top:1180px}
""", dchip(1, 'Mesopotamia') + '<h1 id="X-t" class="q">Hace <em>+5.000</em> años</h1>'
 + '<div id="X-tb" class="tab2">'
 + f'<div class="rw" id="X-w1">{picto(BEER, 140)}<div class="nts">{notches(5)}</div></div>'
 + f'<div class="rw" id="X-w2">{picto(GRAIN, 140)}<div class="nts">{notches(3)}</div></div>'
 + f'<div class="rw" id="X-w3">{picto(SHEEP, 140)}<div class="nts">{notches(4)}</div></div></div>'
 + '<p id="X-lb" class="pill y"><span>Las primeras palabras… fueron cuentas</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-tb",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.1);
tl.from("#X-w1",{{opacity:0,x:-60,duration:.35}},{s + d * .3:.2f});
tl.from("#X-w2",{{opacity:0,x:-60,duration:.35}},{s + d * .37:.2f});
tl.from("#X-w3",{{opacity:0,x:-60,duration:.35}},{s + d * .44:.2f});
tl.from("#X-tb .nt",{{opacity:0,scale:0,duration:.2,stagger:.06}},{s + d * .5:.2f});
tl.from("#X-lb",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .8:.2f});"""))

Yg = '#FFC107'
WEDGE = lambda x, y, r=0: f'<g transform="translate({x},{y}) rotate({r})"><path d="M0 0 L26 0 L13 10 Z" fill="{Yg}"/><path d="M13 8 V46" stroke="{Yg}" stroke-width="7" stroke-linecap="round"/></g>'
CUNEI = '<svg viewBox="0 0 120 120" style="width:150px;height:150px">' + WEDGE(20, 20) + WEDGE(60, 20) + WEDGE(30, 70, -90) + WEDGE(90, 55, 45) + '</svg>'
EYE = f'<svg viewBox="0 0 120 120" style="width:150px;height:150px" fill="none" stroke="{Yg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 50 Q60 10 110 50 Q60 80 10 50 Z"/><circle cx="60" cy="48" r="13" fill="{Yg}"/><path d="M15 30 Q60 5 105 30"/><path d="M50 72 L42 105 M70 72 Q90 95 105 85"/></svg>'
MAYA = f'<svg viewBox="0 0 120 120" style="width:150px;height:150px" fill="none" stroke="{Yg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="12" width="96" height="96" rx="28"/><circle cx="45" cy="50" r="8" fill="{Yg}"/><circle cx="78" cy="50" r="8" fill="{Yg}"/><path d="M40 80 Q60 92 82 80"/><path d="M30 28 h20 M70 28 h20"/></svg>'
GLYPHS = [('X-g1', CUNEI, 'Mesopotamia', 'hace +5.000 años', ''), ('X-g2', EYE, 'Egipto', 'hace +5.000 años', ''),
          ('X-g3', '字', 'China', 'hace +3.000 años', ''), ('X-g4', MAYA, 'Mesoamérica', 'hace +2.500 años', 'us')]
S.append(('k04', 'dk', .3, """
#X-t{top:220px;font-size:72px}
""", dchip(2, 'Cuatro veces') + '<h1 id="X-t" class="q">Se inventó<br><em>4 veces</em> por separado</h1>'
 + '<div class="four">' + ''.join(f'<div id="{i}" class="{c}"><div class="gl">{g}</div><b>{n}</b><small>{w}</small></div>' for i, g, n, w, c in GLYPHS) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-g1",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2)"}},{s + d * .4:.2f});
tl.from("#X-g2",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2)"}},{s + d * .5:.2f});
tl.from("#X-g3",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2)"}},{s + d * .6:.2f});
tl.from("#X-g4",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2)"}},{s + d * .74:.2f});
tl.to("#X-g4",{{scale:1.05,duration:.25,yoyo:true,repeat:3}},{s + d * .85:.2f});"""))

S.append(('k05', 'parchd', .3, """
#X-t{top:230px;font-size:72px}
#X-wh{top:1080px}
""", dchip(3, 'La primera autora') + '<h1 id="X-t" class="q">El primer autor…<br>fue <em>una mujer</em></h1>'
 + '<div id="X-pa" class="parch2"><p class="tt">Himno a Inanna</p><div class="pl"></div><div class="pl" style="width:85%"></div><div class="pl" style="width:70%"></div>'
 + svg_sig('X-sg', color='#5A3A1E', sw=9, glow=False) + '<p class="nm" id="X-nm">— Enheduanna</p></div>'
 + '<p id="X-wh" class="pill y"><span>Sacerdotisa de Ur · hace +4.000 años</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-pa",{{opacity:0,y:200,rotation:-3,duration:.5,ease:"power3.out"}},.15);
tl.from("#X-wh",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .35:.2f});
{draw('#X-sg', s + d * .78, .8)}
tl.from("#X-nm",{{opacity:0,duration:.3}},{s + d * .85:.2f});"""))

S.append(('k06', 'parchd', .3, """
#X-t{top:230px;font-size:76px}
#X-n1{left:280px}#X-n2{left:560px}
#X-tl{top:1180px}
""", dchip(4, 'La ñ') + '<h1 id="X-t" class="q">¿De dónde salió<br>la <em>ñ</em>?</h1>'
 + '<div class="parch2" style="top:460px;height:640px"></div>'
 + '<div class="letters"><span id="X-n1">n</span><span id="X-n2">n</span></div>'
 + '<p id="X-tl" class="pill y"><span>📜 Para ahorrar pergamino</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(["#X-n1","#X-n2"],{{opacity:0,y:60,duration:.4,ease:"back.out(2)",stagger:.15}},{s + d * .3:.2f});
tl.to("#X-n1",{{x:140,duration:.5,ease:"power2.inOut"}},{s + d * .55:.2f});
tl.to("#X-n2",{{x:-140,y:-120,scaleX:.62,scaleY:.24,duration:.7,ease:"power2.inOut"}},{s + d * .55:.2f});
tl.to("#X-n2",{{color:"#B8860B",duration:.3}},{s + d * .8:.2f});
tl.from("#X-tl",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .2:.2f});"""))

ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM']
S.append(('k07', 'dk', .3, """
#X-t{top:230px;font-size:74px}
""", dchip(5, 'En tus manos') + '<h1 id="X-t" class="q">Tu teclado tiene<br>casi <em>150 años</em></h1>'
 + '<div id="X-kb" class="kb">' + ''.join('<div class="r">' + ''.join(f'<span class="k" id="X-k{r}{i}">{c}</span>' for i, c in enumerate(row)) + '</div>' for r, row in enumerate(ROWS)) + '</div>'
 + '<p id="X-pa" class="pat"><span>📜 Patente de 1878 · máquinas de escribir</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-kb",{{opacity:0,y:200,duration:.5,ease:"power3.out"}},.1);
""" + ''.join(f'tl.set("#X-k0{i}",{{className:"k hi"}},{s + d * (.25 + i * .05):.2f});\n' for i in range(6))
 + f'tl.from("#X-pa",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .55:.2f});'))

S.append(('k08', 'dk', .3, """
#X-t{top:240px;font-size:80px}
""", '<h1 id="X-t" class="q">Del barro<br>al <em>celular</em></h1>'
 + '<div class="evo"><div id="X-e1">🏺</div><em id="X-a1">→</em><div id="X-e2">⌨️</div><em id="X-a2">→</em><div id="X-e3" class="now">📱</div></div>'
 + '<div class="evl"><span id="X-l1">Barro</span><span id="X-l2">Máquina</span><span id="X-l3">Tu celular</span></div>'
 + '<p id="X-ck" class="pill y" style="top:1040px"><span>Se escribe · se corrige · se firma</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(["#X-e1","#X-l1"],{{opacity:0,y:60,duration:.35}},{s:.2f});
tl.from("#X-a1",{{opacity:0,x:-30,duration:.25}},{s + d * .15:.2f});
tl.from(["#X-e2","#X-l2"],{{opacity:0,y:60,duration:.35}},{s + d * .2:.2f});
tl.from("#X-a2",{{opacity:0,x:-30,duration:.25}},{s + d * .3:.2f});
tl.from(["#X-e3","#X-l3"],{{opacity:0,y:60,scale:.7,duration:.45,ease:"back.out(2)"}},{s + d * .35:.2f});
tl.from("#X-ck",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .55:.2f});"""))

S.append(('k09', 'qx', 2.4, """
#X-fl{opacity:0}
#X-t{top:650px;font-size:58px;left:40px;right:40px}
#X-qr{top:745px;left:375px;width:330px}
#X-ak{top:1275px}
#X-ak span{font-size:32px}
""", '<div id="X-rs" class="rays" style="opacity:0"></div>'
 + '<div class="apps"><div id="X-a1"><img src="assets/brand/pascalpdf-logo.png" alt=""><b>PascalPDF Studio</b><small>escribe y corrige</small></div>'
 + '<div id="X-a2"><img src="assets/brand/pascal-sign-logo.webp" alt=""><b>Pascal Sign</b><small>firma</small></div></div>'
 + '<h1 id="X-t" class="q">Los dos, de <em>PascalIA</em></h1>'
 + '<div id="X-qr" class="qr"><img src="assets/brand/qr-pascalpdf.svg" alt=""><b>Pruébalo gratis</b><small>desde tu celular</small></div>'
 + '<p id="X-ak" class="pill w"><span>📤 Mándaselo a quien te corrige la ortografía</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-a1",{{opacity:0,x:-200,duration:.5,ease:"back.out(1.6)"}},{s:.2f});
tl.from("#X-a2",{{opacity:0,x:200,duration:.5,ease:"back.out(1.6)"}},{s + d * .25:.2f});
tl.from("#X-t",{{opacity:0,y:40,duration:.4,ease:"back.out(1.8)"}},{s + d * .4:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .5:.2f});
tl.from("#X-ak",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .72:.2f});
tl.to("#X-ak",{{scale:1.05,duration:.3,yoyo:true,repeat:3,ease:"sine.inOut"}},{s + d * .85:.2f});"""))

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
