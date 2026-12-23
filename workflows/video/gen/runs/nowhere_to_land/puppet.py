"""The floating astronaut as a puppet, posed by keys (a smooth warp of the still). No loops: a limb moves because the body sped up,
stopped or landed, and the joints further out follow a few frames later.   python3 -I puppet.py <footage dir> <png dir> actor|lander [size]"""
import sys, os, numpy as np, cv2
F, O = sys.argv[1], sys.argv[2]; WHO = sys.argv[3]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 1000; os.makedirs(O, exist_ok=True); cv2.setNumThreads(2)
im = cv2.resize(cv2.imread(F + '/floater.png', cv2.IMREAD_UNCHANGED), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32); im[..., :3] *= im[..., 3:] / 255; k = N / 1000
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); X, Y = xx / k, yy / k
def mask(poly, soft):
    m = np.zeros((N, N), np.float32); cv2.fillPoly(m, [np.int32(np.array(poly) * k)], 1.0); return cv2.GaussianBlur(m, (0, 0), soft * k)
# keys (frame, degrees). + lifts the arm, tucks the legs, nods the head down
ACT = {'actor': (90, [[(0, 16), (24, 16), (46, -9), (60, -4), (72, -4), (89, 10)], [(0, 14), (28, 14), (51, -12), (66, -4), (76, -4), (92, 12)], [(0, -10), (26, -10), (50, 9), (68, 3), (75, 3), (90, -8)],     # arrives, limbs trail, settle
                      [(0, -8), (30, -8), (54, 9), (72, 2)], [(0, -4), (30, -4), (44, 2), (55, 2), (67, 9), (76, 9), (86, 0)]]),                                                                                # ... looks down at "to"
       'lander': (110, [[(0, 18), (24, 20), (31, -6), (42, 2), (52, 0)], [(0, 14), (26, 16), (35, -12), (48, 0)], [(0, 8), (24, 8), (30, -14), (39, 4), (50, 0)], [(0, 6), (26, 6), (33, -12), (44, 0)], [(0, -5), (24, -5), (31, 7), (45, 0)]])}   # touches down on 24
def pose(ks, f):
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if f < b: u = max(0, f - a) / (b - a); return x + (y - x) * u * u * (3 - 2 * u)
    return ks[-1][1]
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
