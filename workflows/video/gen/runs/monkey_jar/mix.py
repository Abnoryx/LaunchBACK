"""Sound for the Monkey & Jar reel: the user's VO cut per line and placed on the scene that shows its words, the music bed ducked under
the voice, the Hormozi pack's SFX on the cuts and beats, then loudness-normalised to -14 LUFS.
usage: python3 gen/runs/monkey_jar/mix.py <total seconds> <out.wav>"""
import json, os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000
SFX = '/home/user/tpl/src/hormozi/Alex Hormozi on Positioning (Not Motivation)/(Footage)/sfx earnera 10th reel (converted).aep/sfx'
TOTAL = float(sys.argv[1]); OUT = sys.argv[2]

# VO: line -> start time in the reel (on the scene that carries its words); see script_hormozi.md
STARTS = [0.16, 4.3, 6.9, 10.5, 13.2, 16.5, 20.2, 23.4, 26.3, 29.3, 32.65, 34.75]
# SFX: (time, file, gain dB) - whoosh on every cut, typing on typed text, hits on the slams
CUES = [(0.25, 'keyboard single taps.mp4', -14), (1.1, 'button click response.mp4', -12),
        (3.08, 'good woosh.mp4', -10), (3.4, 'typewriter fastt ui.mp4', -18),
        (5.48, 'woosh short.mp4', -11), (6.1, 'keyboard single taps.mp4', -16),
        (7.82, 'air wooshh woooshhh.mp4', -10), (9.0, 'pop pop pop pop pop.mp4', -14),
        (10.45, 'good woosh.mp4', -10), (11.0, 'message sent, received.mp4', -14), (13.3, 'paper flutter good.mp4', -14),
        (16.4, 'subtle kaching.mp4', -10), (16.6, 'paper flow, money.mp4', -16),
        (19.0, 'fire burn.mp4', -16), (19.4, 'low hit.mp4', -9),
        (20.35, 'low hit difff.mp4', -10), (21.0, 'stamp click.mp4', -14),
        (22.98, 'tennis smash.mp4', -11), (23.88, 'low hit.mp4', -9), (24.95, 'glitch hit.mp4', -11),
        (26.25, 'crumble paper.mp4', -13), (29.5, 'stamp click.mp4', -12), (30.95, 'camera shutter swoosh.mp4', -10),
        (31.1, 'camera titee digital.mp4', -14), (32.2, 'low hit.mp4', -10), (33.4, 'low hit.mp4', -10), (34.7, 'low hit.mp4', -9),
        (34.6, 'riser smooth end.mp4', -16), (35.45, 'low hit difff.mp4', -8)]


def load(path, start=None, dur=None):
    cmd = ['ffmpeg', '-v', 'error']
    if start is not None: cmd += ['-ss', f'{start:.3f}']
    if dur is not None: cmd += ['-t', f'{dur:.3f}']
    cmd += ['-i', path, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()


def place(bus, clip, t, db=0.0):
    i = int(t * SR); clip = clip[:max(0, len(bus) - i)] * (10 ** (db / 20)); bus[i:i + len(clip)] += clip


N = int(TOTAL * SR); vo = np.zeros((N, 2), np.float32); fx = np.zeros_like(vo); mu = np.zeros_like(vo)
lines = json.load(open(os.path.join(HERE, 'vo_lines.json')))
for ln, t in zip(lines, STARTS):
    a, b = ln['start'] - 0.06, ln['end'] + 0.14
    c = load(os.path.join(HERE, 'audio', 'vo.mp3'), a, b - a); f = int(0.015 * SR)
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
