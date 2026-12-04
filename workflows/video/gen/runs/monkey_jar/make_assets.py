"""Replacement assets for the Hormozi scenes, conformed to each original footage item's exact size (and length for video), so the
original animation plays on the new asset. Real CC0/CC-BY photos and clips first (assets_real/, credits in assets_real/CREDITS.md);
our own drawn UI only where no real asset fits. usage: python3 gen/runs/monkey_jar/make_assets.py  -> assets_out/<id>.<ext>"""
import json, os, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
R = os.path.join(HERE, 'assets_real'); O = os.path.join(HERE, 'assets_out'); os.makedirs(O, exist_ok=True)
SRC = '/home/user/tpl/lib/hormozi/assets'; MARK = os.path.join(VID, 'library', 'assets', 'launchback_mark.png')
RED = (225, 6, 0)
FOOT = {f['id']: f for f in json.load(open('/home/user/tpl/lib/hormozi/hormozi.json'))['footage']}


def cover(src, w, h, gray=False):
    im = Image.open(src).convert('RGB'); s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2; im = im.crop((x, y, x + w, y + h))
    return im.convert('L').convert('RGB') if gray else im


def key_bg(src, tol=38, soften=2):
    """Cut an object off a plain studio background: background colour from the corners, alpha by colour distance."""
    im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(float)
    c = np.median(np.concatenate([a[:8, :8].reshape(-1, 3), a[:8, -8:].reshape(-1, 3), a[-8:, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)]), 0)
    dist = np.sqrt(((a - c) ** 2).sum(-1)); al = np.clip((dist - tol) * 6, 0, 255).astype(np.uint8)
    al = Image.fromarray(al).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(soften))
    out = im.convert('RGBA'); out.putalpha(al); return out.crop(out.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())


def fit_into_alpha_box(obj, orig_path, w, h):
    """Place obj where the original PNG's visible content sits (same canvas size), keeping obj's aspect."""
    o = Image.open(orig_path).convert('RGBA'); box = o.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox() or (0, 0, w, h)
    bw, bh = box[2] - box[0], box[3] - box[1]; s = min(bw / obj.width, bh / obj.height)
    ob = obj.resize((max(1, round(obj.width * s)), max(1, round(obj.height * s))), Image.LANCZOS)
    can = Image.new('RGBA', (w, h), (0, 0, 0, 0)); can.alpha_composite(ob, (box[0] + (bw - ob.width) // 2, box[1] + (bh - ob.height) // 2)); return can


def mark_on(w, h, frac=0.7, bg=None, white=False):
    can = Image.new('RGBA', (w, h), bg or (0, 0, 0, 0)); m = Image.open(MARK).convert('RGBA'); s = frac * min(w / m.width, h / m.height)
    if white: m = Image.merge('RGBA', (*[Image.new('L', m.size, 255)] * 3, m.getchannel('A')))
    m = m.resize((round(m.width * s), round(m.height * s)), Image.LANCZOS); can.alpha_composite(m, ((w - m.width) // 2, (h - m.height) // 2)); return can


def icons_like(orig_path, w, h):
    """Every app icon in the original grid becomes a red tile with the LaunchBack mark: same positions, no third-party marks."""
    o = Image.open(orig_path).convert('RGBA'); a = np.asarray(o.getchannel('A')) > 20
    from scipy import ndimage
    lab, n = ndimage.label(a); can = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(can)
    for sl in ndimage.find_objects(lab):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        if (x1 - x0) < 30 or (y1 - y0) < 30: continue
        r = (x1 - x0) // 4.5
        d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=RED + (255,))
        can.alpha_composite(mark_on(x1 - x0, y1 - y0, 0.6, white=True), (x0, y0))
    return can


def now_playing(w, h):
    can = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(can)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=h // 5, fill=(28, 16, 16, 255))
    d.rounded_rectangle((14, 14, h - 14, h - 14), radius=10, fill=RED + (255,))
    can.alpha_composite(mark_on(h - 28, h - 28, 0.6, white=True), (14, 14))
    try: f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', h // 4); f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', h // 5)
    except OSError: f1 = f2 = ImageFont.load_default()
    d.text((h + 6, h * 0.22), 'The Monkey and the Jar', font=f1, fill=(255, 255, 255, 255)); d.text((h + 6, h * 0.55), 'launch.back', font=f2, fill=(200, 200, 200, 255))
    d.rectangle((h + 6, h - 16, w - 90, h - 12), fill=(90, 90, 90, 255)); d.rectangle((h + 6, h - 16, h + 6 + (w - 90 - h - 6) * 0.35, h - 12), fill=RED + (255,))
    x = w - 60; d.rectangle((x, h * 0.32, x + 9, h * 0.68), fill='white'); d.rectangle((x + 18, h * 0.32, x + 27, h * 0.68), fill='white')
    return can


def video(src, fid, w, h, dur, fps):
    out = os.path.join(O, f'{fid}.mp4')
    vf = f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps},format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '-1', '-i', src, '-t', f'{dur + 0.5:.2f}', '-vf', vf, '-an',
                    '-c:v', 'libx264', '-crf', '18', out], check=True)
    return out


def still(fid, im):
    p = os.path.join(O, f'{fid}.png'); im.save(p); return p


def wh(fid): f = FOOT[fid]; return int(f['width']), int(f['height'])
def orig(fid): return os.path.join(SRC, FOOT[fid]['name'])


SWAP = {}
# people / film clips -> real monkey footage (Wikimedia Commons, CC0 / CC BY / CC BY-SA)
for fid, src in {15: 'vid_monkey_eat_0.webm', 1186: 'vid_macaque_0.webm', 2083: 'vid_macaque_1.ogv', 2090: 'vid_monkey_eat_2.webm', 2081: 'vid_macaque_3.webm'}.items():
    w, h = wh(fid); f = FOOT[fid]; SWAP[fid] = video(os.path.join(R, src), fid, w, h, float(f['duration']), round(float(f['frame_rate']) or 30))
# photos of people -> macaque portraits (the dark quote card uses a black & white cut-out)
SWAP[53] = still(53, cover(os.path.join(R, 'macaque_portrait.jpg'), *wh(53)))
SWAP[468] = still(468, cover(os.path.join(R, 'macaque_portrait.jpg'), *wh(468), gray=True))
# platform screenshots of other accounts -> real photos (no fake platform UI)
SWAP[1428] = still(1428, cover(os.path.join(R, 'bonnet_macaque.jpg'), *wh(1428)))
SWAP[1430] = still(1430, cover(os.path.join(R, 'monkey_fist.jpg'), *wh(1430)))
SWAP[1169] = still(1169, cover(os.path.join(R, 'ape_hands_fence.jpg'), *wh(1169)))
SWAP[1016] = still(1016, cover(os.path.join(R, 'rice_0.jpg'), *wh(1016)))
SWAP[1575] = still(1575, cover(os.path.join(R, 'coins_pile.jpg'), *wh(1575)))
SWAP[733] = still(733, cover(os.path.join(R, 'open_hands.jpg'), *wh(733)))
SWAP[774] = still(774, cover(os.path.join(R, 'rice_0.jpg'), *wh(774)))
# cut-outs in the original's spot: bitcoin -> real gold coins, wine bottle -> real storage jar
def rice_scoop(src, seed=7):
    """A loose scoop of real rice grains: an irregular soft-edged blob cut from the rice photo (v2: user wanted rice, not coins)."""
    im = Image.open(src).convert('RGB'); w, h = im.size; c = im.crop((int(w * .3), int(h * .3), int(w * .7), int(h * .7))).resize((700, 700))
    rng = np.random.default_rng(seed); yy, xx = np.mgrid[0:700, 0:700] / 700 - .5; ang = np.arctan2(yy, xx); r = np.hypot(xx, yy)
    edge = .36 + sum(rng.uniform(.015, .04) * np.sin(k * ang + rng.uniform(0, 6.28)) for k in (2, 3, 5, 7))
    al = np.clip((edge - r) * 900, 0, 255).astype(np.uint8)
    al = np.array(Image.fromarray(al).filter(ImageFilter.GaussianBlur(1.5)))
    out = c.convert('RGBA'); out.putalpha(Image.fromarray(al.astype(np.uint8))); return out.crop(out.getchannel('A').getbbox())


SWAP[1577] = still(1577, fit_into_alpha_box(rice_scoop(os.path.join(R, 'rice_0.jpg')), orig(1577), *wh(1577)))   # white rice: the depth stack's darker copies give it sides
SWAP[735] = still(735, fit_into_alpha_box(key_bg(os.path.join(R, 'jar_0_crop.jpg'), tol=20), orig(735), *wh(735)))
# marks: app icons, X icon, creator logo -> LaunchBack
# v2: the user wants the real apps and their real logos here -> apps.png stays as it is (no swap, no recolour)
SWAP[1292] = still(1292, mark_on(*wh(1292), 0.5))   # v2: smaller, it was cut off at the edge
SWAP[1172] = still(1172, mark_on(*wh(1172), 0.5))
# music bar (a third-party song title) -> our own now-playing bar
SWAP[1361] = still(1361, now_playing(*wh(1361)))
# v2: a real burning match (macro, on black) for the fire the engine can't draw (CC Particle Systems): added as a screen layer in build.py
fl = os.path.join(O, 'flame.mp4')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '45', '-t', '4', '-i', os.path.join(R, 'vid_flame.webm'), '-vf',
                "crop=300:600:330:40,scale=300:600,lutyuv=y='max(0,min(255,(val-60)*1.5))',fps=30,format=yuv420p", '-an', '-c:v', 'libx264', '-crf', '18', os.path.join(O, 'flame4.mp4')], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '4', '-i', os.path.join(O, 'flame4.mp4'), '-t', '16', '-c', 'copy', fl], check=True)
json.dump({str(k): v for k, v in SWAP.items()}, open(os.path.join(O, 'swap.json'), 'w'), indent=1)
print(len(SWAP), 'assets ->', O)
