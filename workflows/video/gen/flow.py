"""REJECTED by the user 2026-11-30 ("change the pacing back to original") - not part of /gen; kept for reference only.
Smooth pacing: keep the VO (nearly) whole and bend the VIDEO to it (user, 2026-11-30: 'too many audio cuts, make it flow').
usage: flow.py plan <flow_plan.json> -> prints the timeline;  flow.py render <flow_plan.json> <vo> <silent.mp4> <out_vo.wav> <out_video.mp4>
Chunks are cut only at sentence/phrase pauses; a pause may grow by at most its max extra so the next on-screen cue is reachable.
Anchors pin a word to the frame where it appears; the video between anchors plays at a constant speed (clamped to plan.speed)."""
import sys, json, subprocess, numpy as np
P = json.load(open(sys.argv[2])); lo, hi = P['speed']
def solve():
    C = {c[0]: c for c in P['chunks']}; order = [c[0] for c in P['chunks']]; extra = {k: 0.0 for k in order}
    for _ in range(60):   # grow pauses where the video would have to run faster than hi
        T, t = {}, 0.0
        for k in order:
            c = C[k]; t += c[3] + extra[k]; T[k] = t; t += c[2] - c[1]
        A = [(T[k] + (s - C[k][1]), v, k) for k, s, v in P['anchors']]; bad = None
        for (t0, v0, _), (t1, v1, k1) in zip(A, A[1:]):
            if (v1 - v0) / max(t1 - t0, 1e-3) > hi and extra[k1] + 1e-9 < C[k1][4] and C[k1][1] == next(s for kk, s, v in P['anchors'] if kk == k1): bad = k1; break
        if not bad: return T, A, t, extra
        extra[bad] = min(C[bad][4], extra[bad] + 0.05)
    return T, A, t, extra
T, A, vo_end, extra = solve()
A = A + [(vo_end + P['tail'] - 0.0, P['video_end'], 'END')] if A[-1][1] < P['video_end'] else A
if sys.argv[1] == 'plan':
    for (t0, v0, k0), (t1, v1, k1) in zip(A, A[1:]): print(f'{k0:>3}->{k1:<3} video {v0:5.2f}-{v1:5.2f} -> out {t0:5.2f}-{t1:5.2f} speed {(v1-v0)/(t1-t0):4.2f}')
    print('extra pauses:', {k: round(v, 2) for k, v in extra.items() if v}, 'out length', round(A[-1][0], 2)); sys.exit()
_, _, vo, silent, out_a, out_v = sys.argv[1:7]; SR = 48000
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', vo, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
bed = np.zeros(int(SR * (A[-1][0] + 0.1)), np.float32); f = int(0.008 * SR)
for c in P['chunks']:
    seg = x[int(c[1] * SR):int(c[2] * SR)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f); i = int(T[c[0]] * SR); bed[i:i + len(seg)] += seg
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', out_a], input=bed.tobytes(), check=True)
A[0] = (0.0, 0.0, A[0][2]); json.dump([[v, t] for t, v, _ in A], open(out_v.rsplit('.', 1)[0] + '_warp.json', 'w'))   # video time -> out time, for SFX cues
parts, labels = [], []
for n, ((t0, v0, _), (t1, v1, _)) in enumerate(zip(A, A[1:])):
    s = max(lo, min(hi, (v1 - v0) / (t1 - t0)))
    parts.append(f'[0:v]trim={v0:.4f}:{v1:.4f},setpts=(PTS-STARTPTS)/{s:.4f},fps=30,trim=duration={t1 - t0:.4f}[p{n}]'); labels.append(f'[p{n}]')
fc = ';'.join(parts) + ';' + ''.join(labels) + f'concat=n={len(labels)}:v=1:a=0[v]'
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', silent, '-filter_complex', fc, '-map', '[v]', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', out_v], check=True)
