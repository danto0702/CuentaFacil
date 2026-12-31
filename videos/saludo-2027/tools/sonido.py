# Greeting score: original guitar waltz with warm strings, one note per lit window, midnight bells and morning birds; mixes the voice. Usage: sonido.py <project> -> renders/audio.wav
import numpy as np, wave, json, os
import sys
ROOT = os.path.abspath(sys.argv[1]); SHIFT = int(sys.argv[2]) if len(sys.argv) > 2 else 0
T = json.load(open(os.path.join(ROOT, 'tools', 'timing.json')))
DUR = T['total']
SR = 44100; N = int(SR * DUR); BPM = 88; BEAT = 60 / BPM
rng = np.random.default_rng(21)
L = np.zeros(N); R = np.zeros(N)
SL = np.zeros(N); SR_ = np.zeros(N)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def add(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i >= N: return
    s = sig[: j - i] * gain
    L[i:j] += s * np.sqrt((1 - pan) / 2); R[i:j] += s * np.sqrt((1 + pan) / 2)
def env(n, a, d):  # attack (s), exponential decay time constant (s)
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def lowpass(x, k):  # moving-average smoothing (cheap low-pass)
    return np.convolve(x, np.ones(k) / k, mode='same')
def onepole(x, fc, passes=2):  # smooth IIR low-pass without side lobes
    a = np.exp(-2 * np.pi * fc / SR); y = np.asarray(x, float)
    for _ in range(passes):
        out = np.empty_like(y); acc = 0.0
        for i, v in enumerate(y):
            acc = (1 - a) * v + a * acc; out[i] = acc
        y = out
    return y
def pluck(m, dur=0.9):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*4*f*t)*np.exp(-t/0.05) + 0.12*np.sin(2*np.pi*2*f*t)
    return s * env(n, 0.004, 0.28)
def pad(ms, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.06, 0.06):
            f = hz(m + det)
            for h, a in ((1, 1), (2, .35), (3, .15), (4, .07)):
                s += a * np.sin(2*np.pi*f*h*t + rng.uniform(0, 6.28))
    fade = np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.6)
    return s * fade / (len(ms) * 2)

def bell(m, dur=3.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / (dur * q)) for k, a, q in ((1, 1, .35), (2.0, .4, .22), (2.76, .25, .14), (5.4, .1, .06))) * np.minimum(1, t / .003)
def sfx(sig, t0, gain=1.0, pan=0.0):
    i = int(max(0, t0) * SR); j = min(N, i + len(sig)); s = sig[: j - i] * gain; SL[i:j] += s * np.sqrt((1 - pan) / 2); SR_[i:j] += s * np.sqrt((1 + pan) / 2)
S = {s['id']: s for s in T['scenes']}; w = lambda k, i: S[k]['w'][i]; END = T['total']
# D - Bm - G - A | D - F#m - G - A7 -> D ; three beats per bar
CH = [(38, (62, 66, 69)), (35, (62, 66, 71)), (43, (62, 67, 71)), (45, (61, 64, 69)), (38, (62, 66, 69)), (42, (61, 66, 69)), (43, (59, 62, 67)), (45, (61, 64, 67))]
MEL = [[(0, 78), (2, 76)], [(0, 74)], [(0, 71), (1, 74), (2, 76)], [(0, 73)], [(0, 78), (2, 81)], [(0, 81), (2, 78)], [(0, 79), (1, 78), (2, 74)], [(0, 76)]]
BAR = 3 * BEAT; k = 0; t0 = .05
while t0 < END - 3.2:
    root, ch = CH[k % 8]; grow = min(1, .45 + max(0, t0 - S['g3']['start']) / 16)
    add(pluck(root, 2.2), t0, .22)
    for q, m_ in enumerate((ch[0], ch[1], ch[2], ch[1] + 12 if k % 2 else ch[0] + 12, ch[2], ch[1])): add(pluck(m_, 1.5), t0 + q * BEAT / 2 + rng.random() * .012, .12, -.25 + q * .1)
    add(pad([root + 12, *ch], BAR * 1.25), t0, .5 * grow)
    if t0 > S['g3']['start'] - .5:
        for q, m_ in MEL[k % 8]: add(pluck(m_, 1.8), t0 + q * BEAT, .13 * grow, .25); add(bell(m_, 1.6), t0 + q * BEAT, .018 * grow, .3)
    t0 += BAR; k += 1
for i, m_ in enumerate((38, 50, 57, 62, 66, 69, 74)): add(pluck(m_, 3), t0 + i * .06, .15, -.3 + i * .1)
add(pad([50, 57, 62, 66], END - t0), t0, .5)
# windows: a small note each
sfx(bell(81, 1.4), w('g3', 2), .06, .3); sfx(bell(86, 1.4), w('g3', 5), .06, -.3)
for i in range(14): sfx(bell((74, 78, 81, 86, 90)[i * 3 % 5], 1.1), S['g4']['start'] + .2 + 2.6 * (i / 14) ** .75, .022, -.6 + (i * .37) % 1.2)
# door latch and hinge
n = int(.05 * SR); sfx(onepole(rng.standard_normal(n), 2200) * np.exp(-np.arange(n) / SR / .008), w('g2', 5) - .12, .9)
# night crickets fade into morning birds
t = np.arange(N) / SR; night = np.clip(1 - (t - w('g5', 1)) / 4, 0, 1) * np.minimum(1, t / 1); cr = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 23 * t) > .2) * (np.sin(2 * np.pi * .9 * t) > .35); SL += cr * night * .0045; SR_ += np.roll(cr, 9000) * night * .0035
for i in range(9):
    b0 = w('g5', 7) + .3 + i * .95 + rng.random() * .4; pn = -.7 + rng.random() * 1.4
    for j in range(int(rng.integers(2, 5))): n = int(.09 * SR); u = np.arange(n) / SR; sfx(np.sin(2 * np.pi * (3000 + 260 * (i % 4)) * u + 5 * np.sin(2 * np.pi * 16 * u)) * np.sin(np.pi * u / .09) ** 2, b0 + j * .13, .02, pn)
for i in range(3): sfx(bell(62, 4), S['g6']['start'] + .1 + i * 1.5, .05, -.2); sfx(bell(69, 4), S['g6']['start'] + .85 + i * 1.5, .035, .2)
g = np.ones(N); ramp = int(0.2 * SR)
for a, b in [(s['vo'][0], sum(s['vo'])) for s in T['scenes']]:
    g[int(a * SR):min(N, int((b + 0.15) * SR))] = 0.5
g = np.convolve(g, np.ones(ramp) / ramp, mode="same")
L *= g; R *= g; L += SL; R += SR_
# Small room reverb (FFT convolution with a decaying noise tail)
ir_n = int(1.6 * SR); t = np.arange(ir_n) / SR
for ch in (L, R):
    ir = lowpass(rng.standard_normal(ir_n), 3) * np.exp(-t / 0.35); ir[0] = 0
    wet = np.fft.irfft(np.fft.rfft(ch, 2 * N) * np.fft.rfft(ir, 2 * N))[:N]
    ch += wet * 0.09
mix = np.stack([L, R], 1)
mix[:int(0.02*SR)] *= np.linspace(0, 1, int(0.02*SR))[:, None]
fo = int(0.5 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 2
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.1) / np.tanh(1.1) * 0.89

import subprocess
v = np.zeros(N)
for s in T['scenes']:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f"{ROOT}/assets/audio/vo/{s['id']}.wav", '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout; q = np.frombuffer(raw, '<f4'); i = int(s['vo'][0] * SR); j = min(N, i + len(q)); v[i:j] += q[:j - i]
f = int(1.4 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
rms = lambda q: np.sqrt(np.mean(q ** 2)); mix *= .26 * rms(v[np.abs(v) > .01]) / rms(mix); mix += v[:, None]; mix /= max(1, np.max(np.abs(mix)) / .97); os.makedirs(ROOT + '/renders', exist_ok=True)
with wave.open(ROOT + '/renders/audio.wav', 'wb') as q: q.setnchannels(2); q.setsampwidth(2); q.setframerate(SR); q.writeframes((mix * 32767).astype('<i2').tobytes())
print('ok', len(mix) / SR)
