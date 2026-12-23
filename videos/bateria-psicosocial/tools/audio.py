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
DR = [at('p2', .02), at('p2', .2), at('p2', .2) + .35, at('p2', .4)]; OPEN = at('p3', .2); SI = at('p5', .4); SHUT = S['p8']['start'] + 1.55; CHG = at('p9', .52)
m = rd(R + '/assets/audio/music.wav')[:N]; t = np.arange(len(m)) / SR; g = np.where(t < S['p2']['start'], .16, np.where(t < OPEN, .07, np.where((t > S['p9']['start']) & (t < CHG), .1, .28))); g = np.convolve(g, np.ones(9600) / 9600, 'same'); mix[:len(m)] += m * g
x = tt(OPEN - .4); add(np.sin(2 * np.pi * np.cumsum(260 - 170 * x / x[-1]) / SR) * np.sin(np.pi * x / x[-1]), .2, .03)      # battery drains
for i in range(22): thump(.75 + i * .27, .1, 120)                                                                              # papers pile up
for i in range(10): x = tt(.05); add(np.sin(2 * np.pi * 900 * x) * np.exp(-x * 90), DR[0] + i * .45, .08)                       # clock
for d in DR: ping(d, (523, 392), .07)
whoosh(S['p3']['start'], .9, .3); thump(OPEN, .5, 80); ping(OPEN + .05, (659, 880, 1319), .1)
for i in range(3): whoosh(OPEN + .25 + i * .22, .5, .22)
for f in (.2, .48, .74): ping(at('p4', f), (740, 988), .06)
for i in range(3): thump(at('p4', .76) + i * .55, .3, 60)                                                                       # heart
whoosh(SI - .3, .4, .45); thump(SI + .2, .75, 50); thump(at('p5', .58) + .2, .35, 75); thump(at('p5', .58) + .95, .35, 75)
whoosh(at('p6', .2), .6, .25); ping(at('p6', .4), (880, 1175), .08); whoosh(at('p6', .62), .6, .25); ping(at('p6', .8), (740, 988), .08)
ping(at('p7', .16), (311, 233), .15); whoosh(at('p7', .16) + .75, .6, .3); ping(at('p7', .74), (659, 880, 1319), .1)
for i in range(3): whoosh(S['p8']['start'] + .15 + i * .38, .5, .2)
thump(SHUT + .38, .7, 52); x = tt(.7); add(noise(.7, 5) * np.abs(np.sin(2 * np.pi * 9 * x)) * np.exp(-x * 2), SHUT + .4, .08); thump(SHUT + 1.05, .45, 95)
x = tt(1.8); add(np.sin(2 * np.pi * np.cumsum(200 + 500 * (x / x[-1]) ** 2) / SR) * np.sin(np.pi * x / x[-1]), CHG, .06); ping(CHG + 1.5, (659, 880, 1319), .11)
mix = np.tanh(mix); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
