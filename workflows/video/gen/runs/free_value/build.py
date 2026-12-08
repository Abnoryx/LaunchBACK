"""free_value (I-023) on the STOP group: the 17 scenes, exact windows, original order. Per scene: extract.aep_template apply
(texts from slots.json, accent red, greens/cyans/blues -> red, ease from config, third-party imagery swapped), then a Kaggle manifest.
usage (from workflows/video): python3 gen/runs/forty_hours_sells/build.py [preview|final] -> work/manifest.json for kgl.render_multi"""
import json, os, re, subprocess, sys, glob
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')))
from gen import textfit
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
W = os.path.join(HERE, 'work'); os.makedirs(W, exist_ok=True)
TPL = '/home/user/tpl/lib/stop'; A = os.path.join(VID, 'library', 'assets'); REAL = None
EASE = json.load(open(os.path.join(VID, 'gen', 'config.json'))).get('ease', 'quad_out')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = '--samples 1 --preview 540' if OUT == 'preview' else '--samples 4'
MARK = os.path.join(A, 'launchback_mark.png')
# third-party people, books, logos, film stills, platform UI -> our assets in the same animated slots (never blank)
PATH = os.path.join(A, 'co_path_card.png'); OUTLINE = os.path.join(A, 'co_outline_doc.png'); COMMENTS = os.path.join(A, 'co_comments_doc.png')
PAPER = os.path.join(A, 'co_paper_bg.png'); DARK = os.path.join(A, 'co_dark_bg.png')
DESERT = os.path.join(A, 'fv_desert_px.png'); CLOSE = os.path.join(A, 'fv_desert_close_px.png'); STUDIO = os.path.join(A, 'fv_desk_px.png')   # r2 pin: real free Pexels frames, not AI (credits: library/assets/fv_px_CREDITS.md)
AV1 = os.path.join(A, 'fv_face_w_px.png'); AV2 = os.path.join(A, 'fv_face_m_px.png')   # r2 pin 'real free images not ai slop': Pexels portraits replace the template's ChatGPT avatars
SWAP = {'77': MARK, '283': MARK, '2208': MARK, '2846': MARK, '2842': MARK, '2840': MARK, '2844': MARK,   # earnera + google logos -> our mark
        '803': COMMENTS, '895': OUTLINE,                                     # earnera IG page / website -> comments (example) / outline doc
        '942': DESERT, '2219': STUDIO,                                       # Breaking Bad / 500 Days of Summer clips -> our stills
        '59': AV1, '2728': AV2, '67': AV1, '51': AV2, '55': AV1,             # Pinterest portraits (real people) -> generated avatars
        '735': AV1, '2860': AV2, '727': AV1, '711': AV2, '707': AV1, '723': AV2, '719': AV1, '731': AV2, '702': AV1, '715': AV2}
SWAP_N = {(8, '942'): CLOSE, (16, '2219'): os.path.join(A, 'fv_desk_close_px.png')}   # r2 user 'Now use it weird cut in from the picture': s15->s16 is a cut inside one clip; same still twice read as a jump -> tighter crop of the desk photo   # r2 pin 'weird hard cut': the template clip cuts close (s08) -> wide (s09); one still in both looked like a jump
RED = os.path.join(W, 'red'); os.makedirs(RED, exist_ok=True)
# Fit every swap to the ORIGINAL footage's width x height, so the slot's scale doesn't stretch or oversize it (user pins r1: 'text looks
# stretched', 'logo too big, gets cut off'). photos -> cover crop; documents -> contain on white; cutouts/logos -> contain on transparent at FILL.
FIT = {'77': ('contain', 0.6), '283': ('contain', 0.6), '2208': ('contain', 0.7), '2846': ('contain', 0.8), '2842': ('contain', 0.8), '2840': ('contain', 0.8),
       '2844': ('contain', 0.8), '803': ('doc', 0.95), '895': ('doc', 0.95), '942': ('cover', 1), '2219': ('cover', 1)}
DIM = {}   # r2 user: 'shit layout', white words lost on the window
FIT_N = {(8, '942'): ('cover', 1), (16, '2219'): ('cover', 1)}   # own fit_942_s8.png for the close still; # s15's background is the 1674 slot (s16 uses it as a small framed photo: keeps cover)
def fitted(fid, src, w, h, n=0):
    mode, k = FIT_N.get((n, fid)) or FIT.get(fid, ('cover', 1)); o = os.path.join(RED, f'fit_{fid}' + (f'_s{n}' if (n, fid) in FIT_N else '') + '.png')
    if os.path.exists(o): return o
    im = Image.open(src).convert('RGBA'); iw, ih = im.size
    if mode == 'bottom':   # s14/s15 put words all over the middle of a full-frame still: whole clock at the bottom, words get the dark top
        from PIL import ImageFilter
        sc = max(w / iw, h / ih); bg = im.resize((round(iw * sc), round(ih * sc)), Image.LANCZOS)
        x0, y0 = (bg.size[0] - w) // 2, (bg.size[1] - h) // 2; bg = bg.crop((x0, y0, x0 + w, y0 + h)).filter(ImageFilter.GaussianBlur(w / 24))
        bg = Image.fromarray((np.asarray(bg).astype(float) * [0.32, 0.32, 0.32, 1]).astype(np.uint8))
        fh = round(ih * w / iw); fg = im.resize((w, fh), Image.LANCZOS); a = np.asarray(fg).astype(float)
        a[..., :3] *= 0.85; a[..., 3] *= np.clip(np.linspace(0, 1, fh) / 0.18, 0, 1)[:, None]   # feather its top edge into the dark
        bg.alpha_composite(Image.fromarray(a.astype(np.uint8)), (0, h - fh)); bg.save(o); return o
    if mode == 'cover':
        sc = max(w / iw, h / ih); im = im.resize((round(iw * sc), round(ih * sc)), Image.LANCZOS)
        x0, y0 = (im.size[0] - w) // 2, (im.size[1] - h) // 2; im = im.crop((x0, y0, x0 + w, y0 + h))
        if fid in DIM:   # the template's dark film still -> our bright daylight photo: dim it (top most) so the white words on it read
            a = np.asarray(im).astype(float); g = np.linspace(DIM[fid][0], DIM[fid][1], h)[:, None, None]; a[..., :3] *= g
            im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
        im.save(o); return o
    sc = min(w * k / iw, h * k / ih); im = im.resize((max(1, round(iw * sc)), max(1, round(ih * sc))), Image.LANCZOS)
    if mode == 'darkdoc':   # s09 swaps these card images every few frames: white docs read as white flicker on the dark wall (r2 user:
        # 'check if anything cuts in') -> dark-mode doc, like the template's dark photos
        a = np.asarray(im).copy(); a[..., :3] = 255 - a[..., :3]; a[..., :3] = (a[..., :3] * 0.9 + 14).astype(np.uint8); im = Image.fromarray(a)
    c = Image.new('RGBA', (w, h), {'doc': (255, 255, 255, 255), 'darkdoc': (14, 14, 14, 255)}.get(mode, (0, 0, 0, 0))); c.alpha_composite(im, ((w - im.size[0]) // 2, (h - im.size[1]) // 2)); c.save(o); return o
def red_gif(fid, p):   # animated gif (loading dots): blue/green/purple frames -> red
    from PIL import ImageSequence
    o = os.path.join(RED, f'red_{fid}.gif')
    if not os.path.exists(o):
        im = Image.open(p); fr = [to_red(f.copy()) for f in ImageSequence.Iterator(im)]
        fr[0].save(o, save_all=True, append_images=fr[1:], loop=0, duration=im.info.get('duration', 40), disposal=2)
    return o
def to_red(im):
    a = im.convert('RGBA'); hsv = np.array(a.convert('RGB').convert('HSV')); h = hsv[..., 0].astype(float) * 360 / 255
    m = (hsv[..., 1] > 64) & (h >= 45) & (h <= 320); hsv[..., 0][m] = 251
    o = Image.fromarray(hsv, 'HSV').convert('RGB').convert('RGBA'); o.putalpha(a.getchannel('A')); return o
def inband(p):
    im = Image.open(p).convert('RGBA'); im.thumbnail((120, 120)); hsv = np.array(im.convert('RGB').convert('HSV')); m = np.array(im.getchannel('A')) > 50
    if not m.any(): return 0
    h = hsv[..., 0].astype(float) * 360 / 255; return float(((hsv[..., 1] > 64) & (h >= 45) & (h <= 320))[m].mean())
def kodak_free(p, fid):   # film frame photo with KODAK PORTRA print on its black side bands -> bands painted black
    o = os.path.join(RED, f'frame_{fid}.png')
    if not os.path.exists(o):
        im = Image.open(p).convert('RGB'); a = np.array(im); h, w = a.shape[:2]; b = int(w * 0.11)
        a[:, :b] = 8; a[:, w - b:] = 8; Image.fromarray(a).save(o)
    return o
def winder_free(p):   # film-strip frame with 'KODAK PORTRA 400' printed at three spots -> 'LAUNCH.BACK 400'
    from PIL import ImageDraw, ImageFont
    o = os.path.join(RED, 'winder.png')
    if not os.path.exists(o):
        im = Image.open(p).convert('RGB'); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 17)
        for x0, y0, x1, y1 in ((10, 122, 190, 148), (325, 122, 500, 148), (270, 1140, 452, 1166)):
            d.rectangle([x0, y0, x1, y1], fill=(0, 0, 0)); d.text((x0 + 4, y0 + 3), 'LAUNCH.BACK 400', font=f, fill=(235, 235, 235))
        im.save(o)
    return o
def greens_to_red(node):   # dark/desaturated greens the accent band skips (s < 0.45 or l < 0.08): swap R and G
    if isinstance(node, list):
        if len(node) in (3, 4) and all(isinstance(v, (int, float)) for v in node) and all(0 <= v <= 1 for v in node[:3]) and node[1] > node[0] + 0.04 and node[1] >= node[2]:
            node[0], node[1] = node[1], node[0]; return 1
        return sum(greens_to_red(v) for v in node)
    if isinstance(node, dict):
        if node.get('_gradient'):   # gradient stops [pos, mid, r, g, b]
            n = 0
            for st in node.get('colors', []):
                if len(st) == 5 and st[3] > st[2] + 0.04 and st[3] >= st[4]: st[2], st[3] = st[3], st[2]; n += 1
            return n
        return sum(greens_to_red(v) for v in node.values())
    return 0
LUTS = os.path.exists(f'{TPL}/luts.json')
if LUTS:
    lut = json.load(open(f'{TPL}/luts.json'))
    for k, v in lut.items():
        d = v['data']
        for i in range(0, len(d) - 2, 3):
            if d[i + 1] > d[i] + 8: d[i], d[i + 1] = d[i + 1], d[i]
    json.dump(lut, open(os.path.join(RED, 'luts_red.json'), 'w'))
# Holders (pills/bubbles) sized for the template's words -> resized to ours (user r2: 'a lot of the stuff has a larger holder than the
# stuff inside'). rects: shape layers whose Rectangle grows/shrinks by the same factor; texts: the words inside (children of rects[0]);
# flow: words laid out one after the other on a line; k: font-size factor; mode left = keep the left edge (chat rows), center = stay centred.
HOLDERS = {}
def _tr(l, m):
    g = next(x for x in l['props'] if x.get('m') == 'ADBE Transform Group'); return next(x for x in g['c'] if x['m'] == m)
def _vals(p): return [k['v'] for k in p['k']] if p.get('k') else [p['v']]
def _addx(p, dx):
    for q in (p['k'] if p.get('k') else [p]): q['v'] = [q['v'][0] + dx] + list(q['v'][1:])
def _rects(node, out):
    if isinstance(node, dict):
        if node.get('m') == 'ADBE Vector Shape - Rect': out.append(node)
        for v in node.get('c') or []: _rects(v, out)
    elif isinstance(node, list):
        for v in node: _rects(v, out)
    return out
def fit_holders(pd, n, texts):
    for h in HOLDERS.get(n, []):
        c = next(c for c in pd['comps'] if c['name'] == h['comp']); L = {l['i']: l for l in c['layers']}
        def right(i, txt, size, x):
            d = L[i]['text']; w = textfit.width(d['font'], size, txt) * _vals(_tr(L[i], 'ADBE Scale'))[-1][0] / 100
            return x + (w if d['justification'] == 7413 else w / 2 if d['justification'] == 7415 else 0)
        orig = {i: next(x for x in TPLTEXT[n] if x['id'] == f"{h['comp']}/{i}") for i in h['texts']}
        new = {i: (texts.get(f"{h['comp']}/{i}") or {}) for i in h['texts']}
        new = {i: (v if isinstance(v, dict) else {'text': v}) for i, v in new.items()}
        xs = {i: _vals(_tr(L[i], 'ADBE Position'))[-1][0] for i in h['texts']}; nx = dict(xs)
        for a, b in zip(h.get('flow', []), h.get('flow', [])[1:]):   # keep the template's gap between words
            o = orig[a]; gap = xs[b] - right(a, o['text'], o['size'], xs[a])
            nx[b] = right(a, new[a]['text'], new[a].get('size', o['size']), nx[a]) + gap; _addx(_tr(L[b], 'ADBE Position'), nx[b] - xs[b])
        r0 = max(right(i, orig[i]['text'], orig[i]['size'], xs[i]) for i in h['texts'])
        r1 = max(right(i, new[i]['text'], new[i].get('size', orig[i]['size']), nx[i]) for i in h['texts'])
        d = r1 - r0; f = None
        for ri in h['rects']:   # the first rect holds the words; the others (glow, backing, trail) follow by the same factor
            for r in _rects(L[ri]['props'], []):
                sz = next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size'); wmax = max(v[0] for v in _vals(sz)); f = f or max(0.2, (wmax + d) / wmax)
                for q in (sz['k'] if sz.get('k') else [sz]): q['v'] = [q['v'][0] * f] + list(q['v'][1:])
                if h['mode'] == 'left': _addx(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Position'), wmax * (f - 1) / 2)
        if h['mode'] == 'center':
            for l in c['layers']:
                if l.get('parent') == h['rects'][0] and l['i'] not in h['rects']: _addx(_tr(l, 'ADBE Position'), -d / 2)
        for i, s in h.get('push', []): _addx(_tr(L[i], 'ADBE Position'), d * s)
        print(f'  s{n:02d} holder {h["rects"]} {"+" if d >= 0 else ""}{d:.0f}px')
def flow_rows(pd, n, texts):
    for cn, ids in ROWS.get(n, []):
        c = next(c for c in pd['comps'] if c['name'] == cn); L = {l['i']: l for l in c['layers']}
        def span(i, txt, size):   # (left, width) of a word relative to its x, at its layer scale
            d = L[i]['text']; w = textfit.width(d['font'], size, txt) * _vals(_tr(L[i], 'ADBE Scale'))[-1][0] / 100
            j = d['justification']; return (-w if j == 7414 else -w / 2 if j == 7415 else 0), w
        orig = {i: next(x for x in TPLTEXT[n] if x['id'] == f'{cn}/{i}') for i in ids}
        new = {i: texts.get(f'{cn}/{i}') for i in ids}; new = {i: v if isinstance(v, dict) else {'text': v} for i, v in new.items()}
        kids = {i for i in ids[1:] if L[i].get('parent') == ids[0]}; xs = {i: _vals(_tr(L[i], 'ADBE Position'))[-1][0] for i in ids}
        ab = {i: xs[i] + (xs[ids[0]] if i in kids else 0) for i in ids}   # row x of each word (children: parent x + local x)
        ol = {i: ab[i] + span(i, orig[i]['text'], orig[i]['size'])[0] for i in ids}; ow = {i: span(i, orig[i]['text'], orig[i]['size'])[1] for i in ids}
        keep = [i for i in ids if new[i]['text'].strip()]
        gaps = {}; prev = None
        for i in ids:   # gap before each kept word = gap after the last word/blank before it (a dropped comma keeps only the space after it)
            if prev is not None: g = ol[i] - (ol[prev] + ow[prev])
            if i in keep and prev is not None: gaps[i] = g
            prev = i
        nl, nw = {}, {}; x = 0
        for k, i in enumerate(keep):
            sz = new[i].get('size', orig[i]['size']); off, w = span(i, new[i]['text'].rstrip(), sz)
            x += max(gaps.get(i, 0), 0.25 * sz * _vals(_tr(L[i], 'ADBE Scale'))[-1][0] / 100) if k else 0; nl[i] = x; nw[i] = w; x += w   # at least a space between words
        oc = (ol[ids[0]] + ol[ids[-1]] + ow[ids[-1]]) / 2; nc = x / 2; sh = oc - nc
        nab = {i: nl[i] + sh - span(i, new[i]['text'].rstrip(), new[i].get('size', orig[i]['size']))[0] for i in keep}
        if ids[0] in keep: _addx(_tr(L[ids[0]], 'ADBE Position'), nab[ids[0]] - ab[ids[0]])
        p0 = nab.get(ids[0], ab[ids[0]])
        for i in keep:
            if i == ids[0]: continue
            dx = (nab[i] - p0) - xs[i] if i in kids else nab[i] - ab[i]
            _addx(_tr(L[i], 'ADBE Position'), dx)
        print(f'  s{n:02d} row {cn} {ids}: ' + ' '.join(f'{new[i]["text"].strip()}@{nab[i]:.0f}' for i in keep))
SIZE = {}   # r2 'JUST' ran into the photo (3D camera: font size alone can't predict it)
NUDGE = {(n, '7th reel', 30): 180 for n in (13, 14)}   # r2: the mark stood in the 'o' gap of 'pr   blem'; on 'Give the trust' it sat on the 'u' -> after the last word   # ...and the clock photo beside it moves right, like 'WHOLE' it may crop at the edge
ZOOM = {8: [('7th reel', 44, 1.08)], 9: [('7th reel', 43, 1.08)], 15: [('7th reel', 24, 1.08)], 16: [('7th reel', 23, 1.08)]}   # stills standing in for moving clips -> slow push-in (qc: frozen picture)   # r3: the still clock photo sat dead once the words landed (orig footage keeps moving) -> slow push-in
OFF = {3: [('scene 3', 25), ('scene 3', 28)]}   # r2 pin: big photo card our engine shows right behind s03's moved voice-note bar (the posted reel has a clean dark grid there); # r1 pin: the light-blue highlight on 'pitching' became a random red box
OVR = {(n, k): v for n in (8, 9) for k, v in (('it makes your', ' '), ('message', 'one tip'), ('stronger', 'at a time.'), ('smaller', ' '))}   # r2 user 's08/s09 off': 'one tip' showed early (cut off) in s08 and 'at a' became the big highlight -> big red 'one tip', white 'at a time.'
OVR[(16, 'doesn’t \nmake \nyou')] = 'now'   # r2 user 'Now use it has a weird cut in': the faint stack said 'now use it' and then 'use it.' landed on top of it
YOFF = {(3, 'scene 3', li): 466 for li in (11, 12, 31, 33, 34, 35)}   # r2 pin 'text hard to see, off from the image block': our engine draws s03's voice-note bar (text, mic, arrow, grid) at mid-frame; the posted reel has it at 74% height (engine gap, logged)
DOF = {(1, 'scene 4'): 35, (3, 'scene 3'): 35}   # r1: our camera depth of field blurs s01 far more than the posted reel (hook words unreadable); engine gap, logged
BLEND = {(n, '7th reel', 40): 5212 for n in (8, 9)}
BLEND.update({(8, '7th reel', 41): 5212, (8, '7th reel', 42): 5212})   # r2 user 's08 is off': the vertical 'give' used an overlay-style blend that vanished on our bright desert still
# r2 user 'weird spacing between a lot of words': word-per-layer rows keep the template's x per word, so shorter words left holes.
# ROWS: layers laid out one after the other on a line (left to right); each is re-placed after the previous word's new width with the
# template's own gap, and the row stays centred where it was. Blank words (' ') drop out with their gap. Children of the first id: local x.
ROWS = {n: [('scene 2', r) for r in ([23, 24, 25, 26, 27, 28], [33, 34, 35, 36, 37, 38], [43, 44, 45, 46, 47, 48])] for n in (1, 2, 3)}
ROWS[3] = ROWS[3] + [('scene 3', [12, 11])]; ROWS[4] = [('scene 3', [12, 11]), ('7th reel', [65, 61, 62, 63, 64])]
ROWS[17] = [('7th reel', [11, 7]), ('7th reel', [5, 3])]   # 'doesn't make your' uses a difference-style blend: white over our warm desert photo turned blue -> normal (white)   # per-scene: '1' is the '1 tip' in s11 but the template's '1 thing' in s21
slots = json.load(open(os.path.join(HERE, 'slots.json'))); entries = []; unmapped = {}; TPLTEXT = {}
for f in sorted(glob.glob(f'{TPL}/templates/shot_*.json')):
    n = int(re.search(r'shot_(\d+)', f).group(1)); full = json.load(open(f)); t = full['template']; texts = {}; TPLTEXT[n] = t['params']['texts']
    dims = {str(q['id']): (q.get('width'), q.get('height')) for q in full['footage']}
    box = {f"{c['name']}/{l['i']}" for c in full['comps'] for l in c['layers'] if (l.get('text') or {}).get('box_text')}
    for x in t['params']['texts']:
        k = x['text'].strip()
        if (n, k) in OVR: texts[x['id']] = x['text'].replace(k, OVR[(n, k)])
        elif k in slots: texts[x['id']] = x['text'].replace(k, slots[k])
        elif any(len(q) > 30 and k.startswith(q[:30]) for q in slots): texts[x['id']] = slots[next(q for q in slots if len(q) > 30 and k.startswith(q[:30]))]   # long fine print, other line breaks
        else: texts[x['id']] = ' '; unmapped.setdefault(n, set()).add(k[:40])
        # a word wider than the one it replaces runs into the photo / off frame: shrink it to the original's width (paragraph boxes wrap)
        if (n, x['id']) in SIZE: texts[x['id']] = {'text': texts[x['id']], 'size': SIZE[(n, x['id'])]}; continue
        held = next((h for h in HOLDERS.get(n, []) if x['id'].split('/')[0] == h['comp'] and int(x['id'].split('/')[1]) in h['texts']), None)
        if held: sz = x['size'] * held.get('k', {}).get(int(x['id'].split('/')[1]), 1)   # its pill is resized to it instead
        elif x['id'] in box: sz = x['size']
        elif any(x['id'] == f'{cn}/{i}' for cn, ids in ROWS.get(n, []) for i in ids): texts[x['id']] = {'text': texts[x['id']], 'size': x['size']}; continue   # row words keep their size (explicit, or apply's own fit shrinks them): flow_rows makes room
        else: sz = textfit.fit(x['font'], x['size'], x['text'], texts[x['id']])
        if sz != x['size']: texts[x['id']] = {'text': texts[x['id']], 'size': sz}
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP:
            src = SWAP_N.get((n, fid), SWAP[fid]); foot[fid] = fitted(fid, src, *dims[fid], n=n) if dims.get(fid, (None,))[0] else src
        elif x['name'].lower().endswith('.gif'): foot[fid] = red_gif(fid, pth)
        elif re.search(r'earnera|spotify|google|gemini|gmail|seth', x['name'], re.I): foot[fid] = fitted(fid, MARK, *dims[fid]) if dims.get(fid, (None,))[0] else MARK
        elif fid == '689':   # 'Emerald depth' palette screenshot: dark greens the hue test misses -> forced red copy
            o = os.path.join(RED, 'red_689.png')
            if not os.path.exists(o):
                a = np.array(Image.open(pth).convert('RGBA')); a[..., [0, 1]] = a[..., [1, 0]]; Image.fromarray(a).save(o)
            foot[fid] = o
        elif x['name'].startswith('7b5fa151'): foot[fid] = kodak_free(pth, fid)
        elif x['name'] == 'camera winder frame.jpg': foot[fid] = winder_free(pth)
        elif os.path.exists(pth) and x['name'].lower().rsplit('.', 1)[-1] in ('jpg', 'jpeg', 'png') and inband(pth) > 0.05:
            o = os.path.join(RED, f'red_{fid}.png')
            if not os.path.exists(o): to_red(Image.open(pth)).save(o)
            foot[fid] = o
    pj = os.path.join(W, f'params_{n:02d}.json'); json.dump(dict(texts=texts, accent='#E10600', bands=[[45, 320]], ease=EASE, footage=foot), open(pj, 'w'))
    out = os.path.join(W, f'proj_{n:02d}.json')
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    pd = json.load(open(out)); fit_holders(pd, n, texts); flow_rows(pd, n, texts)
    for (nn, cn, li), dx in NUDGE.items():
        if nn == n: _addx(_tr(next(l for c in pd['comps'] if c['name'] == cn for l in c['layers'] if l['i'] == li), 'ADBE Position'), dx)
    for (nn, cn, li), dy in YOFF.items():
        if nn == n:
            for q in (lambda p: p['k'] if p.get('k') else [p])(_tr(next(l for c in pd['comps'] if c['name'] == cn for l in c['layers'] if l['i'] == li), 'ADBE Position')): q['v'] = [q['v'][0], q['v'][1] + dy] + list(q['v'][2:])
    for cn, li, f in ZOOM.get(n, []):
        L = next(l for c in pd['comps'] if c['name'] == cn for l in c['layers'] if l['i'] == li); sc = _tr(L, 'ADBE Scale')
        if 'v' not in sc: print(f'  s{n:02d} zoom skipped: layer {li} scale is keyframed'); continue
        (a, b), v0 = t['window'], sc.pop('v'); v1 = [v0[0] * f, v0[1] * f] + list(v0[2:])
        e = [[(y - x) / (b - a), 33.333] for x, y in zip(v0, v1)]   # linear: constant speed, AE-style ease handles
        sc['k'] = [dict(t=a, v=v0, ie=e, oe=e, **{'in': 6612, 'out': 6612}), dict(t=b, v=v1, ie=e, oe=e, **{'in': 6612, 'out': 6612})]
    for cn, li in OFF.get(n, []):   # layers that only made sense with the original words (user pins)
        for c in pd['comps']:
            for l in c['layers']:
                if c['name'] == cn and l['i'] == li: l['enabled'] = False
    for (nn, cn), lvl in DOF.items():
        if nn == n:
            for c in pd['comps']:
                for l in c['layers']:
                    if c['name'] == cn and l.get('type') == 'CameraLayer':
                        def _dof(ps):
                            for p in ps:
                                if 'c' in p: _dof(p['c'])
                                elif p.get('m') == 'ADBE Camera Blur Level': p['v'] = lvl
                        _dof(l['props'])
    for (nn, cn, li), bm in BLEND.items():
        if nn == n:
            for c in pd['comps']:
                for l in c['layers']:
                    if c['name'] == cn and l['i'] == li: l['blending_mode'] = bm
    greens_to_red(pd['comps']); greens_to_red([f.get('color') for f in pd['footage'] if f.get('color')])
    open(out, 'w').write(json.dumps(pd).replace('KODAK PORTRA 400', 'LAUNCH.BACK 400'))
    a, b = t['window']; entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['stop', 'red'],
                                            extra=EXTRA + (' --luts footage/red/luts_red.json' if LUTS else '') + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
json.dump(dict(footage={'stop': f'{TPL}/assets', 'red': RED}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 1), 's; blanked (unlisted):', {k: sorted(v) for k, v in unmapped.items()})
