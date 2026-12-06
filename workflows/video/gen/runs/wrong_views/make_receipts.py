"""wrong_views: photoreal LaunchBack till receipts (replace the flat cream 'counter cards').
Thermal paper: cutter-serrated top, torn bottom, real paper creases (PD photo, library/assets/tex_crumpled_paper.png, luminance only),
fibre grain, thermal-head fade stripe, monospaced thermal print (Share Tech Mono / VT323, OFL), Libre Barcode 128 (OFL),
LaunchBack mark as a red rubber stamp, slight curl shading and a soft contact shadow. Fonts + licences: library/assets/fonts/.
usage (from workflows/video): python3 gen/runs/wrong_views/make_receipts.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'library', 'assets')
FD = os.path.join(A, 'fonts')
MONO = os.path.join(FD, 'ShareTechMono-Regular.ttf')
DOT = os.path.join(FD, 'VT323-Regular.ttf')
BAR = os.path.join(FD, 'LibreBarcode128-Regular.ttf')
INK = (28, 27, 30)
RED = (214, 18, 10)
RNG = np.random.default_rng(7)


def font(p, s): return ImageFont.truetype(p, s)


def paper(w, h, seed):
    rng = np.random.default_rng(seed)
    base = np.ones((h, w, 3)) * np.array([246, 245, 240]) / 255.0          # thermal paper: bright, slightly warm white
    grain = rng.normal(0, 1, (h // 2 + 1, w // 2 + 1))
    g = np.array(Image.fromarray(((grain * 18) + 128).clip(0, 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)) / 255.0 - 0.5
    fib = rng.normal(0, 1, (h, w)); fib = np.array(Image.fromarray(((fib * 30) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))) / 255.0 - 0.5
    cr = Image.open(os.path.join(A, 'tex_crumpled_paper.png')).convert('L')
    ox = int(rng.integers(0, cr.size[0] // 2)); cr = cr.crop((ox, 0, ox + cr.size[0] // 2, cr.size[1])).resize((w, h), Image.BICUBIC)
    c = np.array(cr) / 255.0; c = c - np.array(cr.filter(ImageFilter.GaussianBlur(60))) / 255.0     # high-pass: creases only, no colour
    shade = 1 + 0.05 * g[..., None] + 0.035 * fib[..., None] + 0.42 * c[..., None]
    x = np.linspace(0, 1, w)
    curl = 0.90 + 0.10 * np.clip(x / 0.18, 0, 1) - 0.07 * np.clip((x - 0.80) / 0.20, 0, 1) ** 1.6 + 0.025 * np.exp(-((x - 0.3) / 0.08) ** 2)
    y = np.linspace(0, 1, h)
    lift = 1 - 0.05 * np.clip((y - 0.85) / 0.15, 0, 1) ** 2                 # bottom end lifts off the table a little
    img = base * shade * curl[None, :, None] * lift[:, None, None]
    return img.clip(0, 1)


def edge_mask(w, h, seed):
    rng = np.random.default_rng(seed)
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m)
    pts = []
    tooth = max(6, w // 70)
    for i, x in enumerate(range(0, w + tooth, tooth)):                      # cutter teeth on top
        pts.append((min(x, w), (tooth * 0.9 if i % 2 else 0) + rng.uniform(0, 1.5)))
    x = w; yb = []
    while x > 0:                                                             # hand-torn bottom
        yb.append((x, h - 1 - rng.uniform(0, tooth * 1.8))); x -= rng.uniform(2, tooth * 0.9)
    yb.append((0, h - 1 - rng.uniform(0, tooth)))
    d.polygon(pts + yb, fill=255)
    return m.filter(ImageFilter.GaussianBlur(0.7))


class Printer:
    """Thermal print onto a grey 'heat' layer (0 = none, 255 = full black)."""
    def __init__(self, w, h, margin):
        self.w, self.m = w, margin
        self.L = Image.new('L', (w, h), 0); self.d = ImageDraw.Draw(self.L); self.y = margin

    def text(self, s, size, align='l', fp=MONO, gap=0.35, dy=0):
        f = font(fp, size)
        x = {'l': self.m, 'c': self.w // 2, 'r': self.w - self.m}[align]
        self.d.text((x, self.y + dy), s, font=f, fill=255, anchor={'l': 'la', 'c': 'ma', 'r': 'ra'}[align])
        self.y += int(size * (1 + gap))

    def row(self, left, right, size, fp=MONO, fill='.', gap=0.35):
        f = font(fp, size); dw = f.getlength(fill + ' ')
        x0 = self.m + f.getlength(left + ' '); x1 = self.w - self.m - f.getlength(' ' + right)
        self.d.text((self.m, self.y), left, font=f, fill=255)
        self.d.text((self.w - self.m, self.y), right, font=f, fill=255, anchor='ra')
        n = int((x1 - x0) / f.getlength(fill)); self.d.text((x1, self.y), fill * n, font=f, fill=255, anchor='ra')
        self.y += int(size * (1 + gap))

    def rule(self, ch='-', size=30):
        f = font(MONO, size); n = int((self.w - 2 * self.m) / f.getlength(ch))
        self.d.text((self.w // 2, self.y), ch * n, font=f, fill=255, anchor='ma'); self.y += int(size * 1.2)

    def space(self, k): self.y += int(k)

    def barcode(self, s, size):
        f = font(BAR, size); self.d.text((self.w // 2, self.y), s, font=f, fill=255, anchor='ma'); self.y += int(size * 1.05)


def thermal(layer, seed):
    """Heat layer -> ink alpha with dot texture, density noise and a worn print-head stripe."""
    rng = np.random.default_rng(seed)
    a = np.array(layer.filter(ImageFilter.GaussianBlur(0.55))) / 255.0
    h, w = a.shape
    dens = np.array(Image.fromarray((rng.normal(0, 1, (h // 6 + 1, w // 6 + 1)) * 40 + 128).clip(0, 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)) / 255.0
    dots = rng.uniform(0, 1, (h, w))
    x = np.arange(w)
    stripe = 1 - 0.32 * np.exp(-((x - w * 0.63) / (w * 0.012)) ** 2) - 0.12 * np.exp(-((x - w * 0.22) / (w * 0.006)) ** 2)
    k = a * (0.80 + 0.35 * (dens - 0.5)) * (0.86 + 0.14 * dots) * stripe[None, :]
    return k.clip(0, 0.94)


def stamp(size, rot, seed, word='LAUNCH.BACK'):
    """LaunchBack mark inside a double ring with the handle in caps: red rubber stamp, uneven ink."""
    rng = np.random.default_rng(seed)
    S = size * 2
    st = Image.new('L', (S, S), 0); d = ImageDraw.Draw(st)
    d.ellipse([8, 8, S - 8, S - 8], outline=255, width=max(4, S // 40))
    d.ellipse([S * 0.17, S * 0.17, S * 0.83, S * 0.83], outline=255, width=max(3, S // 70))
    mk = Image.open(os.path.join(A, 'launchback_mark.png')).convert('RGBA').split()[3]
    mw = int(S * 0.42); mk = mk.resize((mw, int(mw * mk.size[1] / mk.size[0])), Image.LANCZOS)
    st.paste(255, ((S - mk.size[0]) // 2, (S - mk.size[1]) // 2), mk)
    f = font(MONO, int(S * 0.085))
    import math
    txt = f'{word} * VERIFIED * '
    r = S * 0.415
    for i, ch in enumerate(txt):
        ang = -math.pi / 2 + 2 * math.pi * i / len(txt)
        g = Image.new('L', (int(S * 0.12), int(S * 0.12)), 0); ImageDraw.Draw(g).text((g.size[0] // 2, g.size[1] // 2), ch, font=f, fill=255, anchor='mm')
        g = g.rotate(-math.degrees(ang) - 90, resample=Image.BICUBIC)
        st.paste(255, (int(S / 2 + r * math.cos(ang) - g.size[0] / 2), int(S / 2 + r * math.sin(ang) - g.size[1] / 2)), g)
    a = np.array(st.rotate(rot, resample=Image.BICUBIC).resize((size, size), Image.LANCZOS)) / 255.0
    n = np.array(Image.fromarray((rng.normal(0, 1, (size // 3, size // 3)) * 60 + 128).clip(0, 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)) / 255.0
    speck = rng.uniform(0, 1, (size, size)) > 0.06
    return (a * np.clip(0.55 + 0.7 * (n - 0.5) + 0.25, 0, 1) * speck * 0.88).clip(0, 1)


def receipt(w, h, content, seed, stamp_at=None, stamp_size=None, stamp_rot=-14):
    pa = paper(w, h, seed)
    pr = Printer(w, h, int(w * 0.075)); content(pr)
    ink = thermal(pr.L, seed + 1)
    img = pa * (1 - ink[..., None]) + np.array(INK)[None, None, :] / 255.0 * ink[..., None]
    if stamp_at:
        sz = stamp_size or int(w * 0.42)
        s = stamp(sz, stamp_rot, seed + 2)
        x0, y0 = int(stamp_at[0] - sz / 2), int(stamp_at[1] - sz / 2)
        reg = img[y0:y0 + sz, x0:x0 + sz]
        sa = s[:reg.shape[0], :reg.shape[1], None]
        img[y0:y0 + sz, x0:x0 + sz] = reg * (1 - sa) + (reg * np.array(RED) / 255.0) * sa   # multiply: ink sits in the paper
    out = Image.fromarray((img * 255).astype(np.uint8)).convert('RGBA')
    out.putalpha(edge_mask(w, h, seed + 3))
    return out


def place(rc, W, H, rot, out, shadow=0.42, cx=None, cy=None):
    """Receipt on a transparent canvas: slight rotation, soft contact shadow (offset down-left, bigger where it curls)."""
    r = rc.rotate(rot, resample=Image.BICUBIC, expand=True)
    cv = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    x = (W - r.size[0]) // 2 if cx is None else int(cx - r.size[0] / 2); y = (H - r.size[1]) // 2 if cy is None else int(cy - r.size[1] / 2)
    a = r.split()[3]
    sh = Image.new('L', (W, H), 0); sh.paste(a, (x - int(W * 0.012), y + int(H * 0.014)))
    sh = sh.filter(ImageFilter.GaussianBlur(W * 0.018)).point(lambda v: int(v * shadow))
    near = Image.new('L', (W, H), 0); near.paste(a, (x, y + 2)); near = near.filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.35))
    sh = ImageChops.lighter(sh, near)
    cv.putalpha(sh)
    cv.alpha_composite(r, (x, y))
    cv.save(os.path.join(A, out)); print('wrote', out, cv.size)
    return cv


def head(p, title):
    p.space(p.w * 0.30)                       # room for the stamp
    p.text('LAUNCH.BACK', int(p.w * 0.085), 'c', DOT, 0.1)
    p.text(title, int(p.w * 0.052), 'c', MONO, 0.2)
    p.text('05/12/2026   21:14   #0042', int(p.w * 0.042), 'c', MONO, 0.6)
    p.rule('=', int(p.w * 0.045))


def foot(p, msg):
    p.rule('=', int(p.w * 0.045)); p.space(p.w * 0.01)
    p.text(msg, int(p.w * 0.045), 'c', MONO, 0.5)
    p.barcode('LAUNCHBACK', int(p.w * 0.16))
    p.text('launch.back', int(p.w * 0.045), 'c', MONO)


def zero(p):
    s = int(p.w * 0.06)
    head(p, 'REACH RECEIPT')
    p.row('VIEWS', '1,000,000', s); p.row('LIKES', '48,210', s); p.row('FOLLOWS', '3,904', s)
    p.rule('-', int(p.w * 0.045))
    p.row('SALES', '0', s)
    p.space(p.w * 0.02)
    p.text('1,000,000 VIEWS', int(p.w * 0.115), 'c', DOT, 0.0)
    p.text('0 SALES', int(p.w * 0.22), 'c', DOT, 0.05)
    foot(p, 'NO CHANGE GIVEN')


def saves(p):
    s = int(p.w * 0.06)
    head(p, 'RIGHT CROWD')
    p.row('SAVES', '+240', s); p.row('SHARES', '+86', s); p.row('RETURNS', '+57', s)
    p.rule('-', int(p.w * 0.045))
    p.row('DMs', '+19', s)
    p.space(p.w * 0.02)
    p.text('SAVES', int(p.w * 0.13), 'c', DOT, 0.0)
    p.text('+240', int(p.w * 0.27), 'c', DOT, 0.05)
    foot(p, 'COME BACK SOON')


def hundred(p):
    s = int(p.w * 0.06)
    head(p, 'BUYERS RECEIPT')
    p.row('RIGHT PEOPLE', 'x100', s); p.row('WOULD BUY', '100', s); p.row('WRONG CROWD', '0', s)
    p.rule('-', int(p.w * 0.045))
    p.text('x100', int(p.w * 0.22), 'c', DOT, 0.05)
    foot(p, 'THANK YOU')


def hundred_close(p):
    """Close-up of a receipt's totals (fills a landscape frame)."""
    s = int(p.w * 0.034)
    p.space(p.w * 0.02)
    p.row('RIGHT PEOPLE', 'x100', s); p.row('WOULD BUY FROM YOU', '100', s)
    p.rule('-', int(p.w * 0.03))
    p.text('RIGHT PEOPLE x100', int(p.w * 0.085), 'c', DOT, 0.0)
    p.text('100 BUYERS', int(p.w * 0.14), 'c', DOT, 0.0)


def buyers(p):
    """Itemised list of buyers (S9 back document)."""
    s = int(p.w * 0.03)
    p.space(p.w * 0.02)
    for i in range(1, 15):
        p.row(f'BUYER {i:03d}   FAN', 'PAID', s, gap=0.45)
    p.text('...  x100', int(p.w * 0.05), 'c', DOT)


if __name__ == '__main__':
    W2 = 1080; RH = 1560; RW = 760          # 2x working size; placed props are downsampled
    for name, fn, rot, seed in (('wv_receipt_zero.png', zero, -4.0, 11), ('wv_receipt_saves.png', saves, 3.5, 21)):
        rc = receipt(RW, RH, fn, seed, stamp_at=(RW * 0.5, RW * 0.17), stamp_size=int(RW * 0.30))
        cv = place(rc, W2, 1920, rot, name)
        cv.resize((540, 960), Image.LANCZOS).save(os.path.join(A, name))
    # S9 dark_docs 'chart' slot is 932x600 and is tinted (ink glows red, paper goes black): a close crop of a receipt's totals
    rc = receipt(1864, 1300, hundred_close, 31)
    cv = Image.new('RGBA', (1864, 1200), (255, 255, 255, 255)); cv.alpha_composite(rc.crop((0, 0, 1864, 1200)))
    cv.convert('RGB').resize((932, 600), Image.LANCZOS).save(os.path.join(A, 'wv_receipt_hundred_doc.png')); print('wrote wv_receipt_hundred_doc.png')
    rc = receipt(2256, 1900, buyers, 41)
    cv = Image.new('RGBA', (2256, 1786), (255, 255, 255, 255)); cv.alpha_composite(rc.crop((0, 0, 2256, 1786)))
    cv.convert('RGB').resize((1128, 893), Image.LANCZOS).save(os.path.join(A, 'wv_receipt_buyers_doc.png')); print('wrote wv_receipt_buyers_doc.png')
