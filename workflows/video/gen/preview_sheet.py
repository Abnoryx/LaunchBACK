"""Approval sheet: last frame of every scene, before / after textures, with a legend naming each texture and where it is used.
usage: python3 gen/preview_sheet.py <run dir>   (needs fx/last/Sn.png untextured + fx/prev/Sn.png textured + tex_plan.json + scene_inventory.json)"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
R = sys.argv[1]; ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'library', 'assets')
plan = json.load(open(f'{R}/tex_plan.json'))['scenes']; inv = json.load(open(f'{R}/scene_inventory.json'))
FNT = lambda s, b=False: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
W, H, LW = 360, 640, 560; cards = []
for s, sp in plan.items():
    rows = []
    if sp.get('texture') is not False:
        if sp.get('bg'): rows.append(('BACKGROUND', sp['bg']))
        for e in sp.get('fg', []):
            L = next(x for x in inv[s]['layers'] if x['i'] == e['layer']); rows.append((f"{L['name']}" + (f"  \"{L['text']}\"" if L.get('text') else ''), e))
    card = Image.new('RGB', (W * 4 + LW + 70, max(H, 150 + 135 * len(rows)) + 100), (22, 22, 24)); d = ImageDraw.Draw(card)
    d.text((14, 10), f'{s}  -  last frame', font=FNT(22, True), fill='white')
    for k, (lab, f) in enumerate([('BEFORE - settled', 'mid/B'), ('AFTER - settled', 'mid/T'), ('BEFORE - last frame', 'base/'), ('AFTER - last frame', 'prev/')]):
        x = 10 + k * (W + 10); d.text((x, 44), lab, font=FNT(14, True), fill=(255, 120, 100) if 'AFTER' in lab else (180, 180, 180))
        fn = f'{R}/fx/{f}_{s}.png' if f.startswith('mid') else f'{R}/fx/{f}{s}.png'
        card.paste(Image.open(fn).convert('RGB').resize((W, H)), (x, 66))
    x0 = W * 4 + 50; y = 66
    for lab, e in rows:
        d.text((x0, y), lab[:44], font=FNT(15, True), fill='white')
        th = Image.open(f"{ASSETS}/{e['tex']}").convert('RGB'); th.thumbnail((110, 110)); card.paste(th, (x0, y + 24))
        anim = e.get('anim'); info = [e['tex'].replace('tex_tl_', 'texturelabs: ').replace('.jpg', ''), f"blend {e.get('blend', 'class default')}", f"scale {e.get('scale', 100)}%" + (f"  disp {e['disp']}px" if 'disp' in e else ''), f"animated every {anim['step']}f" if anim else 'static']
        for k, t in enumerate(info): d.text((x0 + 122, y + 26 + k * 20), t, font=FNT(14), fill=(210, 210, 210))
        y += 135
    if not rows: d.text((x0, y), 'NO TEXTURE (Opus: ' + sp.get('why', '')[:60] + ')', font=FNT(15), fill='white')
    cards.append(card); card.save(f'{R}/fx/prev/sheet_{s}.png')
print(len(cards), 'cards')
