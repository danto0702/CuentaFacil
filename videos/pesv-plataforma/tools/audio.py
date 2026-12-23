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
SLAM = at('p1', .76); UP = S['p4']['start'] + .1; IN = at('p4', .56); NO = at('p7', .42)
m = rd(R + '/assets/audio/music.wav')[:N]; t = np.arange(len(m)) / SR; g = np.where(t < SLAM, .16, np.where(t < UP, .05, .3)); g = np.convolve(g, np.ones(9600) / 9600, 'same'); mix[:len(m)] += m * g
for i in range(14): coin(.05 + i * .16, .05)
thump(1.34, .35, 90); whoosh(SLAM - .3, .3, .5); thump(SLAM, .8, 48); x = tt(.3); add(noise(.3, 3) * np.exp(-x * 26), SLAM, .28)      # drawer slams
for i in range(12): x = tt(.05); add(np.sin(2 * np.pi * 900 * x) * np.exp(-x * 90), S['p2']['start'] + .35 + i * 2.3 / 12, .09)       # months tick
thump(S['p3']['start'] + .58, .5, 80)
for i in range(30): coin(S['p3']['start'] + .95 + i * .042, .035)
x = tt(IN - UP); add(np.sin(2 * np.pi * np.cumsum(220 + 440 * (x / x[-1]) ** 2) / SR) * (x / x[-1]) * .5, UP, .06); whoosh(IN - .75, .8, .4); ping(IN, (659, 880, 1319), .1)   # comes alive
ping(at('p5', .72), (740, 587), .09); whoosh(S['p6']['start'] - .15, .5, .3)
for i in range(5): x = tt(.04); add(np.sin(2 * np.pi * 1500 * x) * np.exp(-x * 110), S['p6']['start'] + .9 + i * .55, .07)
ping(NO, (392, 311), .16); thump(NO + .55 + .22, .55, 70); whoosh(S['p8']['start'] - .15, .5, .3); ping(at('p8', .3), (880, 1175), .08)
whoosh(at('p9', .34), .5, .3); x = tt(.85); add(noise(.85, 4) * np.abs(np.sin(2 * np.pi * 4 * x)), at('p9', .8), .05); ping(at('p10', .3), (880, 1109), .07)
whoosh(S['p11']['start'], .7, .28); ping(at('p11', .74), (740, 988), .07); ping(at('p12', .22) + .1, (659, 880, 1319), .1)
mix = np.tanh(mix); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
