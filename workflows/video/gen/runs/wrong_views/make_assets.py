"""wrong_views: our two counter cards (drawn in code, no third-party marks): '1,000,000 views' struck through in red, and '100 right people'."""
from PIL import Image, ImageDraw, ImageFont
import os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'library', 'assets')
FONT = '/home/user/tpl/fonts/coolvetica_rg.ttf'
W, H = 540, 960
RED = (225, 6, 0, 255)


def card(num, label, fill, strike, out):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], 44, fill=(240, 238, 232, 255))
    size = 160
    while ImageFont.truetype(FONT, size).getlength(num) > W - 90: size -= 4
    f = ImageFont.truetype(FONT, size)
    d.text((W // 2, 300), num, font=f, fill=(20, 20, 20, 255) if not strike else (120, 118, 112, 255), anchor='mm')
    if strike:
        d.line([(50, 345), (W - 50, 255)], fill=RED, width=16)
    d.rounded_rectangle([60, 430, W - 60, 446], 8, fill=(200, 196, 188, 255))
    d.rounded_rectangle([60, 430, 60 + int((W - 120) * fill), 446], 8, fill=RED)
    d.text((W // 2, 520), label, font=ImageFont.truetype(FONT, 54), fill=(80, 78, 72, 255), anchor='mm')
    mk = Image.open(os.path.join(A, 'launchback_mark.png')).convert('RGBA'); mk.thumbnail((190, 190))
    im.alpha_composite(mk, ((W - mk.size[0]) // 2, 640))
    d.text((W // 2, 880), 'launch.back', font=ImageFont.truetype(FONT, 46), fill=(20, 20, 20, 255), anchor='mm')
    im.save(os.path.join(A, out)); print('wrote', out)


card('1,000,000', 'views', 0.97, True, 'wv_counter_million.png')
card('100', 'right people', 1.0, False, 'wv_counter_hundred.png')
card('1,000,000', '0 sales', 0.97, True, 'wv_counter_zero.png')
card('+240', 'saves', 0.85, False, 'wv_counter_saves.png')
