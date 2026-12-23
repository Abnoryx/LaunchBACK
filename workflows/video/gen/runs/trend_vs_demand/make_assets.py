"""trend_vs_demand: public-domain circus art (assets_real/CREDITS.md) turned into stand-ins for every Batman/Joker/film image of the joker
group, each at the slot's own pixel size and layout so the template's moves land the same. Output: work/art/*.png
usage (from workflows/video): python3 gen/runs/trend_vs_demand/make_assets.py [name,...]"""
import json, os, random, sys
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'assets_real'); O = os.path.join(HERE, 'work', 'art'); os.makedirs(O, exist_ok=True)
M = {f['id']: f['path'] for f in json.load(open('/home/user/tpl/lib/joker/manifest.json'))['footage'] if f.get('path')}
MONO = '/usr/share/fonts/X11/Type1/c0419bt_.pfb'; SERIF = '/usr/share/fonts/opentype/urw-base35/C059-Bold.otf'
BLACKLET = '/usr/share/fonts/opentype/urw-base35/C059-BdIta.otf'; INK = (24, 20, 18)
VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ANTON = os.path.join(VID, 'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2')
def src(n): return Image.open(os.path.join(R, n + '.jpg')).convert('RGB')
def tpl(i): return Image.open(M[i])
def save(im, n): im.save(os.path.join(O, n + '.png')); print(n, im.size, flush=True)
def cover(im, w, h, cx=.5, cy=.5):
    k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k) + 1, round(im.height * k) + 1), Image.LANCZOS)
    x, y = round((im.width - w) * cx), round((im.height - h) * cy); return im.crop((x, y, x + w, y + h))
def frac(im, l, t, r, b): return im.crop((round(im.width * l), round(im.height * t), round(im.width * r), round(im.height * b)))
def glyph(ch, size, font=MONO, stroke=0, ang=0, col=INK):   # one letter, centred on its own ink
    f = ImageFont.truetype(font, size); g = Image.new('RGBA', (size * 2, size * 2)); ImageDraw.Draw(g).text((size, size), ch, font=f, fill=col, anchor='mm', stroke_width=stroke, stroke_fill=col)
    return g.crop(g.getbbox()).rotate(ang, expand=True, resample=Image.BICUBIC)
def put(im, g, x, y): im.paste(g, (round(x - g.width / 2), round(y - g.height / 2)), g)
def column(im, word, x, y0, y1, size, stroke, flip=False):   # letters stacked down (flip: upside down, read from below)
    for i, ch in enumerate(word):
        t = (i + .5) / len(word); put(im, glyph(ch, size, stroke=stroke, ang=180 if flip else 0), x, y1 - (y1 - y0) * t if flip else y0 + (y1 - y0) * t)
def ribbon(im, box, word, size, stroke):   # the yellow ribbon: its old letters painted out, new ones set along the same wave
    a = np.array(im.convert('RGB')); x0, y0, x1, y1 = box; reg = a[y0:y1, x0:x1]; dark = (reg.max(2) < 140).astype(np.uint8)
    n, lab, st, ce = cv2.connectedComponentsWithStats(dark); keep = []
    for i in range(1, n):
        x, y, w, h, s = st[i]
        if x > 1 and y > 1 and x + w < reg.shape[1] - 1 and y + h < reg.shape[0] - 1 and h > reg.shape[0] * .25: keep.append((x + w / 2 + x0, y + h / 2 + y0, i))
    m = np.isin(lab, [k[2] for k in keep]).astype(np.uint8); m = cv2.dilate(m, np.ones((7, 7)))
    reg[m > 0] = np.median(reg[(dark == 0) & (reg[..., 2] < 120)], axis=0); keep.sort(); im = Image.fromarray(a)
    xs, ys = [k[0] for k in keep], [k[1] for k in keep]; fit = np.polyfit(xs, ys, 3 if len(xs) > 3 else 1); print('  ribbon letters found', len(keep))
    for i in range(len(word)):
        x = xs[0] + (xs[-1] - xs[0]) * i / (len(word) - 1); y = np.polyval(fit, x); s = np.polyval(np.polyder(fit), x)
        put(im, glyph(word[i], size, stroke=stroke, ang=-np.degrees(np.arctan(s))), x, y)
    return im
def cut(im, name):
    p = os.path.join(O, f'_cut_{name}.png')
    if not os.path.exists(p):
        from rembg import remove, new_session
        remove(im, session=new_session('isnet-general-use')).save(p)
    return Image.open(p).convert('RGBA')
def solid(c, lo=70, hi=190):   # harden a soft matte, drop specks
    a = np.array(c); al = np.clip((a[..., 3].astype(float) - lo) / (hi - lo), 0, 1); n, lab, st, _ = cv2.connectedComponentsWithStats((al > .5).astype(np.uint8))
    big = 1 + np.argmax(st[1:, 4]); near = cv2.dilate((lab == big).astype(np.uint8), np.ones((5, 5))); a[..., 3] = (al * near * 255).astype(np.uint8)
    c = Image.fromarray(a); return c.crop(c.getbbox())
def fill(c, y0=0., y1=1.):   # close holes the matte left inside the figure, between two heights (0-1)
    a = np.array(c); al = (a[..., 3] > 110).astype(np.uint8); h = al.shape[0]; cs, hi = cv2.findContours(cv2.morphologyEx(al, cv2.MORPH_CLOSE, np.ones((9, 9))), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    m = np.zeros_like(al); cv2.drawContours(m, cs, -1, 1, -1); m[:round(h * y0)] = 0; m[round(h * y1):] = 0; a[..., 3] = np.maximum(a[..., 3], cv2.erode(m, np.ones((3, 3))) * 255); return Image.fromarray(a)
def inpaint(im, mask, r=5): return Image.fromarray(cv2.inpaint(np.array(im.convert('RGB')), mask.astype(np.uint8), r, cv2.INPAINT_TELEA))
def place(c, w, h, cx, top, height):   # cut-out on a transparent w x h slot
    k = height / c.height; c = c.resize((round(c.width * k), round(height)), Image.LANCZOS); b = Image.new('RGBA', (w, h)); b.paste(c, (round(cx - c.width / 2), round(top)), c); return b

def poly(size, pts):   # hand-traced part the matte missed, soft edge
    m = Image.new('L', size); ImageDraw.Draw(m).polygon(pts, fill=255); return np.array(m.filter(ImageFilter.GaussianBlur(1.2)))
def viral():   # 15: the jester card, JOKER -> VIRAL
    im = tpl(15).convert('RGB'); d = ImageDraw.Draw(im); d.rectangle((8, 2, 74, 332), fill='white'); d.rectangle((552, 612, 618, 945), fill='white')
    im = ribbon(im, (241, 776, 422, 884), 'VIRAL', 58, 1); column(im, 'VIRAL', 40, 5, 328, 62, 1); column(im, 'VIRAL', 585, 615, 940, 62, 1, True); save(im, 'card_viral')
def crowd():   # 171: a playing card with Manet's Punch
    old = tpl(171).convert('RGB'); im = Image.new('RGB', old.size, 'white'); im.paste(old.crop((300, 2190, 1235, 2580)), (300, 2190))
    ImageDraw.Draw(im).rectangle((300, 2190, 520, 2320), fill='white')
    p = src('punch'); c = solid(cut(p.crop((100, 100, 740, 930)), 'punch')); h = 1900; c = c.resize((round(c.width * h / c.height), h), Image.LANCZOS); im.paste(c, (780 - c.width // 2, 230), c)
    im = ribbon(im, (640, 2225, 1125, 2475), 'CROWD', 150, 2); column(im, 'CROWD', 115, 90, 960, 165, 3); column(im, 'CROWD', 1420, 1800, 2670, 165, 3, True); save(im, 'card_crowd')
def frame_card(art, num, word, out):   # 256/258: the ornate tarot frame, our art + word
    im = tpl(256).convert('RGB'); a = np.array(im); m = np.zeros(a.shape[:2], np.uint8); m[2155:2345, 500:1300] = 255; m[60:215, 720:1080] = 255
    pap = np.median(a[2190:2330, 420:500].reshape(-1, 3), axis=0); a[m > 0] = pap; im = Image.fromarray(a); im = Image.composite(im.filter(ImageFilter.GaussianBlur(6)), im, Image.fromarray(m).filter(ImageFilter.GaussianBlur(5)))
    x0, y0, x1, y1 = 88, 236, 1706, 2118; g = cover(art, x1 - x0, y1 - y0); g = ImageOps.autocontrast(g, cutoff=1); g = Image.blend(g, ImageOps.colorize(ImageOps.grayscale(g), (30, 22, 16), (244, 226, 192)), .45)
    im.paste(g, (x0, y0)); d = ImageDraw.Draw(im); d.rectangle((x0, y0, x1, y1), outline=INK, width=9)
    d.text((896, 138), num, font=ImageFont.truetype(SERIF, 100), fill=INK, anchor='mm'); f = ImageFont.truetype(SERIF, 172); d.text((896, 2246), word, font=f, fill=INK, anchor='mm'); save(im, out)
def views(): frame_card(src('grand_layout').crop((420, 134, 880, 640)), 'I', 'VIEWS', 'card_views')
def shares(): frame_card(src('melrosas').crop((268, 200, 666, 640)), 'III', 'SHARES', 'card_shares')
def likes():   # 323 (keyed copy) and 270 (its base) carry the same card, lined up in the comp
    W, H = 1413, 2526; im = Image.new('RGB', (W, H), (232, 224, 205)); d = ImageDraw.Draw(im); g = cover(src('forepaugh_rider').crop((300, 330, 1690, 2120)), W - 90, 2020, .5, .3)
    im.paste(ImageOps.autocontrast(g, cutoff=1), (45, 230)); d.rectangle((45, 45, W - 45, 230), fill=(244, 208, 92)); lw = 12
    d.rectangle((8, 8, W - 8, H - 8), outline=INK, width=lw); d.rectangle((45, 45, W - 45, H - 45), outline=INK, width=lw); d.line((45, 230, W - 45, 230), fill=INK, width=lw); d.line((45, 2250, W - 45, 2250), fill=INK, width=lw)
    d.text((W / 2, 138), 'II', font=ImageFont.truetype(SERIF, 130), fill=INK, anchor='mm'); d.text((W / 2, 2366), 'LIKES', font=ImageFont.truetype(SERIF, 190), fill=INK, anchor='mm')
    c = Image.new('RGB', (1536, 2752), tpl(323).convert('RGB').getpixel((10, 10))); c.paste(im, (77, 104)); save(c, 'card_likes_key')
    b = Image.new('RGB', (736, 1223), (232, 224, 205)); b.paste(im.resize((657, 1140), Image.LANCZOS), (33, 27)); save(b, 'card_likes_base')
def booth():   # 209: Von Arx behind the ticket window (head where the template's figure had it, hips hidden by the counter)
    im = src('vonarx'); c = solid(cut(im.crop((180, 130, 1840, 2020)), 'vonarx')); save(place(c, 1536, 2752, 830, 590, 1170), 'booth_man')
def vangogh():   # 325: the camera pulls out through his left eye, so that eye sits on the template's eye hole (877,1113)
    im = src('vangogh'); k = .91; im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); x, y = 53, 376
    a = cv2.copyMakeBorder(np.array(im), y, 2752 - y - im.height, x, 200, cv2.BORDER_REFLECT_101); save(Image.fromarray(a[:, :1536]), 'canvas_vangogh')
POSTERS = {591: ('thurston_book', .035, .03, .965, .97), 586: ('kellar_toast', .05, .035, .95, .965), 581: ('thurston_skull', .05, .035, .95, .965), 576: ('forepaugh_tiger', .075, .045, .93, .955),
           564: ('kilpatrick', .05, .035, .95, .965), 559: ('gentry', .06, .045, .94, .955), 554: ('thurston_face', .085, .055, .915, .945), 549: ('forepaugh_rider', .09, .07, .91, .925)}
def posters():
    for i, (n, *b) in POSTERS.items(): im = frac(src(n), *b); w, h = tpl(i).size; save(cover(im, w, h, cy=0 if i in (591, 559, 564) else .5), f'poster_{i}')
def mask():   # 935: the Noh mask, cut from its stand
    im = src('noh'); c = cut(im, 'noh'); a = np.array(c); a[1592:, :, 3] = 0; c = fill(solid(Image.fromarray(a)), .6, 1); save(place(c, 1588, 1588, 795, 0, 1588), 'mask_noh')
def again():   # 942: the masked-player card, JOKER -> AGAIN
    im = tpl(942).convert('RGBA'); al = im.getchannel('A'); a = np.array(im.convert('RGB')); rnd = np.random.default_rng(1); pap = np.median(a[560:700, 340:420].reshape(-1, 3), axis=0)
    for x0, y0, x1, y1 in ((334, 212, 414, 552), (1126, 212, 1206, 552), (334, 1018, 414, 1356), (1126, 1018, 1206, 1356)): a[y0:y1, x0:x1] = np.clip(pap + rnd.normal(0, 3, (y1 - y0, x1 - x0, 1)), 0, 255)
    im = Image.fromarray(a)
    for x in (374, 1166): column(im, 'AGAIN', x, 216, 548, 74, 4); column(im, 'AGAIN', x, 1022, 1352, 74, 4, True)
    im = im.convert('RGBA'); im.putalpha(al); save(im, 'card_again')
TXT = ('The same question came back this week, asked by someone new. Nobody had seen the first post. They simply wanted the answer. The week before it was asked twice, in other words, by other people. '
       'A crowd looks at what is loud and moves on by morning. A real need stays where it was and waits. Count the days, not the noise, and see what is still being asked. ')
def paper(w, h, mast, sub, head, deck, photo, out, tone=(214, 208, 192)):   # 1087 / 960: newspapers set from scratch (drawn at 2x)
    s = 2; W, H = w * s, h * s; im = Image.new('RGB', (W, H), tone); d = ImageDraw.Draw(im); m = round(W * .045); f = lambda p, z: ImageFont.truetype(p, round(z)); dk = (38, 35, 32)
    def fit(t, font, wmax, z):
        while d.textlength(t, font=f(font, z)) > wmax: z -= 1
        return z
    y = H * .02; z = fit(mast, BLACKLET, W * .7, W * .085); d.text((W / 2, y), mast, font=f(BLACKLET, z), fill=dk, anchor='mt'); y += z * 1.05
    d.rectangle((m, y, W - m, y + W * .032), fill=dk); d.text((W / 2, y + W * .016), sub, font=f(SERIF, W * .02), fill=tone, anchor='mm'); y += W * .05
    for ln in head: z = fit(ln, ANTON, W - 2 * m, W * .3); b = d.textbbox((W / 2, y), ln, font=f(ANTON, z), anchor='mt'); d.text((W / 2, y - (b[1] - y)), ln, font=f(ANTON, z), fill=dk, anchor='mt'); y += b[3] - b[1] + W * .03
    d.rectangle((m, y, W - m, y + W * .062), fill=dk); z = fit(deck, SERIF, W * .85, W * .04); d.text((W / 2, y + W * .031), deck, font=f(SERIF, z), fill=tone, anchor='mm'); y += W * .085
    ph = round((H - y - m) * .52); pw = round((W - 2 * m) * .64); g = ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(cover(photo, pw, ph)), cutoff=2), (32, 30, 28), (206, 200, 186)); im.paste(g, (W - m - pw, round(y)))
    cols, gap = 3, W * .02; cw = (W - 2 * m - gap * (cols - 1)) / cols; fs = W * .0185; fo = f('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', fs); words = (TXT * 9).split(); i = 0
    for c in range(cols):
        x = m + c * (cw + gap); yy = y if c == 0 else y + ph + W * .02
        while yy < H - m:
            ln = []
            while d.textlength(' '.join(ln + [words[i % len(words)]]), font=fo) < cw: ln.append(words[i % len(words)]); i += 1
            d.text((x, yy), ' '.join(ln), font=fo, fill=dk); yy += fs * 1.15
    a = np.array(im.resize((w, h), Image.LANCZOS)).astype(float); rnd = np.random.default_rng(3); fib = cv2.GaussianBlur(rnd.normal(0, 1, (h, w)), (0, 0), 1) * 9 + cv2.GaussianBlur(rnd.normal(0, 1, (h, w)), (0, 0), 40) * 220
    save(Image.fromarray(np.clip(a + fib[..., None], 0, 255).astype(np.uint8)), out)
def news1(): paper(736, 920, 'The Daily Question', 'PRINTED EVERY WEEK FOR THE PEOPLE WHO KEEP ASKING', ['ASKED', 'AGAIN'], 'NEW PEOPLE, SAME QUESTION', src('puck_ring').crop((110, 80, 920, 560)), 'news_1087')
def news2(): paper(577, 900, 'The Weekly Ask', 'QUIET NEWS, EVERY WEEK', ['HOW DO', 'I START?'], 'Fourth week in a row', src('puck_ring').crop((420, 80, 800, 560)), 'news_960', (196, 194, 188))
def portrait(n, k, fx, fy, tx, ty, w, h, out):   # painting scaled by k, its face (fx,fy) set on the slot's face (tx,ty); dark ground carried on past the edge
    im = src(n).point(lambda v: min(255, round(v * 1.3))); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); x, y = round(tx - fx * k), round(ty - fy * k); a = np.array(im); a = a[max(0, -y):, max(0, -x):]; a = a[:h - max(0, y), :w - max(0, x)]
    t, l = max(0, y), max(0, x); b, r = h - t - a.shape[0], w - l - a.shape[1]; full = cv2.copyMakeBorder(a, t, b, l, r, cv2.BORDER_REPLICATE); soft = cv2.GaussianBlur(full, (0, 0), 45)
    m = np.zeros((h, w), np.float32); m[t + 60 * (t > 0):h - b - 60 * (b > 0), l + 60 * (l > 0):w - r - 60 * (r > 0)] = 1; m = cv2.GaussianBlur(m, (0, 0), 22)[..., None]; save(Image.fromarray((full * m + soft * (1 - m)).astype(np.uint8)), out)
def people(): portrait('oldman', 1.14, 860, 600, 705, 800, 1472, 2080, 'person_1233'); portrait('halfdoor', .95, 791, 571, 547, 1117, 1472, 2616, 'person_1241')
def giant():   # 1249: Kellar with top hat and cane, fold lines of the poster removed
    im = src('kellar').crop((110, 345, 870, 1890)); a = np.array(im).astype(int); row = a.min(2); med = cv2.medianBlur(row.astype(np.uint8), 5)
    lines = [y for y in range(8, a.shape[0] - 8) if (row[y] > 150).mean() > .55]; m = np.zeros(row.shape, np.uint8)
    for y in lines: m[y - 4:y + 5] = 255
    print('  fold rows', lines[:3], len(lines)); im = inpaint(im, m) if lines else im; im = im.point(lambda v: min(255, round(v ** .82 * 255 ** .18 * 1.12))); c = cut(im, 'kellar'); b = np.array(c); hat = poly(c.size, [(340, 27), (405, 30), (473, 43), (465, 120), (487, 140), (483, 163), (465, 170), (440, 154), (390, 146), (340, 150), (310, 140), (312, 127), (332, 117)])
    b[:140, :, 3] = 0; b[..., 3] = np.maximum(b[..., 3], hat); w = (hat / 255.)[..., None]; h = np.array(im).astype(float)   # black hat on a black sky: the hat's own pixels, lifted to a warm brown-grey
    b[..., :3] = np.clip(b[..., :3] * (1 - w) + (h * 1.25 + (78, 66, 54)) * w, 0, 255)
    save(place(solid(Image.fromarray(b), 25, 110), 1024, 1365, 512, 8, 1350), 'giant_kellar')
def clown():   # 1579: the 1868 clown in the figure's own box (117-2559), warm print tone; chest filled, dark shoes traced by hand
    im = src('humpty'); c = cut(im, 'humpty'); a = np.array(c)[..., 3]
    ys, xs = np.where(a > 128); y0, h, cx = ys.min(), ys.max() - ys.min(), (xs.min() + xs.max()) // 2; col = np.zeros_like(a); col[y0 + round(.15 * h):y0 + round(.69 * h), cx - 88:cx + 88] = 255
    shoe = lambda pts: poly(im.size, [(x / 3 + 320, y / 3 + 1280) for x, y in pts])
    for m in (cv2.GaussianBlur(col, (0, 0), 1.2), shoe([(290, 180), (360, 175), (445, 225), (455, 250), (440, 330), (330, 370), (270, 420), (180, 440), (110, 425), (105, 380), (140, 340), (230, 290), (260, 235)]),
              shoe([(750, 205), (920, 210), (945, 260), (975, 385), (960, 430), (870, 460), (800, 440), (760, 380), (745, 280)])): a = np.maximum(a, m)
    g = ImageOps.colorize(ImageOps.autocontrast(ImageOps.grayscale(im), cutoff=1), (18, 12, 9), (255, 240, 214), (150, 118, 88)).convert('RGBA'); g.putalpha(Image.fromarray(a)); save(place(solid(g), 2580, 2580, 1351, 117, 2442), 'clown')
def bookmark():   # 1929: the app icon -> a save bookmark tile, black so the red ring reads on it
    s = 4; im = Image.new('RGBA', (256 * s, 256 * s)); d = ImageDraw.Draw(im); d.rounded_rectangle((18 * s, 18 * s, 238 * s, 238 * s), 44 * s, fill=(18, 18, 18, 255)); x0, x1, y0, y1 = 84 * s, 172 * s, 62 * s, 194 * s
    d.polygon([(x0, y0), (x1, y0), (x1, y1), ((x0 + x1) / 2, y1 - 40 * s), (x0, y1)], fill='white'); d.line([(x0, y0), (x1, y0)], fill='white', width=10 * s, joint='curve'); save(im.resize((256, 256), Image.LANCZOS), 'bookmark')
ALL = [viral, crowd, views, shares, likes, booth, vangogh, posters, mask, again, news1, news2, people, giant, clown, bookmark]
if __name__ == '__main__':
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
    for f in ALL:
        if not only or f.__name__ in only: f()
