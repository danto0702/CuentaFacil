# Scene times, captions and signature path for escena.js -> tools/timing.json
import json, os, sys; A = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, A); import firma
P = json.load(open(A + '/palabras.json'))
SC = [('f1', .1, .3), ('f2', .15, .25), ('f3', .15, .4), ('f4', .15, .25), ('f5', .15, .3), ('f6', .15, .5), ('f7', .1, .12), ('f8', .1, 1.0), ('f9', .15, .1), ('f10', .1, .6), ('c', .3, 1.6)]
# (first word index, text)
CAP = {'f1': [(0, '¡Faltan cinco para las doce!'), (5, 'Y falta… una firma.')], 'f2': [(0, 'Envíamelo al correo.'), (3, 'Para firmar ese documento,'), (7, 'tengo que prender el computador.')],
 'f3': [(0, 'Julián…'), (1, '¡eso ya sería el otro año!')], 'f4': [(0, 'Mejor así:'), (2, 'firmas una vez en un papel,'), (8, 'y le tomas una foto.')], 'f5': [(0, 'Pascal Sign le quita el papel,'), (6, 'y tu firma queda como imagen,'), (12, 'en tu celular.')],
 'f6': [(0, 'La pones en el documento…'), (5, '¡y listo!'), (7, 'Firmado, antes de las doce.')], 'f7': [], 'f8': [], 'f9': [(0, '¿Y el computador?')], 'f10': [(0, '¡Déjalo descansar!')], 'c': [(0, 'Este año, tu firma'), (4, 'siempre en tu celular.')]}
t = 0; o = []
for n, a, b in SC:
    d = P[n]['dur']; w = [round(t + a + x[1], 2) for x in P[n]['w']]; c = CAP[n]
    o.append({'id': n, 'start': round(t, 3), 'vo': [round(t + a, 3), d], 'w': w, 'caps': [[s, max(0, w[i] - .06), (w[c[k + 1][0]] - .06) if k + 1 < len(c) else round(t + a + d + min(b, .3), 2)] for k, (i, s) in enumerate(c)]}); t = round(t + a + d + b, 3)
json.dump({'total': t, 'scenes': o, 'firma': firma.path(k=1)}, open(A + '/timing.json', 'w'), ensure_ascii=False); print(t, [(x['id'], x['start']) for x in o])
