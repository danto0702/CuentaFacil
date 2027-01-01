# A-pascalia with the top of the i stem lowered (same width). python3 fuente/i_baja.py <units> <folder> [dot units]   (cap height = 50.4 units)
import glob, os, re, sys
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); STEM = re.compile(r'(M([\d.]+) ([\d.]+)V)([\d.]+)(H([\d.]+)V[\d.]+Z)(?=[ ]*M[^VZ]*Q)')
def lower_dot(s, d):  # shifts the dot of the i: the subpath right after the stem
    m = [m for m in STEM.finditer(s) if 28 < float(m[3]) - float(m[4]) < 42][0]; i = m.end(); j = s.index('Z', i) + 1
    return s[:i] + re.sub(r'([\d.]+) ([\d.]+)', lambda q: f'{q[1]} {float(q[2]) + d:.3f}', s[i:j]) + s[j:]
def lower(s, drop):
    hit = [m for m in STEM.finditer(s) if 35 < float(m[3]) - float(m[4]) < 42]; assert len(hit) == 1, [m[0] for m in STEM.finditer(s)]; m = hit[0]
    return s[:m.start(4)] + f'{float(m[4]) + drop:.3f}' + s[m.end(4):], m
if __name__ == '__main__':
    drop, out, dot = float(sys.argv[1]), f'{D}/{sys.argv[2]}', float(sys.argv[3]) if len(sys.argv) > 3 else 0; os.makedirs(out, exist_ok=True)
    for f in sorted(glob.glob(f'{D}/A-pascalia/*.svg')):
        s = open(f).read()
        if os.path.basename(f).startswith('logo'): s, m = lower(s, drop); print(os.path.basename(f), 'ancho', round(float(m[6]) - float(m[2]), 3), 'alto', round(float(m[3]) - float(m[4]), 2), '->', round(float(m[3]) - float(m[4]) - drop, 2))
        if dot and os.path.basename(f).startswith('logo'): s = lower_dot(s, dot)
        open(f'{out}/{os.path.basename(f)}', 'w').write(s)
    # board: same as A-pascalia, comparing with the previous i
    h = open(f'{D}/fuente/A-pascalia.html').read(); top, cmp = h.split('<div class="r"><div style="flex:1"><h2>Logo actual')
    top = top.replace('../A-pascalia/', f'../{sys.argv[2]}/').replace('Propuesta A con las letras actuales', 'Propuesta A, con la «i» y su punto más bajos' if dot else 'Propuesta A, con la «i» más baja')
    z = lambda p: f'<div class="c s" style="overflow:hidden;position:relative"><img src="../{p}/logo-horizontal.svg" style="width:1500px;position:absolute;right:60px;top:-60px"></div>'
    open(f'{D}/fuente/{sys.argv[2]}.html', 'w').write(top + f'<div class="r"><div style="flex:1"><h2>Antes</h2>{z("A-pascalia")}</div><div style="flex:1"><h2>Ahora</h2>{z(sys.argv[2])}</div></div>')
