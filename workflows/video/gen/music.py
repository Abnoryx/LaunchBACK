"""Original generated background bed (no third-party material, so no copyright claim): warm detuned pad on
Am-F-C-G, soft bell arpeggio, faint 8th-note pulse, 96 BPM, gentle fade, resolves to the tonic at the end.
  python3 -m gen.music <seconds> <out.wav> [bpm=96] [seed=3]      (mix 12-18 dB under VO, ducked; see gen.sfx.mix_all)"""
import sys, wave, numpy as np
SR = 48000
def midi(n): return 440 * 2 ** ((n - 69) / 12)
def lp(x, a):
    y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x): s += a * (v - s); y[i] = s
    return y
def pad(freqs, dur):
    t = np.arange(int(dur * SR)) / SR; x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.07, 0.0, 0.08):                         # detune for width
            ph = 2 * np.pi * f * (1 + det * 0.01) * t
            x += np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    env = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.9)
    return lp(x / (3 * len(freqs)), 0.07) * env
def bell(f, dur=1.4):
    t = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 3.2)
def main(total, out, bpm=96, seed=3):
    rng = np.random.default_rng(seed); beat = 60 / bpm; bar = 4 * beat
    chords = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]  # Am F C G
    n = int((total + 2) * SR); buf = np.zeros(n)
    nb = int(np.ceil(total / bar)); 
    for b in range(nb):
        root, tri = chords[b % 4] if b < nb - 1 else (57, [57, 60, 64])     # end on Am
        i = int(b * bar * SR)
        p = pad([midi(m) for m in tri] + [midi(root - 12)], bar + 0.5)
        buf[i:i + len(p)] += p * 0.9
        for k in range(8):                                                  # arpeggio on 8ths, sparse + human
            if rng.random() < 0.55:
                note = tri[[0, 1, 2, 1][k % 4]] + 12
                bl = bell(midi(note)) * (0.10 + 0.05 * rng.random())
                j = i + int(k * beat / 2 * SR) + int(rng.integers(0, 400))
                buf[j:j + len(bl)] += bl[:max(0, n - j)]
    buf = buf[:int(total * SR)]
    f = np.minimum(1, np.arange(len(buf)) / (1.5 * SR)) * np.minimum(1, (len(buf) - np.arange(len(buf))) / (2.0 * SR))
    buf *= f; buf /= np.abs(buf).max() + 1e-9; buf *= 0.7
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf * 32767).astype(np.int16).tobytes())
if __name__ == "__main__":
    main(float(sys.argv[1]), sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 96, int(sys.argv[4]) if len(sys.argv) > 4 else 3)
