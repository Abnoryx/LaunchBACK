"""Subtle synthesized SFX for /gen reels (no licence needed, no network): whoosh, pop, tick, click, bubble -> <out dir>/*.wav (48 kHz mono)."""
import sys, os, numpy as np, wave
SR = 48000; out = sys.argv[1]; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(7)
def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.9
    with wave.open(os.path.join(out, name + '.wav'), 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
def t(d): return np.arange(int(SR * d)) / SR
def lp(x, a):  # one-pole low-pass, a in (0,1): smaller = darker
    y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s += a * (v - s); y[i] = s
    return y
# whoosh: noise through a sweeping low-pass, swelling then fading (0.45 s)
d = t(0.45); n = rng.standard_normal(len(d)); env = np.sin(np.pi * (d / d[-1]) ** 0.7) ** 2
cut = 0.02 + 0.18 * np.sin(np.pi * d / d[-1]); y = np.empty_like(n); s = 0.0
for i, v in enumerate(n): s += cut[i] * (v - s); y[i] = s
save('whoosh', y * env)
# pop: short pitched blip falling 900->500 Hz (60 ms)
d = t(0.06); f = 900 - 400 * d / d[-1]; save('pop', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-d * 70))
# tick: clock tick = tiny bright transient + woody body (40 ms)
d = t(0.04); save('tick', lp(rng.standard_normal(len(d)), 0.5) * np.exp(-d * 400) + 0.6 * np.sin(2 * np.pi * 2400 * d) * np.exp(-d * 250))
# click: mouse click = two close transients (30 ms)
d = t(0.03); c = lp(rng.standard_normal(len(d)), 0.35) * (np.exp(-d * 900) + 0.5 * np.exp(-np.clip(d - 0.012, 0, None) * 900) * (d > 0.012)); save('click', c)
# bubble: soft rising message 'bloop' 400->1100 Hz (90 ms)
d = t(0.09); f = 400 + 700 * (d / d[-1]) ** 0.6; save('bubble', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * d / d[-1]) * np.exp(-d * 18))
