"""trend_vs_demand (I-069) on the JOKER group: scenes s01-s07, original order, s08 (their end card) cut. Per scene: extract.aep_template apply
(texts from slots.json, accent red, ease from config, third-party imagery swapped for public-domain circus art from make_assets.py), then
scene patches and a manifest for kgl.render_multi / the local engine. Pattern: runs/barber_chair/build.py. No hue bands: the palette is the look.
usage (from workflows/video): python3 gen/runs/trend_vs_demand/build.py [preview|proxy|final] -> work/manifest.json"""
import copy, json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, VID)
from gen import textfit
W = os.path.join(HERE, 'work'); ART = os.path.join(W, 'art'); TPL = '/home/user/tpl/lib/joker'
EASE = json.load(open(os.path.join(VID, 'gen', 'config.json'))).get('ease', 'quad_out')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = {'preview': '--samples 1 --preview 540', 'proxy': '--samples 1 --preview 270', 'final': '--samples 4'}[OUT]
LAST = 7
SWAP = {'171': 'card_crowd', '15': 'card_viral', '256': 'card_views', '323': 'card_likes_key', '270': 'card_likes_base', '258': 'card_shares', '209': 'booth_man', '325': 'canvas_vangogh',
        **{str(i): f'poster_{i}' for i in (591, 586, 581, 576, 564, 554, 549)}, '559': 'poster_559', '546': 'poster_559', '935': 'mask_noh', '942': 'card_again', '1087': 'news_1087', '960': 'news_960',
        '1233': 'person_1233', '1241': 'person_1241', '1249': 'giant_kellar', '1579': 'clown', '1929': 'bookmark'}
slots = json.load(open(os.path.join(HERE, 'slots.json')))
SIZE = {'Main/57': 104, 'Main/39': 92, 'Main/116': 154}   # NO RULE -> SAME / QUESTION: QUESTION at 104 is as wide as the bar allows; THAT'S DEMAND inside the safe margins at the end of the push; FOR ONE POST inside the red circle
def comp(pd, name): return next(c for c in pd['comps'] if c['name'] == name)
def layer(pd, name, i): return next(l for l in comp(pd, name)['layers'] if l['i'] == i)
def group(l, m): return next(p for p in l['props'] if p.get('m') == m)
def setp(l, m, v):
    q = next(q for q in group(l, 'ADBE Transform Group')['c'] if q['m'] == m); q.pop('k', None); q.pop('x', None); q['v'] = v
def walk(o, f):
    if isinstance(o, dict): f(o); [walk(v, f) for v in o.values()]
    elif isinstance(o, list): [walk(v, f) for v in o]
def hook(pd, src):   # s01 has no text layer: the hook, in the group's own word style (s03's Newscrash, black ink with a cream edge: the ground is pale), there from frame 0, clear of the card.
    for j, (t, y, sz) in enumerate([("YOUR VIRAL POST", 1420, 104), ("ISN'T REAL DEMAND", 1530, 93)]):   # sizes: both lines ~940 px wide (70 px margins)
        l = copy.deepcopy(src); l.update(i=151.3 + j * .3, name=f'hook {j}', in_point=0.0, out_point=2.3, start_time=0.0, three_d_layer=False); l.pop('parent', None)   # the engine stacks by i: just under 151, the curtain card that covers it at the hand-off
        l['text'].update(text=t, font_size=sz, leading=sz, fill_color=[.07, .07, .07], stroke_color=[.97, .95, .9], stroke_width=9.0); l['text'].pop('lines', None); tp = group(l, 'ADBE Text Properties')
        next(q for q in tp['c'] if q['m'] == 'ADBE Text Document')['v'].update(text=t, size=sz, fill=[.07, .07, .07]); next(q for q in tp['c'] if q['m'] == 'ADBE Text Animators')['c'] = []
        setp(l, 'ADBE Position', [540, y, 0]); setp(l, 'ADBE Scale', [100, 100, 100]); comp(pd, 'Main')['layers'].append(l)
def shift(l, dt, frm=-9, end=None):   # move the template's own keys in time (s), those at or after frm; end = no key past this moment
    def f(o):
        k = o.get('k')
        if isinstance(k, list) and k and isinstance(k[0], dict) and 't' in k[0] and o.get('n') != 'Time Remap' and k[0]['t'] >= frm - .01:
            for q in k: q['t'] = min(q['t'] + dt, end) if end else q['t'] + dt
    walk(l['props'], f)
def to_words(n, pd):   # motion_plan.md: no word lands before it is said
    if n == 1:
        for i in (7, 11, 17): shift(layer(pd, 'Back of the card', i), .3)
    if n in (2, 3):   # same end frame as the template, so s03's opening picture still matches
        S2 = {l['i']: l for l in comp(pd, 'Scene 2')['layers']}
        for i in (4, 6): shift(S2[i], .4); S2[i]['in_point'] += .4
        for i in (9, 10): shift(S2[i], .4, end=3.33)
        nk = next(q for q in group(S2[11], 'ADBE Transform Group')['c'] if q['m'] == 'ADBE Position')['k']; nk[2]['t'] += .35
    if n == 4:
        shift(layer(pd, 'Main', 97), 1.5)
        for i in (91, 92): l = layer(pd, 'Main', i); shift(l, -.63); l['in_point'] -= .63
    if n == 5:
        shift(layer(pd, 'Main', 58), .6)
        for i in (46, 51, 52, 53, 56):
            l = layer(pd, 'Main', i); l['in_point'] += .3
            if i != 56: shift(l, .3); l['out_point'] = min(l['out_point'] + .3, 19.27)
def patch(n, pd):
    to_words(n, pd)
    if n == 3:   # the eye holes move onto Van Gogh's eyes (make_assets.vangogh); same shapes, larger to fit the larger eyes
        for i in (0, 1):
            for atom, (cx, cy), (tx, ty), k in zip(group(layer(pd, 'Canvas', i), 'ADBE Mask Parade')['c'], ((875, 1115), (647, 1112)), ((877, 1113), (590, 1101)), (1.35, 1.15)):
                s = next(q for q in atom['c'] if q['m'] == 'ADBE Mask Shape')['v']
                s['vtx'] = [[tx + (x - cx) * k, ty + (y - cy) * k] for x, y in s['vtx']]; s['in'] = [[a * k, b * k] for a, b in s['in']]; s['out'] = [[a * k, b * k] for a, b in s['out']]
    if n == 4:   # THE WAVE PASSES sits between Instagram's top bar and the globe; the engine stacks by i, so cloud 3 goes just under the words or it hides the last letter
        setp(layer(pd, 'Main', 97), 'ADBE Position', [540, 545, -40]); setp(layer(pd, 'Main', 97), 'ADBE Scale', [76, 76, 76]); layer(pd, 'Main', 77)['i'] = 97.5
    if n in (5, 6):   # the card's red label holds two lines: taller bar, both lines centred in it
        for l in comp(pd, 'Main')['layers']:
            if l['i'] == 58: walk(l['props'], lambda o: o.get('m') == 'ADBE Vector Stroke Width' and o.update(v=215.0))
            if l['i'] == 57:
                l['text'].update(tracking=-110, leading=88.0); walk(l['props'], lambda o: o.get('m') == 'ADBE Text Document' and o['v'].update(tracking=-110)); setp(l, 'ADBE Position', [-49.8, -588, 0])
    if n == 6:   # the giant is one figure: the two puppet arms go, the body keeps no arm masks
        for i in (0, 1): layer(pd, 'Batman', i)['enabled'] = False
        group(layer(pd, 'Batman', 2), 'ADBE Mask Parade')['c'] = []
entries = []
for n in range(1, LAST + 1):
    f = f'{TPL}/templates/shot_{n:02d}.json'; full = json.load(open(f)); t = full['template']; texts = {}; blank = set()
    for x in t['params']['texts']:
        k = x['text'].strip(); new = x['text'].replace(k, slots[k]) if k in slots else ' '
        if k not in slots: blank.add(k[:30])
        sz = SIZE.get(x['id']) or textfit.fit(x['font'], x['size'], x['text'], new); texts[x['id']] = {'text': new, 'size': sz}
    foot = {str(x['id']): os.path.join(ART, SWAP[str(x['id'])] + '.png') for x in t['params']['footage'] if str(x['id']) in SWAP}
    pj = os.path.join(W, f'params_{n:02d}.json'); out = os.path.join(W, f'proj_{n:02d}.json')
    json.dump(dict(texts=texts, accent='#E10600', bands=[], ease=EASE, footage=foot), open(pj, 'w'))
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr)
    pd = json.load(open(out)); patch(n, pd)
    if n == 1: hook(pd, layer(json.load(open(f'{TPL}/templates/shot_03.json')), 'Main', 116))
    json.dump(pd, open(out, 'w')); a, b = t['window']
    entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['joker', 'art'], extra=EXTRA + (f' --cache /tmp/engine-cache-{n:02d}' if OUT == 'final' else '')))
    print(n, 'swapped', sorted(foot), {k: v['text'] for k, v in texts.items() if v['text'].strip()}, {k: v['size'] for k, v in texts.items() if v['text'].strip()}, 'blanked', sorted(blank))
json.dump(dict(footage={'joker': f'{TPL}/assets', 'art': ART}, entries=entries, fps=30), open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
