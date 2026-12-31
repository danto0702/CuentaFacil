# "Una sola línea": one pen stroke tells the whole story. Usage: build.py [v|h]  -> index.html + tools/timing.json
import json, os, sys, html, subprocess
sys.path.insert(0, os.path.dirname(__file__)); import firma
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); H = 'h' in sys.argv[1:]; W, HH = (1920, 1080) if H else (1080, 1920)
BL, YE, INK, NV, WH = '#1B2FE0', '#FFC107', '#141B52', '#0E1238', '#FFFFFF'
PAL = json.load(open(f'{R}/tools/palabras.json'))
SC = [('s1', .10, .25), ('s2', .22, .28), ('s3', .25, .25), ('s4', .25, .3), ('s5', .25, .35), ('s6', .1, .35), ('s7', .2, .3), ('s8', .2, .4), ('s9', .15, .4), ('s10', .15, .45), ('s11', .3, .55), ('c', .3, 1.5)]
t = 0; V = {}; AT = {}
for n, a, b in SC: AT[n] = round(t, 3); V[n] = round(t + a, 3); t = round(t + a + PAL[n]['dur'] + b, 3)
TOT = t; js = []; ev = []
def J(*x): js.extend(x)
def w(n, i): return V[n] + PAL[n]['w'][i][1]
# ---------- kinetic type: every line is stretched (width axis) to fill the column ----------
LN = []; TX = (110, 790) if H else (80, 920)
def block(bid, n, lines, i0, col, size, top=None, out=None, width=None, hero=()):
    """lines: text; words take their spoken times from palabras.json starting at i0. hero: indices of lines that stretch open."""
    wd = width or TX[1]; k = i0; o = ''
    for li, ln in enumerate(lines):
        sp = ''
        for x in ln.split(' '):
            tm = w(n, k) - .06; k += 1; q = f'{bid}w{k}'
            sp += f'<span class="m"><span class="w" id="{q}">{html.escape(x)}</span></span> '
            J(f'tl.fromTo("#{q}",{{yPercent:112}},{{yPercent:0,duration:.42,ease:"ent"}},{max(0, tm):.2f});')
            if li in hero and x == ln.split(' ')[0]: J(f'tl.fromTo("#{bid}l{li}",{{"--wd":50}},{{"--wd":"@{bid}{li}@",duration:.6,ease:"ent"}},{max(0, tm):.2f});')
        LN.append((f'{bid}{li}', ln, size[li] if isinstance(size, (list, tuple)) else size, wd)); o += f'<div class="l" id="{bid}l{li}" style="--wd:@{bid}{li}@;font-size:@S{bid}{li}@px">{sp.strip()}</div>'
    if out is not None: J(f'tl.to("#{bid}",{{clipPath:"inset(0% 0% 100% 0%)",yPercent:-6,duration:.22,ease:"sal"}},{out - .2:.2f});')
    pos = f'left:{TX[0]}px;width:{wd}px;' + ('top:0;height:1080px;display:flex;flex-direction:column;justify-content:center;' if H else f'top:{top or 170}px;')
    return f'<div class="tx" id="{bid}" style="{pos}color:{col}">{o}</div>'
# ---------- the line ----------
def art(dx=0, dy=0, s=1.0, x0=0, y0=0): return (lambda x, y: (x0 + (x - x0) * s + dx, y0 + (y - y0) * s + dy))
SEG = []
def P(f, d):
    out = []; T = d.replace(',', ' ').split(); i = 0
    while i < len(T):
        c = T[i]; i += 1
        if c in 'MLCQ':
            k = {'M': 1, 'L': 1, 'C': 3, 'Q': 2}[c]; out.append(c)
            for _ in range(k):
                raw = T[i].startswith('!'); x, y = float(T[i].lstrip('!')), float(T[i + 1]); i += 2
                if not raw: x, y = f(x, y)
                out.append(f'{x:.1f} {y:.1f}')
    return ' '.join(out)
def seg(i, d, col, t0, t1, ease='none', sw=16):
    SEG.append(i); ev.append(['raya', round(t0, 2), round(t1 - t0, 2)])
    J(f'tl.fromTo("#{i}",{{drawSVG:"0% 0%"}},{{drawSVG:"0% 100%",duration:{t1 - t0:.2f},ease:"{ease}"}},{t0:.2f});')
    return f'<path id="{i}" d="{d}" stroke="{col}" stroke-width="{sw}"/>'
def tip(i, col, runs):
    for p, t0, t1, e in runs: J(f'tl.to("#{i}",{{motionPath:{{path:"#{p}",align:"#{p}",alignOrigin:[.5,.5]}},duration:{t1 - t0:.2f},ease:"{e}",immediateRender:false}},{t0:.2f});')
    J(f'tl.fromTo("#{i}",{{opacity:0}},{{opacity:1,duration:.01}},{max(0, runs[0][1]):.2f});')
    return f'<circle id="{i}" r="27" fill="{col}"/>'
def svg(x): return f'<svg class="ln" width="{W}" height="{HH}" viewBox="0 0 {W} {HH}">{x}</svg>'
e = 'suave'; f = art(850, -640, .96, 150, 800) if H else art()
EY = 1000 if H else 0  # bottom edge used by the line when text sits on the left
def Ed(x, y): return f'!{x} {EY or y}'
A2, A3, A4, A5 = AT['s2'], AT['s3'], AT['s4'], AT['s5']
p1 = seg('g1', P(f, 'M 360 960 L 720 960 L 720 1200 L 360 1200 L 360 960 L 540 1090 L 720 960'), WH, .0, 1.25, 'power2.inOut') \
   + seg('g2', P(f, f'M 720 960 C 790 905 870 900 870 1010 L 870 1330 L 210 1330 L 210 840 L 870 840 L 870 1330 L 960 1450 L 120 1450 L 210 1330 L 870 1330 L 960 1450 C 1010 1500 {Ed(W - 80, 1400)} {Ed(W, 1400)}'), WH, 1.45, A2, e)
p1 += tip('t1', YE, [('g1', 0, 1.25, 'power2.inOut'), ('g2', 1.45, A2, e)])
s2b = w('s2', 4) + .5; X3 = 1750 if H else 540
p2 = seg('g3', P(f, f'M {Ed(0, 1400)} {'L !820 1000 C !930 1000' if H else 'C ' + Ed(120, 1400)} 110 1190 170 1190 L 300 1330 C 365 1395 365 1190 300 1190 L 170 1330 C 120 1400 200 1400 300 1400 L 930 1400'), BL, A2, s2b, e)
p2 += seg('g4', P(f, f'M 930 1400 C 1010 1400 1010 1560 800 1600 C 620 1640 !{X3} {HH - 220} !{X3} {HH}'), BL, w('s2', 8), A3, 'power2.in') + tip('t2', BL, [('g3', A2, s2b, e), ('g4', w('s2', 8), A3, 'power2.in')])
ini = f'M !{X3} 0 C !{X3} 90 !1800 120 !1800 200 C !1800 280 760 965 620 940' if H else 'M 540 0 C 540 90 1000 40 1000 200 L 1000 780 C 1000 960 820 965 620 940'
p3 = seg('g5', P(f, ini + ' C 380 915 120 900 120 1010 C 120 1180 240 1200 240 1330 C 240 1450 140 1480 140 1560'), WH, A3, w('s3', 5), e)
p3 += seg('g6', P(f, f'M 140 1560 L 400 1560 L 400 1290 L 620 1110 L 840 1290 L 840 1560 L 690 1560 L 690 1400 L 550 1400 L 550 1560 L 900 1560 C 960 1560 {Ed(W - 60, 1560)} {Ed(W, 1560)}'), WH, w('s3', 5), A4, e) + tip('t3', YE, [('g5', A3, w('s3', 5), e), ('g6', w('s3', 5), A4, e)])
s4b = w('s4', 6); 
p4 = seg('g7', P(f, f'M {Ed(0, 1560)} {'L !900 1000 C !1100 1000' if H else 'C ' + Ed(200, 1560)} 320 1300 320 1050 C 320 880 430 820 540 820 C 680 820 770 910 770 1030 C 770 1200 540 1180 540 1370'), BL, A4, s4b, e, 26)
p4 += seg('g8', P(f, f'M 512 1490 C 512 1452 568 1452 568 1490 C 568 1528 512 1528 512 1490 C 540 1500 800 1500 900 1500 C 980 1500 {Ed(W - 60, 1480)} {Ed(W, 1480)}'), BL, s4b, A5, e, 26) + tip('t4', BL, [('g7', A4, s4b, e), ('g8', s4b, A5, e)])
fp = art(850, -600, .95, 300, 640) if H else art()
s5b = w('s5', 4) + .55
p5 = seg('g9', P(fp, f'M {Ed(0, 1480)} {'L !860 1000 C !960 1000' if H else 'C ' + Ed(150, 1480)} 200 1480 300 1440 L 300 710 Q 300 640 370 640 L 710 640 Q 780 640 780 710 L 780 1530 Q 780 1600 710 1600 L 370 1600 Q 300 1600 300 1530 L 300 1440'), WH, A5, s5b, e) + f'<path id="ran" d="{P(fp, "M 490 700 L 590 700")}" stroke="{WH}" stroke-width="16"/>'
sd = firma.path(lambda x, y: fp(330 + x * .42, 1010 + y * .42), k=1); t6 = V['s6']; im = w('s6', 6)
p5 += seg('g10', sd, BL, t6 + .15, im, 'power1.inOut', 9) + tip('t5', YE, [('g9', A5, s5b, e)])
J(f'tl.fromTo("#ran",{{opacity:0}},{{opacity:1,duration:.05}},{s5b - .1:.2f});', f'tl.to("#ran",{{stroke:"{BL}",duration:.3}},{t6 - .05:.2f});')
J(f'tl.to("#t5",{{opacity:0,duration:.1}},{s5b:.2f});', f'tl.to("#g9",{{stroke:"{BL}",duration:.3}},{t6 - .05:.2f});')
cx, cy = fp(540, 1120)
J(f'tl.fromTo("#yl",{{clipPath:"circle(0px at {cx:.0f}px {cy:.0f}px)"}},{{clipPath:"circle(2300px at {cx:.0f}px {cy:.0f}px)",duration:.8,ease:"power3.inOut"}},{t6 - .3:.2f});')
J(f'tl.to("#g10",{{opacity:0,duration:.08}},{im:.2f});', f'tl.fromTo("#st6",{{opacity:0,scale:.45,rotation:0}},{{opacity:1,scale:1,rotation:-7,duration:.55,ease:"back.out(1.7)"}},{im:.2f});'); ev.append(['pop', im, 0])
# ---------- camera over the world ----------
POS = {'s1': (0, 0), 's2': (1, 0), 's3': (1, 1), 's4': (2, 1), 's5': (3, 1)}; J('tl.set("#world",{x:0,y:0,scale:1},0);')
for n in ('s2', 's3', 's4', 's5'):
    x, y = POS[n]; J(f'tl.to("#world",{{x:{-x * W},y:{-y * HH},duration:.62,ease:"cam"}},{AT[n] - .32:.2f});'); ev.append(['paso', AT[n] - .3, 0])
c7 = AT['s7']; o11 = AT['s11']; ws = .25
OX, OY = (890, 405) if H else (0, 800)
J(f'tl.set("#world",{{x:{OX},y:{OY},scale:{.127 if H else ws}}},{c7 + 1:.2f});', f'tl.set("#world",{{opacity:0}},{c7 + .9:.2f});', f'tl.set("#world",{{opacity:1}},{o11 - .5:.2f});')
def panel(n, bg, x): a, b = POS[n]; return f'<div class="pn" id="p{n}" style="left:{a * W}px;top:{b * HH}px;--b:{bg};background:{bg}">{x}</div>'
sz = 190 if not H else 170
T1 = block('a', 's1', ['Envíamelo', 'al correo.'], 0, WH, 200, out=w('s1', 3) - .02) + block('b', 's1', ['Para firmar', 'ese documento,', 'tengo que prender', 'el computador.'], 3, WH, 150)
T2 = block('d', 's2', ['Julián, es una', 'sola firma…'], 0, INK, 170, out=w('s2', 5)) + block('d2', 's2', ['y la necesito', 'ya.'], 5, INK, [150, 520], hero=(1,))
T3 = block('g', 's3', ['Espera que', 'llegue a mi casa,'], 0, WH, 160, width=None if H else 850, out=w('s3', 6)) + block('g2', 's3', ['prendo el', 'computador y te', 'firmo el documento.'], 6, WH, 150, width=None if H else 850)
T4 = block('h', 's4', ['Julián…'], 0, INK, 200, out=w('s4', 1)) + block('h2', 's4', ['¿y desde dónde', 'me estás', 'escribiendo?'], 1, INK, 160)
T5 = block('k', 's5', ['Eh…', 'pues…'], 0, WH, 190, width=500, out=w('s5', 2)) + block('k2', 's5', ['desde el', 'celular.'], 2, WH, 180, out=t6 - .1) + block('q', 's6', ['¡Ahí mismo', 'puedes llevar'], 0, INK, 150, out=w('s6', 4)) + block('q2', 's6', ['tu firma,', 'como imagen!'], 4, INK, 170, hero=(1,))
stw = 900 if not H else 860
world = panel('s1', BL, svg(p1) + T1) + panel('s2', YE, svg(p2) + T2) + panel('s3', BL, svg(p3) + T3) + panel('s4', YE, svg(p4) + T4) + \
    panel('s5', BL, f'<div class="fill" id="yl" style="background:{YE}"></div>' + svg(p5) + f'<img class="st" id="st6" src="assets/img/calcomania.png" style="width:{stw}px;left:{cx - stw / 2:.0f}px;top:{cy - stw * .26:.0f}px">' + T5)
# ---------- s7 paper ----------
k7 = 1080 / 1200 if not H else 880 / 1200; pw, ph = 1200 * k7, 1500 * k7; px_, py_ = (0, 570) if not H else (1040, -10)
FT = firma.path(k=1); tr = 'translate(110 540) scale(.98) rotate(-2.865)'
t7 = V['s7']; fl = w('s7', 11) + .05; J(f'tl.fromTo("#s7",{{yPercent:100}},{{yPercent:0,duration:.6,ease:"cam"}},{c7 - .3:.2f});'); ev.append(['paso', c7 - .3, 0])
J(f'tl.fromTo("#wr",{{drawSVG:"0% 0%"}},{{drawSVG:"0% 100%",duration:1.95,ease:"power1.inOut"}},{t7 + .1:.2f});', f'tl.to("#esf",{{motionPath:{{path:"#guia",align:"#guia",alignOrigin:[0,1]}},duration:1.95,ease:"power1.inOut",immediateRender:false}},{t7 + .1:.2f});',
  f'tl.set("#esf",{{opacity:1}},{t7 + .1:.2f});', f'tl.to("#esf",{{x:"+=700",y:"-=900",duration:.45,ease:"power2.in"}},{t7 + 2.08:.2f});'); ev.append(['raya', t7 + .1, 1.95])
J(f'tl.fromTo("#vf",{{opacity:0,scale:1.25}},{{opacity:1,scale:1,duration:.45,ease:"ent"}},{w("s7", 8):.2f});', f'tl.to("#vf",{{scale:.95,duration:.12}},{fl - .12:.2f});', f'tl.set("#vf",{{opacity:0}},{fl:.2f});', f'tl.fromTo("#fla",{{opacity:0}},{{opacity:1,duration:.04}},{fl - .03:.2f});', f'tl.to("#fla",{{opacity:0,duration:.4,ease:"power2.out"}},{fl + .02:.2f});'); ev.append(['foto', fl, 0])
pen = f'<g id="esf" opacity="0"><path d="M0 0 L34 -62 L330 -470 L394 -424 L98 -16 Z" fill="{BL}"/><path d="M0 0 L34 -62 L98 -16 Z" fill="{WH}"/><path d="M0 0 L12 -22 L35 -6 Z" fill="{NV}"/><path d="M330 -470 L394 -424 L420 -460 Q424 -502 390 -520 Q362 -514 356 -506 Z" fill="{NV}"/></g>'
vc = ''.join(f'<path d="{d}"/>' for d in ('M70 560 V470 H160', 'M1130 560 V470 H1040', 'M70 960 V1050 H160', 'M1130 960 V1050 H1040'))
s7 = f'''<div class="sc" id="s7" style="background:{BL}">{block('m', 's7', ['Firmas una sola', 'vez, en un papel,'], 0, WH, 170, top=150, out=w('s7', 7))}{block('m2', 's7', ['y le tomas', 'una foto.'], 7, WH, 180, top=150)}
<svg class="ab" style="left:{px_}px;top:{py_}px;width:{pw:.0f}px;height:{ph:.0f}px;overflow:visible" viewBox="0 0 1200 1500"><defs><mask id="mk" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="1500"><g transform="{tr}"><path id="wr" d="{FT}" stroke="#fff" stroke-width="26" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></mask></defs>
<image href="assets/img/papel.jpg" width="1200" height="1500"/><image href="assets/img/foto.jpg" width="1200" height="1500" mask="url(#mk)"/><g id="vf" fill="none" stroke="{YE}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" style="transform-origin:600px 760px">{vc}</g><g transform="{tr}"><path id="guia" d="{FT}" fill="none" stroke="none"/>{pen}</g></svg><div class="fill" id="fla" style="background:#fff;opacity:0"></div></div>'''
# ---------- s8 the paper leaves, the signature stays ----------
c8 = AT['s8']; qw = 800 if not H else 700; k8 = qw / 1200; qh = 1500 * k8; qx, qy = (140, 730) if not H else (1090, 100); N = 12; st = ''
for i in range(N):
    hh = qh / N; t8 = w('s8', 3) + .05 + i * .1; st += f'<div class="tr" id="r{i}" style="top:{i * hh:.2f}px;height:{hh + 2:.2f}px"><img src="assets/img/foto.jpg" style="width:{qw}px;top:{-i * hh:.2f}px"></div>'
    J(f'tl.to("#r{i}",{{x:{(1 if i % 2 else -1) * W},rotation:{8 if i % 2 else -8},duration:.62,ease:"power3.in"}},{t8:.2f});')
J(f'tl.set("#en",{{opacity:0}},{w("s8", 3) + .05:.2f});'); ev.append(['rasga', w('s8', 3) + .3, 1.5])
B = json.load(open(f'{R}/tools/caja.json')); kk = (B['ink'][2] - B['ink'][0]) / (B['bbox'][2] - B['bbox'][0])
iw = B['size'][0] * kk; ix, iy = B['ink'][0] - B['bbox'][0] * kk, B['ink'][1] - B['bbox'][1] * kk
sol = w('s8', 12)
J(f'tl.fromTo("#s8",{{clipPath:"inset(0% 0% 0% 100%)"}},{{clipPath:"inset(0% 0% 0% 0%)",duration:.5,ease:"cam"}},{c8 - .22:.2f});', f'tl.fromTo("#pr",{{scale:{1080 / qw if not H else 1.25:.2f},rotation:0}},{{scale:1,rotation:-3,duration:.75,ease:"ent"}},{c8 - .1:.2f});',
  f'tl.to("#pr",{{rotation:0,duration:.4}},{w("s8", 3) - .1:.2f});', f'tl.to("#fi",{{opacity:0,duration:.06}},{sol:.2f});', f'tl.fromTo("#st8",{{opacity:0,scale:.75,rotation:0}},{{opacity:1,scale:1,rotation:-6,duration:.6,ease:"back.out(1.8)"}},{sol:.2f});'); ev += [['paso', c8 - .2, 0], ['pop', sol, 0]]
stX, stY = (qx + ix * k8 + iw * k8 / 2, qy + iy * k8 + B['size'][1] * kk * k8 / 2)
s8 = f'''<div class="sc" id="s8" style="background:{YE}"><div class="ab" id="pr" style="left:{qx}px;top:{qy}px;width:{qw}px;height:{qh:.0f}px"><img class="ab" id="fi" src="assets/img/firma.png" style="left:{ix * k8:.1f}px;top:{iy * k8:.1f}px;width:{iw * k8:.1f}px">{st}<img class="ab" id="en" src="assets/img/foto.jpg" style="left:0;top:0;width:{qw}px"></div>
<img class="st" id="st8" src="assets/img/calcomania.png" style="width:{980 if not H else 900}px;left:{(50 if not H else stX - 450):.0f}px;top:{stY - 250:.0f}px">{block('n', 's8', ['Pascal Sign', 'le quita el papel', 'y las sombras.'], 0, INK, 160, out=w('s8', 9) - .05)}{block('n2', 's8', ['Y te queda', 'solo tu firma.'], 9, INK, 180, hero=(1,))}</div>'''
# ---------- s9 keep it, place it, share it ----------
c9 = AT['s9']; cl = w('s9', 4); pon = w('s9', 5); lan = w('s9', 9) + .05; comp = w('s9', 11); ox, oy = (0, 0) if not H else (870, -650)
PX, PY, PW, PH = 300 + ox, 700 + oy, 480, 940
DW, DH = (760, 1000) if not H else (690, 900); DX, DY = (160, 690) if not H else (1100, 90)
sx, sy = PX + PW / 2, PY + PH / 2; lx, ly = DX + DW * .36, DY + DH * .765
def doc(did, tit, dw, dh, sg='', extra=''):
    z = dw / 760
    return f'''<div class="doc" id="{did}" style="width:760px;height:1000px;zoom:{z:.3f};{extra}"><h3>{tit}</h3><h4>Documento de ejemplo</h4><p>Entre Empresa Ejemplo S.A.S. y Julián Rojas se acuerda lo siguiente, según las condiciones descritas en este documento.</p><p>Las partes leen el texto completo, están de acuerdo con su contenido y lo firman en señal de aceptación.</p><i></i><b>Julián Rojas</b>{sg}</div>'''
J(f'tl.fromTo("#s9",{{yPercent:100}},{{yPercent:0,duration:.55,ease:"cam"}},{c9 - .28:.2f});', f'tl.fromTo("#ph9",{{drawSVG:"0% 0%"}},{{drawSVG:"0% 100%",duration:.8,ease:"power2.inOut"}},{c9 + .02:.2f});',
  f'tl.set("#st9",{{x:{sx},y:{sy},xPercent:-50,yPercent:-50,scale:1,rotation:-6}},0);', f'tl.to("#st9",{{scale:.46,rotation:0,duration:.5,ease:"power4.inOut"}},{cl - .25:.2f});',
  f'tl.to("#gp9",{{y:{HH},duration:.5,ease:"power3.in"}},{pon - .12:.2f});', f'tl.fromTo("#d9",{{y:{HH}}},{{y:0,duration:.6,ease:"ent"}},{pon + .1:.2f});',
  f'tl.to("#st9",{{scale:.85,y:"-=170",rotation:-9,duration:.38,ease:"power2.out"}},{pon - .12:.2f});', f'tl.to("#st9",{{x:{lx},y:{ly},scale:.5,rotation:-3,duration:.42,ease:"power4.in"}},{lan - .42:.2f});',
  f'tl.set("#st9",{{opacity:0}},{lan:.2f});', f'tl.set("#fd9",{{opacity:1}},{lan:.2f});', f'tl.fromTo("#w9",{{scale:1}},{{scale:.965,duration:.07,yoyo:true,repeat:1}},{lan:.2f});',
  f'tl.to("#w9",{{rotation:14,x:{W * .95:.0f},y:{-HH * .5:.0f},scale:.55,duration:.75,ease:"power3.in"}},{w("s9", 13) + .05:.2f});'); ev += [['paso', c9 - .25, 0], ['pop', cl, 0], ['golpe', lan, 0], ['vuela', w('s9', 13) + .1, 0]]
s9 = f'''<div class="sc" id="s9" style="background:{BL}"><div class="fill" id="w9"><div class="ab" id="d9" style="left:{DX}px;top:{DY}px">{doc('dd9', 'Contrato', DW, DH, '<img class="fd" id="fd9" style="opacity:0" src="assets/img/firma.png">')}</div></div>
<svg class="ln" id="gp9" width="{W}" height="{HH}"><path id="ph9" d="M{PX} {PY + 70} Q{PX} {PY} {PX + 70} {PY} H{PX + PW - 70} Q{PX + PW} {PY} {PX + PW} {PY + 70} V{PY + PH - 70} Q{PX + PW} {PY + PH} {PX + PW - 70} {PY + PH} H{PX + 70} Q{PX} {PY + PH} {PX} {PY + PH - 70} Z" stroke="{WH}" stroke-width="16"/></svg>
<img class="ab" id="st9" src="assets/img/calcomania.png" style="left:0;top:0;width:{900 if not H else 820}px">{block('u', 's9', ['Se guarda en', 'tu celular.'], 0, WH, 170, out=pon)}{block('u2', 's9', ['La pones en', 'el documento'], 5, WH, 170, out=w('s9', 10) - .02)}{block('u3', 's9', ['y lo compartes', 'firmado.'], 10, WH, 165, hero=(1,))}</div>'''
# ---------- s10 three documents ----------
s10 = ''; G10 = [('x', '¿El', 'contrato?', 'Firmado.', 0, 2, YE, INK, 'Contrato', -4), ('y', '¿El', 'acta?', 'Firmada.', 3, 5, WH, BL, 'Acta', 3), ('z', '¿La', 'autorización?', '¡Firmada!', 6, 8, NV, YE, 'Autorización', -3)]
for i, (b, a1, a2, a3, i0, i1, bg, col, tit, rot) in enumerate(G10):
    ti = w('s10', i0) - .22; tf = w('s10', i1)
    J(f'tl.fromTo("#q{b}",{{clipPath:"inset({"100% 0% 0% 0%" if i != 1 else "0% 100% 0% 0%"})"}},{{clipPath:"inset(0% 0% 0% 0%)",duration:.34,ease:"cam"}},{ti:.2f});', f'tl.fromTo("#o{b}",{{y:{500},rotation:{rot * 4}}},{{y:0,rotation:{rot},duration:.55,ease:"ent"}},{ti + .06:.2f});',
      f'tl.fromTo("#fd{b}",{{opacity:0,scale:3.2,rotation:-16}},{{opacity:1,scale:1,rotation:-3,duration:.2,ease:"power3.in"}},{tf - .06:.2f});', f'tl.fromTo("#oo{b}",{{scale:1}},{{scale:.95,duration:.07,yoyo:true,repeat:1}},{tf + .14:.2f});'); ev += [['paso', ti, 0], ['golpe', tf + .14, 0]]
    s10 += f'<div class="sc" id="q{b}" style="background:{bg}"><div class="ab" id="o{b}" style="left:{DX}px;top:{DY + 40 if not H else DY}px"><div id="oo{b}">{doc("dd" + b, tit, DW, DH, f"""<img class="fd" id="fd{b}" src="assets/img/firma.png">""")}</div></div>{block(b, "s10", [a1 + " " + a2, a3], i0, col, [150, 190], hero=(1,))}</div>'
# ---------- s11 the whole detour vanishes ----------
v11 = V['s11']; J(f'tl.set(["#s7","#s8","#s9"],{{opacity:0}},{AT["s10"] + .5:.2f});', f'tl.set("#s11",{{opacity:1}},{o11 - .2:.2f});', f'tl.to(["#qx","#qy"],{{opacity:0,duration:.01}},{o11 - .5:.2f});', f'tl.to("#qz",{{clipPath:"inset(0% 0% 100% 0%)",duration:.5,ease:"cam"}},{o11 - .2:.2f});'); ev.append(['paso', o11 - .2, 0])
r0 = w('s11', 5) - .1; r1 = v11 + PAL['s11']['dur'] + .1; ds = (r1 - r0) / 8
for i, g_ in enumerate(SEG[:8]): J(f'tl.to("#{g_}",{{drawSVG:"100% 100%",duration:{ds:.3f},ease:"none"}},{r0 + i * ds:.2f});', f'tl.set("#{g_}",{{opacity:0}},{r0 + (i + 1) * ds:.2f});')
for i, (n, tn, bs) in enumerate((('s1', 't1', 'b'), ('s2', 't2', 'd2'), ('s3', 't3', 'g2'), ('s4', 't4', 'h2'))):
    J(f'tl.to(["#{tn}","#{bs}"],{{opacity:0,duration:.12}},{r0 + 2 * i * ds + .05:.2f});'); 
    if n in ('s2', 's4'): J(f'tl.to("#p{n}",{{scaleX:0,transformOrigin:"100% 50%",duration:{ds * 1.3:.2f},ease:"power2.in"}},{r0 + (2 * i + 1) * ds:.2f});')
zf = .5 if H else .56; fx, fy = (900, 270) if H else (238, 800); J(f'tl.to("#world",{{x:{fx - 3 * W * zf:.0f},y:{fy - HH * zf:.0f},scale:{zf},duration:1.15,ease:"power3.inOut"}},{r1 - 1.15:.2f});'); ev.append(['vuelve', r0, r1 - r0]); J(f'tl.set("#q2",{{opacity:0}},{c7 + 1:.2f});', 'tl.set("#s11",{opacity:0},0);')
T11 = block('v', 's11', ['¿Ya quedó?'], 0, WH, 200, top=170, out=w('s11', 2)) + block('v2', 's11', ['¡Y yo que iba', 'para la casa a prender', 'el computador!'], 2, WH, [160, 120, 150], top=170, width=None if not H else 740)
# ---------- close ----------
cc = AT['c']; wc = PAL['c']['w']; VC = V['c']; zf = .5 if H else .56; fx, fy = (900, 270) if H else (238, 800); ax, ay = fx + cx * zf, fy + cy * zf
J(f'tl.fromTo("#cl",{{clipPath:"circle(0px at {ax:.0f}px {ay:.0f}px)"}},{{clipPath:"circle(2400px at {ax:.0f}px {ay:.0f}px)",duration:.8,ease:"power3.inOut"}},{cc - .25:.2f});', f'tl.fromTo("#stc",{{scale:.3,rotation:20}},{{scale:1,rotation:-5,duration:.7,ease:"back.out(1.5)"}},{cc + .05:.2f});')
ev += [['paso', cc - .2, 0], ['cierre', VC + wc[6][1], 0]]
for q, tt in (('#cp', wc[6][1] - .1), ('#cq', wc[5][1] + .2), ('#cu', wc[5][1] + .4), ('#cm', wc[7][1])): J(f'tl.fromTo("{q}",{{opacity:0,y:60}},{{opacity:1,y:0,duration:.5,ease:"ent"}},{VC + tt:.2f});')
if H: C = f'''<img class="st" id="stc" src="assets/img/calcomania.png" style="width:640px;left:150px;top:60px">{block('cc', 'c', ['Tu firma, siempre', 'en tu celular.'], 0, NV, 130).replace('top:0;height:1080px;', 'top:430px;height:300px;')}
<div class="cp" id="cp" style="left:110px;top:800px"><img src="assets/brand/pascal-sign-logo.webp">Pascal Sign</div><img class="ab" id="cm" src="assets/brand/logo-horizontal-una-tinta.png" style="left:620px;top:826px;width:320px"><div class="qr" id="cq" style="left:1180px;top:130px;width:560px;height:560px"><img src="assets/brand/qr-pascalia.png"></div><div class="url" id="cu" style="left:1040px;width:840px;top:745px"><small>Escanea el código o entra a</small>pascalia.lat</div>'''
else: C = f'''<img class="st" id="stc" src="assets/img/calcomania.png" style="width:760px;left:160px;top:120px">{block('cc', 'c', ['Tu firma, siempre', 'en tu celular.'], 0, NV, 160, top=540)}
<div class="cp" id="cp" style="left:80px;top:880px"><img src="assets/brand/pascal-sign-logo.webp">Pascal Sign</div><img class="ab" id="cm" src="assets/brand/logo-horizontal-una-tinta.png" style="left:600px;top:904px;width:400px"><div class="qr" id="cq" style="left:320px;top:1060px;width:440px;height:440px"><img src="assets/brand/qr-pascalia.png"></div><div class="url" id="cu" style="left:80px;width:920px;top:1530px"><small>Escanea el código o entra a</small>pascalia.lat</div>'''
CSS = f'''@font-face{{font-family:Any;src:url(assets/fonts/anybody-latin-standard-normal.woff2) format("woff2");font-weight:100 900;font-stretch:50% 150%}}
*{{margin:0;padding:0;box-sizing:border-box}}html,body{{width:{W}px;height:{HH}px;overflow:hidden;background:{BL}}}#root{{position:relative;width:{W}px;height:{HH}px;overflow:hidden;background:{BL};font-family:Any}}
#world{{position:absolute;left:0;top:0;width:{4 * W}px;height:{2 * HH}px;transform-origin:0 0}}.pn{{box-shadow:0 0 0 2px var(--b)}}.pn,.sc{{position:absolute;width:{W}px;height:{HH}px;overflow:hidden}}.sc,.fill{{left:0;top:0}}.fill{{position:absolute;width:{W}px;height:{HH}px}}.ab,.st{{position:absolute;display:block}}
.ln{{position:absolute;left:0;top:0;fill:none;stroke-linecap:round;stroke-linejoin:round}}.st{{filter:drop-shadow(0 16px 18px rgba(14,18,56,.28))}}
.tx{{position:absolute;clip-path:inset(-5% -5% -5% -5%)}}.l{{font-weight:900;font-variation-settings:"wght" 900,"wdth" var(--wd);line-height:1.02;white-space:nowrap;letter-spacing:-.01em}}.m{{display:inline-block;overflow:hidden;vertical-align:top;padding:.02em 0 .1em;margin-bottom:-.1em}}.w{{display:inline-block}}
.tr{{position:absolute;left:0;width:100%;overflow:hidden}}.tr img{{position:absolute;left:0;display:block}}
.doc{{position:relative;background:#fff;padding:70px 64px;color:#23263d;box-shadow:0 26px 44px rgba(14,18,56,.30)}}.doc h3{{font:800 66px/1 Any;font-variation-settings:"wght" 850,"wdth" 110;color:{NV}}}.doc h4{{font:500 27px/1 I;margin:16px 0 48px;color:#5a5e7c}}.doc p{{font:500 30px/1.48 I;margin-bottom:30px}}.doc i{{position:absolute;left:64px;top:810px;width:430px;height:4px;background:{NV}}}.doc b{{position:absolute;left:64px;top:830px;font:600 30px/1 I}}.fd{{position:absolute;left:58px;top:640px;width:410px;transform:rotate(-3deg)}}
@font-face{{font-family:I;font-weight:500;src:url(assets/fonts/inter-latin-500-normal.woff2)}}@font-face{{font-family:I;font-weight:600;src:url(assets/fonts/inter-latin-600-normal.woff2)}}
.cp{{position:absolute;display:flex;align-items:center;gap:22px;font-size:54px;font-variation-settings:"wght" 850,"wdth" 95;color:{NV};white-space:nowrap}}.cp img{{width:104px;border-radius:26px;box-shadow:0 0 0 5px {NV}}}.qr{{position:absolute;background:#fff;border-radius:36px;padding:32px}}.qr img{{width:100%;display:block}}.url{{position:absolute;text-align:center;color:{NV};font-size:{112 if H else 122}px;line-height:1;font-variation-settings:"wght" 900,"wdth" 92}}.url small{{display:block;font:600 36px/1 I;margin-bottom:14px}}'''
body = f'<div id="world">{world}</div><div class="fill" id="s11">{T11}</div>{s7}{s8}{s9}{s10}<div class="sc" id="cl" style="background:{YE}">{C}</div>'; J('')
# ---------- fit every line to its column (measured once in the browser, then fixed) ----------
key = 'h' if H else 'v'; json.dump(LN, open(f'{R}/tools/lineas-{key}.json', 'w'), ensure_ascii=False)
FIT = json.loads(subprocess.check_output(['node', f'{R}/tools/ajustar.cjs', f'{R}/assets/fonts/anybody-latin-standard-normal.woff2', f'{R}/tools/lineas-{key}.json'], env=dict(os.environ, NODE_PATH=subprocess.check_output(['npm', 'root', '-g'], text=True).strip())))
JS = '\n'.join(js)
for q, (sz_, wd_) in sorted(FIT.items(), key=lambda x: -len(x[0])): body = body.replace(f'@S{q}@', str(sz_)).replace(f'@{q}@', str(wd_)); JS = JS.replace(f'"@{q}@"', str(wd_))
au = ''.join(f'<audio id="vo-{n}" src="assets/audio/vo/{n}.wav" data-start="{V[n]:.2f}" data-duration="{PAL[n]["dur"]:.2f}" data-track-index="3" data-volume="1"></audio>\n' for n, _, _ in SC)
if os.path.exists(f'{R}/assets/audio/music.wav'): au += f'<audio id="music" src="assets/audio/music.wav" data-start="0" data-duration="{TOT:.2f}" data-track-index="4" data-volume=".34"></audio>\n'
json.dump({'total': TOT, 'ev': ev, 'scenes': AT, 'speech': [[V[n], V[n] + PAL[n]['dur']] for n, _, _ in SC]}, open(f'{R}/tools/timing.json', 'w'), indent=0)
open(f'{R}/index.html', 'w').write(f'''<!doctype html>
<html lang="es-CO"><head><meta charset="UTF-8"><meta name="viewport" content="width={W}, height={HH}">
{''.join(f'<script src="assets/vendor/{x}.min.js"></script>' for x in ('gsap', 'DrawSVGPlugin', 'MotionPathPlugin', 'CustomEase'))}
<style>{CSS}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{TOT:.2f}" data-width="{W}" data-height="{HH}">
{body}
{au}</div><script>
gsap.registerPlugin(DrawSVGPlugin,MotionPathPlugin,CustomEase);
CustomEase.create("ent",".16,1,.3,1");CustomEase.create("sal",".7,0,.84,0");CustomEase.create("cam",".83,0,.13,1");CustomEase.create("suave",".45,.05,.4,1");
const tl=gsap.timeline({{paused:true}});
{JS}
window.__timelines=window.__timelines||{{}};window.__timelines["main"]=tl;
</script></body></html>''')
print('total', TOT, {k: v for k, v in AT.items()})
