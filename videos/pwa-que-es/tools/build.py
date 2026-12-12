# Builds "¿Qué es una PWA?" (explainer): hook = an app on my phone, with its icon, that works offline and never came from
# a store (identity kept for the end); what an app is; native apps (store, storage, updates); web pages (no install, but no
# icon, no offline); the PWA joins both; how it installs; full screen / offline / self-updating / any device; when a native
# is better; reveal = Pascal Sign (a real PWA by PascalIA); CTA = custom apps by PascalIA Desarrollos (pascalia.lat/desarrollos).
import os, json, subprocess, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fg', os.path.join(ROOT, '..', 'firma-garabato', 'tools', 'build.py'))
fg = importlib.util.module_from_spec(spec); spec.loader.exec_module(fg)
page, chunks = fg.page, fg.chunks
LOCK = '<div id="X-lk" class="lock"><span>🔒 Al final: qué app es</span></div>'

VO = os.path.join(ROOT, 'assets', 'audio', 'vo')
LINES = {}
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, who, _, shown = row.split('|'); LINES[n] = shown

def dur(n):
    p = os.path.join(VO, f'{n}.wav')
    if os.path.exists(p):
        return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
    return max(1.0, len(LINES[n]) / 16)

Y = '#FFC107'; RD = '#E5484D'; GR = '#25A55F'; BL = '#3B82F6'
CSS = fg.CSS + f"""
.lock{{position:absolute;left:0;right:0;top:100px;text-align:center}}
.lock span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#111;box-shadow:inset 0 0 0 2px {Y};color:#fff;font:800 28px/1 "Montserrat",sans-serif}}
.unl{{position:absolute;left:0;right:0;top:100px;text-align:center}}
.unl span{{display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:{Y};color:#111;font:800 30px/1 "Montserrat",sans-serif}}
.ph{{position:absolute;border-radius:56px;background:#111;padding:16px;box-shadow:0 40px 80px -20px rgba(0,0,0,.9),inset 0 0 0 3px #333}}
.ph .in{{position:absolute;inset:16px;border-radius:42px;overflow:hidden;background:linear-gradient(160deg,#17122E,#0B1D2C)}}
.hg{{position:absolute;left:34px;right:34px;top:70px;display:grid;grid-template-columns:repeat(3,1fr);gap:34px 24px}}
.hg>div{{display:flex;flex-direction:column;align-items:center;gap:10px;font:700 22px/1 "Inter",sans-serif;color:#fff;text-shadow:0 1px 3px #000}}
.hg>div>i{{width:112px;height:112px;border-radius:28px;display:grid;place-items:center;font-size:62px;font-style:normal;line-height:1}}
.hg>div>i.mys{{background:{Y};color:#111;font:800 70px/1 "Montserrat",sans-serif;box-shadow:0 0 24px rgba(255,193,7,.6)}}
.hg>div>i img{{width:112px;height:112px;border-radius:28px}}
.chk{{position:absolute;display:grid;gap:22px}}
.chk>div{{display:flex;align-items:center;gap:18px;padding:22px 26px;border-radius:26px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36;font:800 34px/1.15 "Montserrat",sans-serif;color:#fff}}
.chk>div.ok{{box-shadow:inset 0 0 0 4px {GR}}}
.chk>div.no{{box-shadow:inset 0 0 0 4px {RD}}}
.chk>div i{{flex:none;font-size:48px;font-style:normal;line-height:1}}
.big{{position:absolute;left:0;right:0;text-align:center;font:800 300px/1 "Montserrat",sans-serif;color:{Y};text-shadow:0 0 60px rgba(255,193,7,.55);letter-spacing:-.02em}}
.sub{{position:absolute;left:60px;right:60px;text-align:center;font:700 42px/1.25 "Inter",sans-serif;color:#fff}}
.sub em{{font-style:normal;color:{Y}}}
.cfl{{position:absolute;left:80px;right:80px;display:grid;gap:22px}}
.cfl>div{{display:flex;align-items:center;gap:24px;padding:26px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.cfl i{{flex:none;font-size:62px;font-style:normal;line-height:1}}
.cfl b{{font:800 40px/1.15 "Montserrat",sans-serif;color:#fff}}
.card{{position:absolute;left:100px;right:100px;padding:30px 34px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.card b{{display:block;font:800 36px/1.1 "Montserrat",sans-serif;color:#fff;margin-bottom:16px}}
.card s{{display:block;height:24px;border-radius:12px;background:#2A2A32;text-decoration:none;overflow:hidden}}
.card s>u{{display:block;height:100%;border-radius:12px;text-decoration:none}}
.card small{{display:block;margin-top:12px;font:600 28px/1 "Inter",sans-serif;color:#B8B8C2}}
.bw{{position:absolute;left:110px;right:110px;border-radius:30px;background:#F4F4F6;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}}
.bw .ub{{display:flex;align-items:center;gap:14px;padding:22px 26px;background:#E2E2E8;font:600 32px/1 "Inter",sans-serif;color:#333}}
.bw .ub u{{flex:1;padding:14px 22px;border-radius:999px;background:#fff;text-decoration:none}}
.bw .wbody{{padding:34px;display:grid;gap:20px}}
.bw .wbody>i{{display:block;height:40px;border-radius:12px;background:#D6D6DE}}
.bw .wbody>i.hero{{height:150px;background:linear-gradient(120deg,{BL},#7C3AED)}}
.ci{{position:absolute;top:520px;width:380px;height:380px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font:800 46px/1 "Montserrat",sans-serif;color:#fff}}
.ci i{{font-size:120px;font-style:normal;line-height:1}}
.mid{{position:absolute;left:0;right:0;top:620px;text-align:center;font:800 170px/1 "Montserrat",sans-serif;color:#111}}
.mid span{{display:inline-block;padding:20px 40px;border-radius:40px;background:{Y};box-shadow:0 0 60px rgba(255,193,7,.7)}}
.sheet{{position:absolute;left:16px;right:16px;bottom:16px;padding:34px 30px 40px;border-radius:40px 40px 42px 42px;background:#fff;text-align:center}}
.sheet b{{display:block;font:800 36px/1.15 "Montserrat",sans-serif;color:#111}}
.sheet small{{display:block;margin:12px 0 26px;font:600 26px/1.2 "Inter",sans-serif;color:#3A3A3A}}
.sheet span{{display:inline-block;padding:20px 60px;border-radius:999px;background:{BL};color:#fff;font:800 34px/1 "Montserrat",sans-serif}}
.dev{{position:absolute;left:60px;right:60px;display:flex;justify-content:center;gap:18px}}
.dev>span{{display:inline-flex;align-items:center;gap:10px;padding:18px 24px;border-radius:999px;background:#fff;color:#111;font:800 30px/1 "Montserrat",sans-serif}}
.vs{{position:absolute;left:90px;right:90px;padding:30px 34px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.vs.hl{{box-shadow:inset 0 0 0 4px {Y}}}
.vs b{{display:block;font:800 44px/1 "Montserrat",sans-serif;color:#fff;margin-bottom:14px}}
.vs p{{font:600 32px/1.3 "Inter",sans-serif;color:#D8D8E0}}
.endpa{{position:absolute;left:90px;top:200px;width:420px}}
.pas{{position:absolute;right:30px;top:360px;height:960px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tagl{{position:absolute;left:70px;top:400px;width:600px;font:800 58px/1.1 "Montserrat",sans-serif;color:#fff}}
.tagl em{{font-style:normal;color:{Y}}}
.qr2{{position:absolute;left:90px;top:760px;width:340px;padding:20px 20px 14px;border-radius:30px;background:#fff;text-align:center}}
.qr2 img{{width:100%;display:block}}
.qr2 b{{display:block;margin-top:8px;font:800 24px/1.15 "Montserrat",sans-serif;color:#1F1F1F}}
"""
APPS = [('🗺️', '#1E8E5A', 'Mapas'), ('💬', '#25A55F', 'Chat'), ('📷', '#5B5B66', 'Cámara'), ('🎵', '#E5484D', 'Música'),
        ('🏦', '#3B82F6', 'Banco'), ('🛵', '#F97316', 'Domicilios'), ('☀️', '#0EA5E9', 'Clima'), ('📅', '#7C3AED', 'Agenda')]

def home(mys_id, icon=False, reveal=None, generic=False):
    tiles = ''.join(f'<div><i style="background:{c}">{e}</i>{t}</div>' for e, c, t in APPS)
    if reveal:
        inner = f'?<img id="{reveal}" src="assets/brand/pascal-sign-logo.webp" alt="" style="position:absolute">'
    else:
        inner = '<img src="assets/brand/pascal-sign-logo.webp" alt="">' if icon else '?'
    if generic:
        inner, label = '⭐', 'Tu negocio'
    else:
        label = 'Pascal Sign' if icon else ''
    return f'<div class="hg">{tiles}<div><i id="{mys_id}" class="mys" style="position:relative">{inner}</i>{label}</div></div>'

S = []
S.append(('w01', 'dk', .35, """
#X-t{top:150px;font-size:74px}
#X-ph{left:90px;top:440px;width:500px;height:920px}
#X-c{left:620px;right:50px;top:560px}
""", '<h1 id="X-t" class="q">Está en mi celular…<br><em>pero no de una tienda</em></h1>'
 + f'<div id="X-ph" class="ph"><div class="in">{home("X-my")}</div></div>'
 + '<div id="X-c" class="chk"><div id="X-k0" class="ok"><i>✅</i>Tiene su ícono</div><div id="X-k1" class="ok"><i>✅</i>Funciona sin internet</div><div id="X-k2" class="no"><i>🚫</i>Nunca la descargué de una tienda</div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,scale:1.3,duration:.45,ease:"power3.out"}},.05);
tl.from("#X-ph",{{opacity:0,y:150,duration:.5,ease:"power3.out"}},.12);
tl.from("#X-my",{{scale:.2,rotation:-30,duration:.5,ease:"back.out(3)"}},{s + d * .08:.2f});
tl.to("#X-my",{{scale:1.15,duration:.2,yoyo:true,repeat:3}},{s + d * .2:.2f});
tl.from("#X-k0",{{opacity:0,x:120,duration:.35,ease:"back.out(2)"}},{s + d * .25:.2f});
tl.from("#X-k1",{{opacity:0,x:120,duration:.35,ease:"back.out(2)"}},{s + d * .42:.2f});
tl.from("#X-k2",{{opacity:0,scale:1.6,duration:.35,ease:"power4.in"}},{s + d * .72:.2f});"""))

S.append(('w02', 'dk', .3, """
#X-t{top:260px;font-size:74px}
#X-b{top:560px}
#X-s{top:960px}
""", LOCK + '<h1 id="X-t" class="q">No es un truco.<br>Es una…</h1><p id="X-b" class="big">PWA</p>'
 + '<p id="X-s" class="sub">En un minuto entiendes <em>qué es</em></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-b",{{opacity:0,scale:.3,duration:.5,ease:"back.out(2.4)"}},{s + d * .18:.2f});
tl.to("#X-b",{{scale:1.06,duration:.25,yoyo:true,repeat:1}},{s + d * .3:.2f});
tl.from("#X-s",{{opacity:0,y:30,duration:.4,ease:"power3.out"}},{s + d * .42:.2f});
tl.from("#X-lk",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},{s + d * .72:.2f});
tl.to("#X-lk",{{scale:1.08,duration:.2,yoyo:true,repeat:3}},{s + d * .8:.2f});"""))

items = [('🛵', 'Pedir un domicilio'), ('💳', 'Pagar'), ('✍️', 'Firmar un documento')]
S.append(('w03', 'dk', .3, """
#X-t{top:200px;font-size:72px}
#X-p{top:420px}
#X-l{top:600px}
""", LOCK + '<h1 id="X-t" class="q">¿Qué es una <em>aplicación</em>?</h1>'
 + '<p id="X-p" class="pill y"><span style="font-size:34px">Un programa que hace una tarea por ti</span></p><div id="X-l" class="cfl">'
 + ''.join(f'<div id="X-i{k}"><i>{e}</i><b>{t}</b></div>' for k, (e, t) in enumerate(items)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-p",{{opacity:0,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .2:.2f});
""" + ''.join(f'tl.from("#X-i{k}",{{opacity:0,x:{-180 if k % 2 == 0 else 180},duration:.35,ease:"power3.out"}},{s + d * f:.2f});\n' for k, f in enumerate([.5, .62, .74]))))

S.append(('w04', 'dk', .3, """
#X-t{top:200px;font-size:76px}
#X-a{top:410px}
#X-b{top:640px}
#X-c{top:870px}
""", LOCK + '<h1 id="X-t" class="q">Apps <em>nativas</em></h1>'
 + f'<div id="X-a" class="card"><b>🏪 Se descargan de una tienda</b><s><u id="X-u0" style="width:100%;background:{BL}"></u></s><small>Descargando…</small></div>'
 + f'<div id="X-b" class="card"><b>💾 Ocupan espacio</b><s><u id="X-u1" style="width:88%;background:{RD}"></u></s><small>Almacenamiento casi lleno</small></div>'
 + '<div id="X-c" class="card"><b>🔄 Piden actualizarse</b><small>Hay una actualización disponible</small></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-a",{{opacity:0,y:60,duration:.4,ease:"power3.out"}},{s + d * .2:.2f});
tl.from("#X-u0",{{width:"0%",duration:1.1,ease:"power1.inOut"}},{s + d * .24:.2f});
tl.from("#X-b",{{opacity:0,y:60,duration:.4,ease:"power3.out"}},{s + d * .45:.2f});
tl.from("#X-u1",{{width:"20%",duration:.9,ease:"power2.out"}},{s + d * .48:.2f});
tl.from("#X-c",{{opacity:0,y:60,duration:.4,ease:"power3.out"}},{s + d * .72:.2f});
tl.to("#X-c",{{rotation:1.5,duration:.1,yoyo:true,repeat:5}},{s + d * .82:.2f});"""))

S.append(('w05', 'dk', .3, """
#X-t{top:200px;font-size:76px}
#X-br{top:380px}
#X-c{left:100px;right:100px;top:880px}
""", LOCK + '<h1 id="X-t" class="q">Páginas <em>web</em></h1>'
 + '<div id="X-br" class="bw"><div class="ub">◀ ▶ <u>🔒 tunegocio.com</u></div><div class="wbody"><i class="hero"></i><i></i><i style="width:70%"></i></div></div>'
 + '<div id="X-c" class="chk"><div id="X-k0" class="ok"><i>✅</i>Sin instalar nada</div><div id="X-k1" class="no"><i>❌</i>No se queda en tu pantalla</div><div id="X-k2" class="no"><i>📵</i>Sin internet, no carga</div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-br",{{opacity:0,scale:.8,duration:.45,ease:"back.out(1.8)"}},.15);
tl.from("#X-k0",{{opacity:0,x:-120,duration:.35,ease:"back.out(2)"}},{s + d * .3:.2f});
tl.from("#X-k1",{{opacity:0,x:120,duration:.35,ease:"back.out(2)"}},{s + d * .55:.2f});
tl.from("#X-k2",{{opacity:0,x:-120,duration:.35,ease:"back.out(2)"}},{s + d * .78:.2f});"""))

S.append(('w06', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-a{left:90px;background:#1F3A8A}
#X-b{right:90px;background:#6D28D9}
#X-s{top:1060px}
""", LOCK + '<h1 id="X-t" class="q">Lo mejor <em>de las dos</em></h1>'
 + '<div id="X-a" class="ci"><i>📱</i>App</div><div id="X-b" class="ci"><i>🌐</i>Web</div>'
 + '<p id="X-m" class="mid"><span>PWA</span></p>'
 + '<p id="X-s" class="sub">Aplicación web <em>progresiva</em>:<br>una web que se instala<br>y se comporta como app</p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-a",{{opacity:0,x:-200,duration:.45,ease:"power3.out"}},.1);
tl.from("#X-b",{{opacity:0,x:200,duration:.45,ease:"power3.out"}},.1);
tl.to("#X-a",{{x:160,opacity:0,scale:.6,duration:.5,ease:"power2.in"}},{s + d * .22:.2f});
tl.to("#X-b",{{x:-160,opacity:0,scale:.6,duration:.5,ease:"power2.in"}},{s + d * .22:.2f});
tl.from("#X-m",{{opacity:0,scale:.2,duration:.5,ease:"back.out(2.6)"}},{s + d * .3:.2f});
tl.from("#X-s",{{opacity:0,y:40,duration:.45,ease:"power3.out"}},{s + d * .55:.2f});"""))

S.append(('w07', 'dk', .3, """
#X-t{top:150px;font-size:66px}
#X-ph{left:240px;top:330px;width:600px;height:1060px}
""", '<h1 id="X-t" class="q">Así se <em>instala</em></h1>'
 + '<div id="X-ph" class="ph"><div class="in" style="background:#F4F4F6"><div class="bw" style="left:0;right:0;top:0;border-radius:0;box-shadow:none"><div class="ub" style="font-size:26px">🔒 <u>tunegocio.com</u> ⋮</div><div class="wbody"><i class="hero"></i><i></i><i style="width:60%"></i></div></div>'
 + '<div id="X-sh" class="sheet"><b>📲 Agregar a la pantalla de inicio</b><small>Se abrirá como una aplicación</small><span id="X-bt">Instalar</span></div>'
 + f'<div id="X-hm" class="in" style="inset:0;opacity:0">{home("X-my", generic=True)}</div></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ph",{{opacity:0,y:150,duration:.5,ease:"power3.out"}},.1);
tl.from("#X-sh",{{y:500,opacity:0,duration:.5,ease:"power3.out"}},{s + d * .2:.2f});
tl.to("#X-bt",{{scale:.88,duration:.12,yoyo:true,repeat:1}},{s + d * .5:.2f});
tl.to("#X-hm",{{opacity:1,duration:.4}},{s + d * .62:.2f});
tl.to("#X-sh",{{opacity:0,duration:.25}},{s + d * .56:.2f});
tl.from("#X-my",{{scale:0,rotation:-40,duration:.5,ease:"back.out(3)"}},{s + d * .66:.2f});
tl.to("#X-my",{{scale:1.15,duration:.2,yoyo:true,repeat:3}},{s + d * .82:.2f});"""))

S.append(('w08', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-c{left:100px;right:100px;top:410px}
#X-d{top:1010px}
""", '<h1 id="X-t" class="q">Lo que <em>gana</em></h1>'
 + '<div id="X-c" class="chk"><div id="X-k0" class="ok"><i>⛶</i>Pantalla completa</div><div id="X-k1" class="ok"><i>📶</i>Puede funcionar sin conexión</div><div id="X-k2" class="ok"><i>🔄</i>Se actualiza sola</div></div>'
 + '<div id="X-d" class="dev"><span id="X-d0">🤖 Android</span><span id="X-d1">🍎 iPhone</span><span id="X-d2">💻 Computador</span></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-k{k}",{{opacity:0,x:{-140 if k % 2 == 0 else 140},duration:.35,ease:"back.out(2)"}},{s + d * f:.2f});\n' for k, f in enumerate([.02, .17, .4]))
 + ''.join(f'tl.from("#X-d{k}",{{opacity:0,y:50,scale:.6,duration:.35,ease:"back.out(2.2)"}},{s + d * f:.2f});\n' for k, f in enumerate([.55, .64, .73]))))

S.append(('w09', 'dk', .3, """
#X-t{top:200px;font-size:70px}
#X-a{top:430px}
#X-b{top:760px}
""", '<h1 id="X-t" class="q">¿Cuándo <em>no</em> conviene?</h1>'
 + '<div id="X-a" class="vs"><b>📱 Nativa</b><p>Si necesitas funciones muy específicas del teléfono</p></div>'
 + '<div id="X-b" class="vs hl"><b>⚡ PWA</b><p>Suficiente para muchos negocios y más sencilla de mantener</p></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-a",{{opacity:0,x:-200,duration:.45,ease:"power3.out"}},{s + d * .2:.2f});
tl.from("#X-b",{{opacity:0,x:200,duration:.45,ease:"power3.out"}},{s + d * .6:.2f});
tl.to("#X-b",{{scale:1.04,duration:.2,yoyo:true,repeat:1}},{s + d * .85:.2f});"""))

S.append(('w10', 'dk', .3, """
#X-t{top:180px;font-size:76px}
#X-ph{left:290px;top:400px;width:500px;height:900px}
#X-p{top:1340px}
""", '<div id="X-ul" class="unl"><span>🔓 La app del principio</span></div><h1 id="X-t" class="q">Es <em>Pascal Sign</em></h1>'
 + f'<div id="X-ph" class="ph"><div class="in">{home("X-my", reveal="X-rv")}</div></div>'
 + '<p id="X-p" class="pill w"><span style="font-size:32px">✍️ Firma tus PDF · sin tienda</span></p>',
 lambda D, s, d: f"""tl.from("#X-ul",{{opacity:0,scale:.5,duration:.4,ease:"back.out(2.5)"}},.05);
tl.from("#X-ph",{{opacity:0,y:150,duration:.5,ease:"power3.out"}},.1);
tl.to("#X-my",{{rotation:360,scale:1.2,duration:.55,ease:"back.out(2)"}},{s + d * .16:.2f});
tl.from("#X-rv",{{opacity:0,scale:.2,duration:.4,ease:"back.out(2.4)"}},{s + d * .2:.2f});
tl.from("#X-t",{{opacity:0,scale:1.4,duration:.4,ease:"power3.out"}},{s + d * .22:.2f});
tl.from("#X-p",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .5:.2f});"""))

S.append(('w11', 'qx', 2.6, """
#X-fl{opacity:0}
""", '<div id="X-rs" class="rays" style="opacity:0"></div>'
 + '<img id="X-pa" class="endpa" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
 + '<p id="X-tg" class="tagl">Tu propia aplicación, <em>a tu medida</em></p>'
 + '<div id="X-qr" class="qr2"><img src="assets/brand/qr-desarrollos.svg" alt=""><b>pascalia.lat/desarrollos</b></div>'
 + '<img id="X-ps" class="pas" src="assets/img/pascal-senala.webp" alt="" data-layout-allow-overflow>'
 + '<p id="X-ak" class="pill w" style="top:1220px"><span style="font-size:27px">📤 Compártelo con quien cree que toda app viene de una tienda</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-pa",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},.1);
tl.from("#X-tg",{{opacity:0,x:-80,duration:.45,ease:"power3.out"}},{s + d * .08:.2f});
tl.from("#X-ps",{{opacity:0,x:300,duration:.55,ease:"back.out(1.4)"}},{s + d * .12:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .35:.2f});
tl.from("#X-ak",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .62:.2f});"""))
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
        js = jsf(D, s, d)
        html = page(cid, (CSS + css).replace('X-', f'{X}-'), BG[bg] + body.replace('X-', f'{X}-') + caps, js.replace('X-', f'{X}-') + cj)
        html = html.replace('.cap{position:absolute;left:70px;right:70px;bottom:250px;', '.cap{position:absolute;left:70px;right:70px;bottom:250px;')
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
