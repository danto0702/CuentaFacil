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
DROP, UP, PICK = at('p1', .62), at('p2', .42), at('p3', .62); LEV, LK, IND, COM, ACT = at('p5', .55), at('p6', .42), at('p7', .48), at('p8', .42), at('p9', .55)
m = rd(R + '/assets/audio/music.wav')[:N]; t = np.arange(len(m)) / SR; g = np.where(t < DROP, .2, np.where(t < UP, .05, np.where((t > S['p9']['start']) & (t < ACT), .12, .27))); g = np.convolve(g, np.ones(9600) / 9600, 'same'); mix[:len(m)] += m * g
for i in range(5): ping(.15 + i * .22, (784 + i * 60,), .05)                                                                 # "estoy bien" bubbles
for i in range(4): whoosh(DROP + i * .09, .35, .2); thump(DROP + .75 + i * .11, .4, 130)                                       # masks fall
ping(DROP + .4, (311, 233), .13)
whoosh(UP, .9, .35); ping(UP + .5, (659, 880, 1319), .09)
ping(at('p3', .12), (523,), .07); ping(at('p3', .5), (440,), .06); thump(PICK, .4, 170); ping(PICK + .05, (740, 988), .08)
whoosh(S['p4']['start'], .7, .2); ping(at('p4', .4), (740, 988), .07); ping(at('p4', .66), (587, 440), .07)
whoosh(S['p5']['start'] + .1, .9, .25); whoosh(LEV - .5, .6, .25); ping(LEV, (392, 311), .1)
thump(LK + .35, .6, 90); x = tt(.06); add(noise(.06, 3) * np.exp(-x * 60), LK + .33, .3); ping(LK + .4, (740, 988), .07)
ping(at('p7', .22), (659, 880), .08); whoosh(IND, .4, .2); ping(IND + .3, (740, 988), .07)
whoosh(S['p8']['start'], .4, .18); ping(COM, (740, 988), .08)
ping(ACT, (523, 659, 784, 1047), .1); whoosh(ACT, .7, .3); ping(S['c']['start'] + .35, (659, 880, 1319), .1)
mix = np.tanh(mix); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
