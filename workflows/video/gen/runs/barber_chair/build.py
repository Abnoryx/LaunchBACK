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
# I-089 (19 Dec): a creator teaching to camera replaces the barber imagery (assets_real/CREDITS.md)
SHOP = frame(4962734, 3.0, 'c_wide.png')                # creator talking to her camera (wide, camera in the foreground)
# ~80% male (user, 19 Dec: 'Yes pls' to 80% men): she stays in the s02 circle (SHOP) and one montage shot; the rest are men
CLOSE = frame(6672001, 12.0, 'm_close.png')             # guitar teacher holding his chord sheet up to the camera
DESK = frame(6324572, 2.0, 'm_desk.png')                # teacher recording a class on a phone tripod, whiteboard behind
SETUP = cutout(frame(6617460, 6.0, 'm_setup.png'), 'm_setup_cut.png')   # creator setting his phone into the ring light, cut out
TALK = cutout(CLOSE, 'm_close_cut.png')                 # the guitar teacher with his chord sheet, cut out
def planet():   # the cartoon earth (s02 'world', scrolled by Motion Tile inside a circle matte) -> the shop photo filling the 1536x1024 canvas,
    o = os.path.join(RED, 'planet.png')   # its right 300 px cross-faded into the left so the tile wraps without a hard seam
    if not os.path.exists(o):
        B = 300; im = Image.open(SHOP).convert('RGB'); w, h = im.size; k = max((1536 + B) / w, 1024 / h)
        im = im.resize((round(w * k), round(h * k)), Image.LANCZOS); x, y = (im.width - 1536 - B) // 2, (im.height - 1024) // 2
        a = np.asarray(im.crop((x, y, x + 1536 + B, y + 1024))).astype(float); t = np.linspace(0, 1, B)[None, :, None]
        out = a[:, :1536].copy(); out[:, :B] = a[:, 1536:] * (1 - t) + a[:, :B] * t
        Image.fromarray(out.round().astype(np.uint8)).save(o)
    return o
def clip590():   # the template's football montage (s12, 720x1280 @30, layer starts 22.4 s) -> a montage of creators teaching, same cut points
    o = os.path.join(RED, 'creator_590.mp4')
    if not os.path.exists(o):   # (clip, first source frame, punch-in, crop centre x 0-1); source frames are re-timed to 30 fps (no held frames; settb first: the sources' 1/25 timebase rounded N/(30*TB) into dup frames)
        cuts = [0, 25, 38, 44, 50, 72, 86, 102, 226]
        shots = [('6672001', 30, 1, 0.43), ('6324572', 20, 1.2, 0.0), ('6617460', 60, 1, 0.28), ('13929660', 48, 1.2, 0.5),
                 ('6672001', 300, 1.2, 0.5), ('4962734', 300, 1.4, 0.56), ('6617460', 250, 1.2, 0.42), ('6324572', 100, 1.4, 0.0)]   # 6 men, 1 woman, 1 phone; last shot punched in so his jacket sits behind the white 'your standards' (was white on the white wall)
        ins, fl = [], []
        for i, (clip, f0, k, cx) in enumerate(shots):
            ins += ['-i', os.path.join(REAL, f'px_{clip}.mp4')]; n = cuts[i + 1] - cuts[i]
            fl.append(f"[{i}:v]trim=start_frame={f0}:end_frame={f0 + n},settb=1/30,setpts=N,crop='min(iw,ih*9/16)/{k}':'ih/{k}':'(iw-min(iw,ih*9/16)/{k})*{cx}':'(ih-ih/{k})/2',scale=720:1280,setsar=1[v{i}]")
        fl.append(''.join(f'[v{i}]' for i in range(len(shots))) + f'concat=n={len(shots)}:v=1:a=0,fps=30[out]')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *ins, '-filter_complex', ';'.join(fl), '-map', '[out]', '-r', '30',
                        '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', o], check=True)
    return o
# fid -> (source, fit mode, fill). cover = photo crop to the slot's w x h; contain = cutout centred on transparent at that fill
SWAP = {'1574': (MARK, 'contain', 0.6),                 # earnera logo on the flag
        '1569': (SETUP, 'contain', 0.95), '1717': (TALK, 'contain', 0.8),   # astronauts -> creator setting up, creator talking
        '1438': (planet(), 'raw', 1), '1434': (planet(), 'contain', 0.98),   # earth + eye-rolling earth gif -> round shop photo
        '2269': (DESK, 'cover', 1), '2280': (CLOSE, 'cover', 1),   # Nike poster, facebook post -> creator filming a lesson
        '2303': (MARK, 'contain', 0.8),                    # shoes icon
        '2607': (TALK, 'contain', 0.9),                    # Nike shoe on the concept sheet -> the creator ('Tip #47')
        '2730': (SETUP, 'contain', 0.8), '2734': (TALK, 'contain', 0.8), '2732': (SETUP, 'contain', 0.8),   # flying Nike shoes
        '3087': (clip590(), 'raw', 1)}                     # football clip -> creators-teaching montage
OFF = {1: [('caption', 1), ('scene 1', 13)],     # the falling iPhone glb (Apple logo on its back); the template's own 'Marketing isn't about' line (not a param)
       2: [('astro', 4), ('scene 2', 26), (1472, 0), (1472, 1), (1472, 2)]}   # flag logo; eye-roll gif (hue shift + Keylight cut an eye hole in the photo); earth's red shading shapes
FXOFF = {2: [(1445, 0, 'ADBE Extract')]}
FXSET = {}
BOXW = {7: {('scene 6', 17): 2.1}}   # s07 label box: sized from a text-width estimate that comes out short ('TIP #47' showed only 'TIP' at 1.0, 'TIP #' at 1.45: white '47' vanished on the white grid); widen, left edge kept
SPIN = {2: (1472, 3, -800)}   # the planet's scroll starts at x -800 (was 49): the precomp edge seam never enters the circle; slow drift to -879, face centred
FILL = {2: {(1472, 4): [0.08, 0.08, 0.08, 1]}}   # the planet's circle (shows at the Motion Tile seam): red -> near-black   # earth.png's blue-channel key ate the photo's light areas
BANDS = {1: []}   # s01 stays the template's blue water (red turned the water behind the words into a pink box); hook words go white
TXT = {1: {('caption', 12): dict(fill_color=[1, 1, 1], leading=80), ('caption', 11): dict(fill_color=[1, 1, 1]), ('caption', 10): dict(fill_color=[1, 1, 1])}}   # leading 54 made the 3 hook lines collide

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
        # no keyer guard here (unlike save_vs_like): this run's keyed cursor clips are recoloured green->red too (red_gif), so the key colour must follow (checked 19 Dec, s04/s08 showed the screen box with it)
        if node.get('_gradient'):
            n = 0
            for st in node.get('colors', []):
                if len(st) == 5 and st[3] > st[2] + 0.04 and st[3] >= st[4]: st[2], st[3] = st[3], st[2]; n += 1
            return n
        return sum(greens_to_red(v) for v in node.values())
    return 0

slots = json.load(open(os.path.join(HERE, 'slots.json')))
# same template word in different places -> per layer (text id)
IDOVR = {'scene 4/18': 'You', 'scene 4/19': 'You', '11 th reel/57': 'FAVORITE?', '11 th reel/58': 'FAVORITE?', '11 th reel/38': 'they',
         'caption/14': ' ', 'caption/13': ' '}   # s01's 'isn’t about' (s03's keypad 'about' is a word of our line)
SIZE = {'caption/12': 74,   # the whole hook at frame 0, three lines (textfit would shrink it to the one word's width)
        'caption/11': 76,   # 'Followers' (was 'Products'): textfit kept 92.1 and the word ran off the right edge at the push-in; 76 = the original word's width
        'text animation/8': 266,   # 'BUILD YOURS.' (was 'FIND YOURS.'): textfit kept 285.9 and the line touched the right edge before the push-in; 266 = the 'FIND YOURS.' width
        '11 th reel/57': 88}   # s06 'FAVORITE?' (v3, was 'Nike'): textfit kept 121 and the word ran off the right edge (pass_v3_1 pop at 450); the ghost copy /58 stays big behind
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
                if cn in (c['name'], c['id']) and l['i'] == li: l['enabled'] = False
    for cn, li, mn in FXOFF.get(n, []):
        for c in pd['comps']:
            for l in c['layers']:
                if cn in (c['name'], c['id']) and l['i'] == li:
                    for e in next(p for p in l['props'] if p.get('m') == 'ADBE Effect Parade')['c']:
                        if e['m'] == mn: e['off'] = True
    for (cn, li), kv in TXT.get(n, {}).items():
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li:
                    l['text'].update(kv)
                    for q in next(p for p in l['props'] if p.get('m') == 'ADBE Text Properties')['c']:   # the Source Text document's fill wins in the engine
                        for d in (q['k'] if q.get('k') else [q]) if q.get('m') == 'ADBE Text Document' else []:
                            if isinstance(d.get('v'), dict) and 'fill_color' in kv: d['v']['fill'] = kv['fill_color']
    def setfill(o, rgba):
        if isinstance(o, dict):
            if o.get('m') == 'ADBE Vector Fill Color': o['v'] = rgba
            for v in o.values(): setfill(v, rgba)
        elif isinstance(o, list):
            for v in o: setfill(v, rgba)
    if n not in BANDS: greens_to_red(pd['comps'])
    for cn, li, em, pm, v in FXSET.get(n, []):
        for c in pd['comps']:
            for l in c['layers']:
                if cn in (c['name'], c['id']) and l['i'] == li:
                    for e in next(p for p in l['props'] if p.get('m') == 'ADBE Effect Parade')['c']:
                        for q in e.get('c', []) if e['m'] == em else []:
                            if q['m'] == pm: q['v'] = v
    for (cn, li), k in BOXW.get(n, {}).items():
        for c in pd['comps']:
            for l in c['layers']:
                if cn in (c['name'], c['id']) and l['i'] == li:
                    def walk(o):
                        if isinstance(o, dict):
                            if o.get('m') == 'ADBE Vector Shape - Rect':
                                sz = next(q for q in o['c'] if q['m'] == 'ADBE Vector Rect Size'); ps = next(q for q in o['c'] if q['m'] == 'ADBE Vector Rect Position')
                                w = sz['v'][0]; sz['v'][0] = w * k; ps['v'][0] += w * (k - 1) / 2
                            for v in o.values(): walk(v)
                        elif isinstance(o, list):
                            for v in o: walk(v)
                    walk(l['props'])
    if n in SPIN:
        cn, li, x0 = SPIN[n]
        for c in pd['comps']:
            for l in c['layers']:
                if cn in (c['name'], c['id']) and l['i'] == li:
                    pos = next(q for pr in l['props'] if pr.get('m') == 'ADBE Transform Group' for q in pr['c'] if q['m'] == 'ADBE Position')
                    pos['k'][0]['v'][0] = x0
    for (cn, li), rgba in FILL.get(n, {}).items():
        for c in pd['comps']:
            for l in c['layers']:
                if cn in (c['name'], c['id']) and l['i'] == li: setfill(l['props'], rgba)
    if n not in BANDS: greens_to_red([q.get('color') for q in pd['footage'] if q.get('color')])
    open(out, 'w').write(json.dumps(pd).replace('KODAK PORTRA 400', 'LAUNCH.BACK 400'))
    a, b = t['window']; entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['brands', 'red'],
                                            extra=EXTRA + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
json.dump(dict(footage={'brands': f'{TPL}/assets', 'red': RED}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 2), 's; blanked:', {k: sorted(v) for k, v in unmapped.items()})
