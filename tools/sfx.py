"""合成音效：铅字落盘、付印、改错、铜元、盖章。全部自己算出来的，没有用别人的素材。输出 web/sfx/*.mp3"""
import numpy as np, subprocess, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/web/sfx/'; os.makedirs(R, exist_ok=True); SR = 44100; rs = np.random.default_rng(7)
def t(d): return np.arange(int(SR * d)) / SR
def env(x, a, d): n = len(x); k = np.arange(n) / SR; return np.minimum(1, k / a) * np.exp(-k / d)
def ring(d, fs, dec, amps): x = t(d); return sum(a * np.sin(2 * np.pi * f * x + rs.random() * 6) * np.exp(-x / q) for f, q, a in zip(fs, dec, amps))
def noise(d, lo, hi): n = int(SR * d); s = np.fft.rfft(rs.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); s[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(s, n); return y / (np.abs(y).max() + 1e-9)
def mix(*p): L = max(int(o * SR) + len(x) for o, x in p); y = np.zeros(L); [np.add.at(y, np.arange(len(x)) + int(o * SR), x) for o, x in p]; return y
click = lambda f, g=1: g * (env(noise(.05, 1800, 9000), .0004, .006) * .7 + env(ring(.05, [f, f * 1.53, f * 2.21], [.012, .008, .005], [.5, .35, .2]), .0003, .02))
thud = lambda f, d, g=1: g * (env(np.sin(2 * np.pi * (f + 60 * np.exp(-t(d) / .02)) * t(d)), .002, d / 4) + .35 * env(noise(d, 60, 700), .001, d / 7))
S = {
 'tap': click(2400, .22), 'set': mix((0, click(3300, .8)), (.018, click(2500, .35))), 'pop': mix((0, click(2900, .4))),
 'press': mix((0, click(1500, .5)), (.05, thud(82, .3, .9)), (.065, env(noise(.16, 250, 2600), .004, .05) * .35), (.24, click(1900, .45)), (.27, thud(120, .12, .3))),
 'wrong': mix((0, thud(140, .16, .8)), (.09, thud(105, .2, .7))), 'tick': click(4100, .3),
 'coin': mix((0, env(ring(.35, [3150, 4720, 6900], [.11, .08, .05], [.5, .35, .2]), .0005, .12) * .6), (.07, env(ring(.4, [3580, 5370, 7800], [.13, .09, .05], [.5, .35, .2]), .0005, .14) * .6)),
 'seal': mix((0, thud(95, .26, 1)), (.006, env(noise(.09, 300, 3200), .001, .02) * .5)), 'page': env(noise(.28, 900, 6500), .06, .07) * .35,
 'win': mix(*[(i * .16, thud(88, .2, .7)) for i in range(4)], *[(i * .16 + .07, click(1700, .4)) for i in range(4)], (.7, env(ring(.9, [1568, 2352, 3136], [.35, .25, .18], [.4, .3, .2]), .002, .3) * .6)),
 'rec': env(ring(.12, [880], [.05], [.6]), .004, .05), 'end': env(ring(.16, [660], [.06], [.6]), .004, .06),
}
for k, y in S.items():
    y = np.asarray(y, float); y = y / max(1, np.abs(y).max()) * .8; y = np.concatenate([y, np.zeros(int(SR * .03))]).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', R + k + '.mp3'], input=y.tobytes(), check=True)
print({k: os.path.getsize(R + k + '.mp3') for k in S})
