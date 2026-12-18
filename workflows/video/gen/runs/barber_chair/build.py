"""barber_chair (I-086) on the BRANDS group: scenes s01-s13, original order, cut from the end (29.93 s). Per scene: extract.aep_template
apply (texts from SLOTS, accent red, greens -> red, ease from config, third-party imagery swapped for free Pexels barbershop frames),
then a manifest for kgl.render_multi / the local engine. Pattern: runs/free_value/build.py (trimmed to what this group needs).
usage (from workflows/video): python3 gen/runs/barber_chair/build.py [preview|proxy|final] -> work/manifest.json"""
import json, os, re, subprocess, sys, glob
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')))
from gen import textfit
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
W = os.path.join(HERE, 'work'); RED = os.path.join(W, 'red'); os.makedirs(RED, exist_ok=True)
TPL = '/home/user/tpl/lib/brands'; A = os.path.join(VID, 'library', 'assets'); REAL = os.path.join(HERE, 'assets_real'); FR = os.path.join(HERE, 'frames')
EASE = json.load(open(os.path.join(VID, 'gen', 'config.json'))).get('ease', 'quad_out')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = {'preview': '--samples 1 --preview 540', 'proxy': '--samples 1 --preview 270', 'final': '--samples 4'}[OUT]
MARK = os.path.join(A, 'launchback_mark.png')
LAST = 13   # cut from the end: s01-s13

# --- our assets (free Pexels clips, credits in assets_real/CREDITS.md): frames + rembg cutouts made once by prep()
def frame(clip, t, name):
    o = os.path.join(FR, name)
    if not os.path.exists(o):
        os.makedirs(FR, exist_ok=True)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(t), '-i', os.path.join(REAL, f'px_{clip}.mp4'), '-frames:v', '1', o], check=True)
    return o
def cutout(src, name, blur=None):
    o = os.path.join(FR, name)
    if not os.path.exists(o):
        from rembg import remove, new_session
        im = remove(Image.open(src), session=new_session('u2net'))
        im = im.crop(im.getbbox())
        if blur:   # third-party print on the barber cape (WAHL BARBER) -> blurred out (box in cropped coords)
            bl = im.filter(ImageFilter.GaussianBlur(30)); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rectangle(blur, fill=255)
            m = m.filter(ImageFilter.GaussianBlur(40)); a = im.getchannel('A'); im = Image.composite(bl, im, m); im.putalpha(a)   # feathered, no box edge
        im.save(o)
    return o
SHOP = frame(7697084, 2.0, 'a.png')                     # barber clipping an older client (wide)
CLOSE = frame(7697084, 4.5, 'a2.png')                   # same, closer on the client
BARBER = cutout(frame(3998439, 1.0, 'b.png'), 'b_cut.png', blur=(770, 1220, 1080, 1540))   # bearded barber + client, cut out
CLIENT = cutout(CLOSE, 'a2_cut.png')                    # the client's head, cut out
MIRROR = cutout(frame(3998507, 10, 'd.png'), 'd_cut.png', blur=(80, 700, 290, 910))   # barber + client in the mirror, cut out
def planet():   # the cartoon earth (s01-s03 'world' orbit) -> a round barbershop photo, same canvas
    o = os.path.join(RED, 'planet.png')
    if not os.path.exists(o):
        im = Image.open(SHOP).convert('RGBA'); s = 900; x0, y0 = 90, 420; im = im.crop((x0, y0, x0 + s, y0 + s)).resize((980, 980), Image.LANCZOS)
        m = Image.new('L', (980, 980), 0); ImageDraw.Draw(m).ellipse((0, 0, 979, 979), fill=255); im.putalpha(m)
        c = Image.new('RGBA', (1536, 1024), (0, 0, 0, 0)); c.alpha_composite(im, ((1536 - 980) // 2, (1024 - 980) // 2)); c.save(o)
    return o
def clip590():   # the template's football clip (s12, 720x1280, source 0.43-4.67 s) -> the barber clip conformed to 720x1280 @30
    o = os.path.join(RED, 'barber_590.mp4')
    if not os.path.exists(o):
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(REAL, 'px_7697084.mp4'), '-vf', 'scale=720:1280,fps=30',
                        '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', o], check=True)
    return o
# fid -> (source, fit mode, fill). cover = photo crop to the slot's w x h; contain = cutout centred on transparent at that fill
SWAP = {'1574': (MARK, 'contain', 0.6),                 # earnera logo on the flag
        '1569': (BARBER, 'contain', 0.95), '1717': (MIRROR, 'contain', 0.8),   # astronauts -> barber, client
        '1438': (planet(), 'raw', 1), '1434': (planet(), 'contain', 0.98),   # earth + eye-rolling earth gif -> round shop photo
        '2269': (SHOP, 'cover', 1), '2280': (CLOSE, 'cover', 1),   # Nike poster, facebook post -> shop photos
        '2303': (MARK, 'contain', 0.8),                    # shoes icon
        '2607': (BARBER, 'contain', 0.9),                  # Nike shoe on the concept sheet -> the barber
        '2730': (BARBER, 'contain', 0.8), '2734': (MIRROR, 'contain', 0.8), '2732': (BARBER, 'contain', 0.8),   # flying Nike shoes
        '3087': (clip590(), 'raw', 1)}                     # football clip -> barber clip
OFF = {1: [('caption', 1)]}     # the falling iPhone glb (Apple logo on its back)
BANDS = {1: []}   # s01 stays the template's blue water (red turned the water behind the words into a pink box); hook words go white
TXT = {1: {('caption', 12): dict(fill_color=[1, 1, 1], leading=80), ('caption', 11): dict(fill_color=[1, 1, 1])}}   # leading 54 made the 3 hook lines collide

def fitted(fid, src, mode, k, w, h):
    o = os.path.join(RED, f'fit_{fid}.png')
    if os.path.exists(o): return o
    im = Image.open(src).convert('RGBA'); iw, ih = im.size
    if mode == 'cover':
        sc = max(w / iw, h / ih); im = im.resize((round(iw * sc), round(ih * sc)), Image.LANCZOS)
        x0, y0 = (im.size[0] - w) // 2, (im.size[1] - h) // 2; im.crop((x0, y0, x0 + w, y0 + h)).save(o); return o
    sc = min(w * k / iw, h * k / ih); im = im.resize((max(1, round(iw * sc)), max(1, round(ih * sc))), Image.LANCZOS)
    c = Image.new('RGBA', (w, h), (0, 0, 0, 0)); c.alpha_composite(im, ((w - im.size[0]) // 2, h - im.size[1] if fid in ('1569',) else (h - im.size[1]) // 2)); c.save(o); return o
def to_red(im):
    a = im.convert('RGBA'); hsv = np.array(a.convert('RGB').convert('HSV')); h = hsv[..., 0].astype(float) * 360 / 255
    m = (hsv[..., 1] > 64) & (h >= 45) & (h <= 320); hsv[..., 0][m] = 251
    o = Image.fromarray(hsv, 'HSV').convert('RGB').convert('RGBA'); o.putalpha(a.getchannel('A')); return o
def red_gif(fid, p):
    from PIL import ImageSequence
    o = os.path.join(RED, f'red_{fid}.gif')
    if not os.path.exists(o):
        im = Image.open(p); fr = [to_red(f.copy()) for f in ImageSequence.Iterator(im)]
        fr[0].save(o, save_all=True, append_images=fr[1:], loop=0, duration=im.info.get('duration', 40), disposal=2)
    return o
def inband(p):
    im = Image.open(p).convert('RGBA'); im.thumbnail((120, 120)); hsv = np.array(im.convert('RGB').convert('HSV')); m = np.array(im.getchannel('A')) > 50
    if not m.any(): return 0
    h = hsv[..., 0].astype(float) * 360 / 255; return float(((hsv[..., 1] > 64) & (h >= 45) & (h <= 320))[m].mean())
def kodak_free(p, fid):   # film frame with KODAK PORTRA print on its side bands -> bands painted black
    o = os.path.join(RED, f'frame_{fid}.png')
    if not os.path.exists(o):
        a = np.array(Image.open(p).convert('RGB')); h, w = a.shape[:2]; b = int(w * 0.11); a[:, :b] = 8; a[:, w - b:] = 8; Image.fromarray(a).save(o)
    return o
def winder_free(p):   # film strip with 'KODAK PORTRA 400' at three spots -> 'LAUNCH.BACK 400'
    from PIL import ImageFont
    o = os.path.join(RED, 'winder.png')
    if not os.path.exists(o):
        im = Image.open(p).convert('RGB'); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
        for x0, y0, x1, y1 in ((10, 122, 190, 148), (325, 122, 500, 148), (270, 1140, 452, 1166)):
            d.rectangle([x0, y0, x1, y1], fill=(0, 0, 0)); d.text((x0 + 4, y0 + 3), 'LAUNCH.BACK 400', font=f, fill=(235, 235, 235))
        im.save(o)
    return o
def greens_to_red(node):
    if isinstance(node, list):
        if len(node) in (3, 4) and all(isinstance(v, (int, float)) for v in node) and all(0 <= v <= 1 for v in node[:3]) and node[1] > node[0] + 0.04 and node[1] >= node[2]:
            node[0], node[1] = node[1], node[0]; return 1
        return sum(greens_to_red(v) for v in node)
    if isinstance(node, dict):
        if node.get('_gradient'):
            n = 0
            for st in node.get('colors', []):
                if len(st) == 5 and st[3] > st[2] + 0.04 and st[3] >= st[4]: st[2], st[3] = st[3], st[2]; n += 1
            return n
        return sum(greens_to_red(v) for v in node.values())
    return 0

slots = json.load(open(os.path.join(HERE, 'slots.json')))
# same template word in different places -> per layer (text id)
IDOVR = {'scene 4/18': 'Barber', 'scene 4/19': 'Barber', '11 th reel/57': 'LESSONS', '11 th reel/58': 'LESSONS', '11 th reel/38': 'show.',
         'caption/14': ' ', 'caption/13': ' '}   # s01's 'isn’t about' (s03's keypad 'about' is a word of our line)
SIZE = {'caption/12': 74}   # the whole hook at frame 0, three lines (textfit would shrink it to the one word's width)
entries = []; unmapped = {}
for f in sorted(glob.glob(f'{TPL}/templates/shot_[0-9][0-9].json')):
    n = int(re.search(r'shot_(\d+)', f).group(1))
    if n > LAST: continue
    full = json.load(open(f)); t = full['template']; texts = {}
    dims = {str(q['id']): (q.get('width'), q.get('height')) for q in full['footage']}
    box = {f"{c['name']}/{l['i']}" for c in full['comps'] for l in c['layers'] if (l.get('text') or {}).get('box_text')}
    for x in t['params']['texts']:
        k = x['text'].strip()
        if x['id'] in IDOVR: texts[x['id']] = x['text'].replace(k, IDOVR[x['id']])
        elif k in slots and slots[k]: texts[x['id']] = x['text'].replace(k, slots[k])
        else: texts[x['id']] = ' '; unmapped.setdefault(n, set()).add(k[:40])
        if x['id'] in SIZE: texts[x['id']] = {'text': texts[x['id']], 'size': SIZE[x['id']]}; continue
        sz = x['size'] if x['id'] in box else textfit.fit(x['font'], x['size'], x['text'], texts[x['id']])
        if sz != x['size']: texts[x['id']] = {'text': texts[x['id']], 'size': sz}
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP:
            src, mode, k = SWAP[fid]; foot[fid] = src if mode == 'raw' else fitted(fid, src, mode, k, *dims[fid])
        elif x['name'].lower().endswith('.gif'): foot[fid] = red_gif(fid, pth)
        elif re.search(r'earnera', x['name'], re.I): foot[fid] = fitted(fid, MARK, 'contain', 0.6, *dims[fid])
        elif x['name'].startswith('7b5fa151'): foot[fid] = kodak_free(pth, fid)
        elif x['name'] == 'camera winder frame.jpg': foot[fid] = winder_free(pth)
        elif os.path.exists(pth) and x['name'].lower().rsplit('.', 1)[-1] in ('jpg', 'jpeg', 'png') and inband(pth) > 0.05:
            o = os.path.join(RED, f'red_{fid}.png')
            if not os.path.exists(o): to_red(Image.open(pth)).save(o)
            foot[fid] = o
    pj = os.path.join(W, f'params_{n:02d}.json'); json.dump(dict(texts=texts, accent='#E10600', bands=BANDS.get(n, [[70, 320]]), ease=EASE, footage=foot), open(pj, 'w'))   # 70+: keep the yellow boxes yellow (red words on them)
    out = os.path.join(W, f'proj_{n:02d}.json')
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    pd = json.load(open(out))
    for cn, li in OFF.get(n, []):
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li: l['enabled'] = False
    for (cn, li), kv in TXT.get(n, {}).items():
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li:
                    l['text'].update(kv)
                    for q in next(p for p in l['props'] if p.get('m') == 'ADBE Text Properties')['c']:   # the Source Text document's fill wins in the engine
                        for d in (q['k'] if q.get('k') else [q]) if q.get('m') == 'ADBE Text Document' else []:
                            if isinstance(d.get('v'), dict) and 'fill_color' in kv: d['v']['fill'] = kv['fill_color']
    if n not in BANDS: greens_to_red(pd['comps'])
    if n not in BANDS: greens_to_red([q.get('color') for q in pd['footage'] if q.get('color')])
    open(out, 'w').write(json.dumps(pd).replace('KODAK PORTRA 400', 'LAUNCH.BACK 400'))
    a, b = t['window']; entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['brands', 'red'],
                                            extra=EXTRA + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
json.dump(dict(footage={'brands': f'{TPL}/assets', 'red': RED}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 2), 's; blanked:', {k: sorted(v) for k, v in unmapped.items()})
