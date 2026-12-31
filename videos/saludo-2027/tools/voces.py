# Voices with Fish Audio. P = owner's cloned voice (consent given, see herramientas/voces_fish.py).
# J (Julián) = synthetic voice: a seed line generated WITHOUT any reference (nobody's voice), reused as reference so he sounds the same in every line.
# Usage: python voces.py <out_dir> seeds | <out_dir> <seed.wav>
import os, sys, httpx, ormsgpack
from concurrent.futures import ThreadPoolExecutor
A = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(A, '..', '..'); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
SEED = 'Hola, ¿cómo vas? Mira, yo ahora mismo voy de camino para la casa, y apenas llegue te cuento cómo me fue con todo eso, ¿listo?'
def ref(p, t): return {'audio': open(p, 'rb').read(), 'text': t}
def tts(text, refs, dst):
    r = httpx.post('https://api.fish.audio/v1/tts', content=ormsgpack.packb({'text': text, 'format': 'wav', 'normalize': True, 'latency': 'normal', 'references': refs}), timeout=300,
                   headers={'Authorization': 'Bearer proxy-injected', 'content-type': 'application/msgpack', 'model': 's2.1-pro-free'})
    print(dst, r.status_code, '' if r.status_code == 200 else r.text[:200], flush=True)
    if r.status_code == 200: open(dst, 'wb').write(r.content)
if sys.argv[2] == 'seeds': jobs = [(SEED, [], f'{out}/seed{k}.wav') for k in range(6)]
else:
    D = os.path.join(V, 'referidos-pascal/assets/audio/vo')
    R = {'P': [ref(f'{D}/r02.wav', 'Ahí queda un punto muerto: la entrega se acaba, la relación se enfría, y te toca volver a buscar clientes fríos desde cero.'),
               ref(f'{D}/r05.wav', 'Dos: dale un trofeo. Un antes y después de su resultado. La gente no recomienda para ayudarte a ti: recomienda porque queda bien frente a sus contactos.')],
         'J': [ref(sys.argv[2], SEED)]}
    only = set(sys.argv[3:])
    jobs = [(t, R[w], f'{out}/{n}.wav') for n, w, t, _ in (l.split('|') for l in open(f'{A}/lineas.txt', encoding='utf8').read().strip().splitlines()) if not only or n in only]
with ThreadPoolExecutor(3) as ex: list(ex.map(lambda j: tts(*j), jobs))
