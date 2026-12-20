"""save_vs_like (I-087) on the NOUPFRONT group: scenes s01-s09, exact windows, original order (cut from the end; s10 dropped).
Per scene: extract.aep_template apply (texts from slots.json, accent red, greens -> red, ease from config, third-party screenshots swapped
for our code-drawn sv_* stand-ins from make_assets.py), then a manifest for kgl.render_multi / the local engine.
Modeled on gen/runs/free_value/build.py. usage (from workflows/video): python3 gen/runs/save_vs_like/build.py [preview|final|proxy]"""
import json, os, re, subprocess, sys, glob
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')))
from gen import textfit
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
W = os.path.join(HERE, 'work'); os.makedirs(W, exist_ok=True)
TPL = '/home/user/tpl/lib/noupfront'; A = os.path.join(VID, 'library', 'assets')
EASE = json.load(open(os.path.join(VID, 'gen', 'config.json'))).get('ease', 'quad_out')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = {'preview': '--samples 1 --preview 540', 'proxy': '--samples 1 --preview 270', 'final': '--samples 4'}[OUT]
EXTRA += f' --modelopts {TPL}/modelopts.json'   # r2 (user: 'the phone isn't visible'): iPhone GLB needs scale 0.1, else its body fills s09
SCENES = range(1, 10)   # approved: s01-s09 (s10 dropped)
MARK = os.path.join(A, 'launchback_mark.png')
# third-party screenshots (other creators' profiles, scam chats, a salary contract, follower counts) and logos -> our stand-ins
SWAP = {'196': 'sv_profile_strip.png', '488': 'sv_profile.png', '524': 'sv_saved.png', '526': 'sv_share.png', '666': 'sv_post.png',
        '754': 'sv_thread_a.png', '753': 'sv_thread_b.png', '755': 'sv_thread_c.png', '756': 'sv_thread_d.png',
        '1088': 'sv_avatar.png',      # generic avatar over the profile card -> our avatar
        '1092': 'sv_mark_box.png',    # YouTube logo -> our mark
        '1091': 'm_book.png'}         # bag of dollar bills (brief: no money) -> red book = 'research'
SWAP = {k: os.path.join(A, v) for k, v in SWAP.items()}
FIT = {'1091': ('contain', 0.8)}
RED = os.path.join(W, 'red'); os.makedirs(RED, exist_ok=True)
def fitted(fid, src, w, h):   # fit every swap to the ORIGINAL footage's width x height (no stretch, same framing)
    mode, k = FIT.get(fid, ('cover', 1)); o = os.path.join(RED, f'fit_{fid}.png')
    if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(src): return o
    im = Image.open(src).convert('RGBA'); iw, ih = im.size
    if mode == 'cover':
        sc = max(w / iw, h / ih); im = im.resize((round(iw * sc), round(ih * sc)), Image.LANCZOS)
        x0, y0 = (im.size[0] - w) // 2, (im.size[1] - h) // 2; im.crop((x0, y0, x0 + w, y0 + h)).save(o); return o
    sc = min(w * k / iw, h * k / ih); im = im.resize((max(1, round(iw * sc)), max(1, round(ih * sc))), Image.LANCZOS)
    c = Image.new('RGBA', (w, h), (0, 0, 0, 0)); c.alpha_composite(im, ((w - im.size[0]) // 2, (h - im.size[1]) // 2)); c.save(o); return o
def to_red(im):
    a = im.convert('RGBA'); hsv = np.array(a.convert('RGB').convert('HSV')); h = hsv[..., 0].astype(float) * 360 / 255
    m = (hsv[..., 1] > 64) & (h >= 45) & (h <= 320); hsv[..., 0][m] = 251
    o = Image.fromarray(hsv, 'HSV').convert('RGB').convert('RGBA'); o.putalpha(a.getchannel('A')); return o
def inband(p):
    im = Image.open(p).convert('RGBA'); im.thumbnail((120, 120)); hsv = np.array(im.convert('RGB').convert('HSV')); m = np.array(im.getchannel('A')) > 50
    if not m.any(): return 0
    h = hsv[..., 0].astype(float) * 360 / 255; return float(((hsv[..., 1] > 64) & (h >= 45) & (h <= 320))[m].mean())
def greens_to_red(node):   # dark/desaturated greens the accent band skips: swap R and G
    if isinstance(node, list):
        if len(node) in (3, 4) and all(isinstance(v, (int, float)) for v in node) and all(0 <= v <= 1 for v in node[:3]) and node[1] > node[0] + 0.04 and node[1] >= node[2]:
            node[0], node[1] = node[1], node[0]; return 1
        return sum(greens_to_red(v) for v in node)
    if isinstance(node, dict):
        if 'Key' in str(node.get('m', '')): return 0   # p2: keyer screen colours (Keylight on the falling-man green screen) must stay green, else s04 goes black
        if node.get('_gradient'):
            n = 0
            for st in node.get('colors', []):
                if len(st) == 5 and st[3] > st[2] + 0.04 and st[3] >= st[4]: st[2], st[3] = st[3], st[2]; n += 1
            return n
        return sum(greens_to_red(v) for v in node.values())
    return 0
def clean_mask(src, out):   # r2 'the masks have wierd gaps': convex-hull silhouette (no stitch notches/holes) + smiling face, like the reel
    from PIL import ImageDraw, ImageFilter
    from scipy.spatial import ConvexHull
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(__file__): return out
    a = Image.open(src).convert('RGBA').getchannel('A'); ys, xs = np.where(np.array(a) > 128)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); pts = np.column_stack([xs, ys]); hull = pts[ConvexHull(pts).vertices]
    hm = Image.new('L', a.size, 0); ImageDraw.Draw(hm).polygon([tuple(map(float, q)) for q in hull], fill=255)
    sil = hm.filter(ImageFilter.GaussianBlur(2)); d = ImageDraw.Draw(sil); w, h = x1 - x0, y1 - y0; cx = (x0 + x1) / 2; ey = y0 + h * 0.44
    for ex in (cx - w * 0.21, cx + w * 0.21):   # smiling eyes: thick upward arcs
        d.arc([ex - w * 0.13, ey - h * 0.08, ex + w * 0.13, ey + h * 0.08], 200, 340, fill=0, width=int(h * 0.045))
    mx, my, mw, mh = cx, y0 + h * 0.70, w * 0.42, h * 0.20   # smile: lower half-ellipse minus a flatter one
    d.chord([mx - mw / 2, my - mh / 2, mx + mw / 2, my + mh / 2], 0, 180, fill=0)
    d.chord([mx - mw / 2, my - mh * 0.75, mx + mw / 2, my + mh * 0.05], 0, 180, fill=255)
    o = Image.new('RGBA', a.size, (225, 70, 50, 255)); o.putalpha(sil); o.save(out); return out
def _tr(l, m):
    g = next(x for x in l['props'] if x.get('m') == 'ADBE Transform Group'); return next(x for x in g['c'] if x['m'] == m)
def _addx(p, dx):
    for q in (p['k'] if p.get('k') else [p]): q['v'] = [q['v'][0] + dx] + list(q['v'][1:])
# preflight p1: the hook words are left-aligned where the wider 'video editors' started; the camera pan then crops 'Yo' of 'Your likes'
# -> centre ours on the original words' centre (half the width difference; textfit widths). Same layers live in every scene.
NUDGE = {('scam for s tier', 52): 230, ('scam for s tier', 38): 268}
# (scene, text id) -> font size, set from preflight findings. p1: 'one' (was 'small accounts', 2 styles in AE, one script run in
# our engine) read as a scribble on the profile card -> bigger
SIZE = {(n, 'Screenshot 2025-09-23 at 11.22.35.png Comp 1/0'): 250 for n in (5, 6)}
# p1: the camera push carries 'one step further' (was 'The work') and 'comments' (was 'Blocked') past the right edge -> smaller
SIZE.update({(n, 'work delivered /6'): 112 for n in (7, 8)}); SIZE[(8, 'get ghosted/21')] = 120
# r2 user notes: masks scene 'remove that demon thing down there' = the oni mask (mouse click (20).png) in s05/s06
OFF = {5: [('Comp 1', 16)], 6: [('Comp 1', 16)]}     # scene -> [(comp, layer)] layers to drop
# r2 'the falling effect is way too boring ... not just lines in the centre': the template's dust layers back on (AE had them off)
ON = {4: [('scam for s tier', 53), ('scam for s tier', 54)]}
# ... and the speed lines (426x240 proxy in the reduced .aep, so a small box mid-frame) scaled to fill the frame like the reel: x4.5
SCALE = {4: [('scam for s tier', 27, 4.5)]}
ZOOM = {}    # scene -> [(comp, layer, factor)] stills standing in for moving clips -> slow push-in
slots = json.load(open(os.path.join(HERE, 'slots.json'))); entries = []; unmapped = {}
for n in SCENES:
    f = f'{TPL}/templates/shot_{n:02d}.json'; full = json.load(open(f)); t = full['template']; texts = {}
    dims = {str(q['id']): (q.get('width'), q.get('height')) for q in full['footage']}
    box = {f"{c['name']}/{l['i']}" for c in full['comps'] for l in c['layers'] if (l.get('text') or {}).get('box_text')}
    for x in t['params']['texts']:
        k = x['text'].strip()
        if k.startswith('SCENE '): continue   # AE guide layers: never rendered, left as they are
        if k in slots: texts[x['id']] = x['text'].replace(k, slots[k])
        else: texts[x['id']] = ' '; unmapped.setdefault(n, set()).add(k[:40])
        if (n, x['id']) in SIZE: texts[x['id']] = {'text': texts[x['id']], 'size': SIZE[(n, x['id'])]}; continue
        sz = x['size'] if x['id'] in box else textfit.fit(x['font'], x['size'], x['text'], texts[x['id']])
        if sz != x['size']: texts[x['id']] = {'text': texts[x['id']], 'size': sz}
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP: foot[fid] = fitted(fid, SWAP[fid], *dims[fid])
        elif fid == '1086': foot[fid] = clean_mask(pth, os.path.join(RED, 'mask_1086.png'))   # mouse click (21).png, the red masks
        elif os.path.exists(pth) and x['name'].lower().rsplit('.', 1)[-1] in ('jpg', 'jpeg', 'png') and inband(pth) > 0.05:
            o = os.path.join(RED, f'red_{fid}.png')
            if not os.path.exists(o): to_red(Image.open(pth)).save(o)
            foot[fid] = o
    pj = os.path.join(W, f'params_{n:02d}.json'); json.dump(dict(texts=texts, accent='#E10600', bands=[[45, 320]], ease=EASE, footage=foot), open(pj, 'w'), ensure_ascii=False)
    out = os.path.join(W, f'proj_{n:02d}.json')
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    pd = json.load(open(out))
    for (cn, li), dx in NUDGE.items():
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li: _addx(_tr(l, 'ADBE Position'), dx)
    for cn, li, fz in ZOOM.get(n, []):
        L = next(l for c in pd['comps'] if c['name'] == cn for l in c['layers'] if l['i'] == li); sc = _tr(L, 'ADBE Scale')
        if 'v' not in sc: print(f'  s{n:02d} zoom skipped: layer {li} scale is keyframed'); continue
        (a, b), v0 = t['window'], sc.pop('v'); v1 = [v0[0] * fz, v0[1] * fz] + list(v0[2:])
        e = [[(y - x) / (b - a), 33.333] for x, y in zip(v0, v1)]
        sc['k'] = [dict(t=a, v=v0, ie=e, oe=e, **{'in': 6612, 'out': 6612}), dict(t=b, v=v1, ie=e, oe=e, **{'in': 6612, 'out': 6612})]
    for cn, li, fz in SCALE.get(n, []):
        L = next(l for c in pd['comps'] if c['name'] == cn for l in c['layers'] if l['i'] == li); sc = _tr(L, 'ADBE Scale')
        sc['v'] = [sc['v'][0] * fz, sc['v'][1] * fz] + list(sc['v'][2:])
        for mp in (x for x in L['props'] if x['m'] == 'ADBE Mask Parade'):   # feather/expansion were set in the full-size clip's pixels
            for mk in mp.get('c', []):
                for q in mk['c']:
                    if q['m'] in ('ADBE Mask Feather', 'ADBE Mask Offset'): q['v'] = [v / fz for v in q['v']] if isinstance(q['v'], list) else q['v'] / fz
        _tr(L, 'ADBE Opacity')['v'] = 100   # was 61: the lines read clearly at the frame edges, like the reel
    for cn, li in ON.get(n, []):
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li: l['enabled'] = True
    for cn, li in OFF.get(n, []):
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li: l['enabled'] = False
    greens_to_red(pd['comps']); greens_to_red([f.get('color') for f in pd['footage'] if f.get('color')])
    open(out, 'w').write(json.dumps(pd))
    a, b = t['window']; entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['noupfront', 'red'],
                                            extra=EXTRA + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
json.dump(dict(footage={'noupfront': f'{TPL}/assets', 'red': RED}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 2), 's; blanked (unlisted):', {k: sorted(v) for k, v in unmapped.items()})
