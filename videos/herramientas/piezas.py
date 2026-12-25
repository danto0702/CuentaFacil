# Small visual pieces shared by the 25-31 Dec videos: entrance tweens, line icons, cards and a call screen. Used with semana.py.
from semana import Y, G
def at(s, d, f): return round(s + d * f, 2)
TT = 'tl.from("#X-tt",{opacity:0,y:-40,duration:.3,ease:"power3.out"},0);'
def up(i, t, dy=60): return f'tl.from("#X-{i}",{{opacity:0,y:{dy},duration:.35,ease:"power3.out"}},{t});'
def pop(i, t): return f'tl.from("#X-{i}",{{opacity:0,scale:.5,duration:.38,ease:"back.out(1.9)"}},{t});'
def side(i, t, dx=-120): return f'tl.from("#X-{i}",{{opacity:0,x:{dx},duration:.35,ease:"back.out(1.4)"}},{t});'
def slam(i, t): return f'tl.from("#X-{i}",{{opacity:0,scale:2.3,duration:.26,ease:"power4.in"}},{t});'
def zoom(i, D, a=1, b=1.06): return f'tl.fromTo("#X-{i}",{{scale:{a}}},{{scale:{b},duration:{D},ease:"none"}},0);'
def shake(i, t, n=7): return f'tl.to("#X-{i}",{{x:-12,duration:.05,yoyo:true,repeat:{n},ease:"none"}},{t});'
_I = {
 'tienda': '<path d="M4 10l2-6h12l2 6M4 10v10h16V10M4 10a2.7 2.7 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0 2.700 2.700 0 0 0 5.300 0M10 20v-5h4v5"/>',
 'idea': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.500 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>',
 'carpeta': '<path d="M3 6h6l2 2.500h10V19H3zM8 13.500h8"/>', 'precio': '<path d="M5 3h14v18l-2.300-1.500L14.300 21 12 19.500 9.700 21l-2.400-1.500L5 21zM9 8h6M9 12h6"/>',
 'chat': '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>', 'contrato': '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 11h6M9 14h6M9 17h3"/>',
 'web': '<path d="M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01M7 13h5M7 16h9"/>', 'firma': '<path d="M4 20h16M5 16c3-8 5-11 6.500-10S9 14 10 15s3-4 4-3 .5 3 2 3 2-1 3-2"/>',
 'cuelga': '<path d="M3 13c5-5 13-5 18 0l-2 3-4-1.500v-2.200a12 12 0 0 0-6 0v2.200L5 16z"/>', 'llama': '<path d="M6 3l3 1 1 4-2 2a12 12 0 0 0 6 6l2-2 4 1 1 3c-1 2-3 3-5 2.500C9 19 5 15 3.500 8 3 6 4 4 6 3z"/>',
 'llave': '<path d="M15 9a4 4 0 1 0-4.500 4L11 13l-7 7v1h3v-2h2v-2h2l2.500-2.500A4 4 0 0 0 15 9zM12.500 7.500h.01" transform="translate(3 0)"/>',
 'familia': '<path d="M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a2.400 2.400 0 1 0 0-4.800 2.400 2.400 0 0 0 0 4.800zM2.500 20c0-4 2.500-6.500 5.500-6.500s5.500 2.500 5.500 6.500M14.500 14.300c3.500-1.300 7 1 7 5.700"/>',
 'mic': '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>'}
def ico(n, size=110, col=Y, sw=1.7): return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{_I[n]}</svg>'
CSS = f'''
.row{{position:absolute;left:80px;right:80px;height:270px;border-radius:40px;background:#262626;box-shadow:inset 0 0 0 3px #454545,0 30px 60px -24px rgba(0,0,0,.9);display:flex;align-items:center;gap:40px;padding:0 46px;color:#fff}}
.row .ci{{flex:none;width:170px;height:170px;border-radius:44px;background:{G};box-shadow:inset 0 0 0 4px {Y};display:grid;place-items:center}}
.row b{{display:block;font:800 60px/1.08 "Montserrat",sans-serif;letter-spacing:-.02em}}.row small{{display:block;margin-top:12px;font:500 38px/1.25 "Inter",sans-serif;color:#D8D8D8}}
.row.y{{background:{Y};color:{G};box-shadow:0 30px 60px -24px rgba(0,0,0,.9)}}.row.y small{{color:#3A3000}}
.big2{{position:absolute;left:60px;right:60px;text-align:center;font:800 118px/1.02 "Montserrat",sans-serif;letter-spacing:-.03em;color:#fff}}.big2 em{{font-style:normal;color:{Y}}}
.call{{position:absolute;left:170px;top:390px;width:740px;height:1000px;border-radius:64px;background:linear-gradient(180deg,#3B4252,#1B1F29);box-shadow:0 0 0 14px #101010,0 0 0 17px #3A3A3A,0 50px 90px -20px rgba(0,0,0,.9);color:#fff;text-align:center;overflow:hidden}}
.call .av{{position:absolute;left:260px;top:210px;width:220px;height:220px;border-radius:50%;background:#FFE7A0;color:{G};display:grid;place-items:center;font:800 110px/1 "Montserrat",sans-serif}}
.call .rg{{position:absolute;left:260px;top:210px;width:220px;height:220px;border-radius:50%;border:5px solid rgba(255,255,255,.55)}}
.call .st{{position:absolute;left:0;right:0;top:80px;font:500 38px/1 "Inter",sans-serif;color:#D6DAE4}}.call .nm2{{position:absolute;left:0;right:0;top:480px;font:800 84px/1 "Montserrat",sans-serif}}
.call .bt{{position:absolute;bottom:90px;width:150px;height:150px;border-radius:50%;display:grid;place-items:center}}
'''
def row(i, top, icon, title, sub='', y=False):
    return f'<div class="row{" y" if y else ""}" id="X-{i}" style="top:{top}px"><div class="ci">{ico(icon)}</div><div><b>{title}</b>{f"<small>{sub}</small>" if sub else ""}</div></div>'

# --- characters and ready-made scenes (each returns a scene tuple for semana.Project.build) ---
import os, shutil
from semana import chat
BANCO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'banco'); _ROOT = None
def setroot(r): global _ROOT; _ROOT = r
def asset(name):
    for d in ('personajes', 'objetos', 'fondos'):
        for e in ('webp', 'png'):
            s = os.path.join(BANCO, d, f'{name}.{e}')
            if os.path.exists(s):
                o = os.path.join(_ROOT, 'assets', 'banco'); os.makedirs(o, exist_ok=True); shutil.copyfile(s, os.path.join(o, f'{name}.{e}')); return f'assets/banco/{name}.{e}'
    raise SystemExit(f'no asset {name}')
def fig(i, name, top, h, cx=540):
    """Bank character/object centred at cx, `h` px high. Ends above the subtitle zone (y < 1400) when top + h <= 1400."""
    return f'<div id="X-{i}" style="position:absolute;left:{cx - 600}px;width:1200px;top:{top}px;height:{h}px;text-align:center"><img src="{asset(name)}" style="height:{h}px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6))"></div>'
def sway(i, D): return f'tl.fromTo("#X-{i}",{{scale:1,transformOrigin:"50% 100%"}},{{scale:1.05,duration:{D},ease:"none"}},0);'
CSS += '''
.bub{position:absolute;left:90px;right:90px;padding:38px 40px;border-radius:44px;background:#fff;color:#1F1F1F;text-align:center;font:800 62px/1.12 "Montserrat",sans-serif;box-shadow:0 30px 60px -20px rgba(0,0,0,.8)}
.bub:after{content:"";position:absolute;left:470px;bottom:-46px;border:24px solid transparent;border-top-color:#fff}.bub em{font-style:normal;box-shadow:inset 0 -.36em 0 #FFC107}
.bub.y{background:#FFC107}.bub.y:after{border-top-color:#FFC107}
.tt span{text-wrap:balance}
.w{opacity:0}
.sheet{position:absolute;left:70px;right:70px;border-radius:40px;background:#fff;color:#1F1F1F;padding:44px 46px;font:500 42px/1.34 "Inter",sans-serif;box-shadow:0 40px 80px -24px rgba(0,0,0,.9)}
.sheet h3{font:800 50px/1.1 "Montserrat",sans-serif;margin-bottom:24px}
.tb{width:100%;border-collapse:collapse;font:600 40px/1.2 "Inter",sans-serif}.tb td{padding:19px 6px;border-bottom:3px solid #E6E6E6}.tb td:last-child{text-align:right;font-weight:600;white-space:nowrap}.tb tr.tot td{border:0;background:#FFC107;font:800 46px/1.1 "Montserrat",sans-serif;padding:24px 16px}
.hl{background:linear-gradient(#FFC107,#FFC107) no-repeat 0 0/0% 100%;border-radius:8px;padding:0 5px}
.num{position:absolute;left:140px;top:430px;width:800px;height:830px}
'''
PH = 'left:140px;top:380px;width:800px;height:1010px'
def hook(n, tt, bubble, who, extra='', yellow=False, tail=.1, bt=400, ft=700, fh=690):
    """Speech bubble + bank character."""
    return (n, 'dk', tail, tt, CSS, f'<div class="bub{" y" if yellow else ""}" id="X-q" style="top:{bt}px">{bubble}</div>' + fig('p', who, ft, fh) + extra,
            lambda D, s, d: 'tl.from("#X-p",{opacity:0,y:160,duration:.35,ease:"power3.out"},0);' + pop('q', .15) + sway('p img', D))
def rows(n, tt, items, yellow=False, tail=.2, dx=-120):
    """Up to three rows: (icon, title, sub, fraction of the line at which it enters)."""
    tops = {1: [640], 2: [500, 830], 3: [420, 730, 1040]}[len(items)]
    return (n, 'dk', tail, tt, CSS, ''.join(row(f'r{k}', tops[k], *it[:3], yellow) for k, it in enumerate(items)),
            lambda D, s, d: TT + ''.join(side(f'r{k}', at(s, d, it[3]), dx) for k, it in enumerate(items)))
def typing(n, tt, prompt, greet=None, tail=.3, size=46):
    """Chat mockup; the prompt appears word by word, in time with the voice."""
    ws = prompt.split(); sp = ' '.join(f'<span class="w" id="X-w{i}">{w}</span>' for i, w in enumerate(ws))
    m = ([('ai', greet, 'X-h')] if greet else []) + [('me', f'<span style="font-size:{size}px;line-height:1.3">{sp}</span>', 'X-pm')]
    return (n, 'dk', tail, tt, CSS, chat('X-ph', m, style=PH),
            lambda D, s, d: TT + 'tl.from("#X-ph",{y:300,opacity:0,duration:.3,ease:"power3.out"},0);' + ''.join(f'tl.set("#X-w{i}",{{opacity:1}},{s + d * .94 * i / len(ws):.2f});' for i in range(len(ws))))
def sheet(n, tt, html, top=420, tail=.4, js=None, extra='', who=None, ft=960, fh=430):
    """White sheet; elements with class hl get a yellow highlight, rows of a table enter one by one."""
    return (n, 'dk', tail, tt, CSS, f'<div class="sheet" id="X-sh" style="top:{top}px">{html}</div>' + extra + (fig('z', who, ft, fh) if who else ''),
            lambda D, s, d: TT + up('sh', 0, 200) + (up('z', .3, 160) if who else '') + (f'tl.from("#X-sh tr,#X-sh .li",{{opacity:0,x:-40,duration:.25,stagger:{d * .11:.2f}}},.25);' if ('<tr' in html or 'class="li"' in html) else '')
            + (f'tl.to("#X-sh .hl",{{backgroundSize:"100% 100%",duration:.35,stagger:.3}},{at(s, d, .5)});' if 'class="hl' in html else '') + (js(D, s, d) if js else ''))
def big(n, tt, l1, l2, size2=130, tail=.25, f1=.05, f2=.5):
    return (n, 'dk', tail, tt, CSS, f'<p class="big2" id="X-a" style="top:560px">{l1}</p><p class="big2" id="X-b" style="top:860px;font-size:{size2}px"><em>{l2}</em></p>',
            lambda D, s, d: TT + up('a', at(s, d, f1)) + slam('b', at(s, d, f2)))
def truco(n, k, nxt, tail=.3):
    """Series card: 1 truco al dia #k."""
    return (n, 'dk', tail, f'1 truco al día · #{k}', CSS, f'<div class="card num" id="X-cd"></div><p class="big" id="X-n" style="top:540px">#{k}</p><p class="h" id="X-l" style="top:930px;font-size:68px">Guárdalo<br><em>{nxt}</em></p>',
            lambda D, s, d: TT + pop('cd', 0) + slam('n', .12) + up('l', at(s, d, .4)))
_I.update({
 'ventana': '<path d="M4 3h16v18H4zM12 3v18M4 12h16"/>', 'varita': '<path d="M4 20L14 10M13 7l1-3 1 3 3 1-3 1-1 3-1-3-3-1zM19 14l.6 1.600L21 16l-1.400.6L19 18l-.6-1.400L17 16l1.400-.4z"/>',
 'ojo': '<path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>', 'correo': '<path d="M3 6h18v13H3zM3 7l9 7 9-7"/>',
 'manos': '<path d="M14 6l4 4-9 9H5v-4zM12 8l4 4M16 4l4 4"/>', 'personas': '<path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.500 20c0-4 2.500-6 5.500-6s5.500 2 5.500 6M13.500 14.700c.8-.5 1.600-.7 2.500-.7 3 0 5.500 2 5.500 6"/>',
 'balanza': '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>', 'candado': '<path d="M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>', 'tarjeta': '<path d="M3 6h18v13H3zM3 10h18M6 15h5"/>',
 'salud': '<path d="M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20zM7 12h3l1-2.500 2 5 1-2.500h3"/>', 'reloj': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>',
 'calendario': '<path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17.500h2"/>', 'datos': '<path d="M3 4h8v8H3zM13 12h8v8h-8zM14 7h4v3M10 17H6v-3"/>', 'video': '<path d="M3 6h12v12H3zM15 10l6-3v10l-6-3"/>',
 'alerta': '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', 'estrella': '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/>', 'grafica': '<path d="M4 20h16M7 20v-6M12 20V9M17 20V5"/>',
 'lista': '<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>', 'camara': '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.500" r="3.500"/>', 'pregunta': '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.400-1 .9-1 1.700M12 16.500h.01"/>'})
def table(rows_, total=None):
    return '<table class="tb">' + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows_) + (f'<tr class="tot"><td>{total[0]}</td><td>{total[1]}</td></tr>' if total else '') + '</table>'
def li(t, sub=''): return f'<div class="li" style="display:flex;gap:20px;align-items:flex-start;margin:22px 0"><b style="color:#1F1F1F;background:#FFC107;border-radius:50%;width:48px;height:48px;flex:none;display:grid;place-items:center;font-size:30px">✓</b><div><b>{t}</b>{f"<br>{sub}" if sub else ""}</div></div>'
def run(P, S, title, pascal=False):
    """Appends the closing contact scene and builds."""
    import semana as sm
    P.build(S + [sm.contact(pascal=pascal, tt=title)])
