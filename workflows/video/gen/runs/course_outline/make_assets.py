"""Flat props for course_outline (ours, generated in code; no third-party marks). Illustrative content is labelled 'example'."""
from PIL import Image, ImageDraw, ImageFont
import os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'library', 'assets')
FONT = '/home/user/tpl/fonts/coolvetica_rg.ttf'; FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
f = lambda p, s: ImageFont.truetype(p, s); RED = (225, 6, 0)
# prop A: 'the path' product card (one tip -> the whole path, in order)
W, H = 540, 960; c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
d.rounded_rectangle([0, 0, W - 1, H - 1], 44, fill=(240, 238, 232, 255))
d.text((W // 2, 150), 'THE PATH', font=f(FONT, 104), fill=(20, 20, 20), anchor='mm')
for i, t in enumerate(['01  Start here', '02  The basics', '03  Your first win', '04  Next level']):
    y = 290 + i * 100; d.rounded_rectangle([50, y, W - 50, y + 74], 18, fill=(255, 255, 255), outline=(210, 206, 198), width=3)
    d.text((76, y + 37), t, font=f(FONT, 42), fill=RED if i == 0 else (40, 40, 40), anchor='lm')
mk = Image.open(os.path.join(A, 'launchback_mark.png')).convert('RGBA'); mk.thumbnail((150, 150)); c.alpha_composite(mk, ((W - mk.size[0]) // 2, 720))
d.text((W // 2, 895), 'launch.back', font=f(FONT, 44), fill=(20, 20, 20), anchor='mm'); c.save(os.path.join(A, 'co_path_card.png'))
# doc 1: a course outline built from the questions people ask (example)
doc = Image.new('RGB', (1128, 893), 'white'); d = ImageDraw.Draw(doc)
d.text((40, 40), 'Course outline (example)', font=f(FB, 58), fill='black')
d.text((40, 125), 'Built from the questions your audience asks most.', font=f(FR, 30), fill=(70, 70, 70))
for i, t in enumerate(['Lesson 1: where do I start?', 'Lesson 2: what do I need?', 'Lesson 3: the first project', 'Lesson 4: common mistakes', 'Lesson 5: getting better fast', 'Lesson 6: your next step']):
    d.text((70, 215 + i * 70), f'{i + 1}.  ' + t.split(': ', 1)[1].capitalize(), font=f(FR, 38), fill='black')
d.rectangle([40, 700, 1088, 706], fill=RED); d.text((40, 740), 'One path, in order. Not one tip at a time.', font=f(FB, 36), fill='black')
doc.save(os.path.join(A, 'co_outline_doc.png'))
# doc 2: comments (labelled example)
doc = Image.new('RGB', (1128, 893), 'white'); d = ImageDraw.Draw(doc)
d.text((40, 40), 'Comments (example)', font=f(FB, 58), fill='black')
for i, t in enumerate(['Can you teach this?', 'Where do I even start?', 'Do you have a course?', 'Saving this!', 'Please do a full tutorial']):
    y = 160 + i * 140; d.ellipse([40, y, 120, y + 80], fill=(215, 215, 215)); d.rounded_rectangle([150, y + 6, 150 + 230, y + 30], 10, fill=(225, 225, 225))
    d.text((150, y + 46), t, font=f(FR, 40), fill='black')
doc.save(os.path.join(A, 'co_comments_doc.png')); print('ok')
