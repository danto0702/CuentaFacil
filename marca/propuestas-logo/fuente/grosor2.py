# Wider still: D changes only the lines; E also grows the nodes so they keep standing out. python3 fuente/grosor2.py ; node fuente/pro.cjs grosor-2
from grosor import *
def mk(file, w, n=8, c=9):
    s = wide(file, w); assert s.count('r="8"') == 5 and s.count('r="9"') == 1
    return s.replace('r="8"', f'r="{n}"').replace('r="9"', f'r="{c}"')
V = (('Hoy', 3.5, 8, 9), ('B · La que te recomendé', 5.5, 8, 9), ('D · Más ancha', 7.5, 8, 9), ('E · Más ancha, con los nodos en proporción', 7.5, 10.5, 11))
rows = ''.join(big(t, *(show(mk(f, *v)) for f in F3)) for t, *v in V)
px = ''.join(f'<div style="display:inline-block;margin-right:58px;text-align:center;font:600 24px Inter,sans-serif">{t[:3].strip(" ·")}<div style="display:flex;align-items:end;gap:26px;margin-top:16px">' + ''.join(f'<div style="width:{p}px">{show(mk("flor", *v))}</div>' for p in (96, 64, 48, 32)) + '</div></div>' for t, *v in V)
open(f'{D}/fuente/grosor-2.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>Tu logo, con la línea aún más ancha</h1></div>{rows}<div style="padding:10px 70px 70px;white-space:nowrap">{px}</div>')
