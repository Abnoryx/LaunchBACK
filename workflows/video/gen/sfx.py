"""Subtle synthesized SFX bed: soft whoosh at each cut, tiny tick on short scenes, quiet low thud on the last cut.
usage: python3 -m gen.sfx <durations,comma,separated> <out.wav> [gain_db=-24]"""
import sys, numpy as np, wave
SR = 48000
rng = np.random.default_rng(7)

def whoosh(dur=0.32):
    n = int(SR * dur); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    # sweep a one-pole lowpass upward by mixing smoothed copies
    out = np.zeros(n); y = 0.0
    for i in range(n):
        a = 0.02 + 0.5 * (i / n) ** 1.5
        y += a * (x[i] - y); out[i] = y
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return out * env

def tick():
    n = int(SR * 0.05); t = np.arange(n) / SR
    return np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 90) * 0.6

def thud():
    n = int(SR * 0.4); t = np.arange(n) / SR
    return np.sin(2 * np.pi * (70 - 25 * t) * t) * np.exp(-t * 9)

def main(durs, out, gain_db=-24):
    total = sum(durs); buf = np.zeros(int((total + 1) * SR)); tc = 0.0
    for k, d in enumerate(durs[:-1]):
        tc += d; i = int((tc - 0.12) * SR)           # whoosh lands on the cut
        w = whoosh(); w /= np.abs(w).max() + 1e-9
        buf[i:i + len(w)] += w * (0.55 if d < 1.0 else 1.0)
        if d < 1.0:
            tk = tick(); j = int(tc * SR); buf[j:j + len(tk)] += tk * 0.7
    tt = thud(); j = int((total - 0.55) * SR); buf[j:j + len(tt)] += tt * 0.8
    buf = buf[:int(total * SR)]; buf /= np.abs(buf).max() + 1e-9
    buf *= 10 ** (gain_db / 20)
    with wave.open(out, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((buf * 32767).astype(np.int16).tobytes())

if __name__ == "__main__":
    main([float(x) for x in sys.argv[1].split(",")], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else -24)
