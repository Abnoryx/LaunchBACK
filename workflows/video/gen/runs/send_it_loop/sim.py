"""Paper in a gust: every card is a sheet of 9 x 13 points held together by distance and bending limits, unpinned from one corner. python3 sim.py <out.json>
Units: comp px and frames (30 fps), y down, z away from the camera."""
import json, sys
import numpy as np
NX, NY, SUB, A, B = 9, 13, 8, 72, 118                   # grid, steps per frame, first and last frame
CARDS = [(144, 528), (553, 938), (962, 1347), (1372, 1756)]; Y0, Y1 = 78, 688
CAM = np.array([900., 1160.2, -566.])
def wall(lx, ly): return np.stack([740 + .6615 * (lx - 960), 960 + .78 * (ly - 540), -21 + .4133 * (lx - 960)], -1)
# name, slot on the wall (or offset of an unseen one further right), release frame, corner, picture, extra aim (x, y past the camera)
SHEETS = json.load(open(sys.argv[2]))
def run(s, seed):
    r = np.random.default_rng(seed); x0, x1 = CARDS[s['slot']]; dx = s.get('dx', 0)
    gx, gy = np.meshgrid(np.linspace(x0, x1, NX), np.linspace(Y0, Y1, NY)); P = wall(gx + dx, gy).reshape(-1, 3) + np.array(s.get('off', [0, 0, 0])); Q = P.copy()
    id = np.arange(NX * NY).reshape(NY, NX); L = []
    for a, b, k in ((id[:, :-1], id[:, 1:], 1.), (id[:-1], id[1:], 1.), (id[:-1, :-1], id[1:, 1:], 1.), (id[1:, :-1], id[:-1, 1:], 1.), (id[:, :-2], id[:, 2:], .35), (id[:-2], id[2:], .35), (id[:, :-4], id[:, 4:], .12), (id[:-4], id[4:], .12)): L.append((a.ravel(), b.ravel(), k))
    L = [(a, b, k, np.linalg.norm(P[a] - P[b], axis=1)) for a, b, k in L]; cnt = np.zeros(len(P)); [np.add.at(cnt, i, k) for a, b, k, _ in L for i in (a, b)]
    cx, cy = s['corner']; far = np.hypot((np.linspace(0, 1, NX)[None] - cx) * .63, (np.linspace(0, 1, NY)[:, None] - cy)).ravel(); rel = s['t'] + far / far.max() * s.get('peel', 6)
    aim = CAM + np.array([s['aim'][0], s['aim'][1], 170.]); ph = r.uniform(0, 6.28, 6); out = []; h = 1 / SUB
    for n in range((B - A) * SUB + 1):
        t = A + n * h; out.append(P.copy())
        free = t >= rel; c = P.mean(0); d = aim - c; d /= np.linalg.norm(d)
        gust = s.get('v', 105) * min(1, max(0, (t - s['t'] + 1) / 5)); V = (P - Q) / h
        if c[2] < CAM[2] + 330: d = dold
        dold = d
        G = P.reshape(NY, NX, 3); N = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)).reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        eddy = np.stack([np.sin(P[:, 1] / 210 + t * .33 + ph[0]), np.sin(P[:, 0] / 190 + t * .27 + ph[1]), np.sin((P[:, 0] + P[:, 1]) / 240 + t * .4 + ph[2])], 1) * gust * .28
        W = d * gust + eddy - V; acc = .20 * (W * N).sum(1, keepdims=True) * N + .035 * W + np.array([0, .5, 0])
        if free.any(): acc = acc + s.get('pull', .3) * free.mean() ** 3 * (d * gust - V[free].mean(0))      # the stream carries the sheet as a whole; bend and tumble stay the paper's own
        new = P + (P - Q) * .999 + acc * h * h; new[~free] = P[~free]
        for _ in range(14):
            D = np.zeros_like(new)
            for a, b, k, l0 in L:
                e = new[b] - new[a]; l = np.linalg.norm(e, axis=1, keepdims=True); m = e * (1 - l0[:, None] / l) * .5 * k; np.add.at(D, a, m); np.add.at(D, b, -m)
            new = new + D / cnt[:, None] * 1.6; new[~free] = P[~free]
        Q, P = P, new
    return np.array(out)
def screen(p): z = np.maximum(p[..., 2] - CAM[2], 1); return np.stack([540 + 1050 * (p[..., 0] - CAM[0]) / z, 960 + 1050 * (p[..., 1] - CAM[1]) / z, p[..., 2] - CAM[2]], -1)
res = [run(s, i * 7 + s.get('seed', 3)) for i, s in enumerate(SHEETS)]
for s, p in zip(SHEETS, res):
    q = screen(p[::SUB]); c = q.mean(1); print(s['name'].ljust(6), ' '.join(f"{A+i}:{c[i,0]:.0f},{c[i,1]:.0f},{c[i,2]:.0f}" for i in range(0, B - A, 3) if c[i, 2] > 5))
json.dump(dict(a=A, sub=SUB, nx=NX, ny=NY, sheets=[dict(s, uv=[CARDS[s['slot']][0], CARDS[s['slot']][1], Y0, Y1], p=np.round(p, 1).reshape(len(p), -1).tolist()) for s, p in zip(SHEETS, res)]), open(sys.argv[1], 'w'))
