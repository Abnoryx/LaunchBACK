"""Stills made from the scene's own pictures (outputs stay outside git).
python3 -I plates.py <footage dir> <run dir> : floater.png (US flag patch replaced by the LaunchBack mark), visor_matte.png (soft matte in the real visor's shape)"""
import sys, glob, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
F, R = sys.argv[1], sys.argv[2]
a = Image.open(F + '/astronaut-space-stunning-image-spacewalker.png').convert('RGBA'); im = np.asarray(a).copy()
poly = [(640, 580), (690, 536), (762, 530), (830, 580), (746, 638), (696, 610)]
m = Image.new('L', a.size); ImageDraw.Draw(m).polygon(poly, fill=255); m = np.asarray(m.filter(ImageFilter.MaxFilter(9)))
im[..., :3] = cv2.inpaint(im[..., :3].copy(), m, 7, cv2.INPAINT_TELEA)
b = Image.fromarray(im); mk = Image.open(R + '/mark.png').convert('RGBA').resize((84, 74)).rotate(-28, expand=True, resample=Image.BICUBIC)
b.alpha_composite(mk, (738 - mk.width // 2, 582 - mk.height // 2)); b.save(F + '/floater.png')
# visor outline -> smooth radius by angle
c = np.asarray(Image.open(glob.glob(F + '/2025*png')[0]).convert('RGB')).astype(float)[230:500, 300:560]
v = ((c.max(-1) - c.min(-1)) / (c.max(-1) + 1) > .45) & (c[..., 0] >= c[..., 2]); v = nd.binary_closing(v, iterations=5)
l, n = nd.label(v); v = nd.binary_opening(nd.binary_fill_holes(l == np.argmax(nd.sum(v, l, range(1, n + 1))) + 1), iterations=4)
CX, CY, HX, HY = 430.5 - 300, 366.5 - 230, 97.5, 80.5; yy, xx = np.nonzero(v ^ nd.binary_erosion(v)); th = np.arctan2((yy - CY) / HY, (xx - CX) / HX); r = np.hypot((yy - CY) / HY, (xx - CX) / HX)
B = lambda t: np.stack([np.ones_like(t)] + [f(k * t) for k in range(1, 5) for f in (np.cos, np.sin)], -1); w = np.linalg.lstsq(B(th), r, rcond=None)[0]
W, H = 3156, 2608; y, x = np.mgrid[0:H:2, 0:W:2]; X, Y = (x - W / 2) / (W / 2), (y - H / 2) / (H / 2); q = np.hypot(X, Y) / (B(np.arctan2(Y, X)) @ w)
A = np.clip((.985 - q) / .13, 0, 1); A = A * A * (3 - 2 * A)
o = np.full(A.shape + (4,), 255, np.uint8); o[..., 3] = (A * 255).astype(np.uint8); Image.fromarray(o).resize((W, H), Image.BICUBIC).save(F + '/visor_matte.png')
fx, fy = (np.abs(X * W / 2) <= 540), (np.abs(Y * H / 2) <= 960); print('matte inside the final frame, min alpha', A[fx & fy].min())
# soft contact shadow under the landers
m = Image.new('L', (600, 140), 0); ImageDraw.Draw(m).ellipse((90, 45, 510, 95), fill=235); o = Image.new('RGBA', (600, 140), (6, 7, 12, 0)); o.putalpha(m.filter(ImageFilter.GaussianBlur(17))); o.save(F + '/contact.png')
