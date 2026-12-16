#!/usr/bin/env python3
# 16:9 version for YouTube of a vertical week-series video. The vertical render (renders/<project>.mp4) is placed,
# scaled to 1080 px high, in the centre of a 1920x1080 PascalIA background: title and logo on the left, the QR to
# pascalia.lat and the address on the right. Audio is copied unchanged.
# Usage: horizontal.py <project dir> "<title>" ["<subtitle>"]  ->  renders/<project>-horizontal.mp4
# The upload workflow stores it in Drive as video-horizontal.mp4, next to video.mp4, in the same folder.
import os, subprocess, sys, tempfile, html

HERE = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(sys.argv[1]); name = os.path.basename(root)
title = sys.argv[2]; sub = sys.argv[3] if len(sys.argv) > 3 else '1 idea práctica de IA cada día'
src = os.path.join(root, 'renders', f'{name}.mp4'); out = os.path.join(root, 'renders', f'{name}-horizontal.mp4')
F = os.path.join(root, 'assets', 'fonts'); M = os.path.join(HERE, 'marca')
page = f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:M;font-weight:800;src:url("file://{F}/montserrat-latin-800-normal.woff2")}}
@font-face{{font-family:I;font-weight:600;src:url("file://{F}/inter-latin-600-normal.woff2")}}
*{{margin:0;box-sizing:border-box}}
body{{width:1920px;height:1080px;overflow:hidden;position:relative;background:radial-gradient(60% 80% at 50% 50%,#2C2C2C,#1F1F1F 60%,#141414)}}
.dots{{position:absolute;inset:0;background-image:radial-gradient(rgba(255,193,7,.10) 2px,transparent 2px);background-size:44px 44px}}
.slot{{position:absolute;left:652px;top:0;width:616px;height:1080px;background:#000;box-shadow:0 0 0 4px #FFC107,0 0 80px rgba(255,193,7,.25)}}
.l{{position:absolute;left:70px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center;gap:36px}}
.l img{{width:420px}}
.l h1{{font:800 62px/1.08 M;color:#fff;letter-spacing:-.02em}}
.l h1 em{{font-style:normal;color:#FFC107}}
.l p{{font:600 34px/1.3 I;color:#E9E9E9}}
.r{{position:absolute;right:70px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px}}
.r b{{font:800 48px/1.1 M;color:#fff;text-align:center}}
.qr{{width:360px;height:360px;border-radius:34px;background:#fff;padding:30px;box-shadow:0 0 0 7px #FFC107}}
.qr img{{width:300px;height:300px;display:block}}
.r span{{padding:16px 26px;border-radius:24px;box-shadow:inset 0 0 0 4px #FFC107;font:800 66px/1 M;color:#FFC107;white-space:nowrap}}
.r small{{font:600 30px/1 I;color:#E9E9E9}}
</style></head><body><div class="dots"></div><div class="slot"></div>
<div class="l"><img src="file://{M}/logo-horizontal-blanco.png" alt=""><h1>{html.escape(title).replace('[', '<em>').replace(']', '</em>')}</h1><p>{html.escape(sub)}</p></div>
<div class="r"><b>¿Te ayudamos?</b><div class="qr"><img src="file://{M}/qr-pascalia.png" alt=""></div><small>Entra a</small><span>pascalia.lat</span></div>
</body></html>'''
with tempfile.TemporaryDirectory() as t:
    hp = os.path.join(t, 'fondo.html'); png = os.path.join(t, 'fondo.png'); open(hp, 'w').write(page)
    env = dict(os.environ, NODE_PATH=subprocess.check_output(['npm', 'root', '-g'], text=True).strip())
    subprocess.check_call(['node', os.path.join(HERE, 'captura.js'), hp, png, '1920', '1080'], env=env)
    subprocess.check_call(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-loop', '1', '-i', png, '-i', src, '-filter_complex',
                           '[1:v]scale=-2:1080[v];[0:v][v]overlay=(W-w)/2:0:shortest=1,format=yuv420p[o]',
                           '-map', '[o]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30',
                           '-c:a', 'copy', '-movflags', '+faststart', out])
print(out)
