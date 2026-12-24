"""The green thread, drawn on the site page's own 1920x1080 canvas (so it sits on the card in 3D). python3 thread.py <footage dir>
-> thread.mov (frame 0 = scene frame 66, 50 frames, png codec with alpha) and hole.png (the empty place the card leaves)"""
import math, subprocess, sys
import cv2, numpy as np
OUT = sys.argv[1]; F0, N, SS = 66, 50, 2; X0, Y0, X1, Y1 = 1372, 78, 1756, 688          # the card
KNOT = np.array([1700., 338.]); GREEN = np.array([0, 255, 78.])
def world(sx, sy, lz, cam=(900.0, 1160.2, -567.0)):    # screen px at frame 80 -> page px on the plane lz above the page
    c, s = math.cos(math.radians(32)), math.sin(math.radians(32)); k = .78
    # point = page + k*(c*x - s*(-lz)...) solved for x, then y
    a = (sx - 540) / 1050; ox, oz = 740 - k * s * lz, -21 + k * c * lz
    x = (a * (oz - cam[2]) + cam[0] - ox) / (k * c - a * k * s); z = oz + k * s * x; y = (sy - 960) / 1050 * (z - cam[2]) + cam[1]
    return np.array([x + 960, (y - 960) / k + 540])
def curve(pts, n=160):                                 # Catmull-Rom through points
    P = np.array([pts[0], *pts, pts[-1]], float); o = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n // (len(P) - 3), endpoint=False):
            a, b, c, d = P[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [P[-2]])
K = world(849, 805, -66)                               # the foot of the k
print('foot of the k on the page', K.round())
wob = lambda n, amp, ph: amp * np.sin(np.linspace(ph, ph + 5, n))      # a hand never draws a ruler line
tail = curve([K, K + [22, 10], [1712, K[1] + 4], [X1 + 14, K[1] - 34]])
hx = np.linspace(X0 - 12, X1 + 12, 160); hor = np.stack([hx, KNOT[1] + 3 + wob(160, 3, 0)], 1)
vy = np.linspace(Y0 - 12, Y1 + 12, 160); ver = np.stack([KNOT[0] + wob(160, 3, 1), vy], 1)
k = KNOT; loopL = curve([k, k + [-40, -44], k + [-98, -50], k + [-104, -14], k + [-52, 4], k]); loopR = curve([k, k + [30, -52], k + [76, -72], k + [92, -34], k + [46, 0], k])
endL, endR = curve([k, k + [-26, 40], k + [-62, 78]]), curve([k, k + [24, 38], k + [38, 88]])
SEG = [(tail, 66, 71), (hor, 72, 79), (ver, 81, 88), (loopL, 87.5, 92), (loopR, 89, 93.5), (endL, 91.5, 95), (endR, 92.5, 96)]
out = lambda u: 1 - (1 - max(0., min(1., u))) ** 2.2
def cut(p, a, b):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; d /= d[-1]; q = np.linspace(a, b, 120); return np.stack([np.interp(q, d, p[:, i]) for i in (0, 1)], 1)
def stroke(im, p, w, v, off=(0, 0)): cv2.polylines(im, [np.round((p + off) * SS * 16).astype(np.int32)], False, v, max(1, round(w * SS)), cv2.LINE_AA, 4)
ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', '30', '-i', '-', '-c:v', 'png', OUT + '/thread.mov'], stdin=subprocess.PIPE)
for n in range(N):
    f = F0 + n + .5; body, core, shade = (np.zeros((1080 * SS, 1920 * SS), np.uint8) for _ in range(3))
    for i, (p, a, b) in enumerate(SEG):
        u = out((f - a) / (b - a)); lo = (max(0., min(1., (f - 88) / 5)) ** 2 if i == 0 else 0)      # the tail lets go of the k and is reeled in
        if u <= 0 or lo >= u: continue
        q = cut(p, lo, u); stroke(body, q, 10, 255); stroke(core, q, 3, 255, (-1.5, -1.8)); i and stroke(shade, q, 13, 150, (5, 9))
    if f > 88: r = 9 * out((f - 88) / 4); [cv2.circle(m, tuple(int(v * SS * 16) for v in KNOT), int(r * SS * 16), v, -1, cv2.LINE_AA, 4) for m, v in ((body, 255),)]
    sm = lambda m: cv2.resize(m, (1920, 1080), interpolation=cv2.INTER_AREA).astype(float) / 255
    B, Cc, Sh = sm(body), sm(core), cv2.GaussianBlur(sm(shade), (0, 0), 6) * .75
    on = np.zeros((1080, 1920)); on[Y0:Y1, X0:X1] = 1; Sh *= on                       # the shadow only falls on the card
    A = B + Sh * (1 - B); col = (GREEN[None, None] * (1 + 0 * B[..., None]) * (1 - .0) + Cc[..., None] * np.array([110, 0, 90.])) * B[..., None] / np.maximum(A, 1e-4)[..., None]
    ff.stdin.write(np.dstack([col, A * 255]).clip(0, 255).astype(np.uint8).tobytes())
ff.stdin.close(); ff.wait()
def rr(m, i, r, v): x0, y0, x1, y1 = X0 + i, Y0 + i, X1 - i, Y1 - i; cv2.rectangle(m, (x0 + r, y0), (x1 - r, y1), v, -1); cv2.rectangle(m, (x0, y0 + r), (x1, y1 - r), v, -1); [cv2.circle(m, (x, y), r, v, -1, cv2.LINE_AA) for x in (x0 + r, x1 - r) for y in (y0 + r, y1 - r)]
a = np.zeros((1080, 1920), np.uint8); rr(a, -1, 27, 255); b = np.zeros_like(a); rr(b, 3, 24, 255)
c = np.full((1080, 1920, 3), 46, np.uint8); c[b > 0] = 9; cv2.imwrite(OUT + '/hole.png', np.dstack([c, a]))
