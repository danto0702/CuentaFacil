# Builds "MesaViva: el antojo que no alcanzas a vender": the customer decides in seconds, the waiter is busy, the craving is
# gone. Example (owner's premise, presented as an illustration, not a measurement): 10 tables × 5 turns/day × $4.000 water
# = $200.000/day = $4.000.000 in a month with 20 service days. MesaViva features from pascalia.lat/mesaviva (order from
# the table by NFC chip or QR without installing, waiter approves, kitchen and till see it at once). The page says it is
# in development, so the CTA invites the first restaurants. Same visual system as videos/firma-garabato.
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

Y = '#FFC107'; RD = '#E5484D'; GR = '#25A55F'; BL = '#4FC3F7'
GLASS = lambda w, extra='': (f'<svg viewBox="0 0 90 220" style="width:{w * 3 // 4}px;height:{w * 11 // 6}px" {extra}>'
                             '<rect x="32" y="4" width="26" height="18" rx="4" fill="#1E88E5"/><path d="M34 22 H56 V40 C56 52 74 58 74 76 V204 Q74 216 62 216 H28 Q16 216 16 204 V76 C16 58 34 52 34 40 Z" fill="rgba(79,195,247,.22)" stroke="#BFE9FB" stroke-width="5" stroke-linejoin="round"/>'
                             '<path d="M19 100 H71 V204 Q71 212 62 212 H28 Q19 212 19 204 Z" fill="rgba(79,195,247,.55)"/><rect x="16" y="118" width="58" height="44" fill="#FFFFFF" opacity=".9"/><text x="45" y="146" text-anchor="middle" style="font:800 15px Montserrat,sans-serif" fill="#0D47A1">AGUA</text></svg>')
CSS = fg.CSS + f"""
.tag2{{position:absolute;padding:10px 20px;border-radius:999px;font:800 28px/1 "Montserrat",sans-serif}}
.money{{position:absolute;left:0;right:0;text-align:center;font:800 130px/1 "Montserrat",sans-serif;color:{RD};text-shadow:0 0 40px rgba(229,72,77,.45);font-variant-numeric:tabular-nums;letter-spacing:-.03em}}
.money small{{display:block;margin-top:10px;font:800 46px/1 "Montserrat",sans-serif;color:#E6E6E6}}
.gl{{position:absolute}}
.who{{position:absolute;text-align:center;font-size:190px;line-height:1}}
.who small{{display:block;margin-top:14px;font:800 34px/1.1 "Montserrat",sans-serif;color:#fff}}
.bub{{position:absolute;padding:24px 30px;border-radius:30px 30px 30px 6px;background:#fff;color:#1F1F1F;font:800 40px/1.15 "Montserrat",sans-serif;box-shadow:0 16px 30px -10px rgba(0,0,0,.6)}}
.bub.r{{border-radius:30px 30px 6px 30px}}
.busy{{position:absolute;padding:12px 22px;border-radius:999px;background:{RD};color:#fff;font:800 32px/1 "Montserrat",sans-serif}}
.clock{{position:absolute;left:340px;top:420px;width:400px;height:400px;border-radius:50%;background:#16161B;box-shadow:inset 0 0 0 14px #2A2A33,0 0 0 6px {RD},0 0 80px rgba(229,72,77,.35)}}
.clock b{{position:absolute;left:0;right:0;top:150px;text-align:center;font:800 100px/1 "Montserrat",sans-serif;color:#fff;font-variant-numeric:tabular-nums}}
.clock small{{position:absolute;left:0;right:0;top:268px;text-align:center;font:800 32px/1 "Montserrat",sans-serif;color:#CFCFCF}}
.hand{{position:absolute;left:196px;top:46px;width:8px;height:154px;border-radius:4px;background:{RD};transform-origin:4px 154px}}
.tables{{position:absolute;left:70px;right:70px;top:460px;display:grid;grid-template-columns:repeat(5,1fr);gap:22px}}
.tables div{{position:relative;height:200px;border-radius:30px;background:#5A3A22;box-shadow:inset 0 -10px 0 rgba(0,0,0,.25),0 14px 24px -12px rgba(0,0,0,.7);display:grid;place-items:center;font:800 30px/1 "Montserrat",sans-serif;color:#F3E2C7}}
.tables .w{{position:absolute;left:50%;top:-30px;margin-left:-28px}}
.tables .p{{position:absolute;left:0;right:0;bottom:-44px;text-align:center;font:800 26px/1 "Montserrat",sans-serif;color:{RD}}}
.x5{{position:absolute;left:0;right:0;text-align:center}}
.x5 span{{display:inline-flex;align-items:center;gap:14px;padding:18px 34px;border-radius:999px;background:{Y};color:#111;font:800 44px/1 "Montserrat",sans-serif}}
.eqx{{position:absolute;left:60px;right:60px;text-align:center;font:800 70px/1.1 "Montserrat",sans-serif;color:#fff}}
.eqx em{{font-style:normal;color:{Y}}}
.eqr{{position:absolute;left:0;right:0;text-align:center;font:800 96px/1 "Montserrat",sans-serif;color:{RD};font-variant-numeric:tabular-nums}}
.eqr small{{display:block;margin-top:12px;font:800 38px/1 "Montserrat",sans-serif;color:#CFCFCF}}
.extras{{position:absolute;left:80px;right:80px;top:520px;display:grid;gap:26px}}
.extras div{{display:flex;align-items:center;gap:26px;padding:28px 34px;border-radius:32px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.extras i{{flex:none;font-size:80px;font-style:normal;line-height:1}}
.extras b{{font:800 46px/1.1 "Montserrat",sans-serif;color:#fff}}
.extras em{{margin-left:auto;font:800 38px/1 "Montserrat",sans-serif;color:{RD};font-style:normal}}
.tbl{{position:absolute;left:90px;right:90px;top:980px;height:260px;border-radius:40px;background:#5A3A22;box-shadow:inset 0 -14px 0 rgba(0,0,0,.25)}}
.nfc{{position:absolute;left:140px;top:1030px;width:260px;height:150px;border-radius:24px;background:#111;box-shadow:inset 0 0 0 4px {Y};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#fff;font:800 28px/1.1 "Montserrat",sans-serif;text-align:center}}
.nfc b{{color:{Y};font-size:32px}}
.phn{{position:absolute;left:520px;top:420px;width:400px;height:760px;border-radius:60px;background:#0E0E12;box-shadow:inset 0 0 0 12px #2A2A33,0 40px 80px -30px rgba(0,0,0,.8);overflow:hidden}}
.phn .sc{{position:absolute;inset:12px;border-radius:48px;background:#FFF8E1;padding:80px 24px 24px;color:#1F1F1F}}
.phn .hdr{{display:flex;align-items:center;gap:12px;font:800 26px/1 "Montserrat",sans-serif;margin-bottom:18px}}
.phn .hdr img{{width:46px;height:46px;border-radius:12px}}
.it{{display:flex;align-items:center;justify-content:space-between;padding:18px;border-radius:18px;background:#fff;box-shadow:inset 0 0 0 2px #E9E9E9;margin-bottom:14px;font:800 26px/1.1 "Montserrat",sans-serif}}
.it small{{display:block;margin-top:4px;font:700 22px/1 "Inter",sans-serif;color:#5C5C5C}}
.it button{{border:0;padding:12px 18px;border-radius:999px;background:{Y};font:800 22px/1 "Montserrat",sans-serif;color:#111}}
.it.hot{{box-shadow:inset 0 0 0 4px {Y}}}
.sent{{margin-top:16px;padding:18px;border-radius:18px;background:{GR};color:#fff;text-align:center;font:800 26px/1 "Montserrat",sans-serif}}
.flow{{position:absolute;left:70px;right:70px;top:470px;display:grid;gap:22px}}
.flow>div{{display:flex;align-items:center;gap:26px;padding:26px 32px;border-radius:30px;background:#16161B;box-shadow:inset 0 0 0 3px #2E2E36}}
.flow i{{flex:none;width:96px;height:96px;border-radius:50%;background:{Y};display:grid;place-items:center;font-size:52px;font-style:normal}}
.flow b{{font:800 44px/1.1 "Montserrat",sans-serif;color:#fff}}
.flow small{{display:block;margin-top:6px;font:700 28px/1.2 "Inter",sans-serif;color:#BFBFC6}}
.mvlg{{position:absolute;left:390px;top:160px;width:300px;height:300px;border-radius:70px;box-shadow:0 0 0 5px {Y},0 0 90px rgba(255,193,7,.55)}}
.dev{{position:absolute;left:0;right:0;top:500px;text-align:center}}
.dev span{{display:inline-flex;align-items:center;gap:12px;padding:16px 30px;border-radius:999px;background:#16161B;box-shadow:inset 0 0 0 3px {Y};color:#fff;font:800 34px/1 "Montserrat",sans-serif}}
.qr{{position:absolute;left:370px;top:600px;width:340px;padding:22px 22px 16px;border-radius:30px;background:#fff;text-align:center}}
.qr img{{width:100%;display:block}}
.qr b{{display:block;margin-top:8px;font:800 28px/1.1 "Montserrat",sans-serif;color:#1F1F1F}}
.qr small{{display:block;margin-top:6px;font:700 24px/1.1 "Inter",sans-serif;color:#8A6100}}
"""

S = []
S.append(('m01', 'dk', .3, """
#X-t{top:230px;font-size:72px}
#X-g{left:450px;top:400px}
#X-n{top:1000px}
""", '<h1 id="X-t" class="q">Lo que pierdes por<br>una <em>botella de agua</em></h1>'
 + f'<div id="X-g" class="gl">{GLASS(240)}</div>'
 + '<p id="X-n" class="money"><span id="X-v">$0</span><small>al mes sin vender</small></p>',
 lambda D, s, d: f"""const X_n={{v:0}};
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-g",{{opacity:0,scale:.4,duration:.45,ease:"back.out(2)"}},.15);
tl.from("#X-n",{{opacity:0,duration:.3}},{s + d * .2:.2f});
tl.to(X_n,{{v:4000000,duration:1.6,ease:"power2.out",onUpdate:()=>{{document.querySelector("#X-v").textContent="$"+Math.round(X_n.v).toLocaleString("es-CO")}}}},{s + d * .2:.2f});
tl.to("#X-g",{{rotation:-12,duration:.12,yoyo:true,repeat:5}},{s + d * .75:.2f});"""))

S.append(('m02', 'dk', .3, """
#X-t{top:220px;font-size:76px}
#X-c{left:110px;top:560px}
#X-b{left:90px;top:440px}
#X-w{left:650px;top:640px}
#X-bz{left:640px;top:600px}
""", '<h1 id="X-t" class="q">Decide en <em>segundos</em></h1>'
 + '<div id="X-c" class="who">🙋<small>Tu cliente</small></div><div id="X-b" class="bub" data-layout-allow-overlap>¿Me traes una botella de agua? 💧</div>'
 + '<div id="X-w" class="who">🏃‍♀️<small>La mesera</small></div><span id="X-bz" class="busy" data-layout-allow-overlap>Ocupada · 3 mesas</span>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-c",{{opacity:0,x:-200,duration:.4,ease:"power3.out"}},{s + d * .15:.2f});
tl.from("#X-b",{{opacity:0,scale:.3,transformOrigin:"10% 100%",duration:.35,ease:"back.out(2.5)"}},{s + d * .35:.2f});
tl.from("#X-w",{{opacity:0,x:200,duration:.4,ease:"power3.out"}},{s + d * .6:.2f});
tl.from("#X-bz",{{opacity:0,scale:.5,duration:.3,ease:"back.out(2.5)"}},{s + d * .75:.2f});
tl.to("#X-w",{{x:-30,duration:.3,yoyo:true,repeat:3,ease:"sine.inOut"}},{s + d * .65:.2f});"""))

S.append(('m03', 'dk', .3, """
#X-t{top:220px;font-size:72px}
#X-b{left:150px;top:900px}
#X-g{left:800px;top:560px}
""", '<h1 id="X-t" class="q">Y el antojo<br><em>se fue</em></h1>'
 + '<div id="X-ck" class="clock"><div id="X-hd" class="hand"></div><b id="X-m">0:00</b><small>minutos</small></div>'
 + '<div id="X-b" class="bub r">«No, tranquila… así estamos bien»</div>'
 + f'<div id="X-g" class="gl" style="opacity:.9">{GLASS(140)}</div>',
 lambda D, s, d: f"""const X_n={{v:0}};
tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-ck",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},.1);
tl.to(X_n,{{v:7,duration:{d * .55:.2f},ease:"power1.in",onUpdate:()=>{{const m=Math.floor(X_n.v),sec=Math.floor((X_n.v-m)*60);document.querySelector("#X-m").textContent=m+":"+String(sec).padStart(2,"0")}}}},{s:.2f});
tl.to("#X-hd",{{rotation:2520,duration:{d * .55:.2f},ease:"power1.in"}},{s:.2f});
tl.from("#X-b",{{opacity:0,scale:.4,duration:.4,ease:"back.out(2.2)"}},{s + d * .68:.2f});
tl.to("#X-g",{{opacity:.15,scale:.7,duration:.5}},{s + d * .78:.2f});"""))

S.append(('m04', 'dk', .3, """
#X-t{top:220px;font-size:72px}
#X-x{top:1030px}
""", '<h1 id="X-t" class="q">Un ejemplo:<br><em>10 mesas</em></h1>'
 + '<div class="tables">' + ''.join(f'<div id="X-t{j}x">Mesa {j + 1}</div>' for j in range(10)) + '</div>'
 + '<p id="X-x" class="x5"><span>🔁 Cada una se ocupa ~5 veces al día</span></p>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-t{j}x",{{opacity:0,scale:.4,duration:.25,ease:"back.out(2.2)"}},{s + d * (.2 + j * .04):.2f});\n' for j in range(10))
 + f'tl.from("#X-x",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2.2)"}},{s + d * .65:.2f});'))

S.append(('m05', 'dk', .3, """
#X-t{top:190px;font-size:56px}
""", '<h1 id="X-t" class="q">Una botella de agua de <em>$4.000</em><br>que nadie alcanzó a pedir</h1>'
 + '<div class="tables">' + ''.join(f'<div>Mesa {j + 1}<span id="X-w{j}x" class="w">{GLASS(56)}</span><span id="X-p{j}x" class="p">✕ $4.000</span></div>' for j in range(10)) + '</div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
""" + ''.join(f'tl.from("#X-w{j}x",{{opacity:0,y:-40,duration:.25,ease:"back.out(2)"}},{s + d * (.3 + j * .04):.2f});tl.from("#X-p{j}x",{{opacity:0,duration:.2}},{s + d * (.6 + j * .03):.2f});\n' for j in range(10))))

S.append(('m06', 'dk', .3, """
#X-e1{top:240px}
#X-r1{top:500px}
#X-e2{top:820px;font-size:58px}
#X-r2{top:960px}
""", '<p id="X-e1" class="eqx">10 mesas × 5 veces<br>× <em>$4.000</em></p>'
 + '<p id="X-r1" class="eqr" style="color:#FFC107">$200.000<small>al día sin facturar</small></p>'
 + '<p id="X-e2" class="eqx">× 20 días de servicio</p>'
 + '<p id="X-r2" class="eqr"><span id="X-v">$0</span><small>al mes</small></p>',
 lambda D, s, d: f"""const X_n={{v:0}};
tl.from("#X-e1",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},{s:.2f});
tl.from("#X-r1",{{opacity:0,scale:.6,duration:.45,ease:"back.out(2)"}},{s + d * .3:.2f});
tl.from("#X-e2",{{opacity:0,y:30,duration:.35}},{s + d * .55:.2f});
tl.from("#X-r2",{{opacity:0,duration:.3}},{s + d * .7:.2f});
tl.to(X_n,{{v:4000000,duration:1.2,ease:"power2.out",onUpdate:()=>{{document.querySelector("#X-v").textContent="$"+Math.round(X_n.v).toLocaleString("es-CO")}}}},{s + d * .7:.2f});"""))

S.append(('m07', 'dk', .3, """
#X-t{top:230px;font-size:74px}
""", '<h1 id="X-t" class="q">Y eso con<br><em>un solo producto</em></h1>'
 + '<div class="extras"><div id="X-x1"><i>🍰</i><b>El postre</b><em>sin contar</em></div><div id="X-x2"><i>🍺</i><b>La otra cerveza</b><em>sin contar</em></div><div id="X-x3"><i>☕</i><b>El café del final</b><em>sin contar</em></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from("#X-x1",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .4:.2f});
tl.from("#X-x2",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .55:.2f});
tl.from("#X-x3",{{opacity:0,x:-160,duration:.35,ease:"power3.out"}},{s + d * .7:.2f});"""))

S.append(('m08', 'dk', .3, """
#X-t{top:200px;font-size:70px}
""", '<h1 id="X-t" class="q">Pide justo<br>cuando le <em>provoca</em></h1>'
 + '<div class="tbl"></div><div id="X-nf" class="nfc"><b>Mesa 7</b>Toca aquí con tu celular</div>'
 + '<div id="X-ph" class="phn"><div class="sc"><div class="hdr"><img src="assets/brand/mesaviva-logo.webp" alt="">MesaViva · Mesa 7</div>'
 + '<div id="X-i1" class="it"><div>Botella de agua<small>$4.000</small></div><button>Pedir</button></div>'
 + '<div class="it"><div>Limonada<small>Bebidas</small></div><button>Pedir</button></div>'
 + '<div class="it"><div>Postre del día<small>Postres</small></div><button>Pedir</button></div>'
 + '<div id="X-ok" class="sent">✓ Pedido enviado al mesero</div></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(".tbl,#X-nf",{{opacity:0,y:120,duration:.45,ease:"power3.out"}},.1);
tl.to("#X-nf",{{scale:1.08,duration:.2,yoyo:true,repeat:3}},{s + d * .2:.2f});
tl.from("#X-ph",{{opacity:0,y:300,duration:.5,ease:"back.out(1.4)"}},{s + d * .3:.2f});
tl.set("#X-i1",{{className:"it hot"}},{s + d * .55:.2f});
tl.from("#X-ok",{{opacity:0,scale:.6,duration:.35,ease:"back.out(2.2)"}},{s + d * .65:.2f});"""))

S.append(('m09', 'dk', .3, """
#X-t{top:220px;font-size:70px}
#X-p{top:1150px}
""", '<h1 id="X-t" class="q">En el <em>mismo segundo</em></h1>'
 + '<div class="flow"><div id="X-f1"><i>📱</i><div><b>La mesa pide</b><small>sin levantar la mano</small></div></div>'
 + '<div id="X-f2"><i>✅</i><div><b>El mesero aprueba</b><small>tú decides si hace falta</small></div></div>'
 + '<div id="X-f3"><i>👨‍🍳</i><div><b>La cocina lo recibe</b><small>en pantalla o impreso</small></div></div>'
 + '<div id="X-f4"><i>💰</i><div><b>La caja lo ve</b><small>y factura electrónicamente</small></div></div></div>',
 lambda D, s, d: f"""tl.from("#X-t",{{opacity:0,y:-30,duration:.4,ease:"back.out(2)"}},.05);
tl.from(["#X-f1","#X-f2","#X-f3","#X-f4"],{{opacity:0,x:-160,duration:.35,ease:"power3.out",stagger:{d * .12:.2f}}},{s + d * .05:.2f});"""))

S.append(('m10', 'qx', 2.6, """
#X-fl{opacity:0}
#X-ak{top:1110px}
#X-ak span{font-size:30px}
""", '<div id="X-rs" class="rays" style="opacity:0"></div><img id="X-lg" class="mvlg" src="assets/brand/mesaviva-logo.webp" alt="MesaViva">'
 + '<p id="X-dv" class="dev"><span>🔥 Cupos limitados · buscamos restaurantes</span></p>'
 + '<div id="X-qr" class="qr"><img src="assets/brand/qr-mesaviva.svg" alt=""><b>pascalia.lat/mesaviva</b><small>Cuéntanos de tu negocio</small></div>'
 + '<p id="X-ak" class="pill w"><span>📤 Mándaselo al dueño de tu restaurante favorito</span></p><div id="X-fl" class="flashw"></div>',
 lambda D, s, d: f"""tl.fromTo("#X-fl",{{opacity:1}},{{opacity:0,duration:.5,ease:"power2.out"}},0);
tl.to("#X-rs",{{opacity:1,duration:.6}},.1);tl.to("#X-rs",{{rotation:60,duration:{D:.2f},ease:"none"}},0);
tl.from("#X-lg",{{opacity:0,scale:.4,rotation:-12,duration:.55,ease:"back.out(1.8)"}},.1);
tl.from("#X-dv",{{opacity:0,y:30,duration:.4,ease:"back.out(2)"}},{s + d * .15:.2f});
tl.from("#X-qr",{{opacity:0,scale:.5,duration:.45,ease:"back.out(1.8)"}},{s + d * .4:.2f});
tl.from("#X-ak",{{opacity:0,y:40,scale:.6,duration:.4,ease:"back.out(2)"}},{s + d * .72:.2f});"""))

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
