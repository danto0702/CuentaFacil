# Idea 32 (Fri 25 Dec, 1 p. m.) · Estafas con voz clonada. The call, the names and the audio are invented; safety advice only, no how-to.
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "..", "herramientas"))
import semana as sm, piezas as pz
from piezas import at, up, pop, side, slam, zoom, shake, ico, row, TT, CSS
pz.setroot(ROOT); P = sm.Project(ROOT, lead=.1); S = []
def call(state='Llamada entrante…', name='Mi hermano', extra='', ring=True):
    red = '130px' if ring else '295px'
    r = ''.join(f'<div class="rg" id="X-r{i}"></div>' for i in range(3)) if ring else ''
    return (f'<div class="call" id="X-cl"><p class="st" id="X-st">{state}</p>{r}<div class="av">H</div><p class="nm2">{name}</p>{extra}'
            f'<div class="bt" id="X-no" style="left:{red};background:#E53935">{ico("cuelga", 90, "#fff")}</div>'
            + (f'<div class="bt" id="X-si" style="right:130px;background:#2EAD5B">{ico("llama", 84, "#fff")}</div>' if ring else '') + '</div>')
RING = lambda D: ''.join(f'tl.fromTo("#X-r{i}",{{scale:1,opacity:.8}},{{scale:2,opacity:0,duration:1.2,ease:"power1.out",repeat:{max(0, int((D - i * .4) / 1.2) - 1)}}},{i * .4});' for i in range(3))
def wave(i, top, label, col, seed):
    import math
    b = ''.join(f'<rect x="{k * 20}" y="{100 - h}" width="11" height="{2 * h}" rx="5.500" fill="{col}"/>' for k in range(40) for h in [12 + 78 * abs(math.sin(k * .55 + 1) * math.sin(k * .21 + .4))])
    return f'<div class="wv" id="X-{i}" style="top:{top}px"><b style="color:{col}">{label}</b><svg width="800" height="200" viewBox="0 0 800 200">{b}</svg></div>'
C = pz.CSS + '''
.wv{position:absolute;left:90px;right:90px;height:370px;border-radius:44px;background:#262626;box-shadow:inset 0 0 0 3px #454545;padding:40px 50px}.wv b{display:block;font:800 52px/1 "Montserrat",sans-serif;margin-bottom:26px}
.arr{position:absolute;left:0;right:0;top:800px;text-align:center;font:800 44px/1 "Montserrat",sans-serif}.arr span{display:inline-block;padding:20px 36px;border-radius:999px;background:#E53935;color:#fff}
.say{position:absolute;padding:26px 34px;border-radius:32px;background:#fff;color:#1F1F1F;font:600 46px/1.2 "Inter",sans-serif;box-shadow:0 20px 40px -14px rgba(0,0,0,.8)}
.wrd{position:absolute;left:90px;right:90px;top:480px;height:640px;border-radius:50px;background:#FFC107;color:#1F1F1F;text-align:center;padding-top:70px}.wrd b{display:block;font:800 74px/1.05 "Montserrat",sans-serif}.wrd i{display:inline-block;margin-top:40px;padding:34px 60px;border-radius:30px;background:#1F1F1F;color:#FFC107;font:800 110px/1 "Montserrat",sans-serif;font-style:normal;letter-spacing:.1em}
'''
T1 = 'Estafas con IA:<br>voz clonada'
S.append(('v1', 'dk', .1, T1, C, call(), lambda D, s, d: 'tl.from("#X-cl",{y:500,duration:.35,ease:"power3.out"},0);' + RING(D) + shake('cl', .4, 11)
  + f'tl.to("#X-no",{{scale:1.25,duration:.22,yoyo:true,repeat:3,ease:"sine.inOut"}},{at(s, d, .62)});'))
S.append(pz.hook('v2', T1, '“Necesito que me <em>consignes ya</em>…”', 'hernando-celular'))
S.append(('v3', 'dk', .1, 'Así copian una voz', C, wave('a', 420, 'Tu voz en un video', '#FFFFFF', 1) + '<div class="arr" id="X-m"><span>La IA la copia ↓</span></div>' + wave('b', 900, 'Voz falsa', '#FF6B5E', 2),
  lambda D, s, d: TT + up('a', at(s, d, .05)) + pop('m', at(s, d, .45)) + up('b', at(s, d, .6)) + f'tl.from("#X-b rect",{{scaleY:.1,transformOrigin:"50% 50%",duration:.3,stagger:.02}},{at(s, d, .62)});'))
S.append(('v4', 'dk', .1, 'Señales de la<br>llamada falsa', C, row('a', 420, 'mic', 'Suena igualita', 'La voz no prueba quién es') + row('b', 730, 'llama', 'Llora y te apura', '“Tiene que ser ya”') + row('e', 1040, 'chat', '“No le cuentes a nadie”', 'Quiere que no preguntes'),
  lambda D, s, d: TT + side('a', at(s, d, .02)) + side('b', at(s, d, .34)) + side('e', at(s, d, .62))))
S.append(('v5', 'dk', .15, 'Haz estas 3 cosas', C, row('a', 420, 'cuelga', '1. Cuelga', 'Sin discutir ni dar datos', 1) + row('b', 730, 'llama', '2. Llama tú', 'Al número que ya tienes guardado', 1) + row('e', 1040, 'llave', '3. Palabra clave', 'La que solo sabe tu familia', 1),
  lambda D, s, d: TT + side('a', at(s, d, .17)) + side('b', at(s, d, .34)) + side('e', at(s, d, .68))))
S.append(('v6', 'dk', .15, 'La palabra clave<br>de la familia', C, '<div class="wrd" id="X-w"><b>Nuestra<br>palabra clave</b><i id="X-i">• • • • •</i><b style="font-size:44px;margin-top:50px" id="X-n">No la escriban en ningún chat</b></div>',
  lambda D, s, d: TT + pop('w', .1) + up('i', at(s, d, .3), 30) + up('n', at(s, d, .58), 30)))
S.append(pz.hook('v7', 'Cuida a los tuyos', 'Mándaselo a <em>tu familia</em>', 'julian-familia', yellow=False, tail=.3, ft=640, fh=730))
S.append(sm.contact(tt='Usa la IA segura'))
if __name__ == '__main__': P.build(S)
