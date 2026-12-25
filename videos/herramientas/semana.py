# Shared builder for the week series (14-20 Dec): the doc's common rules in one place.
# 1080x1920, PascalIA palette (#FFC107, #1F1F1F, #E9E9E9, #FFF8E1); on-screen text yellow on graphite in the top third;
# subtitles for every voice line (white, graphite outline, bottom third, max 6 words); small PascalIA flower top right;
# 1 s closing card with the flower and the wordmark. Each project's tools/build.py defines lines (tools/lineas.txt) and
# scenes (id, bg, tail, top_text, css, body, jsf(D, s, d)); scene ids equal line ids, or start with "x" for silent scenes.
import os, json, re, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = 'pascalia.lat'

Y = '#FFC107'; G = '#1F1F1F'; LG = '#E9E9E9'; CR = '#FFF8E1'

FONTS = '''
@font-face{font-family:"Montserrat";font-weight:700;src:url("assets/fonts/montserrat-latin-700-normal.woff2") format("woff2")}
@font-face{font-family:"Montserrat";font-weight:800;src:url("assets/fonts/montserrat-latin-800-normal.woff2") format("woff2")}
@font-face{font-family:"Inter";font-weight:500;src:url("assets/fonts/inter-latin-500-normal.woff2") format("woff2")}
@font-face{font-family:"Inter";font-weight:600;src:url("assets/fonts/inter-latin-600-normal.woff2") format("woff2")}
'''

CSS = f'''
#root{{font-family:"Inter",sans-serif;color:#fff}}
.bg-dk{{position:absolute;inset:0;background:radial-gradient(90% 55% at 50% 38%,#2C2C2C 0%,{G} 55%,#141414 100%)}}
.bg-lt{{position:absolute;inset:0;background:linear-gradient(180deg,{G} 0 330px,{LG} 330px)}}
.bg-cr{{position:absolute;inset:0;background:linear-gradient(180deg,{G} 0 330px,{CR} 330px)}}
.dots{{position:absolute;inset:0;background-image:radial-gradient(rgba(255,193,7,.09) 2px,transparent 2px);background-size:44px 44px}}
.flw{{position:absolute;right:46px;top:52px;width:84px;height:84px}}
.tt{{position:absolute;left:60px;right:150px;top:120px;display:flex;justify-content:flex-start}}
.tt span{{display:inline-block;padding:18px 28px;border-radius:22px;background:{G};box-shadow:inset 0 0 0 3px rgba(255,193,7,.55),0 18px 40px -16px rgba(0,0,0,.7);
  color:{Y};font:800 64px/1.08 "Montserrat",sans-serif;letter-spacing:-.02em}}
.sb{{position:absolute;left:60px;right:60px;bottom:330px;text-align:center;opacity:0;
  font:800 60px/1.12 "Montserrat",sans-serif;color:#fff;letter-spacing:-.01em;
  -webkit-text-stroke:12px {G};paint-order:stroke fill;text-shadow:0 6px 18px rgba(0,0,0,.55)}}
.ph{{position:absolute;border-radius:60px;background:#101010;padding:14px;box-shadow:0 40px 80px -24px rgba(0,0,0,.85),inset 0 0 0 3px #3A3A3A}}
.ph .in{{position:absolute;inset:14px;border-radius:46px;overflow:hidden;background:#F4F4F2}}
.ch-top{{position:absolute;left:0;right:0;top:0;height:120px;background:#FFFFFF;display:flex;align-items:center;gap:18px;padding:30px 30px 0;
  box-shadow:0 2px 0 #E2E2E2;color:{G};font:800 36px/1 "Montserrat",sans-serif}}
.ch-top i{{width:58px;height:58px;border-radius:50%;background:{G};display:grid;place-items:center;font-style:normal;font-size:30px;color:{Y}}}
.ch-top small{{display:block;margin-top:6px;font:500 25px/1 "Inter",sans-serif;color:#5E5E5E}}
.ch-clip{{position:absolute;left:0;right:0;top:122px;bottom:118px;overflow:hidden}}
.ch-body{{position:absolute;left:24px;right:24px;top:24px;display:flex;flex-direction:column;gap:20px}}
.bu{{max-width:84%;padding:20px 24px;border-radius:30px;font:500 37px/1.3 "Inter",sans-serif;color:{G}}}
.bu.me{{align-self:flex-end;background:{Y};border-bottom-right-radius:8px;font-weight:600}}
.bu.ai{{align-self:flex-start;background:#FFFFFF;border-bottom-left-radius:8px;box-shadow:0 2px 0 #E0E0E0}}
.ch-in{{position:absolute;left:20px;right:20px;bottom:22px;min-height:80px;border-radius:40px;background:#FFFFFF;box-shadow:inset 0 0 0 2px #DDD;
  display:flex;align-items:center;padding:14px 100px 14px 30px;font:500 34px/1.3 "Inter",sans-serif;color:{G}}}
.ch-in:after{{content:"➤";position:absolute;right:12px;top:50%;margin-top:-30px;width:60px;height:60px;border-radius:50%;background:{G};color:{Y};
  display:grid;place-items:center;font-size:28px}}
.ch-in .ph0{{color:#6E6E6E}}
.typ{{display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:bottom}}
.card{{position:absolute;border-radius:34px;background:{G};box-shadow:inset 0 0 0 3px #3A3A3A,0 30px 60px -20px rgba(0,0,0,.8);color:#fff}}
.big{{position:absolute;left:0;right:0;text-align:center;font:800 300px/1 "Montserrat",sans-serif;color:{Y};letter-spacing:-.04em;text-shadow:0 0 60px rgba(255,193,7,.45)}}
.h{{position:absolute;left:60px;right:60px;text-align:center;font:800 76px/1.06 "Montserrat",sans-serif;letter-spacing:-.02em;color:#fff}}
.h em{{font-style:normal;color:{Y}}}
.pill{{position:absolute;left:0;right:0;text-align:center}}
.pill span{{display:inline-flex;align-items:center;gap:12px;padding:18px 32px;border-radius:999px;font:800 40px/1 "Montserrat",sans-serif;background:{Y};color:{G}}}
.pill.k span{{background:{G};color:#fff;box-shadow:inset 0 0 0 3px {Y}}}
.endc{{position:absolute;inset:0;background:{G};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px}}
.endc img.f{{width:250px;height:250px}}
.endc img.w{{width:820px}}
'''

def flower(id_='X-flw', cls='flw'):
    return f'<img id="{id_}" class="{cls}" src="assets/brand/flower.svg" alt="">'

def top(text):
    return f'<div id="X-tt" class="tt"><span>{text}</span></div>' if text else ''

def chat(id_, msgs, inp='<span class="ph0">Escribe un mensaje…</span>', title='Asistente IA', style=''):
    """Generic chat mockup (no brand logos). msgs: list of (who 'me'|'ai', html, element id)."""
    b = ''.join(f'<div id="{i}" class="bu {w}">{h}</div>' for w, h, i in msgs)
    return (f'<div id="{id_}" class="ph" style="{style}"><div class="in">'
            f'<div class="ch-top"><i>✦</i><div>{title}<small>en línea</small></div></div>'
            f'<div class="ch-clip"><div class="ch-body" id="{id_}-b">{b}</div></div><div class="ch-in" id="{id_}-in">{inp}</div></div></div>')

def contact_line(tema):
    """lineas.txt row for the closing contact scene 'c'. Owner's rule: every video closes with PascalIA's page and its QR
    (pascalia.lat), never with the phone number."""
    tts = f'Si quieres que te ayudemos a {tema}, entra a pascalia punto lat, o escanea el código.'
    shown = f'Si quieres que te ayudemos a {tema}, entra a {WEB} o escanea el código.'
    return f'c|P|{tts}|{shown}'

def contact_post(tema):
    return f'¿Quieres que te ayudemos a {tema}? Entra a 👉 {WEB}'

def contact(pascal=False, tt='¿Te ayudamos?', tail=.9):
    """Closing scene 'c': graphite card with rays, PascalIA logo, QR to https://pascalia.lat and the address in yellow.
    pascal=True adds the Pascal character (yellow PascalIA cap, phone in hand) on the right."""
    L = 90 if pascal else 280
    css = f'''
.X-bg{{position:absolute;inset:0;background:radial-gradient(70% 45% at 50% 42%,#343434 0%,{G} 60%,#121212 100%)}}
.X-ray{{position:absolute;left:50%;top:42%;width:2600px;height:2600px;margin:-1300px 0 0 -1300px;border-radius:50%;
  background:repeating-conic-gradient(rgba(255,193,7,.075) 0 6deg,transparent 6deg 18deg)}}
.X-lg{{position:absolute;left:{L if pascal else 260}px;top:300px;width:{520 if pascal else 560}px}}
.X-qr{{position:absolute;left:{L}px;top:470px;width:520px;height:520px;border-radius:44px;background:#fff;padding:40px;
  box-shadow:0 0 0 8px {Y},0 40px 80px -20px rgba(0,0,0,.8)}}
.X-qr img{{width:440px;height:440px;display:block}}
.X-sc{{position:absolute;left:{L}px;width:520px;top:1030px;text-align:center;font:600 40px/1 "Inter",sans-serif;color:#E9E9E9}}
.X-wa{{position:absolute;left:{60 if pascal else 0}px;right:{'auto' if pascal else '0'};top:1110px;text-align:{'left' if pascal else 'center'}}}
.X-wa b{{display:block;font:800 46px/1 "Montserrat",sans-serif;color:#fff;margin-bottom:18px;{'padding-left:30px' if pascal else ''}}}
.X-wa span{{display:inline-block;padding:20px 30px;border-radius:28px;background:{G};box-shadow:inset 0 0 0 4px {Y};
  font:800 {84 if pascal else 110}px/1 "Montserrat",sans-serif;color:{Y};letter-spacing:-.02em;white-space:nowrap}}
.X-ps{{position:absolute;right:30px;top:640px;height:900px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))}}
''' + ('#root .sb{right:390px;left:50px}' if pascal else '')
    body = ('<div class="X-bg"></div><div class="X-ray" id="X-ray"></div>'
            '<img class="X-lg" id="X-lg" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA">'
            '<div class="X-qr" id="X-qr"><img src="assets/brand/qr-pascalia.png" alt="Código QR a pascalia.lat"></div>'
            '<div class="X-sc" id="X-sc">Escanéalo con tu celular</div>'
            f'<div class="X-wa" id="X-wa"><b>Entra a</b><span id="X-num">{WEB}</span></div>'
            + ('<img class="X-ps" id="X-ps" src="assets/chars/pascal-celular.webp" alt="Pascal">' if pascal else ''))
    def js(D, s, d):
        j = (f'tl.fromTo("#X-ray",{{rotation:0}},{{rotation:24,duration:{D},ease:"none"}},0);'
             'tl.from("#X-lg",{opacity:0,y:-30,duration:.35},0);'
             'tl.from("#X-qr",{opacity:0,scale:.7,duration:.45,ease:"back.out(1.7)"},.1);'
             'tl.from("#X-sc",{opacity:0,duration:.3},.4);'
             'tl.from("#X-wa",{opacity:0,y:40,duration:.4,ease:"power3.out"},.3);'
             f'tl.to("#X-num",{{scale:1.06,duration:.25,yoyo:true,repeat:1}},{s + d * .55:.2f});')
        if pascal: j += 'tl.from("#X-ps",{opacity:0,x:160,duration:.5,ease:"power3.out"},.25);'
        return j
    return ('c', 'none', tail, tt, css, body, js)

def page(cid, css, body, js):
    return f'''<!doctype html>
<html lang="es-CO">
<head><meta charset="UTF-8" /></head>
<body>
<template>
<style>
{FONTS}
#root{{position:absolute;inset:0;overflow:hidden}}
{CSS}
{css}
</style>
<div id="root" data-composition-id="{cid}" data-width="1080" data-height="1920">
{body}
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{js}
window.__timelines["{cid}"] = tl;
</script>
</template>
</body>
</html>
'''

def subs(text, max_words=6):
    """Split a line into subtitle phrases of at most max_words, cutting at punctuation when possible."""
    words = text.split(); out = []; cur = []
    for w in words:
        if cur and len(' '.join(cur + [w])) > 40: out.append(' '.join(cur)); cur = []   # at most two lines on screen
        cur.append(w)
        if len(cur) >= max_words or (re.search(r'[.!?…:;,]$', w) and len(cur) >= 3):
            out.append(' '.join(cur)); cur = []
    if cur:
        prev = out[-1].split() if out else []
        if prev and len(cur) <= 2 and len(prev) + len(cur) <= max_words and len(' '.join(prev + cur)) <= 40: out[-1] += ' ' + ' '.join(cur)
        elif prev and len(cur) <= 2 and not re.search(r'[.!?…:;,]$', prev[-1]):
            allw = prev + cur; h = (len(allw) + 1) // 2; out[-1] = ' '.join(allw[:h]); out.append(' '.join(allw[h:]))
        else: out.append(' '.join(cur))
    return out

class Project:
    def __init__(self, root, lead=.15):
        self.root = root; self.vo = os.path.join(root, 'assets', 'audio', 'vo'); self.lead = lead; self.lines = {}
        p = os.path.join(root, 'tools', 'lineas.txt')
        for row in open(p, encoding='utf8').read().strip().splitlines():
            n, who, _, shown = row.split('|'); self.lines[n] = shown

    def dur(self, n):
        p = os.path.join(self.vo, f'{n}.wav')
        if os.path.exists(p):
            return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
        return max(1.0, len(self.lines[n]) / 15)

    def build(self, scenes, end_dur=1.0, music_vol=.32):
        """scenes: (id, bg, tail, top_text, css, body, jsf). Silent scenes: id starting with 'x' and tail = duration."""
        fr = os.path.join(self.root, 'compositions', 'frames'); os.makedirs(fr, exist_ok=True)
        for src, dst in (('qr-pascalia.png', 'brand'), ('logo-horizontal-blanco.png', 'brand'), ('pascal-celular.webp', 'chars')):
            os.makedirs(os.path.join(self.root, 'assets', dst), exist_ok=True)
            shutil.copyfile(os.path.join(HERE, 'marca', src), os.path.join(self.root, 'assets', dst, src))
        for f in os.listdir(fr): os.remove(os.path.join(fr, f))
        t = 0.0; rows = []; timing = []
        all_sc = list(scenes) + [('xend', 'none', end_dur, '', '', '<div class="endc" id="X-e"><img class="w" id="X-ew" src="assets/brand/logo-horizontal-blanco.png" alt="PascalIA"></div>',
                                  lambda D, s, d: 'tl.from("#X-ew",{opacity:0,scale:.7,duration:.4,ease:"back.out(1.8)"},0);')]
        for n, bg, tail, tt, css, body, jsf in all_sc:
            cid = f'f{n}'; silent = n.startswith('x')
            d = 0.0 if silent else round(self.dur(n), 2); s = 0.0 if silent else self.lead
            D = round(tail if silent else s + d + tail, 2)
            caps = ''; cj = ''
            if not silent:
                parts = subs(self.lines[n]); tot = sum(len(p) + 3 for p in parts); c = s
                for j, part in enumerate(parts):
                    pd = d * (len(part) + 3) / tot
                    caps += f'<p class="sb" id="{cid}-sb{j}">{part}</p>'
                    cj += f'tl.set("#{cid}-sb{j}",{{opacity:1}},{c:.2f});\n'
                    cj += f'tl.set("#{cid}-sb{j}",{{opacity:0}},{min(D - .03, c + pd + (.25 if j == len(parts) - 1 else 0)):.2f});\n'
                    c += pd
            bgh = {'dk': '<div class="bg-dk"></div><div class="dots"></div>', 'lt': '<div class="bg-lt"></div>',
                   'cr': '<div class="bg-cr"></div>', 'none': ''}[bg]
            chrome = '' if n == 'xend' else flower() + top(tt)
            js = jsf(D, s, d)
            html = page(cid, css.replace('X-', f'{cid}-'), (bgh + body + chrome).replace('X-', f'{cid}-') + caps, js.replace('X-', f'{cid}-') + cj)
            open(os.path.join(fr, f'{cid}.html'), 'w').write(html)
            rows.append(f'      <div id="{cid}" class="clip" data-composition-id="{cid}" data-composition-src="compositions/frames/{cid}.html" data-start="{t:.2f}" data-duration="{D:.2f}" data-track-index="1" data-width="1080" data-height="1920"></div>')
            if not silent and os.path.exists(os.path.join(self.vo, f'{n}.wav')):
                rows.append(f'      <audio id="vo-{n}" src="assets/audio/vo/{n}.wav" data-start="{t + s:.2f}" data-duration="{d}" data-track-index="3" data-volume="1"></audio>')
            timing.append({'id': n, 'start': round(t, 2), 'dur': D, 'vo': [round(t + s, 2), d] if not silent else None})
            t = round(t + D, 2)
        if os.path.exists(os.path.join(self.root, 'assets', 'audio', 'music.wav')):
            rows.append(f'      <audio id="music" src="assets/audio/music.wav" data-start="0" data-duration="{t}" data-track-index="4" data-volume="{music_vol}"></audio>')
        json.dump({'total': t, 'scenes': timing, 'video': timing[-1]['start'], 'speech': [x['vo'] for x in timing if x['vo']]},
                  open(os.path.join(self.root, 'tools', 'timing.json'), 'w'), indent=1)
        open(os.path.join(self.root, 'index.html'), 'w').write(f'''<!doctype html>
<html lang="es-CO">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: {G}; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{t}" data-width="1080" data-height="1920">
{chr(10).join(rows)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
''')
        print('total', t)
        return t
