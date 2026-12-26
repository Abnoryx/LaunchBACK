import sys, json
sys.path.insert(0,'/home/user/LaunchBACK/workflows/video')
from library import aeb, style as S, palette_swap
from library.aeb import Project
from library.templates import hero_word as H
aeb.EASE_OVERRIDE=S.QUAD_OUT
S.PALETTES['night']=dict(S.PALETTES['red'],accent='#FF2A1F',accent_dark='#F4EEE6',ink='#14100F',ink_soft='#F4EEE6',paper='#14100F',white='#FFFFFF')
S.paper=lambda proj,c,a,b,color=None: c.footage(proj.still('night.png',1080,1920),a,b)
p=Project()
H.build(p,'S1',palette='night',words=dict(kicker='every',hero='JANUARY',q1='your',q2='followers ask',sub1='the same',sub2='question'),
  prop=dict(file='car_sign.png',w=1024,h=688,scale=85),finish={'film':False},layout={'hero_size':318,'sub1':[385,1028,582],'sub2':[385,1153,582],'q_scale':78,'q2':[655,1119,-264]})
p.dump('/tmp/look/s1.json'); d=json.load(open('/tmp/look/s1.json')); palette_swap.apply(d); json.dump(d,open('/tmp/look/s1.json','w'))
print(d['comps'][0].keys(), [ (c['name'],c.get('dur')) for c in d['comps']])
