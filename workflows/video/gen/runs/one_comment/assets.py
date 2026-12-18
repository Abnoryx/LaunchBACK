"""one_comment: our stand-ins for the biz group's third-party imagery -> work/red (run before build.py).
Real/free first: Twemoji (CC-BY 4.0, library/assets/tw_*.png). Code-drawn (no free photo reachable from the container, said in the report):
the EXAMPLE poster, the example-comment card, the desktop wallpaper. The keyboard clip keeps its own pixels with the typed text and
the word suggestions painted out (they spelled the template's words)."""
import os, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
A = os.path.join(VID, 'library', 'assets'); TPLA = '/home/user/tpl/lib/biz/assets'
RED = os.path.join(HERE, 'work', 'red'); os.makedirs(RED, exist_ok=True)
RED_C = (225, 6, 0); INK = (17, 17, 17)
F = '/usr/share/fonts/opentype/inter/'
def font(w, s): return ImageFont.truetype(F + {'black': 'Inter-Black.otf', 'bold': 'Inter-Bold.otf', 'semi': 'Inter-SemiBold.otf', 'reg': 'Inter-Regular.otf'}[w], s)
def tw(name): return Image.open(os.path.join(A, f'tw_{name}.png')).convert('RGBA')
def contain(im, w, h, k=0.8, bg=(0, 0, 0, 0)):
    im = im.copy(); im.thumbnail((int(w * k), int(h * k)), Image.LANCZOS); c = Image.new('RGBA', (w, h), bg)
    c.alpha_composite(im, ((w - im.size[0]) // 2, (h - im.size[1]) // 2)); return c
def wrap(d, text, f, maxw):
    lines, cur = [], ''
    for wd in text.split():
        t = (cur + ' ' + wd).strip()
        if d.textlength(t, font=f) <= maxw: cur = t
        else: lines.append(cur); cur = wd
    return lines + [cur]
COMMENT = '“Can you do a full breakdown of this?”'

def comment_card(w, scale=1.0):
    """white comment card: grey avatar, 'viewer', the comment, red EXAMPLE tag. Returns RGBA w x auto."""
    s = scale; pad = int(48 * s); f = font('semi', int(64 * s)); g = font('reg', int(40 * s)); tag = font('black', int(44 * s))
    probe = ImageDraw.Draw(Image.new('RGB', (10, 10))); lines = wrap(probe, COMMENT, f, w - 2 * pad)
    lh = int(80 * s); h = pad + int(96 * s) + int(24 * s) + lh * len(lines) + int(40 * s) + int(76 * s) + pad
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=int(44 * s), fill=(255, 255, 255, 255), outline=(225, 225, 225, 255), width=max(2, int(3 * s)))
    r = int(48 * s); d.ellipse([pad, pad, pad + 2 * r, pad + 2 * r], fill=(205, 205, 210, 255))
    d.ellipse([pad + r * 0.6, pad + r * 0.35, pad + r * 1.4, pad + r * 1.15], fill=(245, 245, 247, 255))
    d.chord([pad + r * 0.3, pad + r * 1.25, pad + r * 1.7, pad + r * 2.6], 180, 360, fill=(245, 245, 247, 255))
    d.text((pad + 2 * r + int(24 * s), pad + int(10 * s)), 'viewer', font=font('bold', int(42 * s)), fill=INK)
    d.text((pad + 2 * r + int(24 * s), pad + int(56 * s)), 'example comment', font=g, fill=(130, 130, 135))
    y = pad + 2 * r + int(24 * s)
    for ln in lines: d.text((pad, y), ln, font=f, fill=INK); y += lh
    y += int(40 * s); tw_ = d.textlength('EXAMPLE', font=tag) + int(48 * s)
    d.rounded_rectangle([pad, y, pad + tw_, y + int(76 * s)], radius=int(38 * s), fill=RED_C + (255,))
    d.text((pad + int(24 * s), y + int(12 * s)), 'EXAMPLE', font=tag, fill=(255, 255, 255))
    d.text((pad + tw_ + int(24 * s), y + int(16 * s)), 'not a real comment', font=g, fill=(130, 130, 135))
    return im

def poster(w=736, h=1308):   # 403: the film poster behind s02 -> a red-on-cream EXAMPLE poster with the comment card
    im = Image.new('RGBA', (w, h), (244, 238, 228, 255)); d = ImageDraw.Draw(im)
    f = font('black', 170); t = 'EXAMPLE'; tw_ = d.textlength(t, font=f); k = min(1, (w - 60) / tw_); f = font('black', int(170 * k))
    d.text(((w - d.textlength(t, font=f)) / 2, 60), t, font=f, fill=RED_C)
    d.text((40, 60 + int(200 * k)), 'ONE COMMENT · THREE READINGS', font=font('bold', 30), fill=INK)
    card = comment_card(w - 80, 0.92); im.alpha_composite(card, (40, h // 2 - card.size[1] // 2))
    for i, (ic, lab) in enumerate((('heart', 'PRAISE'), ('question', 'QUESTION'), ('cart', 'BUYING SIGNAL'))):
        x = 40 + i * (w - 80) // 3; y = h - 300; e = tw('heart' if ic == 'heart' else ic).resize((120, 120), Image.LANCZOS)
        im.alpha_composite(e, (x + ((w - 80) // 3 - 120) // 2, y)); lf = font('bold', 24)
        d.text((x + ((w - 80) // 3 - d.textlength(lab, font=lf)) / 2, y + 140), lab, font=lf, fill=INK)
    return im.convert('RGB')

def blobs(alpha, thr=40, minarea=400):   # bounding boxes of the opaque islands of a cut-out sheet (dock icons, app grid)
    from scipy import ndimage
    lab, n = ndimage.label(alpha > thr); out = []
    for sl in ndimage.find_objects(lab):
        y, x = sl; a = (y.stop - y.start) * (x.stop - x.start)
        w, h = x.stop - x.start, y.stop - y.start
        if a >= minarea and 0.5 < w / h < 2: out.append((x.start, y.start, x.stop, y.stop))   # squares only: the dock's divider line is no slot
    return sorted(out, key=lambda b: (b[1] // 50, b[0]))

def icon_sheet(src, icons, out, k=0.92):   # same size, same island positions, our icons in each
    im = Image.open(src).convert('RGBA'); bx = blobs(np.array(im.getchannel('A')))
    c = Image.new('RGBA', im.size, (0, 0, 0, 0))
    for b, ic in zip(bx, icons):
        w, h = b[2] - b[0], b[3] - b[1]; c.alpha_composite(contain(ic, w, h, k), (b[0], b[1]))
    print(f'  {os.path.basename(out)}: {len(bx)} islands, {min(len(bx), len(icons))} filled'); c.save(out)

def wallpaper(w=2250, h=1500):   # 913 (a famous OS wallpaper photo) -> drawn sky + rolling hill in its place
    y = np.linspace(0, 1, h)[:, None]; sky = (np.array([40, 110, 215]) * (1 - y) + np.array([150, 200, 245]) * y)
    a = np.repeat(sky[:, None, :], w, axis=1).reshape(h, w, 3)
    xs = np.arange(w); ridge = h * 0.58 - 0.10 * h * np.sin(xs / w * np.pi * 1.1 + 0.4) - 0.03 * h * np.sin(xs / w * 7)
    yy = np.arange(h)[:, None]; m = yy > ridge[None, :]; depth = np.clip((yy - ridge[None, :]) / (h * 0.45), 0, 1)
    grass = np.stack([60 + 40 * (1 - depth), 150 + 40 * (1 - depth), 40 + 10 * depth], -1)
    a = np.where(m[..., None], grass, a); im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    cl = Image.new('L', (w, h), 0); d = ImageDraw.Draw(cl); rng = np.random.default_rng(7)
    for _ in range(14):
        cx, cy, r = rng.uniform(0, w), rng.uniform(0.05, 0.35) * h, rng.uniform(0.04, 0.09) * w
        for j in range(5): d.ellipse([cx - r + j * r * 0.4, cy - r * 0.35, cx + r * 0.4 + j * r * 0.4, cy + r * 0.25], fill=200)
    cl = cl.filter(ImageFilter.GaussianBlur(w / 120)); im.paste(Image.new('RGB', (w, h), (255, 255, 255)), (0, 0), cl)
    return im

def run():
    mark = Image.open(os.path.join(A, 'launchback_mark.png')).convert('RGBA')
    poster().save(os.path.join(RED, 'sw_403.png'))
    card = comment_card(1100); c = Image.new('RGBA', (1414, 2000), (0, 0, 0, 0)); c.alpha_composite(card, ((1414 - 1100) // 2, (2000 - card.size[1]) // 2)); c.save(os.path.join(RED, 'sw_202.png'))
    for fid, ic, wh in (('331', 'heart', (1414, 2000)), ('333', 'question', (1414, 2000)), ('204', 'cart', (712, 854))):
        contain(tw(ic), *wh, 0.62).save(os.path.join(RED, f'sw_{fid}.png'))
    g = Image.new('RGBA', (736, 414), (36, 252, 0, 255)); g.alpha_composite(contain(tw('speech'), 736, 414, 0.8)); g.convert('RGB').save(os.path.join(RED, 'sw_64.png'))
    for fid, ic, wh in (('739', 'heart', (900, 756)), ('758', 'question', (736, 858)), ('777', 'cart', (750, 1000))):
        contain(tw(ic), *wh, 0.55, (255, 255, 255, 255)).convert('RGB').save(os.path.join(RED, f'sw_{fid}.png'))
    for fid in ('452', '1397'): contain(mark, 1024, 1024, 0.7).save(os.path.join(RED, f'sw_{fid}.png'))
    wallpaper().save(os.path.join(RED, 'sw_913.png'))
    icon_sheet(os.path.join(TPLA, 'dock.png'), [mark, tw('speech'), tw('calendar'), tw('folder')], os.path.join(RED, 'sw_978.png'))
    icon_sheet(os.path.join(TPLA, 'trans apps.png'), [tw(n) for n in ('heart', 'question', 'cart', 'speech', 'memo', 'chart', 'search', 'bulb', 'star')], os.path.join(RED, 'sw_1472.png'))
    # 446 chat header: a real person's avatar and first name -> painted out; our mark sits there via the 452 slot, 3/25 names us
    im = Image.open(os.path.join(TPLA, 'Screenshot 2026-01-07 195305.png')).convert('RGB'); d = ImageDraw.Draw(im); bg = im.getpixel((300, 150))
    d.rectangle([330, 95, 460, 228], fill=bg); im.save(os.path.join(RED, 'sw_446.png'))
    kb = os.path.join(RED, 'kb_418.mp4')
    if not os.path.exists(kb):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(TPLA, 'Screenrecorder-2026-01-07-19-06-37-218.mp4'), '-vf',
                        'drawbox=x=200:y=1510:w=640:h=100:color=0x202020:t=fill,drawbox=x=0:y=1654:w=1080:h=122:color=0x1e1d20:t=fill',
                        '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-an', kb], check=True)
    print('assets ->', RED)

if __name__ == '__main__': run()
