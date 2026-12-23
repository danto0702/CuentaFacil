# Final audio: voice (vo/*.wav at timing.json) + music (ducked for the hook) + synthesised effects -> renders/audio.wav
import json, os, subprocess, wave, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = json.load(open(R + '/tools/timing.json')); SR = 48000; N = int(SR * T['total'])
S = {s['id']: s for s in T['scenes']}; rng = np.random.default_rng(5)
def rd(p):
    return np.frombuffer(subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32).astype(float)
mix = np.zeros(N)
def add(x, t, g=1.0):
    i = int(max(0, t) * SR); n = min(len(x), N - i)
    if n > 0: mix[i:i + n] += x[:n] * g
tt = lambda d: np.arange(int(SR * d)) / SR
for s in T['scenes']: add(rd(f"{R}/assets/audio/vo/{s['id']}.wav"), s['vo'][0])
m = rd(R + '/assets/audio/music.wav')[:N]; hit = S['p1']['start'] + S['p1']['dur'] - .75; t = np.arange(len(m)) / SR
g = np.where(t < hit, .2, np.where(t < S['p2']['start'], .03, .3)); g = np.convolve(g, np.ones(4800) / 4800, 'same'); mix[:len(m)] += m * g
for k, f in ((0, 1320), (.13, 1760)): x = tt(.4); add(np.sin(2 * np.pi * f * x) * np.exp(-x * 11), .02 + k, .16)      # message ping
x = tt(hit); eng = np.sin(2 * np.pi * np.cumsum(62 + 26 * x / hit) / SR) + .5 * np.sin(4 * np.pi * np.cumsum(62 + 26 * x / hit) / SR); add(eng * np.minimum(1, x * 4), 0, .035)  # engine
x = tt(.62); f = 1180 - 420 * x + 40 * np.sin(2 * np.pi * 31 * x); sk = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .35 + rng.normal(0, .5, len(x)); sk = np.convolve(sk, np.ones(5) / 5, 'same'); add(sk * np.minimum(1, x * 30) * np.minimum(1, (.62 - x) * 7), hit - .3, .11)  # brakes
x = tt(1.6); add(np.sin(2 * np.pi * (38 * x + 9 * (1 - np.exp(-x * 9)))) * np.exp(-x * 2.6), hit + .3, .5)            # low hit when time freezes
for i in range(4): x = tt(.35); add(np.sin(2 * np.pi * (62 * x + 5 * (1 - np.exp(-x * 40)))) * np.exp(-x * 13), S['p2']['start'] + .05 + i * .17 + .27, .4)  # letters land
for i in range(24): x = tt(.09); add(np.sin(2 * np.pi * (520 + i * 28) * x) * np.exp(-x * 45), S['p8']['start'] + .75 + i * .065, .06)  # 24 steps
mix = np.tanh(mix * 1.0); w = wave.open(R + '/renders/audio.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
