# Scene timing from the voice files -> tools/timing.json (same format musica_semana.py reads) with the caption phrases.
import json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, '..', 'herramientas'))
import semana as sm
SMALL = {'de', 'y', 'el', 'la', 'a', 'tu', 'con', 'o', 'una', 'en', 'los', 'las', 'te', 'que', 'un', 'lo', 'tus', 'más', 'si'}
def phrases(text, mx=27):  # caption phrases on one line: at most mx characters, preferring punctuation and never ending on a small word
    w = re.sub(r'(\d+) ', '\\1_', text).split(); best = [0] + [None] * len(w); prev = [0] * (len(w) + 1)
    for j in range(1, len(w) + 1):
        for i in range(j):
            p = ' '.join(w[i:j])
            if best[i] is None or len(p) > mx: continue
            c = best[i] + 60 + (mx - len(p)) ** 2 * .4 + (0 if j == len(w) or p[-1] in '.,:?' else 60) + (400 if w[j - 1].lower() in SMALL else 0) + 90 * sum(x[-1] in '.:?' for x in w[i:j - 1])
            if best[j] is None or c < best[j]: best[j], prev[j] = c, i
    out = []; j = len(w)
    while j: out.append(' '.join(w[prev[j]:j]).replace('_', ' ')); j = prev[j]
    return out[::-1]
LEAD, TAIL = .12, {'p1': .5, 'p2': .4, 'p5': .35, 'p6': .5, 'p11': .45, 'p12': .4, 'c': 1.4}
t = 0.0; sc = []
for row in open(os.path.join(ROOT, 'tools', 'lineas.txt'), encoding='utf8').read().strip().splitlines():
    n, _, _, shown = row.split('|')
    d = round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                            os.path.join(ROOT, 'assets', 'audio', 'vo', n + '.wav')])), 2)
    D = round(LEAD + d + TAIL.get(n, .2), 2); s = round(t + LEAD, 2)
    parts = phrases(shown); tot = sum(len(p) + 3 for p in parts); c = s; caps = []
    for p in parts:
        pd = d * (len(p) + 3) / tot; caps.append([p, round(c, 2), round(c + pd, 2)]); c += pd
    sc.append({'id': n, 'start': round(t, 2), 'dur': D, 'vo': [s, d], 'caps': caps}); t = round(t + D, 2)
json.dump({'total': t, 'scenes': sc, 'video': sc[-1]['start'], 'speech': [x['vo'] for x in sc]},
          open(os.path.join(ROOT, 'tools', 'timing.json'), 'w'), indent=1, ensure_ascii=False)
print('total', t, [(x['id'], x['start']) for x in sc])
