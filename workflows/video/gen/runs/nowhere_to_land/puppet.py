"""The floating astronaut as a puppet: arm, forearm, both shins and the head swing on their joints (a smooth warp of the still, 75 frames, loops).
python3 -I puppet.py <footage dir> <png dir> [size]"""
import sys, os, numpy as np, cv2
F, O = sys.argv[1], sys.argv[2]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 1000; os.makedirs(O, exist_ok=True); cv2.setNumThreads(2)
im = cv2.resize(cv2.imread(F + '/floater.png', cv2.IMREAD_UNCHANGED), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32); im[..., :3] *= im[..., 3:] / 255; k = N / 1000
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); X, Y = xx / k, yy / k
def mask(poly, soft):
    m = np.zeros((N, N), np.float32); cv2.fillPoly(m, [np.int32(np.array(poly) * k)], 1.0); return cv2.GaussianBlur(m, (0, 0), soft * k)
# (weight, pivot, degrees, cycles in the loop, phase), parents first
J = [(mask([(60, 380), (250, 290), (350, 300), (375, 385), (235, 480), (180, 580), (60, 580)], 20), (375, 330), 13, 2, 0.0),      # whole arm from the shoulder
     (mask([(60, 400), (150, 350), (215, 380), (250, 450), (190, 580), (60, 580)], 16), (232, 405), 17, 2, .8),                       # forearm
     (mask([(640, 520), (770, 470), (1000, 560), (1000, 900), (700, 900)], 30), (690, 500), 13, 2, 1.7),                              # both shins from the knees
     (mask([(690, 690), (1000, 690), (1000, 900), (690, 900)], 26), (745, 700), 12, 2, 2.5),                                          # the near boot
     (mask([(400, 90), (660, 90), (660, 325), (560, 345), (425, 275)], 18), (470, 300), 6, 1, .4)]                                    # head nod
for f in range(75):
    px, py = X.copy(), Y.copy()
    for w, (cx, cy), deg, c, ph in J[::1]:       # inverse warp by fixed point: where did this pixel come from
        a = -np.float32(np.radians(deg)) * np.float32(np.sin(2 * np.pi * c * f / 75 - ph)); qx, qy = px.copy(), py.copy()
        for _ in range(7):
            v = cv2.remap(w, (qx * k).astype(np.float32), (qy * k).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); t = a * v; dx, dy = px - cx, py - cy
            qx, qy = cx + dx * np.cos(t) - dy * np.sin(t), cy + dx * np.sin(t) + dy * np.cos(t)
        px, py = qx.astype(np.float32), qy.astype(np.float32)
    o = cv2.remap(im, (px * k).astype(np.float32), (py * k).astype(np.float32), cv2.INTER_CUBIC, borderValue=0); al = np.clip(o[..., 3:], 0, 255); o[..., :3] = o[..., :3] / np.maximum(al / 255, 1e-3); o[..., 3:] = al; cv2.imwrite(f'{O}/floater_{f:04d}.png', np.clip(o, 0, 255).astype(np.uint8))
