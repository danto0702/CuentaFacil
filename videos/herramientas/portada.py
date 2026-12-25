#!/usr/bin/env python3
# Thumbnail 1080x1920 for the week series. Usage: portada.py <project> "<TITLE with [yellow]>" "<bottom tag>" <icon from piezas.py | pascal>
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import piezas as pz
p, title, tag, icon = sys.argv[1:5]; pz.setroot(p)   # icon '@name' = image from banco/
art = '<img class="ps" src="../assets/chars/pascal-celular.webp">' if icon == 'pascal' else f'<div class="pj"><img src="../{pz.asset(icon[1:])}"></div>' if icon[0] == '@' else f'<div class="ic">{pz.ico(icon, 470, "#1F1F1F", 1.5)}</div>'
t = re.sub(r'\[(.+?)\]', r'<em>\1</em>', title).replace('|', '<br>')
os.makedirs(f'{p}/portada', exist_ok=True)
open(f'{p}/portada/portada.html', 'w').write(f'''<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><style>
@font-face{{font-family:"Montserrat";font-weight:800;src:url("../assets/fonts/montserrat-latin-800-normal.woff2")}}
*{{margin:0;padding:0;box-sizing:border-box}}
body{{width:1080px;height:1920px;overflow:hidden;background:radial-gradient(80% 50% at 50% 58%,#343434,#1F1F1F 60%,#141414);position:relative;font:800 60px Montserrat}}
.ray{{position:absolute;left:-760px;top:-180px;width:2600px;height:2600px;border-radius:50%;background:repeating-conic-gradient(rgba(255,193,7,.09) 0 6deg,transparent 6deg 18deg)}}
.lg{{position:absolute;left:70px;top:90px;width:430px}}
.t{{position:absolute;left:70px;right:50px;top:270px;font:800 138px/1 Montserrat;color:#fff;letter-spacing:-.035em}}.t em{{font-style:normal;color:#FFC107}}
.ic{{position:absolute;left:240px;top:920px;width:600px;height:600px;border-radius:150px;background:#FFC107;display:grid;place-items:center;transform:rotate(-5deg);box-shadow:0 50px 100px -20px rgba(0,0,0,.8)}}
.ps{{position:absolute;left:330px;top:800px;height:900px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.pj{{position:absolute;left:0;right:0;top:760px;text-align:center}}.pj img{{height:900px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
.tag{{position:absolute;left:0;right:0;top:1610px;text-align:center}}.tag span{{display:inline-block;padding:26px 46px;border-radius:999px;background:#1F1F1F;box-shadow:inset 0 0 0 5px #FFC107;color:#fff;font:800 52px/1 Montserrat}}
</style></head><body><div class="ray"></div><img class="lg" src="../assets/brand/logo-horizontal-blanco.png"><p class="t">{t}</p>{art}<div class="tag"><span>{tag}</span></div></body></html>''')
