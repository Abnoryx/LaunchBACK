"""Route A step 5: one self-contained template per shot, with the scene kept exactly and the content exposed as params.
usage: python3 -m extract.aep_template make  <dump.json> <shots.json> <out_dir>     -> <out_dir>/shot_NN.json
       python3 -m extract.aep_template apply <shot_NN.json> <params.json> <out.json>  -> project JSON for render.mjs
A template is a project JSON holding only the comps and footage that shot needs, plus `template`:
  window [from, to] in seconds (render with --from/--to; times are kept as in the project, so nothing is re-timed),
  params: texts (comp/layer -> string, font, size, fill), accent (hue band + default colour), footage (id -> file).
Params are applied by `apply`; everything not exposed stays locked. Templates hold their files' data: they live in
the private template folder, never in git."""
import sys, os, re, json, copy, colorsys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from extract import fit_graph

ACCENT_BAND = (100, 170)   # hue degrees treated as the project's accent (green family); measured per project


def is_col(v):
    return isinstance(v, list) and len(v) in (3, 4) and all(isinstance(x, (int, float)) for x in v) and all(0 <= x <= 1 for x in v[:3])


def in_band(v, band):
    h, l, s = colorsys.rgb_to_hls(*v[:3])
    return s > 0.45 and 0.08 < l < 0.92 and band[0] <= h * 360 <= band[1]


def comp_refs(c, by_id, by_name):
    out = set()
    for l in c['layers']:
        if l.get('src_type') == 'CompItem' and l.get('src_id') in by_id: out.add(l['src_id'])
    for name in re.findall(r'comp\("([^"]+)"\)', json.dumps(c)):
        if name in by_name: out.add(by_name[name]['id'])
    return out


def make(dump, shots_path, out_dir):
    d = json.load(open(dump)); sh = json.load(open(shots_path))
    by_id = {c['id']: c for c in d['comps']}; by_name = {c['name']: c for c in d['comps']}
    root = by_name[sh['root']]; fps = sh['fps']
    os.makedirs(out_dir, exist_ok=True)
    for s in sh['shots']:
        t0, t1 = s['start'] / fps, s['end'] / fps
        keep = [l for l in root['layers'] if l['in_point'] < t1 and l['out_point'] > t0]
        idx = {l['i'] for l in keep}
        changed = True
        while changed:   # parents and track mattes of kept layers come along
            changed = False
            for l in list(keep):
                for j in (l.get('parent'), l.get('matte_layer')):
                    if j is not None and j not in idx:
                        keep.append(next(x for x in root['layers'] if x['i'] == j)); idx.add(j); changed = True
        r2 = {**root, 'layers': sorted(keep, key=lambda l: l['i'])}
        need, stack = {root['id']}, list(comp_refs(r2, by_id, by_name))
        while stack:
            cid = stack.pop()
            if cid in need: continue
            need.add(cid); stack += list(comp_refs(by_id[cid], by_id, by_name))
        comps = [r2 if c['id'] == root['id'] else c for c in d['comps'] if c['id'] in need]
        used_f = {l.get('src_id') for c in comps for l in c['layers'] if l.get('src_type') == 'FootageItem'}
        footage = [f for f in d['footage'] if f['id'] in used_f]
        texts = []
        for c in comps:
            for l in c['layers']:
                t = l.get('text')
                if t and l.get('enabled') is True and (c is not r2 or l['in_point'] < t1 and l['out_point'] > t0):
                    texts.append({'id': f"{c['name']}/{l['i']}", 'layer': l['name'], 'text': t['text'], 'font': t['font'],
                                  'size': t['font_size'], 'fill': t['fill_color']})
        acc = []
        def scan(ps):
            for p in ps:
                if p.get('syn') or p.get('off'): continue
                for v in [p.get('v')] + [k['v'] for k in p.get('k', [])]:
                    if is_col(v) and in_band(v, ACCENT_BAND): acc.append(v[:3])
                scan(p.get('c', []))
        for c in comps:
            for l in c['layers']: scan(l['props'])
        tpl = {'file': d['file'], 'ae_version': d.get('ae_version'), 'comps': comps, 'footage': footage,
               'template': {'shot': s['shot'], 'root': sh['root'], 'window': [round(t0, 5), round(t1, 5)], 'frames': s['frames'],
                            'source': s['source'], 'params': {
                                'texts': texts, 'accent': {'band': ACCENT_BAND, 'uses': len(acc), 'default': max(acc, key=acc.count) if acc else None},
                                'footage': [{'id': f['id'], 'name': f['name'], 'file': f.get('file')} for f in footage if f.get('file')]}}}
        tpl['template']['fit'] = fit_graph.detect(tpl)   # which box holds which words, flows, followers (see extract/fit_graph.py)
        p = f"{out_dir}/shot_{s['shot']:02d}.json"
        json.dump(tpl, open(p, 'w'))
        print(f"shot {s['shot']:>2} {s['frames']:>4}f  comps {len(comps):>2}  footage {len(footage):>3}  texts {len(texts):>2}  accent uses {len(acc):>3}  {s['source'][:40]}")


def recolor(v, band, hue):
    h, l, s = colorsys.rgb_to_hls(*v[:3])
    r = list(colorsys.hls_to_rgb(hue / 360, l, s))
    return [round(x, 5) for x in r] + v[3:]


def set_eases(d, graph):
    """Every bezier segment (both keys bezier) of every animated prop gets the cubic-bezier `graph` = (x1, y1, x2, y2): the out-handle of the
    first key and the in-handle of the second are rewritten as AE temporal ease (speed units/s, influence %). Linear/hold keys stay.
    Returns the number of segments changed. This is how scenes from different reels get ONE ease family (user rule 2026-11-24)."""
    x1, y1, x2, y2 = graph; n = 0
    io, ii = max(0.1, x1 * 100), max(0.1, (1 - x2) * 100); ko = (y1 / x1) if x1 else 0.0; ki = ((1 - y2) / (1 - x2)) if x2 < 1 else 0.0
    def num(v): return isinstance(v, (int, float)) and not isinstance(v, bool)
    def walk(ps):
        nonlocal n
        for p in ps:
            ks = p.get('k') or []
            if not (p.get('syn') or p.get('off') or p.get('n') == 'Time Remap'):   # a clip's clock is not a move: easing it time-warps the clip
                for a, b in zip(ks, ks[1:]):
                    if a.get('out') != 6612 or b.get('in') != 6612 or b['t'] <= a['t']: continue
                    va = a['v'] if isinstance(a['v'], list) else [a['v']]; vb = b['v'] if isinstance(b['v'], list) else [b['v']]
                    if len(va) != len(vb) or not all(num(x) for x in va + vb): continue
                    avg = [(q - w) / (b['t'] - a['t']) for w, q in zip(va, vb)]
                    a['oe'] = [[ko * s, io] for s in avg]; b['ie'] = [[ki * s, ii] for s in avg]; n += 1
            walk(p.get('c', []))
    for c in d['comps']:
        for l in c['layers']: walk(l['props'])
    return n


def apply(tpl_path, params_path, out):
    """params: {"texts": {"<comp>/<i>": "new text" | {text, font, size, fill}}, "accent": [r,g,b] (0-1) or "#rrggbb",
               "footage": {"<id>": "/path/to/new/file"}, "fit": true}
    fit (default on): holders hug the new words, free words are copy-fitted to the template's width, flows/followers reflow
    (extract/fit_graph.py; an explicit size in texts wins)."""
    tpl = json.load(open(tpl_path)); P = json.load(open(params_path)); d = copy.deepcopy(tpl)
    if P.get('fit', True) and P.get('texts'):   # layout follows the new words BEFORE they go in (geometry is read with the old ones)
        graph = d['template'].get('fit') or fit_graph.detect(d)
        old = {x['id']: {'text': x['text'], 'size': x['size']} for x in d['template']['params']['texts']}
        new = {k: ({'text': v} if isinstance(v, str) else dict(v)) for k, v in P['texts'].items()}
        for k, sz in fit_graph.reflow(d, graph, old, new).items():
            if not new[k].get('size'): new[k]['size'] = sz
        P = dict(P, texts=new)
    band = tuple(d['template']['params']['accent']['band'])
    bands = [tuple(b) for b in P.get('bands', [])] or [band]   # hue bands (degrees) recoloured to the accent; default = the project's own accent band
    inb = lambda v: any(in_band(v, b) for b in bands)
    acc = P.get('accent')
    if isinstance(acc, str): acc = [int(acc[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    hue = colorsys.rgb_to_hls(*acc)[0] * 360 if acc else None
    KEYERS = re.compile(r'keylight|color key|colour key|linear color key|color range|difference matte|chroma', re.I)
    def walk(ps):
        for p in ps:
            if KEYERS.search(p.get('n', '') + ' ' + str(p.get('m', ''))): continue   # a keyer's screen colour must match the footage, never the accent
            if hue is not None and not p.get('syn'):
                if is_col(p.get('v')) and inb(p['v']): p['v'] = recolor(p['v'], band, hue)
                for k in p.get('k', []):
                    if is_col(k['v']) and inb(k['v']): k['v'] = recolor(k['v'], band, hue)
                for vv in [p.get('v')] + [k.get('v') for k in p.get('k', [])]:   # Source Text documents (also keyframed)
                    if isinstance(vv, dict) and is_col(vv.get('fill')) and inb(vv['fill']): vv['fill'] = recolor(vv['fill'], band, hue)
            walk(p.get('c', []))
    for c in d['comps']:
        for l in c['layers']:
            walk(l['props'])
            t = l.get('text')
            if not t: continue
            new = P.get('texts', {}).get(f"{c['name']}/{l['i']}")
            if new is not None:
                new = {'text': new} if isinstance(new, str) else new
                t['text'] = new.get('text', t['text']); t['font'] = new.get('font', t['font'])
                t['font_size'] = new.get('size', t['font_size']); t['fill_color'] = new.get('fill', t['fill_color'])
                t.pop('lines', None); t.pop('runs', None)   # AE's stored layout no longer matches the new string
                for p in l['props']:
                    for q in p.get('c', []):
                        if q['m'] == 'ADBE Text Document' and isinstance(q.get('v'), dict):
                            q['v'].update(text=t['text'], font=t['font'], size=t['font_size'], fill=t['fill_color'])
            if hue is not None:
                if is_col(t.get('fill_color')) and inb(t['fill_color']): t['fill_color'] = recolor(t['fill_color'], band, hue)
                for r in t.get('runs', []):
                    if is_col(r.get('fill')) and inb(r['fill']): r['fill'] = recolor(r['fill'], band, hue)
                for pp in l['props']:   # the Source Text document was filled with the OLD colour when the text was replaced: recolour it too
                    for q in pp.get('c', []):
                        if q['m'] == 'ADBE Text Document' and isinstance(q.get('v'), dict) and is_col(q['v'].get('fill')) and inb(q['v']['fill']): q['v']['fill'] = recolor(q['v']['fill'], band, hue)
    for f in d['footage']:
        if str(f['id']) in P.get('footage', {}): f['file'] = P['footage'][str(f['id'])]
    ez = P.get('ease')
    if ez:   # a graph name from library/style.py EASE_GRAPHS (e.g. 'quad_out') or [x1, y1, x2, y2]
        if isinstance(ez, str):
            sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from library import style as _S; ez = _S.EASE_GRAPHS[ez]
        print('ease', ez, 'segments rewritten:', set_eases(d, ez))
    json.dump(d, open(out, 'w'))
    print('wrote', out)


if __name__ == '__main__':
    {'make': make, 'apply': apply}[sys.argv[1]](*sys.argv[2:5])
