"""Stereo mix, 5.8 s (no voice). SFX: the user's EarnEdits pack; music: our own generated bed (runs/barber_chair), 95 BPM, a bar starts on the red box (frame 104). python3 mix.py out.wav
The Launch sound = dip click, big whoosh, bass hit. Keep these three together wherever the Launch is used."""
import subprocess, sys, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '../../../library/sfx/EarnEdits-SFX Pack'); SR = 48000; N = int(SR * 5.8)
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()
W, I, K, R, G = '10 Whooshes', '04 Impacts', '01 Clicks and Typing', '09 Risers', '06 Paper'
C = [(W, 'Large Whoosh 03', 15, -11, 0, .6), (G, 'Fast Page Turn 01', 38, -13, -.2, .5), (G, 'Fast Page Turn 02', 48, -13, .2, .5), (G, 'Fast Page Turn 01', 55, -12, -.1, .5), (G, 'Fast Page Turn 02', 65, -11, 0, .5),
 (K, 'Designed Click 01', 75, -9, 0, .5), (W, 'Large Whoosh 02', 84, -6, .3, .5), (W, 'Medium Whoosh 01', 95, -11, .2, .5), (I, 'Dramatic Bass Hit', 105, -6, 0, 1.2), (I, 'Low Hit 02', 117, -15, .3, .4), (K, 'Designed Click 01', 128, -15, -.2, .5)]
sfx = np.zeros((N, 2), np.float32)
for d, f, fr, db, pan, tail in C:
    x = load(f'{P}/{d}/EarnEdits - {f}.mp3'); x /= np.abs(x).max(); a = int(np.abs(x).max(1).argmax()); x = x[:a + int(tail * SR)]; k = min(len(x), int(.12 * SR)); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    x *= 10 ** (db / 20) * np.array([min(1, 1 - pan * .6), min(1, 1 + pan * .6)]); s = int(fr / 30 * SR) - a; b = max(0, -s); e = min(len(x), N - s); sfx[s + b:s + e] += x[b:e]
m = load(os.path.join(H, '../barber_chair/audio/music_bed.mp3')); s = int((20.22 + 8 * 60 / 95 - 104 / 30) * SR)
o = m[s:s + N].copy(); o *= 10 ** (-20 / 20) / np.sqrt((o ** 2).mean()); t = np.arange(N) / SR; o *= np.interp(t, [0, .05, 2.35, 2.55, 3.4, 3.47, 5.45, 5.8], [0, 1, 1, .3, .3, 1.1, 1, 0])[:, None]      # the music ducks for the Launch and comes back on the hit
o += sfx; print('peak', np.abs(o).max()); o /= max(1, np.abs(o).max() / .98)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', sys.argv[1]], input=o.astype(np.float32).tobytes(), check=True)
