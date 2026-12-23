"""Text widths with the engine's own font files (mirrors engine/text.js FONT_MAP for the fonts the templates use), so a build can
keep replaced words inside the room the template gave the original words (user, 2026-11-28: 'overlapping stuff', 'holder larger than
the stuff inside'). width(font_ps, size, text) -> px at 100% layer scale; fit(...) -> the font size that keeps the new text no wider."""
import os
from functools import lru_cache
from PIL import ImageFont
VID = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); NM = os.path.join(VID, 'node_modules')
TPL = '/home/user/tpl/fonts'
IT = f'{NM}/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2'
INTER = f'{NM}/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'
W = {'Thin': 100, 'ExtraLight': 200, 'Light': 300, 'Regular': 400, 'Medium': 500, 'Semibold': 600, 'SemiBold': 600, 'Bold': 700,
     'ExtraBold': 800, 'Heavy': 800, 'Black': 900}


def face(ps):
    """PostScript name -> (file, variable weight or None, size scale)."""
    if ps.startswith(('SFProDisplay-', 'SFProText-', 'SFProRounded-')): return IT, W.get(ps.split('-', 1)[1], 500), 0.975
    if ps.startswith('Helvetica-Bold'): return f'{TPL}/helv/Helvetica-Bold.ttf', None, 1
    if ps in ('Helvetica', 'Helvetica-Oblique'): return f'{TPL}/helv/Helvetica.ttf', None, 1
    if ps.startswith(('Coolvetica-HeavyComp', 'CoolveticaHv', 'Helvetica-Compressed')): return f'{NM}/@fontsource/league-gothic/files/league-gothic-latin-400-normal.woff2', None, 1
    if ps.startswith('HelveticaNow') and 'Black' in ps: return INTER, 900, 1
    if ps.startswith('HelveticaNow') and 'Bold' in ps: return INTER, 800, 1
    if ps.startswith(('InkFree', 'BradleyHand')): return f'{NM}/@fontsource/patrick-hand/files/patrick-hand-latin-400-normal.woff2', None, 1
    # joker set (mirrors engine/text.js): Newscrash and Goudy Stout are drawn all-caps
    if ps.startswith('Newscrash'): return f'{NM}/@fontsource/montserrat/files/montserrat-latin-900-normal.woff2', None, 1
    if ps.startswith('GoudyStout'): return f'{NM}/@fontsource/holtwood-one-sc/files/holtwood-one-sc-latin-400-normal.woff2', None, 1
    if ps.startswith('TuskerGrotesk-') and ps[14:15] not in '123': return f'{NM}/@fontsource/anton/files/anton-latin-400-normal.woff2', None, 1
    if ps.startswith('TimesNewRoman'): return f'{NM}/@fontsource/tinos/files/tinos-latin-400-normal.woff2', None, 1
    return INTER, 400, 1


@lru_cache(None)
def _font(path, wght, px):
    f = ImageFont.truetype(path, px)
    if wght: f.set_variation_by_axes([wght])
    return f


def width(ps, size, text):
    """Widest line of `text` (lines split on \\r or \\n) in px at 100% layer scale."""
    if ps.startswith(('Newscrash', 'GoudyStout')): text = text.upper()
    path, wght, k = face(ps); f = _font(path, wght, max(1, round(size * k * 4)))   # measure at 4x, then scale back
    return max((f.getlength(ln) for ln in text.replace('\r', '\n').split('\n')), default=0) / 4


def fit(ps, size, old, new, tol=1.08, floor=0.5):
    """Font size for `new` so it is no wider than `old` was (within tol). Never grows text; never shrinks below floor * size."""
    wo, wn = width(ps, size, old), width(ps, size, new)
    if not wo or not wn or wn <= wo * tol: return size
    return round(size * max(floor, wo * tol / wn), 2)
