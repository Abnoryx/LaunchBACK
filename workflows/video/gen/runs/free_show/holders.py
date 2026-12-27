"""Resize the set's pills and bubbles to our words (taken over from forty_hours_sells/build.py)."""
from gen import textfit
TPLTEXT={}
HOLDERS = {n: [dict(comp='scene 5', rects=[26, 27], texts=[24], mode='left'),                 # 'thing' bubble
               dict(comp='scene 5', rects=[14], texts=[4], mode='left')] for n in (4, 5)}      # 'before it got clean.' bubble
HOLDERS[17] = [dict(comp='scene 14', rects=[44, 45], texts=[37, 38, 28], flow=[37, 38], mode='center'),   # 'Be the one' / 'the one' button
               dict(comp='scene 14', rects=[34, 33], texts=[26, 27], mode='left'),                        # 'who can show it.' bubble
               dict(comp='scene 14', rects=[23], texts=[18], k={18: 0.85}, mode='left',                   # 'launch.back' pill: its mark and the
                    push=[(17, 0.5355), (21, 0.5355 * 1.5873 * 0.63)])]                                   # Follow pill move right with the text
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
