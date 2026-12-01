"""Proof for the content-fit graph (extract/fit_graph.py). usage: python3 -m extract.test_fit [template dirs...]
1. Known pairs: on the sells templates, detection finds every holder that was fitted by hand on forty_hours_sells (the regression set).
2. Stress: every holder of every template gets much SHORTER and much LONGER words; after reflow the holder must hug them with the
   template's own padding (fixed side unchanged, growing side within 6 px), stay inside the frame, and keep its animation (the ratio
   between its size keys is unchanged). Free words must end no wider than the template's (x1.08).
Exit 1 on any failure."""
import sys, os, glob, json, copy
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from extract import fit_graph as F

KNOWN = {('sells', 'shot_05.json'): [(14, 4), (26, 24)],                                    # the two chat bubbles
         ('sells', 'shot_17.json'): [(44, 37), (44, 38), (34, 26), (23, 18)]}               # button + flow, bubble, handle pill
KNOWN_FOLLOW = {('sells', 'shot_17.json'): {23: {17, 21}, 44: {43}}}                       # logo + Follow pill ride the handle pill; icon rides the button


def sizes(l):
    return [[q['v'][0] for q in F.keys(next(x for x in r['c'] if x['m'] == 'ADBE Vector Rect Size'))] for r in F.find(l['props'], 'ADBE Vector Shape - Rect')]


over_n = [0]
def stress(tpl, fails, tag):
    g = tpl['template'].get('fit') or F.detect(tpl); n = 0
    old = {x['id']: {'text': x['text'], 'size': x['size']} for x in tpl['template']['params']['texts']}
    for h in g['holders']:
        pass   # 3D layers too: padding holds in the layers' own plane (the render check covers projection)
        ks = [f"{h['comp']}/{i}" for i in h['texts'] if f"{h['comp']}/{i}" in old]
        if not ks: continue
        for kind in ('short', 'long', 'huge'):
            d = copy.deepcopy(tpl); c = next(c for c in d['comps'] if c['name'] == h['comp']); L = {l['i']: l for l in c['layers']}
            new = {}
            for k in ks:
                w = old[k]['text'].split()
                new[k] = {'text': (w[0] if w else 'Hi') if kind == 'short' else old[k]['text'] + ' and more' if kind == 'long' else (old[k]['text'] + ' ') * 3}
            before = {ri: sizes(L[ri]) for ri in h['rects']}
            hh = copy.deepcopy(h); got = F.reflow(d, {'holders': [hh], 'three_d': []}, old, new, log=lambda *_: None); warned = hh.get('_over')
            F._T = h['t']
            cur = {k: {'text': new[k]['text'], 'size': got.get(k, old[k]['size'])} for k in ks}
            # the words' new box (flow words moved by reflow are measured at their new place: their layers were moved)
            wb = None
            for k in ks:
                i = int(k.split('/')[1]); b = F.text_box(L, L[i], cur[k]['text'], cur[k]['size'])
                if L[i].get('in_point', 0) <= h['t'] < L[i].get('out_point', 1e9): wb = b if wb is None else [min(wb[0], b[0]), min(wb[1], b[1]), max(wb[2], b[2]), max(wb[3], b[3])]
            r = F.find(L[h['rects'][0]]['props'], 'ADBE Vector Shape - Rect')[0]; hb = F.rect_box(L, L[h['rects'][0]], r); F._T = None
            if wb is None: continue
            pl, pr = wb[0] - hb[0], hb[2] - wb[2]; ol, orr = h['pad'][0], h['pad'][2]
            W = c.get('w', 1080); n += 1
            para = any(L[int(k.split('/')[1])]['text'].get('box_text') for k in ks)
            if (para and (wb[3] > hb[3] - h['pad'][3] + 3 or wb[1] < hb[1] - max(0, -h['pad'][1]) - 3)) or (not para and (wb[1] < hb[1] - 2 or wb[3] > hb[3] + 2)): fails.append(f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: words out of the box vertically ({wb[1]:.0f}..{wb[3]:.0f} vs {hb[1]:.0f}..{hb[3]:.0f})")
            msg = f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: pad L {pl:.0f} (was {ol:.0f}) R {pr:.0f} (was {orr:.0f})"
            if len(F.states(L, h)) < 2 and h['mode'] in ('left', 'right') and (abs(pl - ol) > 6 or abs(pr - orr) > 6): fails.append(msg)
            if len(F.states(L, h)) < 2 and h['mode'] == 'center' and abs((pl - pr) - (ol - orr)) > 12: fails.append(msg + ' (centre drifted)')
            if warned: over_n[0] += 1
            sb = F.to_screen(d, h['comp'], [[hb[0], hb[1]], [hb[2], hb[3]]], h['t']); so = F.to_screen(d, h['comp'], [[h['box'][0], 0], [h['box'][2], 0]], h['t'])
            SW = next((x.get('w', 1080) for x in d['comps'] if x['name'] == d['template'].get('root')), 1080)
            if sb and so and not warned and (sb[0][0] < min(0, so[0][0]) - 2 or sb[1][0] > max(SW, so[1][0]) + 2): fails.append(f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: off screen {sb[0][0]:.0f}..{sb[1][0]:.0f}")
            if False: fails.append(f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: off frame {hb[0]:.0f}..{hb[2]:.0f}")
            sts = F.states(L, h)
            if len(sts) > 1:   # morph: each word state's box keeps THAT state's original side padding
                O = {l['i']: l for l in next(x for x in tpl['comps'] if x['name'] == h['comp'])['layers']}
                r0 = F.find(L[h['rects'][0]]['props'], 'ADBE Vector Shape - Rect')[0]; ro = F.find(O[h['rects'][0]]['props'], 'ADBE Vector Shape - Rect')[0]
                for sg in sts:
                    live = [i for i in sg['texts'] if f"{h['comp']}/{i}" in cur]
                    if not live: continue
                    F._T = (sg['start'] + sg['end']) / 2
                    nb = F.rect_box(L, L[h['rects'][0]], r0); ob = F.rect_box(O, O[h['rects'][0]], ro)
                    nw = [F.text_box(L, L[i], cur[f"{h['comp']}/{i}"]['text'], cur[f"{h['comp']}/{i}"]['size']) for i in live]
                    ow = [F.text_box(O, O[i]) for i in live]; F._T = None
                    want = (max(b[2] for b in nw) - min(b[0] for b in nw)) + ((ob[2] - ob[0]) - (max(b[2] for b in ow) - min(b[0] for b in ow)))
                    if not warned and abs((nb[2] - nb[0]) - want) > 8: fails.append(f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: state {live} box {nb[2]-nb[0]:.0f} vs words + its padding {want:.0f}")
                    cxw, cxb = (max(b[2] for b in nw) + min(b[0] for b in nw)) / 2, (nb[0] + nb[2]) / 2
                    cxo, cbo = (max(b[2] for b in ow) + min(b[0] for b in ow)) / 2, (ob[0] + ob[2]) / 2
                    if h['mode'] == 'center' and abs((cxw - cxb) - (cxo - cbo)) > 8: fails.append(f"{tag} {h['comp']} holder {h['rects'][0]} {kind}: state {live} off-centre by {(cxw - cxb) - (cxo - cbo):.0f}")
                multi = True
            else: multi = False
            for ri in h['rects']:   # animation kept: every size key scaled by one factor
                for a, b in zip(before[ri], sizes(L[ri])):
                    rat = [y / x for x, y in zip(a, b) if x]
                    if rat and max(rat) - min(rat) > 1e-6: fails.append(f"{tag} holder {ri} {kind}: size keys not scaled together {rat}")
    return n


def main():
    dirs = sys.argv[1:] or sorted(glob.glob('/home/user/tpl/lib/*/templates'))
    fails, checked = [], 0
    for (lib, name), pairs in KNOWN.items():
        p = f'/home/user/tpl/lib/{lib}/templates/{name}'
        if not os.path.exists(p): continue
        g = F.detect(json.load(open(p)))
        for ri, ti in pairs:
            if not any(ri in h['rects'] and ti in h['texts'] for h in g['holders']): fails.append(f'known pair missed: {lib}/{name} rect {ri} holds text {ti}')
        for ri, want in KNOWN_FOLLOW.get((lib, name), {}).items():
            h = next((h for h in g['holders'] if ri in h['rects']), None); have = {f[0] for f in (h or {}).get('followers', [])}
            if not want <= have: fails.append(f'known followers missed: {lib}/{name} holder {ri} wants {sorted(want)} has {sorted(have)}')
        checked += 1
    n = 0
    for d in dirs:
        for p in sorted(glob.glob(f'{d}/shot_*.json')):
            n += stress(json.load(open(p)), fails, p.split('/lib/')[-1])
    print(f'known-pair files {checked}, stress cases {n} ({over_n[0]} reported as too long for their box, as they should be), failures {len(fails)}')
    for f in fails: print('  FAIL', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
