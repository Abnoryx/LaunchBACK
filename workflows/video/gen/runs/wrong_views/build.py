"""wrong_views: the 13 'psych' scenes (follow_needle removed from the library 2026-12-04; needle_solo carries the CTA) in original order, our words/props.
usage (from workflows/video): python3 gen/runs/wrong_views/build.py -> gen/runs/wrong_views/wv_tpl.json (comp 'WV'). Original eases kept (user: no quad_out)."""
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
    ('S1', 'hero_word', dict(words={'kicker': 'Ever', 'hero': 'WONDER', 'q1': 'why', 'q2': 'a million', 'sub1': 'views changed', 'sub2': 'nothing'},
                             prop={'file': 'wv_counter_million.png', 'w': 540, 'h': 960, 'scale': 105})),
    ('S2', 'disc_brain', dict(words={'kicker': "it's called", 'term': 'VANITY', 'term_accent': 'metrics'}, definition='',
                              banner={'left_num': '', 'left_word': 'vanity', 'right_num': '', 'right_word': 'metrics', 'l1': '', 'l2': '', 'r1': '', 'r2': ''},
                              prop={'model': 'brain_side.glb', 'scale': 94, 'ry': (-12.0, 12.0)})),
    ('S3', 'word_panel', dict(words={'a': 'Views', 'b': 'from the', 'panel': 'wrong', 'big': 'PEOPLE'}, layout={'plate': '#F3E7E5'})),
    ('S4', 'hand_flame', dict(words={'small': "don't buy,", 'big': "don't stay"}, hand={'poses': [('hand_rim_open_red.png', 752, 1344, [330, 330]), ('hand_rim_mid_red.png', 752, 1344, [316, 322]),
                                                                                         ('hand_rim_pinch_red.png', 752, 1344, [300, 330])], 'times': [10, 14]})),
    ('S5', 'word_prop_pop', dict(words={'brand': 'Big', 'small': 'numbers', 'label': 'look great', 'l1': 'until you', 'l2': "check who's", 'accent': 'watching'},
                                 fineprint=FINE, watermark=WM, prop={'model': 'phone.glb', 'scale': 78, 'ry': 25}, prop_tint=False, hand=HAND)),
    ('S6', 'brand_box', dict(words={'brand': 'WRONG', 'tagline': 'crowd', 'tags': 'likes\nfollows\nvanishes', 'tag_box': 'will', 'over': 'like', 'side': 'follow', 'marker': 'vanish'},
                             fineprint=FINE, prop={'model': 'm_cloche.glb', 'scale': 110, 'ry0': 25, 'rx': 6},
                             swaps=[(('still', 'wv_counter_million.png', 540, 960, 20, 0.0), 50)], swap_pos=[[760, 1150]],
                             swap_ease=(S.QUAD_IN, S.QUAD_OUT), idle_turn=8.0)),
    ('S7', 'calendar_flip', dict(pages=[1, 2, 3, 4, 5], words={'brand': 'right', 'gives': 'save it,', 'nights': 'share it,', 'end': 'come', 'end_small': 'back'}, doc='graph_paper.png',
                                 prop={'file': 'wv_counter_hundred.png', 'w': 540, 'h': 960, 'width': 200})),
    ('S8', 'statement_flip', dict(words={'line': "That's the", 'accent': 'audience', 'small': 'that', 'big': 'builds you'},
                                  watermark=WM, fineprint=FINE, scan=['fh_scan_card.png'])),
    ('S9', 'dark_docs', dict(words={'a': 'A', 'b': 'hundred', 'c': 'right', 'd': 'people'}, watermark=WM, fineprint=FINE,
                              docs=('m_ledger.png', 'wv_counter_hundred.png'))),
    ('S10', 'brain_collage', dict(words={'amp': '', 'line': 'beat a million', 'small': 'wrong', 'accent': 'ones', 'label': ''},
                                  ring='A MILLION WRONG ONES  A MILLION WRONG ONES  ', watermark=WM, fineprint=FINE)),
    ('S11', 'flythrough_words', dict(words={'a': 'Stop counting', 'b': 'views', 'c_small': 'count the', 'c_accent': 'right ones'}, layout={'bg': '#0D0707'})),
    ('S12', 'needle_solo', dict(words={'cta': 'Follow to', 'accent': 'grow', 'small': 'real', 'big': 'Fans'}, watermark=WM, fineprint=FINE,
                                 needle={'assets': {'plate': os.path.join(A, 'needle_plate_red.png'), 'logo': os.path.join(A, 'launchback_mark.png')},
                                         'layout': {'bg': '#0D0707', 'waveDark': '#0D0707', 'accent': '#E10600', 'needle': '#A58A8C'}})),
    ('S13', 'share_card', dict(words={'line1': 'Send this', 'pill': 'SEND', 'with': 'to a', 'accent': 'creator', 'who': '', 'bar': 'friend', 'tail': ''}, watermark=WM, fineprint=FINE)),
]


def build():
    p = Project()
    aeb.EASE_OVERRIDE = None   # keep each template's own eases (user, 2026-12-04: no quad_out)
    parts, t = [], 0.0
    for name, tpl, params in SHOTS:
        mod = importlib.import_module(f'library.templates.{tpl}')
        c = mod.build(p, name, **params)
        dur = mod.DUR_F * F
        parts.append((c, t, dur)); t += dur
    m = p.comp('WV', dur=t)
    for c, t0, dur in reversed(parts):
        m.precomp(c, t0, t0 + dur, start=t0)
    m.finalize()
    out = os.path.join(HERE, 'wv_tpl.json')
    p.dump(out)
    d = json.load(open(out)); n = palette_swap.apply(d)
    txt = json.dumps(d).replace('KODAK PORTRA 400', 'LAUNCH.BACK 400').replace('earnera.co', 'launch.back')   # no third-party marks
    open(out, 'w').write(txt)
    print(out, f'{t:.2f}s', 'recoloured', n)
    json.dump({'names': [c.name for c, _, _ in parts], 'starts': [round(t0, 3) for _, t0, _ in parts], 'durs': [round(d_, 3) for _, _, d_ in parts]}, open(os.path.join(HERE, 'scenes.json'), 'w'))
    for c, t0, dur in parts: print(f'{c.name:5s} {t0:6.2f} {dur:5.2f}')


if __name__ == '__main__':
    build()
