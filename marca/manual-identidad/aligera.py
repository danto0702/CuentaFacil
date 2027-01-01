# Points manual.html at small copies (.mini/) of the large PNGs so the PDF stays light. Needs pillow. Run between generar.py and pdf.cjs.
import re, os, hashlib
from PIL import Image
h = open('manual.html').read(); os.makedirs('.mini', exist_ok=True)
def mini(m):
    f = m[1]; i = Image.open(f); big = 480 if '/productos/' in f else 1300; i.thumbnail((big, big * 2), Image.LANCZOS); a = 'A' in i.getbands() and i.getchannel('A').getextrema()[0] < 255
    o = '.mini/' + hashlib.md5(f.encode()).hexdigest()[:10] + ('.png' if a else '.jpg')
    if a: i.thumbnail((640, 640), Image.LANCZOS); i.save(o)
    else: i.convert('RGB').save(o, quality=90)
    return f'src="{o}"'
open('manual-ligero.html', 'w').write(re.sub(r'src="(\.\./kit-marca-pascalia/(?:piezas|sub-marcas)/[^"]+\.png)"', mini, h))
