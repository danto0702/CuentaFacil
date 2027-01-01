# Defines every brand piece (profiles, covers, banners, print, screens) and writes piezas.json for render.cjs.
# Print pieces are designed at 1 px = 1 mm and exported as vector PDF at 1:10 scale.
import re, io, json, os, segno
KIT = os.path.abspath('../../kit-marca-pascalia'); U = 'file://' + KIT
Y, G, C, W = '#FFC107', '#1F1F1F', '#FFF8E1', '#FFFFFF'
b = io.BytesIO(); segno.make('https://pascalia.lat', error='m').save(b, kind='svg', border=3, dark=G, light=W, xmldecl=False, svgns=True, omitsize=True); QR = b.getvalue().decode()
out = []
def piece(path, w, h, bg, html, pdf=False): out.append(dict(path=path, w=w, h=h, pdf=pdf, html=f'<div style="position:relative;width:{w}px;height:{h}px;overflow:hidden;background:{bg}">{html}</div>'))
img = lambda f, st: f'<img src="{U}/logos/{f}.svg" style="position:absolute;{st}">'
def fl(cx, cy, d, op=1, dark=False, rot=0): return img('flor-sobre-oscuro' if dark else 'flor', f'width:{d}px;left:{cx-d/2}px;top:{cy-d/2}px;opacity:{op};transform:rotate({rot}deg)')
def logo(x, y, w, dark=False, v=False, ax='left'):  # ax: left | center
    return img(f'logo-{"vertical" if v else "horizontal"}{"-blanco" if dark else ""}', f'width:{w}px;left:{x}px;top:{y}px;' + ('transform:translateX(-50%)' if ax == 'center' else ''))
def T(x, y, s, t, c=G, w=800, lh=1.08, mw=None, al='left', f='Montserrat'):
    return f'<div style="position:absolute;left:{x}px;top:{y}px;{f"width:{mw}px;" if mw else "white-space:nowrap;"}font:{w} {s}px/{lh} {f};letter-spacing:{"-.02em" if f=="Montserrat" else "0"};color:{c};text-align:{al}">{t}</div>'
mk = lambda t: f'<span class="mk">{t}</span>'
ye = lambda t: f'<span style="color:{Y}">{t}</span>'
def pill(x, y, s, t='pascalia.lat', bg=Y, c=G, tr=''): return f'<div style="position:absolute;left:{x}px;top:{y}px;background:{bg};color:{c};border-radius:999px;padding:{s*.42}px {s*.95}px;font:700 {s}px/1.15 Montserrat;white-space:nowrap;transform:{tr}">{t}</div>'
qr = lambda x, y, d: f'<div style="position:absolute;left:{x}px;top:{y}px;width:{d}px;border-radius:{d*.07}px;overflow:hidden">{QR}</div>'
def ico(n, x, y, d, c=G): return f'<div style="position:absolute;left:{x}px;top:{y}px;width:{d}px;height:{d}px;color:{c}">' + re.sub(r'<svg ', '<svg style="width:100%;height:100%" ', re.sub(r' (width|height)="[\d.]+"', '', open(f'{KIT}/iconos/svg/{n}.svg').read(), count=2), count=1) + '</div>'
TRI = 'Consultoría · Desarrollo · Capacitación'

# ---------- Profiles: the same image everywhere, in the size each network takes ----------
for net, s in dict(facebook=1080, instagram=1080, tiktok=1080, youtube=800, linkedin=800, x=800, whatsapp=1080, google=1080).items():
    piece(f'perfiles/perfil-{net}-{s}', s, s, G, fl(s/2, s/2, s*.66, dark=True))
piece('perfiles/perfil-alterno-claro-1080', 1080, 1080, C, fl(540, 540, 713))

# ---------- Covers ----------
w, h = 1702, 630
piece('portadas/portada-facebook-1702x630', w, h, C, fl(60, 560, 640, .55) + fl(1700, 70, 640, .55) + logo(w/2, 92, 300, ax='center') + T(291, 212, 76, f'Ideas que hacen {mk("florecer")}<br>tu organización', mw=1120, al='center') + T(291, 418, 30, TRI, '#5C5C5C', 500, mw=1120, al='center', f='Inter') + pill(w/2, 486, 30, tr='translateX(-50%)'))
w, h = 2256, 382
piece('portadas/portada-linkedin-2256x382', w, h, G, fl(330, 210, 760, .16, True) + T(820, 92, 70, f'Ideas que hacen {ye("florecer")}<br>tu organización', W) + T(822, 268, 30, TRI, '#CFCFCF', 500, f='Inter') + pill(1846, 150, 40))
w, h = 1500, 500
piece('portadas/portada-x-1500x500', w, h, C, fl(1370, 270, 640, .9) + T(440, 92, 74, f'Menos carga,<br>más {mk("resultados")}', G) + T(443, 272, 30, 'Tecnología e IA para tu organización', '#5C5C5C', 500, f='Inter') + pill(440, 340, 32))
w, h = 2560, 1440
piece('portadas/portada-youtube-2560x1440', w, h, G, fl(1280, 720, 1900, .13, True) + logo(1280, 575, 420, True, ax='center') + T(680, 716, 62, f'Aprende a usar la {ye("IA")} en tu trabajo', W, mw=1200, al='center') + T(680, 812, 32, 'Trucos cortos, explicados paso a paso', '#CFCFCF', 500, mw=1200, al='center', f='Inter'))
w, h = 1920, 1080
piece('portadas/portada-whatsapp-google-1920x1080', w, h, C, fl(1560, 620, 1180, .9) + logo(130, 130, 380) + T(126, 340, 112, f'Hablemos<br>de tu {mk("proyecto")}', mw=900) + T(132, 626, 40, TRI, '#5C5C5C', 500, f='Inter') + pill(130, 740, 46))
for i, (n, ic, dark) in enumerate([('servicios', 'briefcase', 0), ('cursos', 'cap', 1), ('productos', 'devices', 0), ('consejos', 'sparkle', 1), ('pascal', 'chat', 0), ('contacto', 'web', 1)]):
    piece(f'portadas/destacadas/destacada-{n}-1080x1920', 1080, 1920, G if dark else C, ico(ic, 390, 810, 300, Y if dark else G))
piece('portadas/miniatura-youtube-1280x720', 1280, 720, C, '<div style="position:absolute;right:0;top:0;width:500px;height:720px;background:#1F1F1F"></div>' + fl(1030, 360, 400, 1, True) + T(60, 150, 104, f'¿Tu IA te<br>respondió<br>{mk("mal")}?', G, lh=1.02) + pill(62, 540, 40, 'Hazle mejor la pregunta', G, W))
piece('portadas/portada-reel-1080x1920', 1080, 1920, C, fl(850, 1660, 980, .85) + logo(90, 300, 330) + T(86, 480, 142, f'3 tareas<br>que tu<br>{mk("celular")}<br>hace por ti', lh=1.04))

# ---------- Digital banners ----------
piece('banners/banner-web-1920x600', 1920, 600, G, fl(1530, 330, 980, 1, True) + T(140, 120, 88, f'Quítale trabajo<br>pesado a tu {ye("equipo")}', W) + T(144, 336, 34, 'Analizamos, desarrollamos y capacitamos.', '#CFCFCF', 400, f='Inter') + pill(140, 424, 34, 'Agenda una conversación'))
piece('banners/banner-728x90', 728, 90, C, logo(20, 25, 150) + T(205, 32, 22, f'Menos carga, más {mk("resultados")}') + pill(586, 28, 15))
piece('banners/banner-300x250', 300, 250, C, fl(258, 222, 165, .7) + logo(22, 22, 118) + T(21, 74, 28, f'Ideas que<br>hacen {mk("florecer")}') + pill(21, 186, 16))
piece('banners/banner-300x600', 300, 600, G, fl(215, 400, 310, 1, True) + logo(26, 32, 150, True) + T(25, 92, 37, f'Menos<br>carga, más<br>{ye("resultados")}', W) + pill(26, 536, 18))
piece('banners/anuncio-1080x1080', 1080, 1080, C, f'<div style="position:absolute;left:0;right:0;bottom:0;height:400px;background:{G}"></div>' + fl(830, 880, 330, 1, True) + logo(80, 80, 330) + T(76, 200, 116, f'Tu equipo<br>merece menos<br>{mk("papeleo")}', G) + pill(80, 850, 42))

# ---------- Print, 1 px = 1 mm ----------
piece('impresos/pasacalle-6x1m', 6000, 1000, G, fl(5660, 540, 1180, 1, True) + logo(260, 362, 1080, True) + f'<div style="position:absolute;left:1560px;top:220px;width:12px;height:560px;background:{Y}"></div>' + T(1790, 240, 245, f'Menos carga,<br>más {ye("resultados")}', W, lh=1.04) + pill(3950, 415, 110))
def pendon(n, w, body, bg): piece(f'impresos/{n}', w, 2000, bg, body, )
def marca(w): return fl(w*.72, 1330, 820, 1) + logo(90, 130, 500) + T(84, 330, 100*w/1000, f'Ideas<br>que hacen<br>{mk("florecer")}<br>tu organización', lh=1.08) + f'<div style="position:absolute;left:0;right:0;bottom:0;height:330px;background:{G}"></div>' + qr(90, 1725, 220) + T(360, 1752, 34, 'Conócenos en', '#CFCFCF', 500, f='Inter') + T(358, 1804, 78*w/1000, 'pascalia.lat', Y)
piece('impresos/pendon-marca-1x2m', 1000, 2000, C, marca(1000))
piece('impresos/rollup-85x200cm', 850, 2000, C, marca(850))
for n, t, ic, d, dark in (('consultoria', 'Encontra&shy;mos dónde se pierde el tiempo', 'compass', 'Revisamos tus procesos y datos, y trazamos una ruta realista.', 1), ('desarrollo', 'Creamos la herramienta que te hace falta', 'code', 'Sitios web, asistentes con IA y automatizaciones a tu medida.', 0), ('capacitacion', 'Aprende a usar la IA en tu trabajo', 'cap', 'Formación práctica, con ejemplos de tu propio oficio.', 1)):
    f, k = (W, Y) if dark else (G, G); nm = dict(consultoria='Consultoría', desarrollo='Desarrollo', capacitacion='Capacitación')[n]
    piece(f'impresos/pendon-{n}-1x2m', 1000, 2000, G if dark else C, ico(ic, 90, 150, 300, k) + T(96, 500, 46, nm, k if dark else '#8A6100', 700) + T(90, 590, 112, t.replace('&shy;', ''), f, lh=1.08, mw=840) + T(94, 1130, 46, d, '#CFCFCF' if dark else G, 500, 1.45, 760, f='Inter') +
          f'<div style="position:absolute;left:0;right:0;bottom:0;height:380px;background:{C if dark else G}"></div>' + logo(90, 1750, 400, not dark) + qr(690, 1700, 220))
piece('impresos/valla-8x4m', 8000, 4000, G, fl(6500, 2000, 3400, 1, True) + T(460, 480, 620, f'Menos carga,<br>más<br>{ye("resultados")}', W, lh=1.02) + logo(480, 3210, 1750, True) + pill(2700, 3235, 250))
bk = ''.join((fl(x*500+250 , y*400+200, 130) if (x+y) % 2 else logo(x*500+250, y*400+163, 330, ax='center')) for x in range(6) for y in range(5))
piece('impresos/fondo-de-prensa-3x2m', 3000, 2000, W, bk)
piece('impresos/aviso-fachada-4x1m', 4000, 1000, W, logo(2000, 208, 2150, ax='center') + f'<div style="position:absolute;left:0;right:0;bottom:0;height:70px;background:{Y}"></div>')
for p in out:
    if p['path'].startswith('impresos/'): p['pdf'] = True

# ---------- Screens ----------
piece('pantallas/fondo-escritorio-claro-2560x1440', 2560, 1440, C, fl(2080, 900, 1700, .8) + logo(150, 1230, 330))
piece('pantallas/fondo-escritorio-oscuro-2560x1440', 2560, 1440, G, fl(2080, 900, 1700, .2, True) + logo(150, 1230, 330, True))
piece('pantallas/fondo-celular-claro-1290x2796', 1290, 2796, C, fl(1010, 1880, 1750, .85) + logo(645, 2440, 420, ax='center').replace('left:645px', 'left:330px'))
piece('pantallas/fondo-celular-oscuro-1290x2796', 1290, 2796, G, fl(645, 1640, 900, 1, True))
# Product wallpapers, desktop (2560x1440) and phone (1290x2796). Phone art stays below the clock.
SM = f'{U}/sub-marcas'; NV = '#00285A'
def im2(f, cx, cy, w, st=''): return f'<img src="{SM}/{f}" style="position:absolute;width:{w}px;left:{cx}px;top:{cy}px;transform:translate(-50%,-50%);{st}">'
RING = dict(pascal=(.4976, .4956, .472, .479), heypascal=(.4935, .4928, .4708, .4742), cuentafacil=(.4944, .4928, .4709, .4741))  # white ring: center and radii, as a share of the image
def circ(n, cx, cy, d):
    x, y, rx, ry = RING[n]; s = d / 2 / ry; w = 2 * rx * s
    return f'<div style="position:absolute;left:{cx-w/2}px;top:{cy-d/2}px;width:{w}px;height:{d}px;border-radius:50%;overflow:hidden"><img src="{SM}/{n}/{n}-perfil.png" style="position:absolute;width:{s}px;left:{w/2-x*s}px;top:{d/2-y*s}px"></div>'
def wflor(cx, cy, d, op): return fl(cx, cy, d, op).replace('style="', 'style="filter:brightness(0) invert(1);')
def foot(x, y, w, dark=False): return logo(x, y, w, dark, ax='center')
def wall(n, bg, desk, phone): piece(f'pantallas/productos/escritorio-{n}-2560x1440', 2560, 1440, bg, desk); piece(f'pantallas/productos/celular-{n}-1290x2796', 1290, 2796, bg, phone)
wall('flor', '#FFC400', wflor(330, 900, 1500, .24), wflor(200, 1900, 1900, .24))
for n in RING:
    wall(n, '#FFC400' if n != 'heypascal' else '#FFB900', wflor(380, 980, 1500, .2) + circ(n, 1750, 720, 1120), wflor(1050, 2450, 1500, .2) + circ(n, 645, 1610, 1110))
for n in ('flota', 'pascal-sign', 'nana-dnt'):
    sh = 'filter:drop-shadow(0 30px 50px rgba(0,0,0,.45))'; f = f'{n}/{n}-icono.png'; by = n == 'nana-dnt'
    wall(n, G, fl(2080, 980, 1900, .16, True) + im2(f, 1780, 720, 820, sh) + (foot(1780, 1225, 300, True) if by else ''), fl(1000, 2250, 1900, .16, True) + im2(f, 645, 1560, 860, sh) + (foot(645, 2130, 360, True) if by else ''))
ARC = lambda c, st: f'<svg viewBox="0 0 1000 120" style="position:absolute;{st}"><path fill="{c}" d="M0 120C330 -30 760 -12 1000 76C760 32 330 20 0 120Z"/></svg>'
for n, bg, f, a, dk in (('kuadra', Y, 'kuadra/kuadra-palabra-sobre-amarillo.svg', 'rgba(0,0,0,.07)', 0), ('kuadra-oscuro', G, 'kuadra/kuadra-palabra-blanco.svg', 'rgba(255,193,7,.12)', 1), ('pascaldent', Y, 'pascaldent/pascaldent-logo-sobre-amarillo-firma.svg', 'rgba(0,40,90,.09)', 2), ('pascaldent-azul', NV, 'pascaldent/pascaldent-logo-blanco-firma.svg', 'rgba(255,255,255,.07)', 2)):
    wall(n, bg, ARC(a, 'width:3300px;left:-420px;top:930px') + im2(f, 1280, 660, 1080) + ('' if dk == 2 else foot(1280, 1270, 250, dk == 1) if dk else ''), ARC(a, 'width:3000px;left:-900px;top:2120px') + im2(f, 645, 1500, 900) + (foot(645, 2480, 320, True) if dk == 1 else ''))
tile = lambda f, x, y, d, sv=None: f'<div style="position:absolute;left:{x}px;top:{y}px;width:{d}px;height:{d}px;border-radius:{d*.135}px;overflow:hidden;background:{sv or "none"};display:grid;place-items:center"><img src="{SM}/{f}" style="width:{"80%" if sv else "100%"}"></div>'
FAM = [('cuentafacil/cuentafacil-perfil.png', None), ('pascal-sign/pascal-sign-icono.png', None), ('flota/flota-icono.png', None), ('nana-dnt/nana-dnt-icono.png', None), ('heypascal/heypascal-perfil.png', None), ('kuadra/kuadra-palabra-sobre-amarillo.svg', Y), ('pascaldent/pascaldent-logo-blanco-firma.svg', NV)]
wall('familia', G, fl(300, 1180, 1500, .14, True) + ''.join(tile(f, 1060 + (i % 4) * 350 + (175 if i > 3 else 0), 390 + (i // 4) * 350, 310, b) for i, (f, b) in enumerate(FAM)) + logo(150, 1230, 330, True),
     fl(300, 2450, 1500, .14, True) + ''.join(tile(f, 455 if i == 6 else 230 + (i % 2) * 450, 860 + (i // 2) * 420, 380, b) for i, (f, b) in enumerate(FAM)))
piece('pantallas/fondo-videollamada-1920x1080', 1920, 1080, '#FBF6E8', f'<div style="position:absolute;left:0;right:0;bottom:0;height:250px;background:#F1E7C8"></div>' + fl(1690, 780, 780, .5) + logo(90, 80, 330))
piece('pantallas/salvapantallas-1920x1080', 1920, 1080, G, f'<div id="rot" style="position:absolute;left:660px;top:150px;width:600px;height:600px"><img src="{U}/logos/flor-sobre-oscuro.svg" style="width:600px"></div>' + img('wordmark-blanco', 'width:420px;left:750px;top:850px'))

# ---------- Textures for the 3D mockups only (go to tex/, not to the kit) ----------
piece('mock/tarjeta-frente', 1700, 1100, G, fl(1560, 620, 1150, .2, True) + logo(150, 455, 880, True))
piece('mock/tarjeta-reverso', 1700, 1100, W, T(130, 130, 96, '[Nombre Apellido]') + T(132, 250, 58, '[Cargo]', '#5C5C5C', 500, f='Inter') + T(132, 800, 58, '[correo]<br><b>pascalia.lat</b>', '#1F1F1F', 500, 1.5, f='Inter') + fl(1480, 230, 230) + qr(1290, 690, 300))
ln = lambda y, w: f'<div style="position:absolute;left:150px;top:{y}px;width:{w}px;height:13px;border-radius:9px;background:#DDD"></div>'
piece('mock/carta', 1275, 1650, W, logo(150, 140, 420) + T(150, 380, 30, '[Ciudad], [fecha]', '#5C5C5C', 400, f='Inter') + T(150, 450, 38, 'Asunto: [tema de la carta]') + ''.join(ln(550 + i*44 + (i//5)*40, 975 if i % 5 != 4 else 560) for i in range(15)) + fl(1240, 1330, 480, .16) + f'<div style="position:absolute;left:150px;right:150px;top:1530px;height:4px;background:{Y}"></div>' + T(150, 1550, 27, 'pascalia.lat', G, 700))
css = f'@import url("{U}/css/fuentes.css");*{{box-sizing:border-box;margin:0;-webkit-print-color-adjust:exact}}svg{{display:block}}.mk{{background:linear-gradient(transparent 62%,{Y} 62%,{Y} 92%,transparent 92%);padding:0 .05em}}.tone{{filter:brightness(0) invert(1);opacity:.45!important}}.ink{{filter:brightness(0) saturate(0) invert(.1)}}'
json.dump(dict(css=css, pieces=out), open('piezas.json', 'w')); print(len(out), 'piezas')
