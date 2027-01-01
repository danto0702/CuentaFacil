# Flower of proposal A + today's letters ("PascaliA"). python3 fuente/a_pascalia.py ; NODE_PATH=$(npm root -g) node fuente/a_pascalia.cjs
import os, re
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O = f'{D}/A-pascalia'; os.makedirs(O, exist_ok=True)
a = re.search(r'<svg[^>]*>(.*)</svg>', open(f'{D}/A/simbolo.svg').read(), re.S)[1]
for kind in ('logo-horizontal', 'logo-vertical'):
    for v in ('', '-blanco', '-una-tinta'):
        s = open(f'{D}/i-minuscula/{kind}{v}.svg').read(); i, j = s.index('<defs>'), s.index('</g>\n<path fill')
        open(f'{O}/{kind}{v}.svg', 'w').write(s[:i] + (a.replace('#FFC107', '#1F1F1F') if 'tinta' in v else a) + s[j:])
for n, c in (('simbolo', '#FFC107'), ('simbolo-una-tinta', '#1F1F1F')): open(f'{O}/{n}.svg', 'w').write(open(f'{D}/A/simbolo.svg').read().replace('PascalIA', 'PascaliA').replace('#FFC107', c))
F = '../../kit-marca-pascalia/fuentes'; im = lambda p, w: f'<img src="../{p}.svg" style="width:{w}px">'; A, H = 'A-pascalia', 'i-minuscula'
open(f'{D}/fuente/A-pascalia.html', 'w').write(f'''<!doctype html><meta charset="utf-8"><style>@font-face{{font-family:M;font-weight:800;src:url({F}/montserrat-latin-800-normal.woff2)}}@font-face{{font-family:M;font-weight:600;src:url({F}/montserrat-latin-600-normal.woff2)}}*{{box-sizing:border-box;margin:0}}body{{font:600 26px M;color:#1f1f1f;background:#fff;padding:60px 70px 70px}}h1{{font:800 52px/1.1 M;letter-spacing:-.02em;margin-bottom:36px}}h2{{font:600 28px M;margin:48px 0 16px}}.r{{display:flex;gap:24px;margin-bottom:24px}}.c{{flex:1;height:330px;border-radius:24px;display:flex;align-items:center;justify-content:center;gap:40px;box-shadow:inset 0 0 0 2px #e9e9e9}}.d{{background:#1f1f1f;box-shadow:none}}.k{{background:#FFF8E1;box-shadow:none}}.app{{width:170px;height:170px;border-radius:40px;padding:22px;background:#fff}}.s{{height:230px}}img{{display:block}}</style>
<h1>Propuesta A con las letras actuales</h1><div class="r"><div class="c" style="height:400px">{im(A + "/logo-horizontal", 1040)}</div></div>
<div class="r"><div class="c d" style="flex:1.5">{im(A + "/logo-horizontal-blanco", 560)}</div><div class="c k">{im(A + "/logo-vertical", 290)}</div></div>
<div class="r"><div class="c">{im(A + "/logo-horizontal-una-tinta", 380)}</div><div class="c k"><div class="app">{im(A + "/simbolo", 126)}</div><div class="app" style="background:#1f1f1f">{im(A + "/simbolo", 126)}</div></div><div class="c" style="flex-direction:column;gap:30px">{im(A + "/logo-horizontal", 260)}{im(A + "/logo-horizontal", 170)}{im(A + "/logo-horizontal", 110)}</div></div>
<div class="r"><div style="flex:1"><h2>Logo actual</h2><div class="c s">{im(H + "/logo-horizontal", 560)}</div></div><div style="flex:1"><h2>Propuesta A</h2><div class="c s">{im(A + "/logo-horizontal", 560)}</div></div></div>''')
