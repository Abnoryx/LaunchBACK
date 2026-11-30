"""Lay a cue sheet of SFX under a reel's voice-over. usage: sfx_mix.py <cues.json> <sfx dir> <vo.wav> <out.wav> <duration s>
cues.json: {"levels": {"whoosh": -22, ...} (dB), "cues": [["whoosh", 2.33], ["tick", 24.95], ...]} (times in reel seconds)."""
import sys, json, subprocess, numpy as np
cues, sd, vo, out, dur = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3], sys.argv[4], float(sys.argv[5]); SR = 48000
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
bed = np.zeros(int(SR * dur), np.float32); cache = {}
for name, at in cues['cues']:
    x = cache.setdefault(name, load(f'{sd}/{name}.wav')) * 10 ** (cues['levels'][name] / 20); i = int(at * SR)
    if i < len(bed): n = min(len(x), len(bed) - i); bed[i:i + n] += x[:n]
v = load(vo)[:len(bed)]; bed[:len(v)] += v
bed /= max(1.0, np.abs(bed).max() / 0.98)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', out], input=bed.tobytes(), check=True)
