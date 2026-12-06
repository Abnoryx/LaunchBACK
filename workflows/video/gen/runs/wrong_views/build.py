"""wrong_views: the 13 'psych' scenes (follow_needle removed from the library 2026-12-04; needle_solo carries the CTA) in original order, our words/props.
usage (from workflows/video): python3 gen/runs/wrong_views/build.py -> gen/runs/wrong_views/wv_tpl.json (comp 'WV'). Every bezier ease -> quad_out (gen/config.json `ease`; user, 2026-12-05: they never asked for 'no quad_out')."""
import importlib, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', '..'))
from library import aeb
from library.aeb import Project
from library import style as S, palette_swap

F = S.F
WM = 'launch.back'
FINE = 'LaunchBack turns expert knowledge into short, clean, finished reels.'
A = os.path.join(HERE, '..', '..', '..', 'library', 'assets')
HAND = {'poses': [('glove_cut_fist_red.png', 776, 994, 18, -40, 0, 0.75), ('glove_cut_half_red.png', 811, 955, 8, -10, -15, 0.8),
                  ('glove_cut_near_red.png', 885, 935, 2, 5, -25, 0.95), ('glove_cut_open_red.png', 966, 961, 0, 10, -30, 1.05)]}
SHOTS = [
    ('S1', 'hero_word', dict(words={'kicker': 'A', 'hero': 'MILLION', 'q1': '', 'q2': 'views. Zero sales.', 'sub1': '', 'sub2': ''},
                             prop={'file': 'wv_receipt_zero.png', 'w': 540, 'h': 960, 'scale': 90})),
    ('S2', 'disc_brain', dict(words={'kicker': 'the', 'term': 'WRONG', 'term_accent': 'people'}, definition='',
                              banner={'left_num': '', 'left_word': 'wrong', 'right_num': '', 'right_word': 'people', 'l1': '', 'l2': '', 'r1': '', 'r2': ''},
                              prop={'model': 'brain_side.glb', 'scale': 94, 'ry': (-12.0, 12.0)})),
    ('S3', 'word_panel', dict(words={'a': 'They', 'b': 'scroll in,', 'panel': 'then', 'big': 'OUT'}, layout={'plate': '#F3E7E5'})),
    ('S4', 'hand_flame', dict(words={'small': 'never buy,', 'big': 'never   stay'}, hand={'poses': [('hand_rim_open_red.png', 752, 1344, [330, 330]), ('hand_rim_mid_red.png', 752, 1344, [316, 322]),
                                                                                         ('hand_rim_pinch_red.png', 752, 1344, [300, 330])], 'times': [10, 14]})),
    ('S5', 'word_prop_pop', dict(words={'brand': 'Big', 'small': '', 'label': 'numbers?', 'l1': 'check', 'l2': "who's", 'accent': 'watching'},
                                 fineprint=FINE, watermark=WM, prop={'model': 'antique_camera.glb', 'scale': 85, 'ry': 25}, prop_tint=False, hand=HAND)),
    ('S6', 'brand_box', dict(words={'brand': 'CROWD', 'tagline': 'wrong', 'tags': 'likes\nfollows\nvanishes', 'tag_box': 'they', 'over': 'like', 'side': 'follow', 'marker': 'vanish'},
                             fineprint=FINE, prop={'model': 'boombox.glb', 'scale': 70, 'ry0': 25, 'rx': 6},
                             swaps=[(('still', 'wv_receipt_zero.png', 540, 960, 26, 0.0), 50)], swap_pos=[[760, 1150]],
                             swap_ease=(S.QUAD_IN, S.QUAD_OUT), idle_turn=8.0)),
    ('S7', 'calendar_flip', dict(pages=[9001, 9010, 9030, 9050, 9100], words={'brand': 'right', 'gives': 'saves,', 'nights': 'shares,', 'end': 'returns', 'end_small': ''}, doc='graph_paper.png',
                                 prop={'file': 'wv_receipt_saves.png', 'w': 540, 'h': 960, 'width': 220})),
    ('S8', 'statement_flip', dict(words={'line': 'So stop checking', 'accent': 'views.', 'small': 'check', 'big': 'saves'},
                                  watermark=WM, fineprint=FINE, scan=['mri_a.png', 'mri_b.png'])),
    ('S9', 'dark_docs', dict(words={'a': 'A', 'b': 'hundred', 'c': "who'd", 'd': 'buy'}, watermark=WM, fineprint=FINE,
                              docs=('wv_receipt_buyers_doc.png', 'wv_receipt_hundred_doc.png'))),
    ('S10', 'brain_collage', dict(words={'amp': '', 'line': 'beat a million', 'small': 'who', 'accent': "won't", 'label': ''},
                                  ring='1,000,000  1,000,000  1,000,000  ', watermark=WM, fineprint=FINE)),
    ('S11', 'flythrough_words', dict(words={'a': 'Build', 'b': 'fans,', 'c_small': 'not', 'c_accent': 'numbers'}, layout={'bg': '#0D0707'})),
    ('S12', 'needle_solo', dict(words={'cta': 'Follow', 'accent': 'for', 'small': 'real', 'big': 'growth'}, watermark=WM, fineprint=FINE,
                                 needle={'assets': {'plate': os.path.join(A, 'needle_plate_red.png'), 'logo': os.path.join(A, 'launchback_mark.png')},
                                         'layout': {'bg': '#0D0707', 'waveDark': '#0D0707', 'accent': '#E10600', 'needle': '#A58A8C'}})),
    ('S13', 'share_card', dict(words={'line1': 'Send this', 'pill': 'SHARE', 'with': 'to a', 'accent': 'creator', 'who': '', 'bar': 'friend', 'tail': ''}, watermark=WM, fineprint=FINE)),
]


def build(FX=(), first5=False, out_name='wv_tpl.json'):
    import fx as FXM
    p = Project()
    aeb.EASE_OVERRIDE = S.QUAD_OUT   # one ease family (gen/config.json `ease`); 2026-12-05: the user never said 'no quad_out'
    parts, t = [], 0.0
    for name, tpl, params in SHOTS:
        mod = importlib.import_module(f'library.templates.{tpl}')
        c = mod.build(p, name, **params)
        dur = mod.DUR_F * F
        parts.append((c, t, dur)); t += dur
    if first5: parts = parts[:5]; t = parts[-1][1] + parts[-1][2]
    if 'dof' in FX: FXM.scene_dof(parts)
    if 'texbg' in FX or 'texfg' in FX:
        from gen import tex
        plan = json.load(open(os.path.join(HERE, 'tex_plan.json')))
        for sc in plan['scenes'].values():
            if 'texbg' not in FX: sc.pop('bg', None)
            if 'texfg' not in FX: sc['fg'] = []
        tex.apply(parts, p, plan)
    if os.environ.get('WV_INVENTORY'): FXM.inventory(parts, os.path.join(HERE, 'scene_inventory.json'))
    m = p.comp('WV', dur=t)
    FXM.top_layers(m, p, FX, [t0 for _, t0, _ in parts][1:], t)
    for c, t0, dur in reversed(parts):
        L = m.precomp(c, t0, t0 + dur, start=t0, d3='dolly' in FX)
        FXM.scene_xform(m, L, t0, t0 + dur, FX)
    m.finalize()
    out = os.path.join(HERE, out_name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    p.dump(out)
    d = json.load(open(out)); FXM.post(d, FX); FXM.raw_params(d, [c.name for c, _, _ in parts]) if os.environ.get('WV_RAW') or FX else None; n = palette_swap.apply(d)
    txt = json.dumps(d).replace('KODAK PORTRA 400', 'LAUNCH.BACK 400').replace('earnera.co', 'launch.back')   # no third-party marks
    open(out, 'w').write(txt)
    from gen import params; params.dump()
    print(out, f'{t:.2f}s', 'recoloured', n)
    if out_name != 'wv_tpl.json': return
    json.dump({'names': [c.name for c, _, _ in parts], 'starts': [round(t0, 3) for _, t0, _ in parts], 'durs': [round(d_, 3) for _, _, d_ in parts]}, open(os.path.join(HERE, 'scenes.json'), 'w'))
    for c, t0, dur in parts: print(f'{c.name:5s} {t0:6.2f} {dur:5.2f}')


if __name__ == '__main__':
    # python3 build.py                      -> wv_tpl.json (the round-5 reel, no test effects)
    # python3 build.py fx=radial first5     -> fx/wv_radial.json ; fx=all -> every effect, full video
    a = sys.argv[1:]; tag = next((x[3:] for x in a if x.startswith('fx=')), '')
    FX = __import__('fx').ALL if tag == 'all' else tuple(t for t in tag.split(',') if t)
    if FX: build(FX, 'first5' in a, f'fx/wv_{tag.replace(",", "_")}.json')
    else: build()
