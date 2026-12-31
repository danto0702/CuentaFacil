# Scene times and on-screen phrases -> tools/timing.json
import json, os; A = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(A + '/palabras.json'))
SC = [('g1', .35, .55), ('g2', .1, .7), ('g3', .1, .5), ('g4', .1, 1.0), ('g5', .2, .7), ('g6', .1, 3.6)]
CAP = {'g1': [(0, 'Antes de que se acabe el año…'), (7, 'queremos darte las gracias.')], 'g2': [(0, 'Cuando apenas empezábamos,'), (3, 'tú nos abriste la puerta.')], 'g3': [(0, 'Después llegó otra persona.'), (4, 'Y otra más.')],
 'g4': [(0, 'Y así, de a poco,'), (5, 'crecimos contigo.')], 'g5': [(0, 'Que en el 2027 no te falten'), (7, 'la salud, el trabajo,'), (11, 'ni el tiempo para los tuyos.')], 'g6': []}
t = 0; o = []
for n, a, b in SC:
    d = P[n]['dur']; w = [round(t + a + x[1], 2) for x in P[n]['w']]; c = CAP[n]; e = t + a + d + b
    o.append({'id': n, 'start': round(t, 3), 'vo': [round(t + a, 3), d], 'w': w, 'caps': [[s, 0 if n == 'g1' and k == 0 else w[i] - .12, (w[c[k + 1][0]] - .12) if k + 1 < len(c) else round(e - .1, 2)] for k, (i, s) in enumerate(c)]}); t = round(e, 3)
json.dump({'total': t, 'scenes': o}, open(A + '/timing.json', 'w'), ensure_ascii=False); print(t, [(x['id'], x['start']) for x in o])
