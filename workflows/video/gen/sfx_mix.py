"""Lay a cue sheet of SFX under a reel's voice-over. usage: sfx_mix.py <cues.json> <vo.wav> <out.wav> <duration s>
cues.json: {"dir": "<sfx folder>", "cues": [{"f": "10 Whooshes/X.mp3", "t": 2.53, "db": -18, "dur": 0.6, "peak": true}, ...]}
t = reel seconds; db = level after peak-normalising the sound to 0 dBFS; dur = trim (50 ms fade); peak = put the sound's loudest
moment (not its start) on t, for whooshes/hits landing on a cut. The user's SFX: the EarnEdits pack (user, 2026-11-30).
Optional "music": {"f": "music/bed.mp3", "db": -24, "duck_db": -6}: a subtle bed (royalty-free / generated), faded in 0.5 s and out 1.5 s,
ducked a further duck_db while the voice speaks (smoothed 150 ms)."""
import sys, os, json, subprocess, numpy as np
C, vo, out, dur = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3], float(sys.argv[4]); SR = 48000
d = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), C['dir'])
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).copy()
bed = np.zeros(int(SR * dur), np.float32)
for c in C['cues']:
    x = load(os.path.join(d, c['f'])); x /= np.abs(x).max() + 1e-9
    if c.get('dur'): x = x[:int(c['dur'] * SR)]; f = min(len(x), int(0.05 * SR)); x[-f:] *= np.linspace(1, 0, f)
    x *= 10 ** (c.get('db', -18) / 20)
    i = int(c['t'] * SR) - (int(np.argmax(np.abs(x))) if c.get('peak') else 0)
    if i < 0: x, i = x[-i:], 0
    if i < len(bed): n = min(len(x), len(bed) - i); bed[i:i + n] += x[:n]
v = load(vo)[:len(bed)]
if C.get('music'):
    M = C['music']; m = load(os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), M['f']))[:len(bed)]
    m = m / (np.sqrt((m ** 2).mean()) + 1e-9) * 0.1 * 10 ** ((M.get('db', -24) + 20) / 20)   # RMS-normalised, then db
    env = np.zeros(len(m)); a = np.abs(np.pad(v, (0, max(0, len(m) - len(v)))))[:len(m)]; w = int(0.15 * SR)
    sp = (np.convolve(a, np.ones(w) / w, 'same') > 0.01).astype(float); sp = np.convolve(sp, np.ones(w) / w, 'same')
    m *= 10 ** (M.get('duck_db', -6) * sp / 20)
    fi, fo = int(0.5 * SR), int(1.5 * SR); m[:fi] *= np.linspace(0, 1, fi); m[-fo:] *= np.linspace(1, 0, fo)
    bed[:len(m)] += m
bed[:len(v)] += v
bed /= max(1.0, np.abs(bed).max() / 0.98)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', out], input=bed.tobytes(), check=True)
