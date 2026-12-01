"""Content-fit graph for templates: which box holds which words, and how the layout reflows when the words change.
(user, 2026-11-30: "every asset like text boxes ... matched to the things filling it ... animations saved so the replaced assets get the
same ... perfect first time".) The method is the one proven layout systems share:
  * hug + padding (AE sourceRectAtTime boxes, Figma auto-layout 'Hug contents', Rive Layouts 'Hug'): a holder = its content + fixed padding;
  * copy-fit (Creatomate auto-fit, textFit, Adobe copy-fitting): binary search the font size, never above the design size, with a floor;
  * n-slice (Rive): only the box's size changes, never its scale, so corner radius, stroke width and tails keep their look;
  * animation kept, not replaced: a holder's own size keys are multiplied by one factor (its grow/bounce stays), followers get the same offset
    on every key (their motion path stays), text animators are untouched (AE range selectors are percent-based, so they retarget by design);
  * flow + followers: words that sit in a row keep the template's gap; things beside a holder (a logo, a Follow pill) move with its edge.
usage: python3 -m extract.fit_graph detect <template.json> [out.json]     -> holders, flows, followers, 3D comps (also stored by aep_template make)
API:   detect(project) -> graph;  reflow(project, graph, old_texts, new_texts) -> log   (aep_template apply calls it)."""
import sys, os, json, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gen import textfit

TEXT_ASC, TEXT_DESC, LEAD = 0.74, 0.24, 1.2   # glyph box per line, in font sizes (cap+ascender / descender), multi-line leading


# ---------------------------------------------------------------- property access (settled = last key value: where the layout rests)
def tr(l, m):
    g = next((x for x in l.get('props', []) if x.get('m') == 'ADBE Transform Group'), None)
    return next((x for x in (g or {}).get('c', []) if x.get('m') == m), None)
_T = None   # time (comp seconds) the layout is read at; None = the last key (where it settles)
def val(p, default=None):
    if p is None: return default
    ks = p.get('k')
    if not ks: return p.get('v', default)
    if _T is None or _T >= ks[-1]['t']: return ks[-1]['v']
    if _T <= ks[0]['t']: return ks[0]['v']
    for a, b in zip(ks, ks[1:]):
        if a['t'] <= _T <= b['t']:
            if not (isinstance(a['v'], (list, int, float)) and isinstance(b['v'], type(a['v']))) or a.get('out') == 6614: return a['v']
            u = (_T - a['t']) / max(1e-9, b['t'] - a['t'])
            return [x + (y - x) * u for x, y in zip(a['v'], b['v'])] if isinstance(a['v'], list) else a['v'] + (b['v'] - a['v']) * u
    return ks[-1]['v']
def keys(p): return (p['k'] if p.get('k') else [p]) if p else []
def addx(p, dx):
    for q in keys(p):
        if isinstance(q.get('v'), list): q['v'] = [q['v'][0] + dx] + list(q['v'][1:])
def find(node, m, out=None):
    out = [] if out is None else out
    if isinstance(node, dict):
        if node.get('m') == m: out.append(node)
        for v in node.get('c') or []: find(v, m, out)
    elif isinstance(node, list):
        for v in node: find(v, m, out)
    return out


# ---------------------------------------------------------------- 2D transforms (layer local -> comp)
def xf(l):
    a = val(tr(l, 'ADBE Anchor Point'), [0, 0, 0]); p = val(tr(l, 'ADBE Position'), None); s = val(tr(l, 'ADBE Scale'), [100, 100, 100])
    if p is None: p = [val(tr(l, 'ADBE Position_0'), 0), val(tr(l, 'ADBE Position_1'), 0)]
    rot = val(tr(l, 'ADBE Rotate Z'), 0) or 0
    return a, p, s, rot
def to_parent(l, pt):
    a, p, s, rot = xf(l)
    x, y = (pt[0] - a[0]) * s[0] / 100, (pt[1] - a[1]) * s[1] / 100
    if rot:
        r = math.radians(rot); x, y = x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r)
    return [x + p[0], y + p[1]]
def to_comp(L, l, pt):
    seen = set()
    while l is not None and l['i'] not in seen:
        seen.add(l['i']); pt = to_parent(l, pt); l = L.get(l.get('parent'))
    return pt
def comp_scale(L, l):   # cumulative x scale of a layer (to turn comp px into its local units)
    k, seen = 1.0, set()
    while l is not None and l['i'] not in seen:
        seen.add(l['i']); k *= val(tr(l, 'ADBE Scale'), [100])[0] / 100; l = L.get(l.get('parent'))
    return k or 1.0
def parent_scale(L, l): return comp_scale(L, L.get(l.get('parent'))) if l.get('parent') in L else 1.0
def box(pts): xs, ys = [p[0] for p in pts], [p[1] for p in pts]; return [min(xs), min(ys), max(xs), max(ys)]


# ---------------------------------------------------------------- what each layer covers, in comp px
def wrap(font, size, txt, width):
    """greedy word wrap, as AE paragraph text does -> lines"""
    out = []
    for para in txt.replace('\r', '\n').split('\n'):
        cur = ''
        for w in para.split(' '):
            t = (cur + ' ' + w) if cur else w
            if cur and textfit.width(font, size, t) > width: out.append(cur); cur = w
            else: cur = t
        out.append(cur)
    return out
def text_box(L, l, txt=None, size=None):
    d = l['text']; txt = d['text'] if txt is None else txt; size = size or d['font_size']; k = size / d['font_size']
    j = d.get('justification'); lead = (d.get('leading') or LEAD * d['font_size']) * k
    if d.get('box_text') and d.get('box_text_size'):   # paragraph text, laid out exactly as engine/text.js draws it
        bw = d['box_text_size'][0]; bx, by = d.get('box_text_pos', [0, 0])
        if txt == d['text'] and d.get('lines'):   # the template's own words: AE's stored line breaks (what the engine draws)
            ln = d['lines']; xs = [(x['x'], x['x'] + (x['adv'][-1] if x.get('adv') else 0) * k) for x in ln]
            x0, w = min(a for a, _ in xs), max(b for _, b in xs) - min(a for a, _ in xs)
            y0 = ln[0]['y'] * k - TEXT_ASC * size; y1 = ln[-1]['y'] * k + TEXT_DESC * size
        else:   # replaced words: the engine wraps at the box width, first baseline 0.72 em below the box top
            lines = wrap(d['font'], size, txt, bw); w = max(textfit.width(d['font'], size, x) for x in lines)
            x0 = bx if j in (7413, None) else bx + (bw - w) / 2 if j == 7415 else bx + bw - w
            base = by + 0.72 * size; y0 = base - TEXT_ASC * size; y1 = base + (len(lines) - 1) * lead + TEXT_DESC * size
    else:
        lines = txt.replace('\r', '\n').split('\n'); w = textfit.width(d['font'], size, txt)
        x0 = 0 if j in (7413, None) else -w / 2 if j == 7415 else -w
        y0 = -TEXT_ASC * size; y1 = TEXT_DESC * size + (len(lines) - 1) * lead
    return box([to_comp(L, l, p) for p in ([x0, y0], [x0 + w, y0], [x0, y1], [x0 + w, y1])])
def group_chain(root, target):   # shape-group transforms from the layer down to `target` (outermost first)
    def walk(node, chain):
        if node is target: return chain
        if isinstance(node, dict):
            t = next((x for x in node.get('c') or [] if x.get('m') == 'ADBE Vector Transform Group'), None)
            ch = chain + [t] if t is not None else chain
            for v in node.get('c') or []:
                r = walk(v, ch)
                if r is not None: return r
        elif isinstance(node, list):
            for v in node:
                r = walk(v, chain)
                if r is not None: return r
        return None
    return walk(root, []) or []
def rect_box(L, l, r):
    sz = val(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size')); ps = val(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Position'), [0, 0])
    pts = [[ps[0] + sx * sz[0] / 2, ps[1] + sy * sz[1] / 2] for sx in (-1, 1) for sy in (-1, 1)]
    for g in reversed(group_chain(l['props'], r)):   # innermost group first
        ga = val(next((x for x in g['c'] if x['m'] == 'ADBE Vector Anchor'), None), [0, 0]); gp = val(next((x for x in g['c'] if x['m'] == 'ADBE Vector Position'), None), [0, 0])
        gs = val(next((x for x in g['c'] if x['m'] == 'ADBE Vector Scale'), None), [100, 100])
        pts = [[(p[0] - ga[0]) * gs[0] / 100 + gp[0], (p[1] - ga[1]) * gs[1] / 100 + gp[1]] for p in pts]
    return box([to_comp(L, l, p) for p in pts])
def layer_box(L, l, foot):
    if l.get('text'): return text_box(L, l)
    rs = find(l.get('props', []), 'ADBE Vector Shape - Rect')
    if rs: return box([p for r in rs for b in [rect_box(L, l, r)] for p in ([b[0], b[1]], [b[2], b[3]])])
    f = foot.get(l.get('src_id'))
    fw, fh = (f or {}).get('width') or (f or {}).get('w'), (f or {}).get('height') or (f or {}).get('h')
    if fw: return box([to_comp(L, l, p) for p in ([0, 0], [fw, fh])])
    return None
def area(b): return max(0, b[2] - b[0]) * max(0, b[3] - b[1])
def inter(a, b): return area([max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])])
def row_overlap(a, b): return max(0, min(a[3], b[3]) - max(a[1], b[1])) / max(1e-6, min(a[3] - a[1], b[3] - b[1]))
def ancestors(L, l):
    out, seen = [], set()
    while l is not None and l.get('parent') in L and l['i'] not in seen: seen.add(l['i']); l = L[l['parent']]; out.append(l['i'])
    return out


# ---------------------------------------------------------------- detection
def detect(proj):
    """Per comp, per text slot, sampled while the words are fully in (45-90% of their time on screen, so entry/exit animations and
    holders that swap layers mid-scene are seen as they are): holder = the smallest rect active then that contains >=85% of the words,
    is <4x their height and is not a backdrop; rects with the same footprint (glow, backing, shadow) join it; texts sharing a holder are
    merged; those on screen together on one row form a flow (the template's gap between them is kept); layers on the holder's row that
    start within 2 holder-heights past its growing edge follow it. Comps with a camera are flagged '3d' (measure by render instead)."""
    global _T
    foot = {f['id']: f for f in proj.get('footage', [])}; G = {'holders': [], 'three_d': []}
    for c in proj['comps']:
        L = {l['i']: l for l in c['layers']}; W, H = c.get('w', 1080), c.get('h', 1920)
        if any(l.get('type') == 'CameraLayer' for l in c['layers']) and any(l.get('three_d_layer') and (l.get('text') or l.get('type') == 'ShapeLayer') for l in c['layers']):
            G['three_d'].append(c['name'])   # words/boxes in a camera's 3D space: screen size can't be computed here
        on = lambda l, t: l.get('enabled') is not False and l.get('in_point', 0) <= t < l.get('out_point', 1e9)
        texts = [l for l in c['layers'] if l.get('text') and l.get('enabled') is not False]
        shapes = [l for l in c['layers'] if l.get('type') == 'ShapeLayer' and l.get('enabled') is not False and find(l.get('props', []), 'ADBE Vector Shape - Rect')]
        hits = {}   # text i -> {rect i: (count, t, box)}
        for t in texts:
            t0, t1 = t.get('in_point', 0), t.get('out_point', 0)
            for f in (0.45, 0.6, 0.75, 0.9):
                _T = t0 + (t1 - t0) * f; tb = text_box(L, t); th = tb[3] - tb[1]; best = None
                for l in shapes:
                    if not on(l, _T): continue
                    for r in find(l['props'], 'ADBE Vector Shape - Rect'):
                        rb = rect_box(L, l, r)
                        cx, cy = (tb[0] + tb[2]) / 2, (tb[1] + tb[3]) / 2
                        if area(rb) > 0.25 * W * H or rb[3] - rb[1] > 4 * th + 40 or inter(tb, rb) < 0.7 * area(tb) or not (rb[0] < cx < rb[2] and rb[1] < cy < rb[3]): continue
                        if best is None or area(rb) < area(best[1]): best = (l['i'], rb)
                if best:
                    n, _, _ = hits.setdefault(t['i'], {}).get(best[0], (0, None, None)); hits[t['i']][best[0]] = (n + 1, _T, best[1])
        groups = []   # union texts that share a holder rect
        for ti, hs in hits.items():
            g = next((g for g in groups if g['rects'] & set(hs)), None)
            if g: g['texts'].add(ti); g['rects'] |= set(hs)
            else: groups.append({'texts': {ti}, 'rects': set(hs)})
        for g in groups:
            ti, (ri, (n, tt, hb)) = max(((ti, max(hits[ti].items(), key=lambda kv: kv[1][0])) for ti in g['texts']), key=lambda x: x[1][1][0])
            _T = tt; t = L[ti]; tb = text_box(L, t)
            twins = {l['i'] for l in shapes if on(l, _T) for r in find(l['props'], 'ADBE Vector Shape - Rect') for rb in [rect_box(L, l, r)]
                     if abs((rb[0] + rb[2]) / 2 - (hb[0] + hb[2]) / 2) < 20 and abs((rb[1] + rb[3]) / 2 - (hb[1] + hb[3]) / 2) < 20 and 0.7 < (rb[2] - rb[0]) / max(1, hb[2] - hb[0]) < 1.4}
            rects = [ri] + sorted((g['rects'] | twins) - {ri})
            live = sorted([L[i] for i in g['texts'] if on(L[i], _T)], key=lambda x: text_box(L, x)[0]); flow = []
            for x in live:
                if not flow or (row_overlap(text_box(L, x), text_box(L, flow[-1])) > 0.5 and x['text'].get('justification') in (7413, None)
                                and text_box(L, x)[0] >= text_box(L, flow[-1])[2] - 4): flow.append(x)   # side by side, not stacked copies
            j = t['text'].get('justification'); mode = 'center' if j == 7415 else 'right' if j == 7414 else 'left'
            cb = box([[min(text_box(L, x)[0] for x in live), 0], [max(text_box(L, x)[2] for x in live), 0]])
            th = max(text_box(L, x)[3] - text_box(L, x)[1] for x in live)
            if max(cb[0] - hb[0], hb[2] - cb[2]) > 2.5 * th + 40: continue   # a page/card with room to spare around ALL its words: not a hug box
            if mode == 'left' and abs((hb[0] + hb[2]) / 2 - (cb[0] + cb[2]) / 2) < 0.08 * (hb[2] - hb[0]) and (cb[0] - hb[0]) > 0.12 * (hb[2] - hb[0]): mode = 'center'
            moved = set(rects) | g['texts']; fol = []
            above = {a for i in moved for a in ancestors(L, L[i])}   # the holder's own parents (nulls, rigs) are never followers
            above |= {a for x in c['layers'] if x.get('type') == 'CameraLayer' for a in ancestors(L, x)}   # camera rigs: moving one moves the whole view   # [layer i, k]: it moves k * (the words' growth)
            wl, wr = cb[0], cb[2]
            for l in c['layers']:
                if l['i'] in moved or l['i'] in above or not on(l, _T) or l.get('type') == 'CameraLayer' or g['texts'] & set(ancestors(L, l)): continue   # children of the words ride with them
                lb = layer_box(L, l, foot)
                if not lb or area(lb) > 0.25 * W * H or row_overlap(lb, hb) < 0.5: continue
                inside = inter(lb, hb) >= 0.7 * area(lb)
                mid = (lb[0] + lb[2]) / 2; ov = inter(lb, hb) / max(1e-6, area(lb)) + (1 if l.get('parent') is not None and l.get('parent') == L[ri].get('parent') else 0)   # same rig as the holder: strongest tie
                if inside and mode == 'center': fol.append([l['i'], 0.5 if mid > (wl + wr) / 2 else -0.5, ov])   # centred button: each side moves half the growth
                elif inside and mid >= wr: fol.append([l['i'], 1 if mode == 'left' else 0, ov])                 # rides inside, past the words
                elif not inside and mode in ('left', 'center') and -4 <= lb[0] - hb[2] <= 2 * (hb[3] - hb[1]): fol.append([l['i'], 1 if mode == 'left' else 0.5, ov])   # beside, past the edge
            fol = [f for f in fol if not set(ancestors(L, L[f[0]])) & {g[0] for g in fol}]   # move the top-most only: children ride along
            is3d = any(L[i].get('three_d_layer') or any(L[a].get('three_d_layer') for a in ancestors(L, L[i])) for i in list(rects) + sorted(g['texts']))
            G['holders'].append({'comp': c['name'], 't': round(_T, 4), '3d': is3d, 'rects': rects, 'texts': sorted(g['texts']), 'flow': [x['i'] for x in flow] if len(flow) > 1 else [],
                                 'mode': mode, 'followers': fol, 'box': [round(v, 1) for v in hb],
                                 'pad': [round(cb[0] - hb[0], 1), round(tb[1] - hb[1], 1), round(hb[2] - cb[2], 1), round(hb[3] - tb[3], 1)]})   # L/R from all the words on screen together
        _T = None
    for c in {h['comp'] for h in G['holders']}:   # a layer follows ONE holder: the one it overlaps most (else it would move twice)
        hs = [h for h in G['holders'] if h['comp'] == c]; best = {}
        for h in hs:
            for f in h['followers']:
                if f[0] not in best or f[2] > best[f[0]][0]: best[f[0]] = (f[2], id(h))
        for h in hs: h['followers'] = [[f[0], f[1]] for f in h['followers'] if best[f[0]][1] == id(h)]
    return G


# ---------------------------------------------------------------- 3D: points through 3D parent chains, then the comp's camera (pinhole, one-node, no rotation)
def to_comp3(L, l, pt):
    x, y, z = pt[0], pt[1], pt[2] if len(pt) > 2 else 0.0; seen = set()
    while l is not None and l['i'] not in seen:
        seen.add(l['i']); a, p, sc, rot = xf(l); a = list(a) + [0] * (3 - len(a)); p = list(p) + [0] * (3 - len(p)); sc = list(sc) + [100] * (3 - len(sc))
        x, y, z = (x - a[0]) * sc[0] / 100, (y - a[1]) * sc[1] / 100, (z - a[2]) * sc[2] / 100
        if rot: r = math.radians(rot); x, y = x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r)
        x, y, z = x + p[0], y + p[1], z + (p[2] if l.get('three_d_layer') else 0)
        l = L.get(l.get('parent'))
    return [x, y, z]
def camera_project(c, pts3, t):
    """comp-space 3D points -> what the comp's active camera shows (None: no camera, points unchanged)."""
    global _T
    L = {l['i']: l for l in c['layers']}; W, H = c.get('w', 1080), c.get('h', 1920)
    cams = [l for l in c['layers'] if l.get('type') == 'CameraLayer' and l.get('enabled') is not False and l.get('in_point', 0) <= t < l.get('out_point', 1e9)]
    if not cams: return None
    cam = min(cams, key=lambda l: l['i']); keep = _T; _T = t
    pos = val(tr(cam, 'ADBE Position'), [W / 2, H / 2, -1000]); zoom = val(next((p for g in cam['props'] for p in g.get('c', []) if p.get('m') == 'ADBE Camera Zoom'), None), 1000)
    cp = to_comp3(L, L.get(cam.get('parent')), pos) if cam.get('parent') in L else list(pos)
    _T = keep
    out = []
    for x, y, z in pts3:
        dz = max(1e-3, z - cp[2]); out.append([W / 2 + (x - cp[0]) * zoom / dz, H / 2 + (y - cp[1]) * zoom / dz])
    return out


# ---------------------------------------------------------------- comp px -> what the viewer sees (through nested precomps, up to the root)
def to_screen(proj, comp_name, pts, t):
    """map points of comp `comp_name` at its time t up to the template's root comp (first placement found). None if not placed."""
    global _T
    root = (proj.get('template') or {}).get('root'); comps = {c['name']: c for c in proj['comps']}; byid = {c['id']: c for c in proj['comps']}
    if not root: return pts
    if comp_name == root:
        pr = camera_project(comps[root], [[p[0], p[1], 0.0] for p in pts], t) if any(x.get('three_d_layer') for x in comps[root]['layers']) else None
        return pr or pts
    chain, seen, cur = [], set(), comp_name
    while cur != root and cur not in seen:
        seen.add(cur); cid = comps[cur]['id']
        hit = next(((pc, l) for pc in proj['comps'] for l in pc['layers'] if l.get('src_type') == 'CompItem' and l.get('src_id') == cid), None)
        if not hit: return None
        chain.append(hit); cur = hit[0]['name']
    keep = _T
    pr = camera_project(comps[comp_name], [[p[0], p[1], 0.0] for p in pts], t) if any(x.get('three_d_layer') for x in comps[comp_name]['layers']) else None
    if pr: pts = pr
    for pc, l in chain:
        t = t + (l.get('start_time') or 0); _T = t; L = {x['i']: x for x in pc['layers']}
        pts = [to_comp(L, l, p) for p in pts]
    _T = keep
    return pts


# ---------------------------------------------------------------- reflow
def reflow(proj, graph, old, new, margin=48, log=print):
    """old/new: {"comp/i": {"text", "size"}} (new may lack 'size'). Holders hug the new words: the box changes by the words' width change
    (size keys x one factor = n-slice, its own animation kept), its centre follows the words' two edges; flows keep their gaps; things
    on the right ride the right edge, things on the left the left edge. A 2D holder may not end further out than the design did:
    its words are copy-fitted down first. Free texts (no holder) are copy-fitted to the original's width. Returns the sizes it set."""
    sizes = {}
    comps = {c['name']: c for c in proj['comps']}
    held = {f"{h['comp']}/{i}" for h in graph['holders'] for i in h['texts']}
    for k, n in new.items():   # free texts: never wider than the template's words
        if k in held or k not in old or n.get('size'): continue
        c = comps.get(k.split('/')[0])
        if not c: continue
        l = next((x for x in c['layers'] if f"{c['name']}/{x['i']}" == k), None)
        if l and l.get('text') and not l['text'].get('box_text'):
            s = textfit.fit(l['text']['font'], old[k]['size'], old[k]['text'], n['text'])
            if s != old[k]['size']: sizes[k] = s
    global _T
    rootc = comps.get((proj.get('template') or {}).get('root')); SW = (rootc or {}).get('w', 1080)
    for h in graph['holders']:
        c = comps[h['comp']]; L = {l['i']: l for l in c['layers']}; W = c.get('w', 1080)
        ks = [f"{h['comp']}/{i}" for i in h['texts']]
        if not any(k in new for k in ks): continue
        _T = h.get('t')
        cur = {k: dict(old[k], **{x: y for x, y in new.get(k, {}).items() if y is not None}) for k in ks if k in old}
        pill = h['mode'] == 'center' and all(L[i]['text'].get('justification') in (7413, None) for i in h['texts'])   # left-set words centred in a button
        if fit_states(proj, L, h, old, cur, pill, sizes, margin, SW, log): continue   # several word states share this box: fitted state by state
        def measure():
            (a0, b0), (a1, b1), fx = edges(L, h, old, cur)
            if pill: w = (b1 - a1) - (b0 - a0); a1, b1 = a1 - w / 2, b1 - w / 2
            return a0, b0, a1, b1, fx
        over = False
        while True:   # shrink the words (never below 55% of the design size) until the grown holder fits where the design allowed
            l0, r0, l1, r1, nx = measure()
            nb = [h['box'][0] + (l1 - l0), h['box'][1], h['box'][2] + (r1 - r0), h['box'][3]]
            so = to_screen(proj, h['comp'], [[h['box'][0], h['box'][1]], [h['box'][2], h['box'][3]]], h['t']); sn = to_screen(proj, h['comp'], [[nb[0], nb[1]], [nb[2], nb[3]]], h['t'])
            if so is None: so, sn = [[h['box'][0], 0], [h['box'][2], 0]], [[nb[0], 0], [nb[2], 0]]
            if sn[1][0] <= max(SW - margin, so[1][0]) + 0.5 and sn[0][0] >= min(margin, so[0][0]) - 0.5: break   # inside the visible frame (or no further out than the design)
            if any(cur[k]['size'] * 0.94 < 0.55 * old[k]['size'] for k in cur): over = True; break
            for k in cur: cur[k]['size'] = round(cur[k]['size'] * 0.94, 2)
        if over: h['_over'] = True; log(f"  WARNING {h['comp']} holder {h['rects']}: words too long for this box even at 55% size: shorten them or pick another template")
        for k in cur:
            if cur[k]['size'] != old[k]['size']: sizes[k] = cur[k]['size']
        dl, dr = l1 - l0, r1 - r0; dw = dr - dl
        b0 = max(text_box(L, L[i], old[f"{h['comp']}/{i}"]['text'], old[f"{h['comp']}/{i}"]['size'])[3] for i in h['texts'] if f"{h['comp']}/{i}" in old)
        b1 = max(text_box(L, L[i], cur[f"{h['comp']}/{i}"]['text'], cur[f"{h['comp']}/{i}"]['size'])[3] for i in h['texts'] if f"{h['comp']}/{i}" in cur)
        dh = b1 - b0 if any(L[i]['text'].get('box_text') for i in h['texts']) else 0   # extra/fewer wrapped lines: the box hugs them, top fixed
        for i, x in nx.items():   # flow: words after the first keep the template's gap
            dx = (x - edge_x(L, i)) / parent_scale(L, L[i])
            if abs(dx) > 0.01: addx(tr(L[i], 'ADBE Position'), dx)
        if pill:   # re-centre the words in the grown button
            for i in h['texts']:
                if L[i].get('parent') not in h['texts']: addx(tr(L[i], 'ADBE Position'), -((r1 - l1) - (r0 - l0)) / 2 / parent_scale(L, L[i]))
        f = None
        for ri in h['rects']:   # n-slice: width keys x f; the rect's centre moves by the mean of the two edge moves
            l = L[ri]
            for r in find(l.get('props', []), 'ADBE Vector Shape - Rect'):
                sz = next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size'); wmax = max(q['v'][0] for q in keys(sz))
                rb = rect_box(L, l, r); k = (rb[2] - rb[0]) / max(1e-6, val(sz)[0])   # comp px per rect unit (layer AND shape-group scales)
                f = f or max(0.2, (wmax + dw / k) / wmax)
                for q in keys(sz): q['v'] = [q['v'][0] * f] + list(q['v'][1:])
                sh = wmax * (f - 1) * ((dl + dr) / 2) / dw if abs(dw) > 1e-6 else 0
                if sh: addx(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Position'), sh)
                if abs(dh) > 0.5:
                    hmax = max(q['v'][1] for q in keys(sz)); ky = (rb[3] - rb[1]) / max(1e-6, val(sz)[1]); fh = max(0.3, (hmax + dh / ky) / hmax)
                    for q in keys(sz): q['v'] = [q['v'][0], q['v'][1] * fh] + list(q['v'][2:])
                    for q in keys(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Position')): q['v'] = [q['v'][0], q['v'][1] + hmax * (fh - 1) / 2] + list(q['v'][2:])
        for i, side in h.get('followers', []):
            off = dr if side > 0 else dl
            if off: addx(tr(L[i], 'ADBE Position'), off / parent_scale(L, L[i]))
        log(f"  fit {h['comp']} holder {h['rects']} {'+' if dw >= 0 else ''}{dw:.0f}px{' followers ' + str([x[0] for x in h['followers']]) if h.get('followers') else ''}")
    _T = None
    return sizes


def states(L, h):
    """the holder's words grouped into states by when they start (templates swap words with animated reveals while the old layer
    stays 'on'): texts starting within 0.3 s of a state's start join it; a later start begins the next state."""
    ts = sorted(h['texts'], key=lambda i: L[i].get('in_point', 0)); out = []
    for i in ts:
        a, b = L[i].get('in_point', 0), L[i].get('out_point', 0)
        if out and a < out[-1]['start'] + 0.3: out[-1]['texts'].append(i); out[-1]['end'] = max(out[-1]['end'], b)   # starts with that state
        else: out.append({'texts': [i], 'start': a, 'end': b})
    return out


def fit_states(proj, L, h, old, cur, pill, sizes, margin, SW, log):
    """A box shared by word states that follow each other ('Your Job' -> 'Features') is fitted state by state, like Rive layout
    animation: each state's words are copy-fitted to the frame on their own, the box's width is keyed to hug each state and eases
    between them (0.3 s from the switch); a left/right anchored box keeps its fixed edge per state; button words re-centre per state.
    Only for a box whose size isn't animated already. Returns False when it doesn't apply (one state, or an animated box)."""
    global _T
    st = states(L, h)
    rs = [(ri, r) for ri in h['rects'] for r in find(L[ri].get('props', []), 'ADBE Vector Shape - Rect')]
    if len(st) < 2 or any(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size').get('k') for _, r in rs): return False
    keep = _T; res = []
    for sg in st:
        sub = dict(h, texts=sg['texts'], flow=[i for i in h.get('flow', []) if i in sg['texts']], t=(sg['start'] + sg['end']) / 2)
        _T = sub['t']; c = {k: v for k, v in cur.items() if int(k.split('/')[1]) in sg['texts']}
        if not c: res.append(None); continue
        ri0, r0 = rs[0]; rb = rect_box(L, L[ri0], r0)
        while True:
            (a0, b0), (a1, b1), nx = edges(L, sub, old, c)
            if pill: w = (b1 - a1) - (b0 - a0); a1, b1 = a1 - w / 2, b1 - w / 2
            nb = [rb[0] + (a1 - a0), rb[1], rb[2] + (b1 - b0), rb[3]]
            so = to_screen(proj, h['comp'], [[rb[0], rb[1]], [rb[2], rb[3]]], _T) or [[rb[0], 0], [rb[2], 0]]
            sn = to_screen(proj, h['comp'], [[nb[0], nb[1]], [nb[2], nb[3]]], _T) or [[nb[0], 0], [nb[2], 0]]
            if sn[1][0] <= max(SW - margin, so[1][0]) + 0.5 and sn[0][0] >= min(margin, so[0][0]) - 0.5: break
            if any(c[k]['size'] * 0.94 < 0.55 * old[k]['size'] for k in c): h['_over'] = True; log(f"  WARNING {h['comp']} holder {h['rects']}: words {sg['texts']} too long for this box even at 55% size"); break
            for k in c: c[k]['size'] = round(c[k]['size'] * 0.94, 2)
        for k in c:
            cur[k] = c[k]
            if c[k]['size'] != old[k]['size']: sizes[k] = c[k]['size']
        for i, x in nx.items():
            dx = (x - edge_x(L, i)) / parent_scale(L, L[i])
            if abs(dx) > 0.01: addx(tr(L[i], 'ADBE Position'), dx)
        dl, dr = a1 - a0, b1 - b0
        if pill:
            for i in sg['texts']:
                if L[i].get('parent') not in sg['texts']: addx(tr(L[i], 'ADBE Position'), -((b1 - a1) - (b0 - a0)) / 2 / parent_scale(L, L[i]))
        res.append((dl, dr, sg))
    _T = keep
    ok = [x for x in res if x]
    for ri, r in rs:
        sz = next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size'); ps = next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Position')
        w0, hgt = sz['v'][0], sz['v'][1]; px0 = ps['v'] if not ps.get('k') else None
        _T = ok[0][2]['start'] + 0.01; rb = rect_box(L, L[ri], r); _T = keep; k = (rb[2] - rb[0]) / max(1e-6, w0)
        vals = [(max(10, w0 + (dr - dl) / k), ((dl + dr) / 2) / k * (0 if pill else 1), sg) for dl, dr, sg in ok]
        def key(t, v): return {'t': round(t, 4), 'v': v, 'in': 6613, 'out': 6613, 'ie': [[0, 50]] * len(v), 'oe': [[0, 50]] * len(v)}
        sk, pk = [key(vals[0][2]['start'], [vals[0][0], hgt])], ([key(vals[0][2]['start'], [px0[0] + vals[0][1]] + list(px0[1:]))] if px0 else [])
        for (wa, sa, _), (wb, sb, sg) in zip(vals, vals[1:]):
            sk += [key(sg['start'] - 0.01, [wa, hgt]), key(sg['start'] + 0.3, [wb, hgt])]
            if px0: pk += [key(sg['start'] - 0.01, [px0[0] + sa] + list(px0[1:])), key(sg['start'] + 0.3, [px0[0] + sb] + list(px0[1:]))]
        sz.pop('v', None); sz['k'] = sk
        if px0 and any(abs(v[1]) > 0.01 for v in vals): ps.pop('v', None); ps['k'] = pk
    live = max((x for x in ok if x[2]['start'] <= (h.get('t') or 0)), key=lambda x: x[2]['start'], default=ok[-1])
    for i, side in h.get('followers', []):   # a follower on screen across several states rides each state's edge, easing at the switch
        p = tr(L[i], 'ADBE Position'); ps_ = parent_scale(L, L[i])
        offs = [(x[1] if side > 0 else x[0]) / ps_ for x in ok if L[i].get('in_point', 0) < x[2]['end'] and L[i].get('out_point', 1e9) > x[2]['start']]
        sts_i = [x[2] for x in ok if L[i].get('in_point', 0) < x[2]['end'] and L[i].get('out_point', 1e9) > x[2]['start']]
        if p is None: continue
        if len(offs) > 1 and not p.get('k') and isinstance(p.get('v'), list) and max(offs) - min(offs) > 0.5:
            v0 = p['v']; ks = [{'t': round(sts_i[0]['start'], 4), 'v': [v0[0] + offs[0]] + list(v0[1:]), 'in': 6613, 'out': 6613, 'ie': [[0, 50]] * len(v0), 'oe': [[0, 50]] * len(v0)}]
            for oa, ob, sg in zip(offs, offs[1:], sts_i[1:]):
                for tt, o in ((sg['start'] - 0.01, oa), (sg['start'] + 0.3, ob)):
                    ks.append({'t': round(tt, 4), 'v': [v0[0] + o] + list(v0[1:]), 'in': 6613, 'out': 6613, 'ie': [[0, 50]] * len(v0), 'oe': [[0, 50]] * len(v0)})
            p.pop('v', None); p['k'] = ks
        else:
            off = live[1] if side > 0 else live[0]
            if off: addx(p, off / ps_)
    log(f"  fit {h['comp']} holder {h['rects']}: {len(ok)} word states, box morphs to hug each ({', '.join(f'{v[0]:.0f}' for v in vals)} units)")
    return True


def edge_x(L, i):   # comp x of a text layer's origin
    return to_comp(L, L[i], [0, 0])[0]
def edges(L, h, old, cur):
    """(left, right) comp px of the holder's words (those on screen at h['t']) before and after; flow words placed after their
    predecessor + the template's gap. Returns ((l0, r0), (l1, r1), new flow x by layer)."""
    ks = {i: f"{h['comp']}/{i}" for i in h['texts']}
    live = [i for i in h['texts'] if ks[i] in old and L[i].get('in_point', 0) <= (h.get('t') or 0) < L[i].get('out_point', 1e9)] or [i for i in h['texts'] if ks[i] in old]
    def bx(i, d, x0): b = text_box(L, L[i], d['text'], d['size']); dx = x0 - edge_x(L, i); return b[0] + dx, b[2] + dx
    nx = {}
    for a, b in zip(h.get('flow', []), h.get('flow', [])[1:]):
        if ks[a] not in old or ks[b] not in old: continue
        gap = edge_x(L, b) - bx(a, old[ks[a]], edge_x(L, a))[1]
        nx[b] = bx(a, cur[ks[a]], nx.get(a, edge_x(L, a)))[1] + gap
    o = [bx(i, old[ks[i]], edge_x(L, i)) for i in live]; n = [bx(i, cur[ks[i]], nx.get(i, edge_x(L, i))) for i in live]
    return (min(x[0] for x in o), max(x[1] for x in o)), (min(x[0] for x in n), max(x[1] for x in n)), nx


if __name__ == '__main__':
    if sys.argv[1] == 'detect':
        g = detect(json.load(open(sys.argv[2])))
        for h in g['holders']: print(f"{h['comp']:>10}  rects {h['rects']}  texts {h['texts']}  flow {h['flow']}  {h['mode']:<6}  followers {h['followers']}  pad {h['pad']}")
        if g['three_d']: print('3D comps (measure by render):', g['three_d'])
        if len(sys.argv) > 3: json.dump(g, open(sys.argv[3], 'w'), indent=1)
