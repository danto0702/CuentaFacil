# Final audio: voice (vo/*.wav at timing.json) + music (low during the hook) + synthesised effects -> renders/audio.wav. Cue times mirror CUES in escena.js.
import json, os, subprocess, wave, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = json.load(open(R + '/tools/timing.json')); SR = 48000; N = int(SR * T['total'])
S = {s['id']: s for s in T['scenes']}; rng = np.random.default_rng(5); at = lambda n, f: S[n]['vo'][0] + S[n]['vo'][1] * f
rd = lambda p: np.frombuffer(subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32).astype(float)
mix = np.zeros(N); tt = lambda d: np.arange(int(SR * d)) / SR
def add(x, t, g=1.0):
    i = int(max(0, t) * SR); n = min(len(x), N - i)
    if n > 0: mix[i:i + n] += x[:n] * g
def coin(t, g): x = tt(.35); f = rng.uniform(3000, 4300); add((np.sin(2 * np.pi * f * x) + .6 * np.sin(2 * np.pi * f * 1.52 * x)) * np.exp(-x * 20), t, g)
def thump(t, g, f=60): x = tt(.5); add(np.sin(2 * np.pi * (f * x + 5 * (1 - np.exp(-x * 40)))) * np.exp(-x * 11), t, g)
def noise(d, k): return np.convolve(rng.normal(0, 1, int(SR * d)), np.ones(k) / k, 'same')
def whoosh(t, d, g): x = tt(d); add(noise(d, 14) * np.sin(np.pi * x / d) ** 2, t, g)
def ping(t, fs, g):
    for i, f in enumerate(fs): x = tt(.5); add(np.sin(2 * np.pi * f * x) * np.exp(-x * 9), t + i * .11, g)
for s in T['scenes']: add(rd(f"{R}/assets/audio/vo/{s['id']}.wav"), s['vo'][0])
NO, UP, KU, OKT = at('p1', .74), S['p3']['start'] + .1, at('p3', .12), at('p3', .72); OFF, BACK, REG = S['p6']['start'] + .1, at('p6', .74), at('p5', .62); LOW = at('p8', .72)
m = rd(R + '/assets/audio/music.wav')[:N]; t = np.arange(len(m)) / SR; g = np.where(t < UP, .08, np.where((t > OFF) & (t < BACK), .14, .28)); g = np.convolve(g, np.ones(9600) / 9600, 'same'); mix[:len(m)] += m * g
for i in range(26): coin(max(0, .05 + i * .075), .06)                                                                          # coins into the box
thump(NO, .8, 48); ping(NO + .05, (311, 233), .16)
for f in (.02, .3, .62): thump(at('p2', f), .35, 110); whoosh(at('p2', f), .3, .15)
for i in range(8): whoosh(S['p2']['start'] + .2 + i * .33, .3, .1)                                                             # pages
whoosh(UP, .9, .35); thump(KU, .5, 80); ping(KU + .05, (659, 880, 1319), .09); ping(OKT, (988, 1319), .08)
x = tt(3.2); add(noise(3.2, 40) * (1 + .5 * np.sin(2 * np.pi * 26 * x)) * np.sin(np.pi * x / 3.2) ** .5, S['p4']['start'], .35) # motorbike
ping(at('p4', .5), (740, 988), .06); ping(at('p4', .8), (740, 988), .06)
for f in (.06, .28, .52): thump(at('p5', f), .4, 170)                                                                          # taps
ping(REG, (659, 880, 1319), .1)
ping(OFF + .15, (392, 262), .12); ping(BACK, (740, 988, 1480), .09); whoosh(BACK, .5, .2)
for i in range(16): coin(S['p7']['start'] + .9 + i * .07, .05)
ping(at('p7', .56), (740, 988), .08); ping(at('p7', .56) + .3, (659, 880, 1319), .09)
whoosh(S['p8']['start'] + .2, .8, .25); whoosh(LOW - .4, .6, .3); ping(LOW, (311, 233), .13)
ping(at('p9', .3), (740, 988), .07); whoosh(at('p9', .66), .4, .2); ping(at('p9', .66) + .15, (740, 988), .07); ping(S['c']['start'] + .35, (659, 880, 1319), .1)
mix = np.tanh(mix); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
