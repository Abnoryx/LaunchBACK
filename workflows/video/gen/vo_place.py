"""Place voice-over phrases where their words appear on screen. usage: vo_place.py <vo audio> <placement.json> <out.wav> <duration s>
placement.json: [[src_from, src_to, reel_at, "phrase"], ...]; each cut gets 12 ms fades (cut at pauses / loudness dips)."""
import sys, json, subprocess, numpy as np
SR = 48000; src, P, out, dur = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3], float(sys.argv[4])
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
bed = np.zeros(int(SR * dur), np.float32); f = int(0.012 * SR); last = 0
for a, b, at, *_ in sorted(P, key=lambda p: p[2]):
    seg = x[int(a * SR):int(b * SR)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    i = int(at * SR); assert i >= last - int(0.02 * SR), f'phrase at {at} overlaps the previous one'; last = i + len(seg)
    bed[i:i + len(seg)] += seg[:len(bed) - i]
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', out], input=bed.tobytes(), check=True)
