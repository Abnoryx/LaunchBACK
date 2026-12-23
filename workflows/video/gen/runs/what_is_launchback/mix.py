"""Stereo mix for this reel (no voice). SFX: the user's EarnEdits pack; music: our own generated bed (runs/barber_chair), 95 -> 100 BPM so
a beat is 18 frames, placed so its drop lands on the logo launch (7.3 s). usage: python3 mix.py out.wav"""
import subprocess, sys, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '../../../library/sfx/EarnEdits-SFX Pack'); SR = 48000; D = 10.0; N = int(SR * D)
def load(p, af=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, *(['-af', af] if af else []), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()
bed = np.zeros((N, 2), np.float32)
W, I, K, R, G = '10 Whooshes', '04 Impacts', '01 Clicks and Typing', '09 Risers', '06 Paper'
# folder, file, frame its loudest moment lands on, dB (peak), pan -1..1, max seconds after the peak
C = [(W, 'Whoosh 03', 3, -17, 0, 1), (K, 'Game Click 01', 6, -17, .5, 1), (K, 'Click 02', 11, -17, -.5, 1), (I, 'Low Hit 02', 14, -13, 0, .5), (K, 'Game Click 01', 16, -19, .1, 1), (K, 'Click 01', 22, -18, .6, 1),
 (W, 'Ultra Fast Whistle', 24, -25, -.2, 1), (K, 'Click 02', 31, -17, -.5, 1), (K, 'Game Click 01', 35, -18, .1, 1), (K, 'Click 01', 39, -18, -.3, 1), (K, 'Click 02', 43, -17, .4, 1),
 (W, 'Large Whoosh 02', 55, -8, 0, .5), (I, 'Low Hit 02', 63, -11, 0, .6), (W, 'Fast Small Whoosh 03', 68, -23, .3, 1),
 (K, 'Designed Click 03', 74, -20, .2, 1), (K, 'Designed Click 02', 80, -20, .2, 1), (K, 'Designed Click 03', 86, -20, .2, 1), (K, 'Designed Click 02', 92, -20, .2, 1),
 (R, 'Whoosh Riser 01', 107, -13, 0, .35), (W, 'Large Whoosh 03', 106, -8, 0, .6), (I, 'Low Hit 02', 129, -10, 0, .6), (K, 'Click 01', 126, -15, -.5, 1), (K, 'Click 02', 129, -15, 0, 1), (K, 'Click 01', 132, -15, .5, 1),
 (G, 'Fast Page Turn 01', 142, -14, -.3, .5), (G, 'Fast Page Turn 02', 149, -14, .3, .5), (K, 'Designed Click 01', 157, -10, 0, 1),
 (W, 'Fast Small Whoosh 01', 162, -17, 0, .4), (W, 'Medium Whoosh 01', 180, -11, -.3, .4), (W, 'Medium Whoosh 02', 198, -11, .3, .4), (I, 'Low Hit 02', 204, -14, 0, .4),
 (R, 'Cymbal Riser', 218, -19, 0, .3), (W, 'Large Whoosh 04', 217, -7, 0, .5), (I, 'Dramatic Bass Hit', 219, -9, 0, 1.4), (W, 'Fast Small Whoosh 02', 232, -20, .4, .4), (K, 'Designed Click 01', 243, -12, .2, 1),
 (W, 'Fast Small Whoosh 03', 252, -20, .3, .4), (K, 'Click 01', 258, -10, .2, 1), (K, 'Mouse Click', 272, -11, .2, .4), (W, 'Large Whoosh 02', 299, -10, 0, .4)]
for d, f, fr, db, pan, tail in C:
    x = load(f'{P}/{d}/EarnEdits - {f}.mp3'); x /= np.abs(x).max(); a = int(np.abs(x).max(1).argmax()); x = x[:a + int(tail * SR)]; k = min(len(x), int(.12 * SR)); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    x *= 10 ** (db / 20) * np.array([min(1, 1 - pan * .6), min(1, 1 + pan * .6)]); np.add.at(bed, (np.arange(len(x)) + int(fr / 30 * SR) - a) % N if fr > 250 else np.clip(np.arange(len(x)) + int(fr / 30 * SR) - a, 0, N - 1) , x if fr > 250 else x * ((np.arange(len(x)) + int(fr / 30 * SR) - a >= 0) & (np.arange(len(x)) + int(fr / 30 * SR) - a < N))[:, None])
q = 100 / 95; m = load(os.path.join(H, '../barber_chair/audio/music_bed.mp3'), f'rubberband=tempo={q:.6f}')
s = int((20.22 / q - 7.3) * SR); m = m[s:s + N]; g = np.interp(np.arange(N) / SR, [0, 7.1, 7.3, 10], [2.2, 2.2, 1, 1])   # lift the quiet build so it carries the first 7 s
m *= g[:, None]; m = m / np.sqrt((m[int(7.3 * SR):] ** 2).mean()) * 10 ** (-19 / 20)
m[:int(.03 * SR)] *= np.linspace(0, 1, int(.03 * SR))[:, None]; m[-int(.12 * SR):] *= np.linspace(1, .0, int(.12 * SR))[:, None]
for n, z in (('sfx', bed), ('music', m)): print(n, [round(20 * np.log10(np.sqrt((z[int(i * SR):int((i + 1) * SR)] ** 2).mean()) + 1e-9), 1) for i in range(10)])
o = bed + m; o /= max(1, np.abs(o).max() / .98)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', sys.argv[1]], input=o.astype(np.float32).tobytes(), check=True)
