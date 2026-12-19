"""one_comment (I-088) on the BIZ group: scenes s01-s11, exact windows, original order (cut from the end, ~27.2 s). Per scene:
extract.aep_template apply (texts by layer id from TXT, accent red, greens/blues -> red, ease from config, third-party imagery swapped for
work/red stand-ins made by assets.py), then a Kaggle manifest. Modelled on gen/runs/free_value/build.py.
usage (from workflows/video): python3 gen/runs/one_comment/assets.py && python3 gen/runs/one_comment/build.py [preview|final]"""
import json, os, re, subprocess, sys, glob
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')))
from gen import textfit
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
W = os.path.join(HERE, 'work'); RED = os.path.join(W, 'red'); os.makedirs(RED, exist_ok=True)
TPL = '/home/user/tpl/lib/biz'; SCENES = range(1, 12)
EASE = json.load(open(os.path.join(VID, 'gen', 'config.json'))).get('ease', 'quad_out')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = '--samples 1 --preview 540' if OUT == 'preview' else '--samples 4'
# On-screen words, by template layer id ('comp/i'). The comment is an invented EXAMPLE and is labelled so wherever it shows (brief rule).
TXT = {
    # s01 hook (VO: One comment. Three readings. Only one counts.)
    'scene 1/26': 'ONE', 'scene 1/27': 'COMMENT.', 'scene 1/30': 'THREE', 'scene 1/3': 'READINGS.', 'scene 1/28': 'ONLY',
    'scene 1/5': 'ONE', 'scene 1/29': 'COUNTS. ',
    # s02 (Take this example.) poster = EXAMPLE, the card carries an EXAMPLE tag
    'scene 2/30': 'TAKE', 'scene 2/32': 'THIS', 'scene 2/34': 'EXAMPLE', 'scene 2/28': 'NOT A REAL', 'scene 2/26': 'COMMENT',
    'scene 2/2': '“Can you do a full breakdown of this?”',   # poster + card already say EXAMPLE; the longer line ran off the right edge
    # s03 (Two of these readings waste your time.) bubbles are fixed outlines: words kept near the template's lengths
    'scene 3/25': 'launch.back', 'scene 3/4': 'Read 12:30PM', 'scene 3/10': 'Today 12:29PM', 'scene 3/11': 'iMessage',
    'scene 3/12': 'Just praise?', 'scene 3/13': 'A question?', 'scene 3/15': 'A buying signal?', 'scene 3/14': '2 OF 3', 'scene 3/5': 'WASTE',
    # s04 (One: praise. Nice, nothing to act on.)
    'scene 4/16': 'Reading one: praise.', 'scene 4/12': 'Reading one: praise.',
    'scene 4/9': 'Nice. Nothing to act on.', 'scene 4/11': 'Nice. Nothing to act on.',
    # s05-s07 desktop (Two: a question. One reply. / Three: a buying signal.)
    'scene 5/11': 'Two:', 'scene 5/18': 'a question.', 'scene 5/27': 'One reply.', 'scene 5/7': 'comments', 'scene 5/6': 'replies',
    'frame/0': 'praise.jpg', 'frame 2/0': 'question.jpg', 'frame 3/0': 'signal.jpg',
    'browser/1': {'text': 'Three: a\nbuying signal.', 'size': 145}, 'browser/2': 'launch.back',   # browser/1: widest line = template's 'themselves,' width
    # s07-s08 notes (They want the whole path.)
    'scene 6/17': 'One comment, three readings.', 'scene 6/19': '1. Praise: nothing to do.', 'scene 6/20': '2. Question: one reply.',
    'scene 6/21': '3. Buying signal: they', 'scene 6/22': 'want the whole path,', 'scene 6/24': 'step by step, from the start to the end.',
    'scene 6/26': 'not one more tip, and not just one reply.', 'scene 6/27': 'not one more tip, and not just one reply.',
    'scene 6/29': 'Example comment:', 'scene 6/30': '“Can you do a full breakdown of this?”', 'scene 6/31': '(EXAMPLE, not a real comment)',
    'scene 6/32': 'December 24, 2026 at 12:30',
    'scene 7/3': 'launch.back', 'scene 7/14': 'They want the', 'scene 7/15': 'They want the', 'scene 7/10': 'whole', 'scene 7/11': 'path',   # r1 qc: 'the whole' pushed 'path' out of the safe zone
    # s09 (But one comment proves nothing.)
    'scene 8/12': 'Does one comment prove it?', 'scene 8/9': 'one proves', 'scene 8/7': 'nothing', 'scene 8/0': '!',
    'designer/2': 'Viewer 1', 'editor 2/2': 'Viewer 2', 'manager/2': 'Viewer 3',
    **{f'{c}/1': 'One example comment.\nSeen once, not again.' for c in ('designer', 'editor 2', 'manager')},
    **{f'{c}/6': 'Act' for c in ('designer', 'editor 2', 'manager')}, **{f'{c}/8': 'Wait' for c in ('designer', 'editor 2', 'manager')},
    # s10 (It counts only when it repeats.)
    '12 th reel/50': 'It counts ', '12 th reel/52': 'only', '12 th reel/51': 'when it', '12 th reel/54': ' ', '12 th reel/55': ' ', '12 th reel/56': 'repeats.',
    # s11 CTA (Follow. We read comments like this every week.) MOFU rule: save + follow on screen
    # r2 (user pin note 'Add a CTA'): the ask was faint (overlay blend) -> normal blend (CTA_NORMAL).
    # final (user 19 Dec: 'Cta is kinda shit research on that'): one specific ask with a use (MOFU = save; research in log.md):
    # 'Save this.' with the VO, end card 'Save this for / your next / COMMENT' (ends on the hook's word, loop)
    '12 th reel/39': 'Save this.', '12 th reel/40': 'Save this.',
    '12 th reel/43': 'Save this for', '12 th reel/42': 'your next', '12 th reel/41': {'text': 'COMMENT', 'size': 64},
}
CTA_NORMAL = {39, 40, 41, 42, 43}   # s11 text layers: overlay (5226) -> normal (5212) so white reads on the dark desk footage
# third-party people, film art, brand logos, OS wallpaper, app icons, a real person's chat avatar -> assets.py stand-ins (never blank)
SWAP = {fid: os.path.join(RED, f'sw_{fid}.png') for fid in ('403', '202', '331', '333', '204', '64', '739', '758', '777', '452', '1397', '913', '978', '1472', '446')}
SWAP['418'] = os.path.join(RED, 'kb_418.mp4')   # keyboard clip: typed words + suggestions painted out
KEYED = {'822', '1440'}   # green-screen cursors (Keylight): keep their green
OFF_SRC = {'253', '327'}   # 253 sunglasses glb (no face here); 327 transform.gif = pixel film character on the poster top -> off
def fitted(fid, src, w, h):   # stand-in -> original footage size (cover), so the slot's scale doesn't stretch or oversize it
    if src.endswith('.mp4'): return src
    o = os.path.join(RED, f'fit_{fid}.png')
    if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(src): return o
    im = Image.open(src).convert('RGBA'); iw, ih = im.size
    if (iw, ih) != (w, h):
        sc = max(w / iw, h / ih); im = im.resize((round(iw * sc), round(ih * sc)), Image.LANCZOS)
        x0, y0 = (im.size[0] - w) // 2, (im.size[1] - h) // 2; im = im.crop((x0, y0, x0 + w, y0 + h))
    im.save(o); return o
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
def greens_to_red(node):
    if isinstance(node, list):
        if len(node) in (3, 4) and all(isinstance(v, (int, float)) for v in node) and all(0 <= v <= 1 for v in node[:3]) and node[1] > node[0] + 0.04 and node[1] >= node[2]:
            node[0], node[1] = node[1], node[0]; return 1
        return sum(greens_to_red(v) for v in node)
    if isinstance(node, dict):
        if str(node.get('m', '')).startswith('Keylight'): return 0   # keep the key's screen colour green, or the green screen shows
        if node.get('_gradient'):
            n = 0
            for st in node.get('colors', []):
                if len(st) == 5 and st[3] > st[2] + 0.04 and st[3] >= st[4]: st[2], st[3] = st[3], st[2]; n += 1
            return n
        return sum(greens_to_red(v) for v in node.values())
    return 0
def _tr(l, m):
    g = next(x for x in l['props'] if x.get('m') == 'ADBE Transform Group'); return next(x for x in g['c'] if x['m'] == m)
def _vals(p): return [k['v'] for k in p['k']] if p.get('k') else [p['v']]
def _addx(p, dx):
    for q in (p['k'] if p.get('k') else [p]): q['v'] = [q['v'][0] + dx] + list(q['v'][1:])
# word-per-layer rows: re-placed one after the other with the template's gap, row kept centred; blanks drop out (as free_value)
ROWS = {8: [('scene 7', [10, 11])], 10: [('12 th reel', [54, 55, 56])]}
def flow_rows(pd, n, texts):
    for cn, ids in ROWS.get(n, []):
        c = next(c for c in pd['comps'] if c['name'] == cn); L = {l['i']: l for l in c['layers']}
        def span(i, txt, size):
            d = L[i]['text']; w = textfit.width(d['font'], size, txt) * _vals(_tr(L[i], 'ADBE Scale'))[-1][0] / 100
            j = d['justification']; return (-w if j == 7414 else -w / 2 if j == 7415 else 0), w
        orig = {i: next(x for x in TPLTEXT[n] if x['id'] == f'{cn}/{i}') for i in ids}
        new = {i: texts.get(f'{cn}/{i}') for i in ids}; new = {i: v if isinstance(v, dict) else {'text': v} for i, v in new.items()}
        kids = {i for i in ids[1:] if L[i].get('parent') == ids[0]}; xs = {i: _vals(_tr(L[i], 'ADBE Position'))[-1][0] for i in ids}
        ab = {i: xs[i] + (xs[ids[0]] if i in kids else 0) for i in ids}
        ol = {i: ab[i] + span(i, orig[i]['text'], orig[i]['size'])[0] for i in ids}; ow = {i: span(i, orig[i]['text'], orig[i]['size'])[1] for i in ids}
        keep = [i for i in ids if new[i]['text'].strip()]; gaps = {}; prev = None
        for i in ids:
            if prev is not None: g = ol[i] - (ol[prev] + ow[prev])
            if i in keep and prev is not None: gaps[i] = g
            prev = i
        nl = {}; x = 0
        for k, i in enumerate(keep):
            sz = new[i].get('size', orig[i]['size']); off, w = span(i, new[i]['text'].rstrip(), sz)
            x += max(gaps.get(i, 0), 0.25 * sz * _vals(_tr(L[i], 'ADBE Scale'))[-1][0] / 100) if k else 0; nl[i] = x; x += w
        oc = (ol[ids[0]] + ol[ids[-1]] + ow[ids[-1]]) / 2; sh = oc - x / 2
        nab = {i: nl[i] + sh - span(i, new[i]['text'].rstrip(), new[i].get('size', orig[i]['size']))[0] for i in keep}
        if ids[0] in keep: _addx(_tr(L[ids[0]], 'ADBE Position'), nab[ids[0]] - ab[ids[0]])
        p0 = nab.get(ids[0], ab[ids[0]])
        for i in keep:
            if i == ids[0]: continue
            _addx(_tr(L[i], 'ADBE Position'), (nab[i] - p0) - xs[i] if i in kids else nab[i] - ab[i])
        print(f'  s{n:02d} row {cn} {ids}: ' + ' '.join(f'{new[i]["text"].strip()}@{nab[i]:.0f}' for i in keep))
def _setx(p, f):
    for q in (p['k'] if p.get('k') else [p]): q['v'] = [f(q['v'][0])] + list(q['v'][1:])
def fit_marks(pd, n, texts):
    """r2 pins (user, Edit Lab 19 Dec): highlight marks were sized/placed for the template's words, not ours.
    s07: selection bar + its two handles -> 'just one reply.' (comp x = text x + 91.13, calibrated on the template's 'that work without them.').
    s08: box behind the word -> the moved, narrower 'path' (same pads as the template box around 'system')."""
    if n == 7:
        c = next(c for c in pd['comps'] if c['name'] == 'scene 6'); L = {l['i']: l for l in c['layers']}
        t = texts['scene 6/26']; t = t['text'] if isinstance(t, dict) else t; f = 'SFProDisplay-Regular'
        a = textfit.width(f, 30, t[:t.index('just')]) + 91.13; b = textfit.width(f, 30, t) + 91.13   # template: 438.14 / 737.14
        for i in (12, 13): _setx(_tr(L[i], 'ADBE Position'), lambda x: a)
        for i in (10, 11): _setx(_tr(L[i], 'ADBE Position'), lambda x: a if x < 588 else b)
        def path(p):
            if isinstance(p, dict):
                if p.get('m') == 'ADBE Vector Shape' and isinstance(p.get('v'), dict): v = p['v']['vtx']; v[0][0] += (a - 438.14) / 0.42; v[1][0] += (b - 737.14) / 0.42
                for q in p.get('c', []) or []: path(q)
        for p in L[25]['props']: path(p)
        print(f'  s07 selection -> x {a:.0f}..{b:.0f}')
    if n == 8:
        c = next(c for c in pd['comps'] if c['name'] == 'scene 7'); L = {l['i']: l for l in c['layers']}
        o = next(x for x in TPLTEXT[8] if x['id'] == 'scene 7/11'); t = texts['scene 7/11']; t = t['text'] if isinstance(t, dict) else t
        dx = _vals(_tr(L[11], 'ADBE Position'))[-1][0] - 288.72001   # template x of 'system'
        dw = (textfit.width(o['font'], o['size'], t) - textfit.width(o['font'], o['size'], o['text'])) * 0.8
        _addx(_tr(L[12], 'ADBE Position'), dx + dw / 2)
        def rect(p):
            if isinstance(p, dict):
                if p.get('m') == 'ADBE Vector Rect Size' and p.get('k'): p['k'][-1]['v'] = [p['k'][-1]['v'][0] + dw] + list(p['k'][-1]['v'][1:])
                for q in p.get('c', []) or []: rect(q)
        for p in L[12]['props']: rect(p)
        print(f'  s08 box -> dx {dx + dw / 2:.0f}, width {dw:+.0f}')
entries = []; unmapped = {}; TPLTEXT = {}
for n in SCENES:
    f = f'{TPL}/templates/shot_{n:02d}.json'; full = json.load(open(f)); t = full['template']; texts = {}; TPLTEXT[n] = t['params']['texts']
    dims = {str(q['id']): (q.get('width'), q.get('height')) for q in full['footage']}
    box = {f"{c['name']}/{l['i']}" for c in full['comps'] for l in c['layers'] if (l.get('text') or {}).get('box_text')}
    rowids = {f'{cn}/{i}' for cn, ids in ROWS.get(n, []) for i in ids}
    for x in t['params']['texts']:
        if x['id'] in TXT: texts[x['id']] = TXT[x['id']]
        else: texts[x['id']] = ' '; unmapped.setdefault(n, set()).add(f"{x['id']}={x['text'].strip()[:30]}")
        if isinstance(texts[x['id']], dict): continue   # size set by hand
        if x['id'] in rowids: texts[x['id']] = {'text': texts[x['id']], 'size': x['size']}; continue
        sz = x['size'] if x['id'] in box else textfit.fit(x['font'], x['size'], x['text'], texts[x['id']])
        if sz != x['size']: texts[x['id']] = {'text': texts[x['id']], 'size': sz}
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP: foot[fid] = fitted(fid, SWAP[fid], *dims[fid])
        elif fid in KEYED: continue
        elif x['name'].lower().endswith('.gif'): foot[fid] = red_gif(fid, pth)
        elif re.search(r'earnera|earnedits', x['name'], re.I): foot[fid] = fitted(fid, SWAP['452'], *dims[fid])
        elif os.path.exists(pth) and x['name'].lower().rsplit('.', 1)[-1] in ('jpg', 'jpeg', 'png') and inband(pth) > 0.05:
            o = os.path.join(RED, f'red_{fid}.png')
            if not os.path.exists(o): to_red(Image.open(pth)).save(o)
            foot[fid] = o
    pj = os.path.join(W, f'params_{n:02d}.json'); json.dump(dict(texts=texts, accent='#E10600', bands=[[45, 320]], ease=EASE, footage=foot), open(pj, 'w'))
    out = os.path.join(W, f'proj_{n:02d}.json')
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    pd = json.load(open(out)); flow_rows(pd, n, texts); fit_marks(pd, n, texts)
    for c in pd['comps']:
        for l in c['layers']:
            if str(l.get('src_id')) in OFF_SRC: l['enabled'] = False
            if n == 11 and c['name'] == '12 th reel' and l['i'] in CTA_NORMAL: l['blending_mode'] = 5212
            if n == 11 and c['name'] == '12 th reel' and l['i'] == 41: _addx(_tr(l, 'ADBE Position'), 100)   # last word starts at x ~434, clear of the vertical word
    greens_to_red(pd['comps']); greens_to_red([f.get('color') for f in pd['footage'] if f.get('color')])
    open(out, 'w').write(json.dumps(pd))
    a, b = t['window']; entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['biz', 'red'],
                                            extra=EXTRA + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
json.dump(dict(footage={'biz': f'{TPL}/assets', 'red': RED}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 1), 's; blanked (no TXT):', {k: sorted(v) for k, v in unmapped.items()})
