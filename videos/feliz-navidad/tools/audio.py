# Final audio (music only, no voice, as the owner asked): our own music-box arrangement of "Silent Night" (Gruber, 1818, public domain) + chimes -> renders/audio.wav
import json, os, wave, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = json.load(open(R + '/tools/timing.json')); SR = 48000; N = int(SR * T['total']); rng = np.random.default_rng(3)
S = {s['id']: s for s in T['scenes']}; tt = lambda d: np.arange(int(SR * d)) / SR; mus = np.zeros(N + SR * 6); fx = np.zeros(N + SR * 6)
def add(b, x, t, g=1.0): i = int(max(0, t) * SR); n = min(len(x), len(b) - i); b[i:i + n] += x[:n] * g
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def bell(m, d=2.6): x = tt(d); return sum(a * np.sin(2 * np.pi * f(m) * r * x) * np.exp(-x * k) for r, a, k in ((1, 1, 1.9), (2, .45, 3), (3.01, .22, 5), (5.4, .1, 9)))
def pad(ms, d): x = tt(d + .8); e = np.minimum(1, x / .5) * np.clip((d + .8 - x) / .8, 0, 1); return e * sum(np.sin(2 * np.pi * f(m) * q * x + p) * a for m in ms for q, a, p in ((1, .5, 0), (1.003, .5, 1), (2, .12, 2)))
BAR = (T['total'] - 3.0) / 12; E = BAR / 6; t0 = .35
A = [(67, 1.5), (69, .5), (67, 1), (64, 3)]; B = [(69, 2), (69, 1), (72, 1.5), (71, .5), (69, 1)]
mel = A + A + [(74, 2), (74, 1), (71, 3), (72, 2), (72, 1), (67, 3)] + B + A + B + A + [(74, 2), (74, 1), (77, 1.5), (74, .5), (71, 1), (72, 3), (76, 3), (72, 1), (67, 1), (64, 1), (67, 1.5), (65, .5), (62, 1), (60, 6)]
t = t0
for m, d in mel: add(mus, bell(m + 12), t, .2); add(mus, bell(m), t, .1); t += d * E
C, F, G7 = (48, 55, 60, 64), (53, 57, 60, 65), (43, 55, 59, 65)
for i, ch in enumerate((C, C, G7, C, F, C, F, C, G7, C, None, C)):
    s = t0 + i * BAR
    for ch2, s2, d2 in (((C, s, BAR / 2), (G7, s + BAR / 2, BAR / 2)) if ch is None else ((ch, s, BAR),)):
        add(mus, pad(ch2, d2), s2, .05); seq = (0, 1, 2, 3, 2, 1)
        for j in range(int(round(d2 / E))): add(mus, bell(ch2[seq[j % 6]] + 12, 1.6), s2 + j * E, .035)
for i in range(16): add(fx, bell(84 + (0, 4, 7, 12)[i % 4] + 12 * (i // 8), .9), .4 + i * .11, .022)
for n in ('n2', 'n3', 'n4', 'c'):
    for i in range(9): add(fx, bell(rng.choice((84, 88, 91, 96, 100)), .8), S[n]['start'] + .15 + i * .08, .02)
x = tt(2.2); ir = rng.normal(0, 1, len(x)) * np.exp(-x * 2.6); ir /= np.sqrt((ir ** 2).sum())
def rev(b, w): n = len(b) + len(ir); return b + w * np.fft.irfft(np.fft.rfft(b, n) * np.fft.rfft(ir, n), n)[:len(b)]
bed = rev(mus, .45) + rev(fx, .5); bed = bed[:N]; bed *= np.clip((T['total'] - np.arange(N) / SR) / 1.2, 0, 1); out = bed * .7 / np.abs(bed).max()
w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(np.tanh(out), -1, 1) * 32000).astype('<i2').tobytes()); w.close(); print('ok', T['total'])
