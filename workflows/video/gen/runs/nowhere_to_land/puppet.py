"""The floating astronaut as a puppet, posed by keys (a smooth warp of the still). No loops: a limb moves because the body sped up,
stopped or landed, and the joints further out follow a few frames later.   python3 -I puppet.py <footage dir> <png dir> actor|lander [size]"""
import sys, os, numpy as np, cv2
F, O = sys.argv[1], sys.argv[2]; WHO = sys.argv[3]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 1000; os.makedirs(O, exist_ok=True); cv2.setNumThreads(2)
im = cv2.resize(cv2.imread(F + '/floater.png', cv2.IMREAD_UNCHANGED), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32); im[..., :3] *= im[..., 3:] / 255; k = N / 1000
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); X, Y = xx / k, yy / k
def mask(poly, soft):
    m = np.zeros((N, N), np.float32); cv2.fillPoly(m, [np.int32(np.array(poly) * k)], 1.0); return cv2.GaussianBlur(m, (0, 0), soft * k)
# keys (frame, degrees). + lifts the arm, tucks the legs, nods the head down
ACT = {'actor': (90, [[(0, 16), (22, 16), (44, -9), (62, -5), (76, -3), (90, 10)], [(0, 14), (26, 15), (50, -12), (68, -6), (80, -3), (92, 12)], [(0, -10), (24, -11), (49, 9), (68, 4), (78, 2), (92, -8)],     # arrives, limbs trail, swing past, run out slowly
                      [(0, -8), (28, -9), (54, 9), (74, 4), (92, 2)], [(0, -4), (28, -4), (46, 2), (56, 3), (70, 9), (80, 10), (92, 9)]]),                                                              # ... looks down at "to"
       'lander': (110, [[(0, 14), (24, 20), (32, -7), (45, 4), (62, 1), (100, 0)], [(0, 11), (26, 16), (36, -12), (50, 5), (68, 1), (104, 0)], [(0, 4), (24, 9), (31, -14), (42, 5), (56, -1.5), (90, 0)],     # touches down on 24
                       [(0, 3), (26, 7), (34, -12), (46, 5), (62, -1), (92, 0)], [(0, -3), (24, -5), (32, 8), (46, 2), (70, 5), (104, 4)]])}
from scipy.interpolate import PchipInterpolator
def pose(ks, f): return float(PchipInterpolator(*zip(*ks), extrapolate=False)(min(f, ks[-1][0])))      # flows through the keys; only turning points slow to zero
# (weight, pivot), parents first: shoulder, elbow, knees, near boot, head
J = [(mask([(60, 380), (250, 290), (350, 300), (375, 385), (235, 480), (180, 580), (60, 580)], 20), (375, 330)),      # whole arm from the shoulder
     (mask([(60, 400), (150, 350), (215, 380), (250, 450), (190, 580), (60, 580)], 16), (232, 405)),                       # forearm
     (mask([(640, 520), (770, 470), (1000, 560), (1000, 900), (700, 900)], 30), (690, 500)),                              # both shins from the knees
     (mask([(690, 690), (1000, 690), (1000, 900), (690, 900)], 26), (745, 700)),                                          # the near boot
     (mask([(400, 90), (660, 90), (660, 325), (560, 345), (425, 275)], 18), (470, 300))]                                    # head nod
NF, TR = ACT[WHO]
for f in range(NF):
    px, py = X.copy(), Y.copy()
    for (w, (cx, cy)), tr in zip(J, TR):       # inverse warp by fixed point: where did this pixel come from
        a = -np.float32(np.radians(pose(tr, f))); qx, qy = px.copy(), py.copy()
        for _ in range(7):
            v = cv2.remap(w, (qx * k).astype(np.float32), (qy * k).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); t = a * v; dx, dy = px - cx, py - cy
            qx, qy = cx + dx * np.cos(t) - dy * np.sin(t), cy + dx * np.sin(t) + dy * np.cos(t)
        px, py = qx.astype(np.float32), qy.astype(np.float32)
    o = cv2.remap(im, (px * k).astype(np.float32), (py * k).astype(np.float32), cv2.INTER_CUBIC, borderValue=0); al = np.clip(o[..., 3:], 0, 255); o[..., :3] = o[..., :3] / np.maximum(al / 255, 1e-3); o[..., 3:] = al; cv2.imwrite(f'{O}/{WHO}_{f:04d}.png', np.clip(o, 0, 255).astype(np.uint8))
