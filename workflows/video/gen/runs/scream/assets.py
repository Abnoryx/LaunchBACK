"""Cut-outs, framed paintings and textures for the scream scenes. python3 assets.py <raw dir (public-domain pictures)> <work dir (licensed textures)> <segmentation dir> <out dir> <library/assets/hand_match.png> <handwriting ttf>"""
import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageChops, ImageEnhance
RAW, WORK, SEG, OUT = sys.argv[1:5]; Image.MAX_IMAGE_PIXELS = None
rgb = lambda p: Image.open(p).convert('RGB'); rs = np.random.default_rng(7)
def fit(im, w, h): return ImageOps.fit(im, (w, h), Image.LANCZOS)
def poly(size, pts, blur=1.2, ss=2):
    m = Image.new('L', (size[0] * ss, size[1] * ss)); ImageDraw.Draw(m).polygon([(x * ss, y * ss) for x, y in pts], fill=255); return m.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
def noise(w, h, s): return cv2.GaussianBlur(rs.random((h, w)).astype('f4'), (0, 0), s)
def norm(a): return (a - a.min()) / (a.max() - a.min())
def key_green(im, tol=60):                      # green screen -> alpha, green spill taken down to the larger of red and blue
    a = np.asarray(im).astype('f4'); sp = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); al = 1 - np.clip((sp - 18) / tol, 0, 1); a[..., 1] = np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2])); return Image.fromarray(np.dstack([a, al * 255]).clip(0, 255).astype('uint8'))
# ------------------------------------------------ paintings: thin orange wood frame, and one in the gold frame
wood = rgb(f'{WORK}/wood_s.jpg')
CROP = {'896': (.004, .004, .996, .996), '333': (.0, .0, .955, .985), '332': (.01, .005, .99, .995), '372': (.0, .005, .99, .995)}
def picture(k, w=1000, h=1285):
    im = rgb(f'{RAW}/v{k}.jpg'); a, b, c, d = CROP[k]; im = im.crop((int(a * im.width), int(b * im.height), int(c * im.width), int(d * im.height))); im = fit(im, w, h)
    a = np.asarray(im).astype('f4') / 255; g, bal = {'896': (.80, (1.05, .98, 1.06)), '333': (.80, (1.04, 1.0, 1.05)), '332': (1.0, (1.06, .96, 1.10)), '372': (1.06, (1.08, 1.0, .96))}[k]; a = (a ** g) * np.array(bal); a = np.clip(a + .42 * (a - .45), 0, 1)
    return ImageEnhance.Color(Image.fromarray((a * 255).astype('uint8'))).enhance({'896': 1.35, '333': .92, '332': 1.25, '372': 1.4}[k])
for k in CROP:
    F = 26; W, H = 1000 + 2 * F, 1285 + 2 * F; t = np.asarray(fit(wood, W, H)).astype('f4') * 0 + np.array([176, 78, 40.]) * (.8 + .3 * norm(cv2.GaussianBlur(rs.random((H, W)).astype('f4'), (0, 0), sigmaX=14, sigmaY=1))[..., None]); t *= .95
    yy, xx = np.mgrid[0:H, 0:W]; d = np.minimum.reduce([xx, yy, W - 1 - xx, H - 1 - yy]); t *= (np.where(d < 4, 1.35, 1) * np.where(d > F - 6, .45, 1))[..., None]; lit = np.where((yy < F) | (xx < F), 1.18, .88); t *= lit[..., None]
    f = Image.fromarray(t.clip(0, 255).astype('uint8')); pic = np.asarray(picture(k)).astype('f4'); e = np.minimum(np.mgrid[0:1285, 0:1000][0], np.mgrid[0:1285, 0:1000][1]); pic *= (1 - .45 * np.exp(-e / 9))[..., None]
    f.paste(Image.fromarray(pic.astype('uint8')), (F, F)); f.save(f'{OUT}/scream_{k}.jpg', quality=93)
g = Image.open(f'{WORK}/goldframe.png').convert('RGBA'); g = g.crop(g.getchannel('A').getbbox()); W, H = 1160, 1450; b = 60      # nine-slice so the moulding keeps its width
gs = g.resize((int(g.width * 1160 / g.width), int(g.height * 1160 / g.width)), Image.LANCZOS); al = np.asarray(gs.getchannel('A')); mid = al[al.shape[0] // 2]; inner = int(np.argmax(mid[20:] < 60)) + 20
gold = Image.new('RGBA', (W, H)); half = min(gs.height, H) // 2; gold.paste(gs.crop((0, 0, W, half)), (0, 0)); gold.paste(gs.crop((0, gs.height - half, W, gs.height)), (0, H - half))
if H > 2 * half: gold.paste(gs.crop((0, half - 40, W, half)).resize((W, H - 2 * half + 4)), (0, half - 2))
base = Image.new('RGBA', (W, H)); base.paste(picture('896', W - 2 * inner + 40, H - 2 * inner + 40), (inner - 20, inner - 20)); base.alpha_composite(gold); base.save(f'{OUT}/scream_gold.png'); print('gold inner', inner, gs.size)
Image.fromarray(np.asarray(picture('896'))).save(f'{OUT}/canvas_896.jpg', quality=93)
# ------------------------------------------------ people
def cut(name, polys, out, flip=False, seg=True, tone=(1, 1, 1), legs=0):
    im = rgb(f'{RAW}/{name}.jpg'); m = Image.new('L', im.size)
    if seg: a = np.asarray(Image.open(f'{SEG}/seg_{name}.png').convert('L').resize(im.size)).astype('f4') / 255; a = np.clip((a - .42) / .25, 0, 1); m = Image.fromarray((a * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8))
    for q in polys: m = ImageChops.lighter(m, poly(im.size, q))
    a = np.asarray(im).astype('f4') * np.array(tone); r = Image.fromarray(np.dstack([a.clip(0, 255), np.asarray(m)]).astype('uint8')); r = r.crop(r.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    if flip: r = ImageOps.mirror(r)
    if legs:                                    # the portrait is cut at the hip: carry the plain trousers down, falling into shadow
        w, h = r.size; row = np.asarray(r.crop((0, h - 14, w, h - 4))).astype('f4').mean(0, keepdims=True); k = np.linspace(1, .25, legs)[:, None, None]; low = np.repeat(row, legs, 0); low[..., :3] = low[..., :3] * k + rs.normal(0, 2, (legs, w, 1))
        n = Image.new('RGBA', (w, h + legs - 4)); n.paste(r, (0, 0)); n.paste(Image.fromarray(low.clip(0, 255).astype('uint8')), (0, h - 4)); r = n
    r = r.resize((r.width * 3 // 2, r.height * 3 // 2), Image.LANCZOS); r.save(f'{OUT}/{out}'); print(out, r.size)
z = 1.801; q = lambda pts, ox=0, k=z: [((x - ox) * k, y * k) for x, y in pts]
cut('bazille', [q([(36, 440), (44, 400), (62, 362), (92, 334), (130, 314), (168, 308), (205, 312), (210, 400), (170, 480), (152, 526), (100, 533), (62, 531), (38, 512), (34, 494), (8, 458), (8, 449), (36, 462)]), q([(150, 520), (300, 540), (318, 620), (323, 700), (146, 700), (150, 620)])], 'painter.png', flip=True, tone=(.92, .88, .84), legs=560)
cut('m382', [q([(1186, 52), (1163, 72), (1156, 100), (1150, 112), (1136, 112), (1130, 126), (1140, 146), (1148, 156), (1146, 178), (1120, 200), (1080, 220), (1046, 250), (1026, 296), (1014, 360), (1006, 470), (1000, 590), (996, 682), (1384, 682), (1372, 590), (1352, 470), (1334, 370), (1310, 300), (1276, 240), (1226, 194), (1238, 170), (1248, 140), (1254, 104), (1248, 74), (1224, 54)], 943, 1.493)], 'munch.png', seg=False, tone=(1.2, 1.05, .9))
# ------------------------------------------------ hands
arm = key_green(rgb(f'{WORK}/arm_green.png')); arm = arm.crop(arm.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()); print('arm', arm.size)
hb = ImageOps.flip(Image.open(f'{WORK}/hand_back.png').convert('RGBA')).crop((0, 0, 941, 1672 - 1140)); hb = hb.crop(hb.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()); hb = np.asarray(hb.resize((hb.width * 3 // 2, hb.height * 3 // 2), Image.LANCZOS)).astype('f4')[:640]
hb[590:, :112, 3] = 0; span = lambda row: (np.flatnonzero(row > 128)[0], np.flatnonzero(row > 128)[-1]); l, r = span(hb[600, :, 3]); w0 = np.asarray(arm).astype('f4'); y0 = 470; al_, ar_ = span(w0[y0, :, 3]); k = (r - l) / (ar_ - al_); fa = cv2.resize(w0[y0:], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); ox = 500
C = np.zeros((560 + fa.shape[0], 1900, 4), 'f4'); xo = int(ox + l - al_ * k); tone = hb[596:636, l + 40:r - 40, :3].mean((0, 1)) / fa[40:80, int(al_ * k) + 40:int(ar_ * k) - 40, :3].mean((0, 1)); C[560:, xo:xo + fa.shape[1]] = np.dstack([fa[..., :3] * tone, fa[..., 3]])      # real forearm under a real hand, matched at the wrist
H_ = np.zeros_like(C); H_[:640, ox:ox + hb.shape[1]] = hb; ha = H_[..., 3:] / 255 * np.clip((636 - np.arange(C.shape[0])) / 60, 0, 1)[:, None, None]; oa = ha + C[..., 3:] / 255 * (1 - ha); C = np.dstack([(H_[..., :3] * ha + C[..., :3] * C[..., 3:] / 255 * (1 - ha)) / np.maximum(oa, 1e-3), oa * 255]).clip(0, 255).astype('uint8')
im = Image.fromarray(C); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()); im.save(f'{OUT}/arm.png'); print('arm', im.size)
hm = Image.open(sys.argv[5]).convert('RGBA'); a = np.asarray(hm).astype('f4'); white = (a[..., :3].min(2) > 228) * (np.asarray(poly(hm.size, [(330, 300), (400, 300), (400, 420), (280, 660), (200, 700), (220, 560)], 2)) / 255); a[..., 3] *= 1 - cv2.GaussianBlur(cv2.dilate(white.astype('f4'), np.ones((5, 5))), (0, 0), 1.2)
a[..., 3] *= 1 - np.asarray(poly(hm.size, [(330, 0), (410, 0), (400, 296), (378, 322), (350, 300)], 1)) / 255; a = np.dstack([a[..., 0] * 1.05 + 14, a[..., 1] * .80 + 4, a[..., 2] * .68, a[..., 3]]).clip(0, 255).astype('uint8')
br = Image.new('RGBA', (752, 1744)); d = ImageDraw.Draw(br); X = 372
for i in range(-15, 16):                       # brush: round section shading, one column at a time
    k = .55 + .6 * np.cos((i + 5) / 15 * 1.25); d.line([(X + i * .8, 330), (X + i, 900)], fill=(int(214 * k), int(160 * k), int(98 * k), 255), width=2); d.line([(X + i * 1.05, 210), (X + i * .9, 335)], fill=tuple([int(205 * k)] * 3) + (255,), width=2)
    top = 60 + (abs(i) / 15) ** 1.6 * 110; d.line([(X + i * .25, top), (X + i * 1.05, 214)], fill=(int(215 * k), int(70 * k), int(24 * k), 255), width=2)
full = Image.new('RGBA', br.size); full.paste(Image.fromarray(a), (0, 180)); br.alpha_composite(full); br.save(f'{OUT}/hand_brush.png')
# ------------------------------------------------ sky, landscape, flag
s = rgb(f'{WORK}/sky.jpg').resize((1536, 1152)); a = np.asarray(s).astype('f4'); sat = (a.max(2) - a.min(2)) / (a.max(2) + 1); al = np.clip((.62 - sat) / .34, 0, 1); lum = a.mean(2) / 255
ey = np.minimum(np.mgrid[0:1152, 0:1536][0], 1151 - np.mgrid[0:1152, 0:1536][0]); ex = np.minimum(np.mgrid[0:1152, 0:1536][1], 1535 - np.mgrid[0:1152, 0:1536][1]); al *= np.clip((np.minimum(ex, ey) + 150 * (norm(noise(1536, 1152, 40)) - .6)) / 300, 0, 1)      # the crop edge dissolves
Image.fromarray(np.dstack([np.repeat((lum[..., None] * 255), 3, 2), al * 255]).clip(0, 255).astype('uint8')).save(f'{OUT}/clouds.png')
n = np.zeros((1200, 1600), 'f4');                                # a soft fog bank made of the real clouds, for the opening wipe and the war collage
c = np.asarray(Image.open(f'{OUT}/clouds.png').resize((1600, 1200))).astype('f4')
for i in range(7): R = cv2.getRotationMatrix2D((800, 600), i * 51, 1.25 + .1 * i); R[:, 2] += (i * 470 % 1500 - 700, i * 330 % 1100 - 500); M = cv2.warpAffine(c[..., 3] / 255 * (.35 + .65 * c[..., 0] / 255), R, (1600, 1200), borderMode=cv2.BORDER_REFLECT); n = 1 - (1 - n) * (1 - .55 * M)
yy, xx = np.mgrid[0:1200, 0:1600]; n = 1 - (1 - n) * (.42 + .5 * norm(noise(1600, 1200, 45))) ; r = np.hypot((xx - 800) / 800, (yy - 600) / 600) + .55 * (norm(noise(1600, 1200, 70)) - .5); al = np.clip((.92 - r) / .55, 0, 1) * np.clip(np.minimum(np.minimum(xx, 1599 - xx), np.minimum(yy, 1199 - yy)) / 200, 0, 1); sh = norm(cv2.GaussianBlur(n, (0, 0), 2))
Image.fromarray(np.dstack([np.repeat((120 + 135 * sh)[..., None], 3, 2), al * np.clip(sh * 1.7, 0, 1) * 255]).clip(0, 255).astype('uint8')).save(f'{OUT}/fog.png')
f = rgb(f'{RAW}/fj4.jpg'); w0, h0 = f.size; f = f.crop((int(.03 * w0), int(.03 * h0), int(.975 * w0), int(.97 * h0))); f = f.resize((1800, int(f.height * 1800 / f.width)), Image.LANCZOS); a = np.asarray(f).astype('f4')
hsky = np.clip((a.mean(2) - 118) / 30, 0, 1) * (np.mgrid[0:a.shape[0], 0:a.shape[1]][0] < a.shape[0] * .43); keep = 1 - cv2.GaussianBlur(cv2.morphologyEx((hsky > .5).astype('f4'), cv2.MORPH_OPEN, np.ones((9, 9))), (0, 0), 2)
Image.fromarray(np.dstack([a, keep * 255]).clip(0, 255).astype('uint8')).save(f'{OUT}/fjord.png'); print('fjord', f.size)
fl = Image.new('RGB', (1100, 800), '#ba0c2f'); d = ImageDraw.Draw(fl); u = 50; d.rectangle([6 * u, 0, 10 * u, 800], fill='white'); d.rectangle([0, 6 * u, 1100, 10 * u], fill='white'); d.rectangle([7 * u, 0, 9 * u, 800], fill='#00205b'); d.rectangle([0, 7 * u, 1100, 9 * u], fill='#00205b')
a = np.asarray(fl).astype('f4'); H, W = 960, 1100; yy, xx = np.mgrid[0:H, 0:W].astype('f4'); amp = 34 * (xx / W) ** .7; ph = xx / 150 + yy / 420; my = yy - 80 - amp * np.sin(ph); o = cv2.remap(a, xx, my, cv2.INTER_LINEAR); alp = cv2.remap(np.full((800, 1100), 255, 'f4'), xx, my, cv2.INTER_LINEAR); o *= (1 - .30 * np.cos(ph) * (xx / W) ** .5)[..., None] * .92
Image.fromarray(np.dstack([o, alp]).clip(0, 255).astype('uint8')).save(f'{OUT}/flag.png')
# ------------------------------------------------ torn yellow strip
W, H = 900, 250; yy, xx = np.mgrid[0:H, 0:W]
def edge(seed, amp): r = np.random.default_rng(seed); return cv2.GaussianBlur(r.random((1, 1000)).astype('f4'), (0, 0), 7)[0] * amp * 6 + cv2.GaussianBlur(r.random((1, 1000)).astype('f4'), (0, 0), 1.6)[0] * amp
T, B_, L, R = edge(1, 11), edge(2, 11), edge(3, 9), edge(4, 9); d = np.minimum.reduce([yy - T[xx], H - 1 - yy - B_[xx], xx - L[yy], W - 1 - xx - R[yy]]) + 8
pap = np.asarray(fit(rgb(f'{WORK}/paper_s.jpg'), W, H)).astype('f4').mean(2); pap = pap / pap.mean(); d2 = d - 9 - 7 * norm(noise(W, H, 5)); y = np.dstack([pap * 247, pap * 232, pap * 36]); wh = np.dstack([pap * 250, pap * 244, pap * 205]); k = np.clip(d2 / 2, 0, 1)[..., None]
Image.fromarray(np.dstack([y * k + wh * (1 - k), np.clip(d / 1.5, 0, 1) * 255]).clip(0, 255).astype('uint8')).save(f'{OUT}/strip.png')
# ------------------------------------------------ war: prints with a white border, planes
def bw(p, crop, w, h, tone=(1, 1, 1), con=1.5):
    im = Image.open(p).convert('L'); W0, H0 = im.size; im = im.crop((int(crop[0] * W0), int(crop[1] * H0), int(crop[2] * W0), int(crop[3] * H0))); im = ImageOps.autocontrast(fit(im, w, h), cutoff=1); a = np.asarray(im.filter(ImageFilter.GaussianBlur(1))).astype('f4') / 255; a = np.clip((a - .5) * con + .36, 0, 1); return Image.fromarray((np.dstack([a * t for t in tone]) * 255).clip(0, 255).astype('uint8'))
def bordered(im, b=22): f = Image.new('RGB', (im.width + 2 * b, im.height + 2 * b), '#cfcac8'); f.paste(im, (b, b)); return f
bordered(bw(f'{RAW}/b3.jpg', (.05, .13, .96, .78), 1100, 1340, con=.95)).save(f'{OUT}/ww_air.jpg', quality=92); bordered(bw(f'{RAW}/nl.jpg', (.05, .05, .97, .93), 900, 720, (.93, 1, .88), .95)).save(f'{OUT}/ww_land.jpg', quality=92); bordered(bw(f'{RAW}/tx.jpg', (.12, .24, .86, .80), 1000, 800, con=1.05)).save(f'{OUT}/ww_men.jpg', quality=92)
bw(f'{RAW}/b3.jpg', (.05, .30, .96, .70), 1000, 1000, con=.95).save(f'{OUT}/ww_sq.jpg', quality=92)
p = rgb(f'{RAW}/p51.jpg'); P1 = [(66, 90), (72, 88), (108, 92), (140, 155), (178, 141), (204, 144), (186, 168), (225, 172), (305, 182), (340, 177), (398, 184), (406, 182), (470, 144), (528, 150), (512, 178), (494, 210), (540, 224), (582, 234), (606, 248), (621, 270), (606, 285), (582, 288), (540, 298), (500, 296), (440, 292), (412, 298), (408, 326), (378, 320), (370, 312), (330, 338), (280, 378), (262, 385), (182, 362), (230, 316), (278, 270), (214, 244), (112, 202), (74, 210), (48, 202), (72, 180), (66, 160)]
a = np.asarray(p).astype('f4') * np.array([1.75, 1.7, 1.45]); m = poly(p.size, [(x + 160, y + 130) for x, y in P1], .8); pl = Image.fromarray(np.dstack([a.clip(0, 255), np.asarray(m)]).astype('uint8')).crop((200, 210, 790, 525)); pl = ImageOps.mirror(pl).resize((1180, 630), Image.LANCZOS); pl.save(f'{OUT}/plane.png')
ww = Image.new('L', (620, 500)); d = ImageDraw.Draw(ww)
for i, (x0, x1) in enumerate([(30, 100), (130, 118), (190, 190), (320, 420), (440, 440), (530, 500)]): d.line([(x0 + 20, 60 - i * 6 + rs.integers(0, 24)), (x1 + 30, 440 - i * 9 - rs.integers(0, 34))], fill=255, width=74)
br_ = np.clip((norm(cv2.GaussianBlur(rs.random((500, 620)).astype('f4'), (0, 0), sigmaX=1.6, sigmaY=60)) - .30) / .10, 0, 1) * np.clip((norm(noise(620, 500, 3)) - .26) / .1, 0, 1); al = np.asarray(ww.filter(ImageFilter.GaussianBlur(1))).astype('f4') * br_
Image.fromarray(np.dstack([np.full((500, 620), 226), np.full((500, 620), 8), np.full((500, 620), 34), al]).astype('uint8')).save(f'{OUT}/ww.png')
# ------------------------------------------------ backgrounds
W, H = 1728, 3072; yy, xx = np.mgrid[0:H, 0:W].astype('f4'); pp = np.asarray(fit(rgb(f'{WORK}/paper_s.jpg'), W, H)).astype('f4').mean(2); pp /= pp.mean(); soft = 1 + .25 * (cv2.GaussianBlur(pp, (0, 0), 2) - 1)
rib = (.5 + .5 * np.sin(yy * 2 * np.pi / 26)) * np.clip((yy - 1300) / 900, 0, 1) * np.clip(1.15 - np.abs(xx - 420) / 900, 0, 1); v = 240 * soft * (1 - .10 * rib) * (1 - .22 * np.clip(np.hypot((xx - 950) / 1300, (yy - 1200) / 2100), 0, 1.4) ** 2); Image.fromarray(np.dstack([v, v, v * 1.012]).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_white.jpg', quality=93)
cl = pp * (1 + .10 * (norm(noise(W, H, 1.1)) - .5)) * (1 + .5 * (norm(noise(W, H, 130)) - .5)); g = np.zeros((H, W), 'f4')
for i, x in enumerate(range(0, W, 54)): g[:, max(0, x - 1):x + 1] = .9 if i % 3 == 0 else .35
for i, y0 in enumerate(range(0, H, 54)): g[max(0, y0 - 1):y0 + 1] = np.maximum(g[max(0, y0 - 1):y0 + 1], .9 if i % 3 == 0 else .35)
Image.fromarray(np.dstack([cl * 128 + g * 62, cl * 34 + g * 40, cl * 13 + g * 26]).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_cloth.jpg', quality=92)
S = 2700; M = np.zeros((S, S), 'f4')            # cutting mat, drawn: fine lines every 37 px, strong ones every 185
for i in range(0, S, 37): v = .62 if (i // 37) % 5 == 0 else .42; w_ = 3 if v > .5 else 1; M[i:i + w_] = np.maximum(M[i:i + w_], v); M[:, i:i + w_] = np.maximum(M[:, i:i + w_], v)
tex = cv2.resize(pp, (S, S)) * (1 + .12 * (norm(noise(S, S, 1)) - .5)); M = cv2.GaussianBlur(M, (0, 0), .8); Image.fromarray(np.dstack([tex * 30 + M * 130, tex * 100 + M * 145, tex * 64 + M * 130]).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_mat.jpg', quality=92)
wg = np.asarray(fit(rgb(f'{WORK}/wood_s.jpg'), H, W).transpose(Image.ROTATE_90)).astype('f4').mean(2); wg = wg / wg.mean() * 92; Image.fromarray(np.repeat(wg[..., None], 3, 2).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_wood.jpg', quality=90)
k = np.clip(yy / H, 0, 1)[..., None]; bs = (np.array([92, 55, 38]) * (1 - k) + np.array([150, 118, 98]) * k) * pp[..., None]; Image.fromarray(bs.clip(0, 255).astype('uint8')).save(f'{OUT}/bg_sky.jpg', quality=92)
hw = Image.new('L', (1297, 302)); d = ImageDraw.Draw(hw); ft = ImageFont.truetype(sys.argv[6], 74); d.text((120, 96), 'Kan kun v\u00e6re malet af en gal Mand!', font=ft, fill=255); hw = hw.rotate(1.6, Image.BICUBIC)
sk = picture('333').convert('L').crop((0, 40, 1000, 273)).resize((1297, 302), Image.LANCZOS); sk = ImageOps.autocontrast(sk); a = np.asarray(sk).astype('f4') * .62 + 70 + rs.normal(0, 12, (302, 1297)); a = a * (1 - .85 * np.asarray(hw) / 255); a = np.repeat(a[..., None], 3, 2)
red = Image.new('L', (1297, 302)); ImageDraw.Draw(red).line([(130, 226), (640, 214), (1130, 196)], fill=255, width=7); q_ = np.asarray(red.filter(ImageFilter.GaussianBlur(1)))[..., None] / 255 * .85; a = a * (1 - q_) + np.array([225, 20, 45]) * q_
mk = Image.new('L', (1297, 302)); ImageDraw.Draw(mk).rounded_rectangle([2, 2, 1294, 299], 150, fill=255); ed = Image.new('L', (1297, 302)); ImageDraw.Draw(ed).rounded_rectangle([5, 5, 1291, 296], 147, outline=255, width=8); e = np.asarray(ed)[..., None] / 255; a = a * (1 - e) + 250 * e; Image.fromarray(np.dstack([a, np.asarray(mk)]).clip(0, 255).astype('uint8')).save(f'{OUT}/inscription.png')
Image.open(f'{WORK}/aep2.png').convert('RGBA').save(f'{OUT}/aep2.png')
gr = np.asarray(fit(rgb(f'{WORK}/grunge.jpg').transpose(Image.ROTATE_90), W, H)).astype('f4').mean(2); print('grunge mean', gr.mean()); Image.fromarray(np.repeat((36 + 14 * (gr / gr.mean() - 1))[..., None], 3, 2).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_grunge.jpg', quality=92)
th, rr = np.arctan2(yy - H / 2, xx - W / 2), np.hypot(xx - W / 2, yy - H / 2); st = cv2.GaussianBlur(rs.random((1600, 1440)).astype('f4'), (0, 0), sigmaX=1.1, sigmaY=26); st = np.concatenate([st, st[:, :2]], 1)      # rough card, rubbed outwards from the middle
cr = cv2.remap(st, (th / np.pi * .5 + .5) * 1439, np.clip(rr * .85, 0, 1599), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); cr = 1 + .45 * (norm(cr) - norm(cr).mean()) * np.clip(rr / 200, .1, 1) + .5 * (norm(noise(W, H, 1.4)) - .5) + .55 * (norm(noise(W, H, 5)) - .5); cr = np.clip(cr, .2, 2);  Image.fromarray(np.dstack([25 * cr ** 2, 27 * cr ** 2, 24 * cr ** 2]).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_dark.jpg', quality=92); Image.fromarray(np.repeat((150 * (.55 + .45 * cr))[..., None], 3, 2).clip(0, 255).astype('uint8')).save(f'{OUT}/bg_dark_lit.jpg', quality=92)
yy, xx = np.mgrid[0:900, 0:900].astype('f4'); r = np.hypot(xx - 449.5, yy - 449.5) / 450; Image.fromarray(np.dstack([np.full((900, 900, 3), 255, 'f4'), 255 * np.clip(1.15 * np.clip(1 - r, 0, 1) ** 2.6, 0, 1)]).astype('uint8')).save(f'{OUT}/glow.png')
# ------------------------------------------------ finish: halftone dots, vignette, light falling off downwards
yy, xx = np.mgrid[0:1920, 0:1080].astype('f4'); q_ = np.clip((yy / 1920 - .46) / .5, 0, 1); q_ = q_ * q_ * (3 - 2 * q_); Image.fromarray(np.dstack([np.full((1920, 1080), 2), np.full((1920, 1080), 9), np.full((1920, 1080), 12), q_ * 255]).astype('uint8')).save(f'{OUT}/falloff.png')
yy, xx = np.mgrid[0:1920, 0:1080].astype('f4'); t = np.sin((xx + yy) * np.pi / 5) * np.sin((xx - yy) * np.pi / 5); Image.fromarray(np.dstack([np.zeros((1920, 1080, 3)), np.clip(t * .5 + .5, 0, 1) * 255]).astype('uint8')).save(f'{OUT}/dots.png')
v = np.clip(np.hypot((xx - 540) / 760, (yy - 960) / 1240) - .55, 0, 1) ** 1.5; Image.fromarray(np.dstack([np.zeros((1920, 1080, 3)), v.clip(0, 1) * 255]).astype('uint8')).save(f'{OUT}/vignette.png')
