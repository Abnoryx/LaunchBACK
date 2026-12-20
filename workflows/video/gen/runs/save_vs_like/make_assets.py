"""save_vs_like: code-drawn stand-ins for the noupfront template's third-party screenshots (leverage.money / S-tier profiles, scam
chats, a salary contract, a red poster with follower counts, a YouTube logo). Brief: no numbers, no readable comments, no money.
Each is drawn at the ORIGINAL footage's pixel size and layout, so the template's zooms, rings and highlights land on the same spots.
Real @launch.back screenshots (numbers blurred) would replace them if the user sends some (logged). Output: library/assets/sv_*.png
usage (from workflows/video): python3 gen/runs/save_vs_like/make_assets.py"""
import os, random
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'library', 'assets'))
MARK = Image.open(os.path.join(A, 'launchback_mark.png')).convert('RGBA')
FD = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
def F(sz, w='SemiBold'): return ImageFont.truetype(FD % w, sz)
BG, PANEL, BAR, BAR2, TXT, SUB, RED = (0, 0, 0), (22, 22, 22), (58, 58, 58), (40, 40, 40), (242, 242, 242), (150, 150, 150), (225, 6, 0)
def mark(im, cx, cy, h, col=None):   # our mark, height h, centred
    m = MARK.resize((round(MARK.width * h / MARK.height), h), Image.LANCZOS)
    if col: m = Image.composite(Image.new('RGBA', m.size, col + (255,)), Image.new('RGBA', m.size, (0, 0, 0, 0)), m.getchannel('A'))
    im.alpha_composite(m, (round(cx - m.width / 2), round(cy - m.height / 2)))
def avatar(im, cx, cy, r, ring=(70, 70, 70)):
    d = ImageDraw.Draw(im); d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(16, 16, 16), outline=ring, width=max(2, r // 22)); mark(im, cx, cy + r * 0.04, round(r * 1.05))
def bar(d, x, y, w, h, c=BAR): d.rounded_rectangle([x, y, x + w, y + h], radius=h // 2, fill=c)
def pill(d, x, y, w, h, fill, label, f, col=TXT):
    d.rounded_rectangle([x, y, x + w, y + h], radius=h // 4, fill=fill); d.text((x + w / 2, y + h / 2), label, font=f, fill=col, anchor='mm')
def bookmark(d, x, y, w, h, fill=None, outline=TXT, lw=6):
    p = [(x, y), (x + w, y), (x + w, y + h), (x + w / 2, y + h * 0.72), (x, y + h)]
    d.polygon(p, fill=fill, outline=outline if not fill else None, width=lw) if fill else d.line(p + [p[0]], fill=outline, width=lw, joint='curve')
def heart(d, x, y, s, c=TXT, lw=6):
    d.arc([x, y, x + s / 2, y + s / 2], 135, 360, fill=c, width=lw); d.arc([x + s / 2, y, x + s, y + s / 2], 180, 45, fill=c, width=lw)
    d.line([(x + s * 0.07, y + s * 0.4), (x + s / 2, y + s * 0.92), (x + s * 0.93, y + s * 0.4)], fill=c, width=lw, joint='curve')
def bubble(d, x, y, s, c=TXT, lw=6):
    d.ellipse([x, y, x + s, y + s * 0.9], outline=c, width=lw); d.line([(x + s * 0.12, y + s * 0.72), (x, y + s)], fill=c, width=lw)
def plane(d, x, y, s, c=TXT, lw=6): d.line([(x, y + s * 0.4), (x + s, y), (x + s * 0.62, y + s), (x + s * 0.45, y + s * 0.55), (x, y + s * 0.4)], fill=c, width=lw, joint='curve')
def new(w, h, c=BG): return Image.new('RGBA', (w, h), c + (255,))
def save(im, n): im.convert('RGB').save(os.path.join(A, n)) if im.getchannel('A').getextrema()[0] == 255 else im.save(os.path.join(A, n)); print('wrote', n, im.size)

def strip():   # 196 (1853x530) S-tier profile header; the template overlays the handle (634,106), a stat (888,201) and words (664,359)
    im = new(1853, 530); d = ImageDraw.Draw(im); avatar(im, 403, 262, 150)
    # no handle drawn: the template boxes that spot and types its own word there ('motivation' -> 'launch.back' in slots.json)
    pill(d, 940, 76, 230, 64, (38, 38, 38), 'Follow', F(32)); pill(d, 1190, 76, 250, 64, (38, 38, 38), 'Message', F(32))
    for i, lab in enumerate(('posts', 'followers', 'following')):   # numbers -> bars (brief: no engagement numbers)
        x = 560 + i * 330; bar(d, x, 186, 70, 30, BAR); d.text((x + 84, 201), lab, font=F(34, 'Regular'), fill=SUB, anchor='lm')
    for j, w in enumerate((330, 520, 440, 600)): bar(d, 560, 290 + j * 52, w, 26, BAR if j else (90, 90, 90))
    save(im, 'sv_profile_strip.png')

def profile():   # 488 (2466x1960) leverage.money profile: avatar top-left (the s06 ring zooms on it), handle + stats top centre, grid below
    im = new(2466, 1960); d = ImageDraw.Draw(im); avatar(im, 425, 205, 165, ring=(16, 16, 16))
    d.text((880, 80), 'launch.back', font=F(58, 'Bold'), fill=TXT, anchor='lm')
    pill(d, 1300, 50, 170, 62, (38, 38, 38), 'Follow', F(30)); pill(d, 1490, 50, 210, 62, (38, 38, 38), 'Message', F(30))
    for i, lab in enumerate(('posts', 'saved', 'following')):   # the template overlays '718K' on the middle stat (mapped to a word)
        x = 880 + i * 330; bar(d, x, 175, 66, 30); d.text((x + 80, 190), lab, font=F(34, 'Regular'), fill=SUB, anchor='lm')
    d.text((880, 272), 'LaunchBack', font=F(36, 'Bold'), fill=TXT, anchor='lm')
    for j, w in enumerate((420, 560, 380)): bar(d, 880, 315 + j * 46, w, 24)
    avatar(im, 320, 575, 88, ring=(80, 80, 80)); bar(d, 268, 690, 104, 20)
    for x in (860, 1220, 1580): d.rectangle([x, 850, x + 46, 896], outline=(120, 120, 120), width=5)
    d.line([(142, 920), (2017, 920)], fill=(40, 40, 40), width=3); d.line([(780, 920), (950, 920)], fill=TXT, width=5)
    rnd = random.Random(7)
    for r in range(2):
        for c in range(3):
            x0, y0 = 142 + c * 629, 935 + r * 840; x1, y1 = x0 + 617, y0 + 826
            red = (r + c) % 2 == 0; d.rectangle([x0, y0, x1, y1], fill=(150, 4, 0) if red else (24, 24, 24))
            if red: mark(im, (x0 + x1) / 2, y0 + 330, 230, (245, 245, 245))
            else: bookmark(d, (x0 + x1) / 2 - 70, y0 + 230, 140, 190, outline=(225, 6, 0), lw=12)
            for j in range(2): bar(d, x0 + 90, y0 + 560 + j * 60, rnd.choice((300, 380, 430)) - j * 120, 34, (230, 230, 230) if red else BAR)
    pill(d, 2104, 1810, 340, 76, (30, 30, 30), 'Messages', F(32))
    save(im, 'sv_profile.png')

def saved():   # 524 (2284x1811) WhatsApp scam chat -> our 'Saved' collection screen (bookmarks, no text but chrome)
    im = new(2284, 1811, (10, 10, 10)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 2284, 150], fill=(20, 20, 20)); bookmark(d, 80, 40, 52, 72, fill=RED); d.text((170, 76), 'Saved', font=F(56, 'Bold'), fill=TXT, anchor='lm')
    d.text((2200, 76), 'launch.back', font=F(40), fill=SUB, anchor='rm'); rnd = random.Random(3)
    for r in range(3):
        for c in range(5):
            x0, y0 = 70 + c * 435, 210 + r * 530; x1, y1 = x0 + 410, y0 + 500
            dark = (r * 5 + c) % 3; d.rounded_rectangle([x0, y0, x1, y1], radius=24, fill=((130, 4, 0), (30, 30, 30), (48, 48, 48))[dark])
            if dark == 0: mark(im, (x0 + x1) / 2, y0 + 190, 150, (245, 245, 245))
            else:
                for j in range(3): bar(d, x0 + 50, y0 + 110 + j * 64, rnd.choice((220, 260, 300)), 30, (80, 80, 80))
            bookmark(d, x1 - 80, y0 + 30, 44, 60, fill=RED if dark else (245, 245, 245))
    save(im, 'sv_saved.png')

def share():   # 526 (1583x1875) white contract -> a white 'Share' sheet; the template's red highlight sits at x150-500, y~1325
    # r2 (user: 'a share vouches scene needs refinement'): a real share sheet - search, named contacts in soft colours with one picked
    # (red check), labelled action rows (the highlight lands on 'Send to a friend'), labelled Send button. Labels stay left (x <= ~720):
    # the overlay words 'a share vouches' sit on the right (p1 collision).
    im = new(1583, 1875, (255, 255, 255)); d = ImageDraw.Draw(im); g, g2, ink, sub = (205, 205, 205), (240, 240, 240), (20, 20, 20), (120, 120, 120)
    bar(d, 711, 40, 160, 14, g); d.text((110, 135), 'Share', font=F(80, 'Bold'), fill=ink, anchor='lm'); plane(d, 1380, 95, 80, ink, 8)
    d.rounded_rectangle([110, 225, 1470, 325], radius=50, fill=g2); d.ellipse([160, 252, 206, 298], outline=sub, width=6); d.line([(200, 292), (222, 314)], fill=sub, width=7)
    d.text((250, 275), 'Search', font=F(46, 'Medium'), fill=sub, anchor='lm')
    names = ('Maya', 'Leo', 'Sam', 'Ava', 'Noah', 'Zoe', 'Eli', 'Ivy')
    cols = ((246, 196, 186), (190, 214, 240), (214, 232, 196), (238, 214, 240), (250, 228, 180), (196, 230, 226), (226, 210, 196), (210, 206, 244))
    for k, nm in enumerate(names):
        r, c = divmod(k, 4); cx, cy = 260 + c * 355, 530 + r * 330
        d.ellipse([cx - 110, cy - 110, cx + 110, cy + 110], fill=cols[k]); d.text((cx, cy), nm[0], font=F(96, 'Bold'), fill=(70, 60, 60), anchor='mm')
        d.text((cx, cy + 160), nm, font=F(44, 'Medium'), fill=ink, anchor='mm')
        if k == 1:   # the friend you send it to
            d.ellipse([cx - 118, cy - 118, cx + 118, cy + 118], outline=RED, width=10); d.ellipse([cx + 48, cy + 48, cx + 118, cy + 118], fill=RED, outline=(255, 255, 255), width=8)
            d.line([(cx + 66, cy + 84), (cx + 80, cy + 98), (cx + 102, cy + 70)], fill=(255, 255, 255), width=9, joint='curve')
    d.line([(110, 1110), (1470, 1110)], fill=g2, width=4)
    for j, lab in enumerate(('Add to story', 'Send to a friend', 'Copy link')):
        if j == 0: continue   # r2 still: the overlay words 'a share vouches' land on row 1 -> keep that band clear
        y = 1210 + j * 115; d.ellipse([110, y - 42, 194, y + 42], fill=g2)
        if j == 0: d.ellipse([132, y - 20, 172, y + 20], outline=ink, width=6); d.line([(152, y - 10), (152, y + 10)], fill=ink, width=6); d.line([(142, y), (162, y)], fill=ink, width=6)
        elif j == 1: plane(d, 130, y - 20, 42, ink, 6)
        else: d.rounded_rectangle([128, y - 14, 160, y + 6], radius=8, outline=ink, width=6); d.rounded_rectangle([146, y - 6, 178, y + 14], radius=8, outline=ink, width=6)
        d.text((240, y), lab, font=F(52, 'SemiBold'), fill=ink, anchor='lm')
    pill(d, 110, 1640, 1360, 130, RED, 'Send', F(60, 'Bold'), (255, 255, 255))
    save(im, 'sv_share.png')

def post():   # 666 (1387x1248) red poster '57,846+ followers' + comments -> our post: red panel + mark, bar comments, save icon lit
    im = new(1387, 1248); d = ImageDraw.Draw(im)
    d.rectangle([12, 12, 632, 1236], fill=(178, 6, 0)); d.rectangle([12, 12, 120, 1236], fill=(240, 240, 240)); mark(im, 372, 560, 300, (250, 250, 250))
    for j, w in enumerate((380, 300)): bar(d, 180, 860 + j * 70, w, 40, (250, 250, 250))
    avatar(im, 712, 95, 40); d.text((780, 80), 'launch.back', font=F(38, 'Bold'), fill=TXT, anchor='lm'); bar(d, 780, 118, 200, 20)
    d.line([(650, 170), (1387, 170)], fill=(45, 45, 45), width=3); rnd = random.Random(5)
    for k in range(4):   # reply rows: avatar + grey bars only (brief: no readable comments)
        y = 230 + k * 175; d.ellipse([680, y, 750, y + 70], fill=(70, 70, 70)); bar(d, 775, y + 4, 180, 22, (90, 90, 90))
        for j in range(2): bar(d, 775, y + 44 + j * 40, rnd.choice((420, 480, 520)) - j * 140, 22)
        heart(d, 1320, y + 40, 34, (120, 120, 120), 4)
    d.line([(650, 960), (1387, 960)], fill=(45, 45, 45), width=3)
    heart(d, 680, 990, 64); bubble(d, 775, 990, 60); plane(d, 868, 990, 60); bookmark(d, 1300, 985, 52, 72, fill=RED)
    bar(d, 680, 1095, 170, 26, (90, 90, 90)); d.ellipse([680, 1160, 740, 1220], fill=(60, 60, 60)); bar(d, 760, 1178, 300, 24, (45, 45, 45))
    save(im, 'sv_post.png')

def thread(n, w, h, seed):   # 753-756 chat screenshots (ghosted, blocked) -> a dark comment thread with our replies (bars only)
    im = new(w, h, (8, 8, 8)); d = ImageDraw.Draw(im); rnd = random.Random(seed); s = w / 1400
    d.text((60 * s, 70 * s), 'Replies', font=F(round(52 * s), 'Bold'), fill=TXT, anchor='lm'); y = 160 * s
    while y < h - 160 * s:
        ours = rnd.random() < 0.45; x = (220 if ours else 60) * s; r = 34 * s
        if ours: d.line([(x - 90 * s, y - 40 * s), (x - 90 * s, y + 40 * s)], fill=(50, 50, 50), width=max(2, round(4 * s)))
        d.ellipse([x, y, x + 2 * r, y + 2 * r], fill=(20, 20, 20) if ours else (64, 64, 64))
        if ours: mark(im, x + r, y + r, round(r * 1.1))
        bar(d, x + 2 * r + 24 * s, y + 2 * s, (150 if ours else 190) * s, 20 * s, RED if ours else (95, 95, 95))
        for j in range(rnd.choice((1, 2))): bar(d, x + 2 * r + 24 * s, y + (40 + j * 36) * s, rnd.choice((380, 520, 640)) * s * (0.6 if j else 1), 22 * s, BAR)
        d.text((x + 2 * r + 24 * s, y + 130 * s), 'Reply', font=F(round(26 * s)), fill=(110, 110, 110), anchor='lm'); y += rnd.choice((190, 230)) * s
    save(im, f'sv_thread_{n}.png')

def icons():   # 1088 generic avatar over the 196 card -> our avatar; 1092 YouTube logo -> our mark (same box on a 1080x1920 canvas)
    im = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0)); avatar(im, 540, 960, 215, ring=(90, 90, 90)); save(im, 'sv_avatar.png')
    im = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0)); mark(im, 540, 960, 600); save(im, 'sv_mark_box.png')

strip(); profile(); saved(); share(); post(); icons()
for n, w, h, seed in (('a', 1393, 1582, 1), ('b', 2277, 1615, 2), ('c', 1573, 1308, 3), ('d', 2184, 1635, 4)): thread(n, w, h, seed)
