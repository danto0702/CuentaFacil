# Pascal Sign · "Espera que llegue a mi casa y prenda el computador" (owner's idea). Sketch Pascal/Julián + real app recording (tools/grabacion).
import json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import *
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1)
pz._I.update({'casa': '<path d="M3 11l9-8 9 8M5 9.500V20h14V9.500M10 20v-6h4v6"/>', 'pc': '<path d="M3 4h18v12H3zM9 20h6M12 16v4"/>'})
T = '¿Prender el computador<br>para firmar?'
# phone (screen 390x664) above the subtitle zone; the app video is placed on the root timeline over it
PW, PH, PX, PY = 628, 1069, 226, 352
CS = pz.CSS + f'.fr{{position:absolute;left:{PX-16}px;top:{PY-16}px;width:{PW+32}px;height:{PH+32}px;border-radius:64px;background:#101010;box-shadow:0 0 0 4px #FFC107,0 40px 90px -10px rgba(255,193,7,.35)}}.X-go{{position:absolute;left:40px;right:40px;top:640px;text-align:center;font:800 170px/1 "Montserrat",sans-serif;color:#FFC107;letter-spacing:-.04em}}'
GO = 1.55   # "¡Entonces firma ahí mismo!" before the phone comes in
def app(n, tt, tail, first=False):
    b = ('<p class="X-go" id="X-go">¡Firma<br>ahí mismo!</p>' if first else '') + '<div class="fr" id="X-fr"></div>'
    return (n, 'dk', tail, tt, CS, b, lambda D, s, d: ('tl.from("#X-go",{opacity:0,scale:2.2,duration:.25,ease:"power4.in"},.1);tl.to("#X-go",{opacity:0,duration:.15},%s);tl.set("#X-fr",{opacity:0},0);tl.set("#X-fr",{opacity:1},%s);tl.from("#X-tt",{opacity:0,duration:.2},%s);' % (GO - .15, GO, GO)) if first else TT)
S = [hook('s1', T, '“Envíamelo al correo.<br>Tengo que <em>prender<br>el computador</em>”', 'julian-reloj', ft=740, fh=660),
 hook('s2', T, 'Es una sola firma…<br>y la necesito <em>ya</em>', 'pascal-pensando', yellow=False),
 rows('s3', '“Espera que llegue…”', [('casa', 'Llego a mi casa', '', .03), ('pc', 'Prendo el<br>computador', '', .38), ('firma', 'Te firmo el<br>documento', '', .68)], tail=.25),
 hook('s4', T, '¿Y desde dónde me<br>estás <em>escribiendo</em>?', 'pascal-explica', tail=.25),
 hook('s5', '🤦 Momento…', 'Eh… pues…<br><em>desde el celular</em>', 'julian-comedor-2', tail=.55),
 app('s6', '1 · Abre el PDF', .1, True), app('s7', '2 · Firma con el dedo', .75), app('s8', '3 · Ponla en su lugar', 1.1), app('s9', '4 · Compártelo firmado', .3),
 hook('s10', 'Firmado desde el celular', '¡Y yo que iba<br>a <em>prenderlo</em>!', 'julian-sale', tail=.2),
 hook('s11', 'Mándaselo a quien dice:', '“Espera que<br><em>llegue a mi casa</em>”', 'pascal-seguro', tail=.3)]
# the joke: push in on the phone he is already holding
k = list(S[4]); j5 = k[6]; k[5] += '<div id="X-rg" style="position:absolute;left:489px;top:795px;width:230px;height:230px;border-radius:50%;border:12px solid #FFC107;box-shadow:0 0 60px rgba(255,193,7,.6)"></div>'
k[6] = lambda D, s, d: j5(D, s, d) + slam('rg', at(s, d, .55)) + shake('p', at(s, d, .62), 3); S[4] = tuple(k)
end = list(sm.contact(pascal=True, tt='Firma desde el celular'))
end[4] += '.X-sg{position:absolute;right:120px;top:330px;width:240px;height:240px;border-radius:54px;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}'
end[5] += '<img class="X-sg" id="X-sg" src="assets/brand/pascal-sign-logo.webp" alt="Pascal Sign">'
js0 = end[6]; end[6] = lambda D, s, d: js0(D, s, d) + 'tl.from("#X-sg",{opacity:0,scale:.5,duration:.4,ease:"back.out(1.8)"},.15);'
CUTS = {'s6': ('home', 'firmar'), 's7': ('dibujar', 'datos'), 's8': ('acomodar', 'listo'), 's9': ('listo', 'fin')}
if __name__ == '__main__':
    P.build(S + [tuple(end)])
    tm = {x['id']: x for x in json.load(open(f'{ROOT}/tools/timing.json'))['scenes']}; W = os.environ.get('GRAB'); tags = ''; os.makedirs(f'{ROOT}/assets/video', exist_ok=True)
    for n, (a, b) in CUTS.items():
        t0 = tm[n]['start'] + (GO if n == 's6' else 0); D = round(tm[n]['start'] + tm[n]['dur'] - t0, 2); out = f'{ROOT}/assets/video/{n}.mp4'
        if W:   # retime the recorded frames of this step so they fill the scene, at 30 fps
            fr = json.load(open(f'{W}/frames.json')); mk = json.load(open(f'{W}/marks.json')); A, B = mk[a], mk[b] - (2.9 if n == 's9' else 0); ok = [i for i in range(len(fr)) if os.path.getsize(f'{W}/frames/{i:05d}.jpg') > 40000 and A <= fr[i] <= B]; N = round(D * 30) + 3
            with open(f'{W}/{n}.txt', 'w') as f:
                for k in range(N):
                    i = ok[min(len(ok) - 1, int(len(ok) * k / (D * 30)))]; f.write(f"file 'frames/{i:05d}.jpg'\nduration 0.033333\n")
            subprocess.check_call(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{W}/{n}.txt', '-vf', f'scale={PW}:{PH + 1},fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-g', '15', out])
        tags += f'      <video id="app-{n}" class="clip" src="assets/video/{n}.mp4" muted playsinline data-start="{t0:.2f}" data-duration="{D:.2f}" data-track-index="2" style="position:absolute;left:{PX}px;top:{PY}px;width:{PW}px;height:{PH}px;border-radius:48px;object-fit:cover"></video>\n'
    p = f'{ROOT}/index.html'; h = open(p).read(); h = h.replace('    </div>\n    <script>', tags + '    </div>\n    <script>', 1); open(p, 'w').write(h)
