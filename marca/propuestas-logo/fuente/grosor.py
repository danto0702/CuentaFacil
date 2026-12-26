# Today's logo with only the stroke width of the interior changed. python3 fuente/grosor.py ; node fuente/pro.cjs grosor
import os, re, pro2
from pro2 import *
K = f'{D}/../kit-marca-pascalia/logos'; OLD = 'stroke-width="3.5"'
def wide(file, w):
    s = open(f'{K}/{file}.svg').read(); assert s.count(OLD) == 1, file
    return s.replace(OLD, f'stroke-width="{w}"')
def show(s):
    i = uid(); j = uid(); s = s.replace('id="petal"', f'id="{i}"').replace('#petal"', f'#{i}"').replace('id="vein"', f'id="{j}"').replace('#vein"', f'#{j}"')
    return re.sub(r'(<svg[^>]*?) width="[\d.]+" height="[\d.]+"', r'\1', s, count=1)
F3 = ('flor', 'logo-horizontal', 'logo-horizontal-blanco')
if __name__ == '__main__':
    rows = ''.join(big(t, *(show(wide(f, w)) for f in F3)) for t, w in (('Hoy', 3.5), ('A · Un poco más ancha', 4.5), ('B · Ancha', 5.5), ('C · Muy ancha', 6.5)))
    px = ''.join(f'<div style="display:inline-block;margin-right:58px;text-align:center;font:600 24px Inter,sans-serif">{t}<div style="display:flex;align-items:end;gap:26px;margin-top:16px">' + ''.join(f'<div style="width:{p}px">{show(wide("flor", w))}</div>' for p in (96, 64, 48, 32)) + '</div></div>' for t, w in (('Hoy', 3.5), ('A', 4.5), ('B', 5.5), ('C', 6.5)))
    open(f'{D}/fuente/grosor.html', 'w').write(f'<meta charset="utf-8"><style>{css}</style><div style="padding:56px 70px 36px"><h1>Tu logo, con líneas interiores más anchas</h1></div>{rows}<div style="padding:10px 70px 70px;white-space:nowrap">{px}</div>')
