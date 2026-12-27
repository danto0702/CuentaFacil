#!/usr/bin/env python3
"""Crea los dos flujos de n8n listos para importar, a partir de proyecto.json.

    python3 scripts/preparar.py proyecto.json --salida n8n/

No se conecta a internet, no publica nada y no lleva claves.
"""
import argparse, json, re, sys, uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

AQUI = Path(__file__).resolve().parent.parent / 'plantillas'
REDES = ['Facebook', 'TikTok', 'YouTube', 'Instagram']
PASOS = {'Facebook': 'Facebook Reel: publicar', 'TikTok': 'TikTok: iniciar subida', 'YouTube': 'YouTube: subir video', 'Instagram': 'Instagram: publicar'}
TIKTOK = ['Configurar TikTok', 'Conectar TikTok', 'Regreso de TikTok']
SECRETO = re.compile(r'secret|token|password|contrase|clave|api_?key', re.I)


def revisar(p, ahora):
    e, a = [], []
    for k in p:
        if SECRETO.search(k): e.append(f'"{k}" parece una clave. Las claves van solo en las credenciales de n8n: bórrala de aquí.')
    if not str(p.get('proyecto', '')).strip(): e.append('Falta "proyecto".')
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', str(p.get('slug', ''))): e.append('"slug" va en minúsculas, sin tildes ni espacios. Ejemplo: mi-negocio')
    if not re.fullmatch(r'https://[\w.-]+(:\d+)?', str(p.get('n8n_url', ''))): e.append('"n8n_url" es la dirección de tu n8n, con https y sin barra al final.')
    try: zona = ZoneInfo(p.get('zona_horaria', 'America/Bogota'))
    except Exception: e.append('"zona_horaria" no existe. Ejemplo: America/Bogota'); zona = ZoneInfo('America/Bogota')
    redes = p.get('redes') or []
    if not redes or set(redes) - set(REDES): e.append('"redes" debe tener una o más de: ' + ', '.join(REDES))
    if 'Facebook' in redes and not re.fullmatch(r'\d+', str(p.get('facebook_page_id', ''))): e.append('Falta "facebook_page_id" (solo números).')
    if 'Instagram' in redes and not re.fullmatch(r'\d+', str(p.get('instagram_user_id', ''))): e.append('Falta "instagram_user_id" (solo números).')
    if (p.get('youtube') or {}).get('privacidad', 'private') not in ('private', 'unlisted', 'public'): e.append('youtube.privacidad: private, unlisted o public.')
    c = p.get('cierre') or {}
    if '}}' in json.dumps(c) or '{{' in json.dumps(c): e.append('"cierre" no puede llevar llaves dobles.')
    vistos, carpetas = {}, {}
    for i, v in enumerate(p.get('calendario') or [], 1):
        q = f'Calendario {i} ({v.get("titulo") or "sin título"})'
        try:
            t = datetime.strptime(f'{v["fecha"]} {v["hora"]}', '%Y-%m-%d %H:%M').replace(tzinfo=zona)
        except Exception:
            e.append(f'{q}: usa fecha AAAA-MM-DD y hora HH:MM de 24 horas.'); continue
        k = t.strftime('%Y-%m-%d %H')
        if k in vistos: e.append(f'{q}: ya hay otro video a esa hora ({vistos[k]}). Solo cabe uno por hora.')
        vistos[k] = v.get('titulo')
        if t < ahora: a.append(f'{q}: esa hora ya pasó, no saldrá.')
        m = re.search(r'/folders/([\w-]+)', str(v.get('carpeta', ''))) or re.fullmatch(r'([\w-]{20,})', str(v.get('carpeta', '')))
        if not m: e.append(f'{q}: "carpeta" debe ser el enlace de la carpeta de Drive.')
        else:
            if m[1] in carpetas: a.append(f'{q}: usa la misma carpeta que {carpetas[m[1]]}. ¿Está repetido?')
            carpetas[m[1]] = v.get('titulo'); v['_id'] = m[1]
        if not str(v.get('titulo', '')).strip() or len(v['titulo']) > 91: e.append(f'{q}: el título es obligatorio y de máximo 91 caracteres.')
        if set(v.get('redes') or []) - set(redes): e.append(f'{q}: pide una red que no está en "redes".')
        v['_hora'] = (t.hour, t.minute); v['_clave'] = k
    horas = {}
    for v in p.get('calendario') or []:
        if '_hora' in v:
            h, m = v['_hora']
            if horas.setdefault(h, m) != m: e.append(f'A las {h} hay turnos con minutos distintos. Usa los mismos minutos para esa hora.')
    return e, a


def llenar(o, d):
    """Replaces markers inside every string; a string that is only a marker takes the value itself."""
    if isinstance(o, dict): return {llenar(k, d): llenar(v, d) for k, v in o.items()}
    if isinstance(o, list): return [llenar(v, d) for v in o]
    if isinstance(o, str):
        if o == '__WEBHOOK_ID__': return str(uuid.uuid4())
        if o in d and not isinstance(d[o], str): return d[o]
        for k, v in d.items():
            if k in o: o = o.replace(k, v if isinstance(v, str) else json.dumps(v, ensure_ascii=False))
    return o


def podar(w, redes):
    """Drops the branches of the networks this project does not use."""
    C = w['connections']
    for r in set(REDES) - set(redes):
        salto = C[f'¿{r}?']['main'][1]
        for c in C.values():
            for rama in c['main']:
                if any(x['node'] == f'¿{r}?' for x in rama): rama[:] = [x for x in rama if x['node'] != f'¿{r}?'] + json.loads(json.dumps(salto))
        C.pop(f'¿{r}?')
    fuera = [] if 'TikTok' in redes else TIKTOK
    cola = [n['name'] for n in w['nodes'] if re.search(r'Trigger$|\.webhook$', n['type']) and n['name'] not in fuera]; vivos = set()
    while cola:
        n = cola.pop()
        if n not in vivos: vivos.add(n); cola += [x['node'] for rama in C.get(n, {}).get('main', []) for x in rama]
    w['nodes'] = [n for n in w['nodes'] if n['name'] in vivos]; w['connections'] = {k: v for k, v in C.items() if k in vivos}
    for n in w['nodes']:
        if n['name'] == 'Nueva publicación':
            for f in n['parameters']['formFields']['values']:
                if f['fieldLabel'] == 'Redes': f['fieldOptions']['values'] = [{'option': r} for r in REDES if r in redes]
    return w


def crear(p):
    redes = p['redes']; yt = p.get('youtube') or {}; c = p.get('cierre') or {}; cal = p.get('calendario') or []
    horas = sorted({v['_hora'] for v in cal})
    d = {'__PROYECTO__': p['proyecto'], '__SLUG__': p['slug'], '__N8N_URL__': p['n8n_url'], '__ZONA__': p.get('zona_horaria', 'America/Bogota'),
         '__FB_PAGE_ID__': str(p.get('facebook_page_id', '')), '__IG_USER_ID__': str(p.get('instagram_user_id', '')),
         '__YT_CATEGORIA__': str(yt.get('categoria', '22')), '__YT_REGION__': yt.get('region', 'CO'), '__YT_PRIVACIDAD__': yt.get('privacidad', 'private'),
         '__CIERRE_CONTIENE__': json.dumps(c.get('si_ya_contiene', ''), ensure_ascii=False), '__CIERRE_TEXTO__': json.dumps(c.get('texto', ''), ensure_ascii=False),
         '__PASOS_JSON__': json.dumps({r: PASOS[r] for r in redes}, ensure_ascii=False),
         '__INTERVALOS__': [{'field': 'days', 'daysInterval': 1, 'triggerAtHour': h, 'triggerAtMinute': m} for h, m in horas],
         '__PLAN_JSON__': json.dumps({v['_clave']: {'carpeta': v['_id'], 'titulo': v['titulo'], 'redes': v.get('redes') or redes} for v in cal}, ensure_ascii=False, indent=2)}
    leer = lambda f: json.loads((AQUI / f).read_text(encoding='utf-8'))
    out = {'publicador.json': llenar(podar(leer('publicador.json'), redes), d)}
    if cal: out['calendario.json'] = llenar(leer('calendario.json'), d)
    for f, w in out.items():
        q = re.findall(r'__[A-Z0-9_]+__', json.dumps(w))
        if q: sys.exit(f'Error interno: quedó sin llenar {sorted(set(q))} en {f}')
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__); ap.add_argument('proyecto'); ap.add_argument('--salida', default='n8n')
    x = ap.parse_args(); p = json.loads(Path(x.proyecto).read_text(encoding='utf-8'))
    errores, avisos = revisar(p, datetime.now(ZoneInfo('UTC')))
    for m in avisos: print('Aviso:', m)
    if errores: print('\n'.join('Corrige: ' + m for m in errores)); sys.exit(1)
    s = Path(x.salida); s.mkdir(parents=True, exist_ok=True)
    for f, w in crear(p).items():
        (s / f).write_text(json.dumps(w, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'); print(f'Listo: {s / f} ({len(w["nodes"])} pasos)')
    for v in p.get('calendario') or []: print(f'  {v["fecha"]} {v["hora"]}  {v["titulo"]}  →  {", ".join(v.get("redes") or p["redes"])}')


if __name__ == '__main__': main()
