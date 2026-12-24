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
FALL, SLAM = at('p1', .6), at('p1', .9); ST = [at('p2', f) for f in (.57, .7, .86)]; OPN, ALV, PICK = at('p6', .12), at('p6', .62), at('p7', .72); LEV, RSV, SGN, COM, CMP, ACT = at('p8', .3), at('p8', .64), at('p9', .25), at('p10', .5), at('p11', .8), at('p12', .62)
m = rd(R + '/assets/audio/music.wav')[:N]; t = np.arange(len(m)) / SR; g = np.where(t < SLAM - .1, .2, np.where(t < SLAM + .8, .04, np.where(t < OPN, .2, np.where((t > S['p12']['start']) & (t < ACT), .13, .28)))); g = np.convolve(g, np.ones(9600) / 9600, 'same'); mix[:len(m)] += m * g
for i in range(22): coin(.12 + i * .085, .035)                                                                               # money
whoosh(FALL, .55, .35); thump(SLAM, 1.1, 58); thump(SLAM + .03, .6, 120); x = tt(.3); add(noise(.3, 4) * np.exp(-x * 16), SLAM, .5)  # drawer slams
whoosh(at('p2', .26) - .1, .4, .2); ping(at('p2', .26), (440, 523), .07)
for q in ST: thump(q, .5, 110)
thump(ST[2] + .02, .7, 60)
whoosh(S['p3']['start'], .5, .22); ping(at('p3', .22), (659, 880), .1); thump(at('p3', .5), .35, 120); thump(at('p3', .72), .35, 120)
for i, f in enumerate((.1, .42, .74)): whoosh(at('p4', f) - .1, .4, .2); ping(at('p4', f) + .15, (587 + 98 * i,), .08)
whoosh(at('p5', .2), .5, .2); ping(at('p5', .4), (392, 311), .09); whoosh(at('p5', .62), .5, .2); ping(at('p5', .8), (659, 880), .08)
thump(OPN, .6, 80); whoosh(OPN, 1.3, .4); ping(ALV, (523, 659, 784, 1047), .11)                                              # back to life
ping(at('p7', .14), (740,), .07); ping(at('p7', .42), (523,), .06); thump(PICK, .4, 170); ping(PICK + .05, (740, 988), .08)
whoosh(S['p8']['start'], .8, .25); ping(LEV + .15, (392, 311), .1); thump(RSV + .45, .6, 90); ping(RSV + .5, (740, 988), .07)
whoosh(S['p9']['start'], .4, .18); ping(SGN, (659, 880), .08); whoosh(S['p10']['start'], .4, .18); ping(COM, (740, 988), .08)
whoosh(at('p11', .22), .45, .22); whoosh(at('p11', .42), .45, .22); ping(CMP, (659, 880), .08)
ping(ACT, (523, 659, 784, 1047), .1); whoosh(ACT, .7, .3); ping(S['c']['start'] + .35, (659, 880, 1319), .1)
mix = np.tanh(mix); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
