import sys, colorsys
sys.path.insert(0,'/home/user/LaunchBACK/workflows/video')
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
A='library/assets/'; O='/tmp/look/assets/'
im=Image.open(A+'car.png').convert('RGBA'); a=np.asarray(im).copy(); rgb=a[...,:3].astype(int)
r,g,b=rgb[...,0],rgb[...,1],rgb[...,2]
m=(g>r+12)&(g>b+12)                      # green paint -> brand red, same light and dark
lo=np.minimum(r,b); a[...,0]=np.where(m,np.clip(g*1.35,0,255),r); a[...,1]=np.where(m,lo*0.55,g); a[...,2]=np.where(m,lo*0.5,b)
al=a[...,3].astype(float); print('alpha mid', al[300,400:700:60]); from scipy import ndimage as N; body=N.binary_fill_holes(al>150); keep=N.binary_erosion(body,iterations=2); keep[600:]=False; a[...,3]=np.where(keep,255,al).astype('uint8')
dk=np.where(m,0,1)*np.where(rgb.max(-1)<90,1,0)*keep; a=a.astype(float); a[...,:3]=np.where(dk[...,None]>0,14+a[...,:3]*2.4,a[...,:3]); a=np.clip(a,0,255).astype('uint8')
car=Image.fromarray(a.astype('uint8'))
s=4; sign=Image.new('RGBA',(190*s,120*s),(0,0,0,0)); d=ImageDraw.Draw(sign)
d.rounded_rectangle([10*s,8*s,180*s,100*s],16*s,fill=(225,6,0,255),outline=(255,255,255,255),width=5*s); d.rectangle([40*s,100*s,150*s,112*s],fill=(25,22,22,255))
import glob
f=[x for x in glob.glob('/home/user/tpl/fonts/**/*',recursive=True)+glob.glob('node_modules/@fontsource/**/*',recursive=True) if 'elv' in x and 'old' in x]
print(f[:3]); 
F=ImageFont.truetype([x for x in f if x.lower().endswith(('ttf','otf'))][0] if [x for x in f if x.lower().endswith(('ttf','otf'))] else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',84*s)
d.text((95*s,53*s),'?',font=F,fill=(255,255,255,255),anchor='mm')
sign=sign.resize((266,168),Image.LANCZOS)
c=Image.new('RGBA',car.size,(0,0,0,0)); c.alpha_composite(sign,(430,56)); c.alpha_composite(car); c.save(O+'car_sign.png')
W,H=1080,1920; y=np.linspace(0,1,H)[:,None]; x=np.linspace(0,1,W)[None,:]
glow=np.exp(-((y-.70)/.13)**2)*np.exp(-((x-.5)/.7)**2)
base=np.zeros((H,W,3)); base+=np.array([16,12,13]); base+=glow[...,None]*np.array([120,16,8]); base[int(H*.70):]*=np.linspace(.62,.25,H-int(H*.70))[:,None,None]
rng=np.random.default_rng(1); base+=rng.normal(0,2.2,(H,W,1)); Image.fromarray(np.clip(base,0,255).astype('uint8')).save(O+'night.png')
