"""Looping stereo mix, 7.5 s (no voice). SFX: the user's EarnEdits pack; music: our own generated bed (runs/barber_chair), 95 -> 96 BPM
so 12 beats fill the loop and a bar starts on the flag plant (frame 139). Tails and pre-roll wrap round the loop point. python3 mix.py out.wav"""
import subprocess, sys, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '../../../library/sfx/EarnEdits-SFX Pack'); SR = 48000; N = int(SR * 7.5)
def load(p, af=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, *(['-af', af] if af else []), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()
W, I, K, R, G = '10 Whooshes', '04 Impacts', '01 Clicks and Typing', '09 Risers', '06 Paper'
# folder, file, frame its loudest moment lands on, dB (peak), pan, max seconds after the peak
C = [(W, 'Whoosh 03', 4, -17, .2, 1), (W, 'Fast Small Whoosh 03', 20, -13, -.2, .6), (W, 'Large Whoosh 03', 46, -10, 0, .6), (W, 'Fast Small Whoosh 03', 60, -17, .2, .5), (W, 'Medium Whoosh 01', 73, -9, .3, .5),
 (K, 'Designed Click 01', 72, -12, .4, 1), (K, 'Designed Click 01', 82, -11, .4, 1), (I, 'Low Hit 02', 106, -10, .2, .6), (W, 'Large Whoosh 02', 125, -8, -.3, .4), (I, 'Dramatic Bass Hit', 139, -6, 0, 1.2),
 (G, 'Fast Page Turn 01', 147, -13, .2, .5), (G, 'Fast Page Turn 02', 155, -13, .2, .5), (I, 'Low Hit 02', 151, -14, .5, .4), (I, 'Low Hit 02', 159, -16, .2, .4), (I, 'Low Hit 02', 169, -18, .5, .4),
 (R, 'Whoosh Riser 01', 207, -12, 0, .5), (W, 'Large Whoosh 04', 202, -9, 0, .7)]
sfx = np.zeros((N, 2), np.float32)
for d, f, fr, db, pan, tail in C:
    x = load(f'{P}/{d}/EarnEdits - {f}.mp3'); x /= np.abs(x).max(); a = int(np.abs(x).max(1).argmax()); x = x[max(0, a - 3 * SR):a + int(tail * SR)]; a = min(a, 3 * SR); k = min(len(x), int(.12 * SR)); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    x *= 10 ** (db / 20) * np.array([min(1, 1 - pan * .6), min(1, 1 + pan * .6)]); np.add.at(sfx, (np.arange(len(x)) + int(fr / 30 * SR) - a) % N, x)
q = 96 / 95; m = load(os.path.join(H, '../barber_chair/audio/music_bed.mp3'), f'rubberband=tempo={q:.6f}')
s = int((20.22 / q + 8 * 60 / 96 - 139 / 30) * SR); xf = int(.08 * SR); o = m[s:s + N].copy(); r = np.linspace(0, 1, xf)[:, None]
assert len(o) == N, 'bed too short'
o[-xf:] = o[-xf:] * np.cos(r * np.pi / 2) + m[s - xf:s] * np.sin(r * np.pi / 2)          # the last 80 ms fade into the lead-in of the first beat
o *= 10 ** (-20 / 20) / np.sqrt((o ** 2).mean())
for n, z in (('sfx', sfx), ('music', o)): print(n, [round(20 * np.log10(np.sqrt((z[i * SR:(i + 1) * SR] ** 2).mean()) + 1e-9), 1) for i in range(7)])
o = o + sfx; print('seam step', np.abs(o[0] - o[-1]).max(), 'peak', np.abs(o).max()); o /= max(1, np.abs(o).max() / .98)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', sys.argv[1]], input=o.astype(np.float32).tobytes(), check=True)
