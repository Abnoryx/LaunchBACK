"""Sound for the Monkey & Jar reel: the user's VO cut per line and placed on the scene that shows its words, the music bed ducked under
the voice, the Hormozi pack's SFX on the cuts and beats, then loudness-normalised to -14 LUFS.
usage: python3 gen/runs/monkey_jar/mix.py <total seconds> <out.wav>"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
SFX = '/home/user/tpl/src/hormozi/Alex Hormozi on Positioning (Not Motivation)/(Footage)/sfx earnera 10th reel (converted).aep/sfx'
TOTAL = float(sys.argv[1]); OUT = sys.argv[2]

# v2 (user notes): scene 3 removed, the voice re-timed so each line starts as its words appear, a pause after line 1, read at 1.1x
TEMPO = 1.1
STARTS = [0.15, 4.0, 6.3, 8.65, 10.9, 14.3, 18.1, 20.95, 24.0, 26.6, 29.7, 31.6]
DROP = (5.45, 7.75)          # the removed scene's window in the original reel's time (its cut woosh moves to the next cut)
SHIFT = 7.8667 - 5.5333
# SFX in the ORIGINAL reel's time: whoosh on the cuts, typing on typed text, hits on the slams (no pop on the app grid: user)
CUES0 = [(0.25, 'keyboard single taps.mp4', -14), (1.1, 'button click response.mp4', -12),
         (3.08, 'good woosh.mp4', -10), (3.4, 'typewriter fastt ui.mp4', -18),
         (7.82, 'air wooshh woooshhh.mp4', -10),
         (10.45, 'good woosh.mp4', -10), (11.0, 'message sent, received.mp4', -14), (13.3, 'paper flutter good.mp4', -14),
         (16.4, 'woosh short.mp4', -11), (16.6, 'water drops.mp4', -16),
         (19.0, 'fire burn.mp4', -12), (19.4, 'low hit.mp4', -9),
         (20.35, 'low hit difff.mp4', -10), (21.0, 'stamp click.mp4', -14),
         (22.98, 'tennis smash.mp4', -11), (23.88, 'low hit.mp4', -9), (24.95, 'glitch hit.mp4', -11),
         (26.25, 'crumble paper.mp4', -13), (29.5, 'stamp click.mp4', -12), (30.95, 'camera shutter swoosh.mp4', -10),
         (31.1, 'camera titee digital.mp4', -14), (32.2, 'low hit.mp4', -10), (33.4, 'low hit.mp4', -10), (34.7, 'low hit.mp4', -9),
         (34.6, 'riser smooth end.mp4', -16), (35.45, 'low hit difff.mp4', -8)]
CUES = [(t if t < DROP[0] else t - SHIFT, f, g) for t, f, g in CUES0 if not DROP[0] <= t < DROP[1]]


def load(path, start=None, dur=None):
    cmd = ['ffmpeg', '-v', 'error']
    if start is not None: cmd += ['-ss', f'{start:.3f}']
    if dur is not None: cmd += ['-t', f'{dur:.3f}']
    cmd += ['-i', path, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()


def place(bus, clip, t, db=0.0):
    i = int(t * SR); clip = clip[:max(0, len(bus) - i)] * (10 ** (db / 20)); bus[i:i + len(clip)] += clip


N = int(TOTAL * SR); vo = np.zeros((N, 2), np.float32); fx = np.zeros_like(vo); mu = np.zeros_like(vo)
# VO=deep: the user's re-recorded take (2026-12-06); each line is read at 1.1x, or faster only as far as it needs to to end where the original line ended
DEEP = os.environ.get('MONKEY_VO') == 'deep'
lines = json.load(open(os.path.join(HERE, 'vo_lines_deep.json' if DEEP else 'vo_lines.json')))
if DEEP:
    old = json.load(open(os.path.join(HERE, 'vo_lines.json')))
    src = os.path.join(HERE, 'audio', 'vo_deep.mp3')
    for ln, ol, t in zip(lines, old, STARTS):
        tp = TEMPO * max(1.0, (ln['end'] - ln['start']) / (ol['end'] - ol['start']))
        a, b = ln['start'] - 0.05, ln['end'] + 0.12
        seg = os.path.join(HERE, 'audio', 'seg_tmp.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', src, '-af', f'atempo={tp:.4f}', '-ar', str(SR), seg], check=True)
        c = load(seg); f = int(0.015 * SR); c[:f] *= np.linspace(0, 1, f)[:, None]; c[-f:] *= np.linspace(1, 0, f)[:, None]
        place(vo, c, t - 0.06); os.remove(seg)
else:
    fast = os.path.join(HERE, 'audio', f'vo_x{TEMPO}.wav')
    if not os.path.exists(fast): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(HERE, 'audio', 'vo.mp3'), '-af', f'atempo={TEMPO}', '-ar', str(SR), fast], check=True)
    for ln, t in zip(lines, STARTS):
        a, b = ln['start'] / TEMPO - 0.05, ln['end'] / TEMPO + 0.12
        c = load(fast, a, b - a); f = int(0.015 * SR)
        c[:f] *= np.linspace(0, 1, f)[:, None]; c[-f:] *= np.linspace(1, 0, f)[:, None]
        place(vo, c, t - 0.06)
for t, name, db in CUES: place(fx, load(os.path.join(SFX, name))[: int(2.5 * SR)], t, db)
m = load(os.path.join(HERE, 'audio', 'music_bed.mp3'))[:N]; mu[:len(m)] = m
# duck: music -9 dB under the voice (40 ms attack, 250 ms release), and a 1.2 s fade at the end
env = np.abs(vo).max(1); k = int(0.04 * SR); env = np.convolve(env, np.ones(k) / k, 'same')
on = (env > 0.01).astype(np.float32); rel = int(0.25 * SR); on = np.convolve(on, np.ones(rel) / rel, 'same').clip(0, 1)
mu *= (1 - on * (1 - 10 ** (-9 / 20)))[:, None] * 10 ** (-14 / 20)
fo = int(1.2 * SR); mu[-fo:] *= np.linspace(1, 0, fo)[:, None]
mix = vo + fx + mu
tmp = OUT + '.raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', tmp], input=mix.astype(np.float32).tobytes(), check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), OUT], check=True); os.remove(tmp)
print('mix ->', OUT)
