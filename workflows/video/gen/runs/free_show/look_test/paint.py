from PIL import Image, ImageDraw, ImageFilter
import numpy as np
rng=np.random.default_rng(11); W,H=1230,1440
im=Image.new('RGB',(W,H)); a=np.zeros((H,W,3)); y=np.linspace(0,1,H)[:,None]
def mix(stops):
    t=np.linspace(0,1,H); return np.stack([np.interp(t,[s[0] for s in stops],[s[1][k] for s in stops]) for k in range(3)],1)[:,None,:]
a[:]=mix([(0,(52,92,150)),(.18,(120,160,196)),(.33,(246,196,142)),(.44,(250,222,176)),(1,(70,110,130))]); im=Image.fromarray(a.astype('uint8')); d=ImageDraw.Draw(im)
def ridge(pts,rough,seed):
    r=np.random.default_rng(seed); xs=np.arange(0,W+8,6); ys=np.interp(xs,[p[0] for p in pts],[p[1] for p in pts])
    n=sum(np.interp(xs,np.linspace(0,W,k),r.normal(0,rough*14/k,k)) for k in (14,34,80)); return list(zip(xs,ys+n))
for _ in range(26):
    x,yy=rng.integers(0,W),rng.integers(120,430); w=rng.integers(90,260); d.ellipse([x-w,yy-22,x+w,yy+22],fill=(255,226-rng.integers(0,40),200))
r1=ridge([(0,560),(260,430),(430,500),(700,215),(930,470),(1230,380)],26,2); d.polygon(r1+[(W,900),(0,900)],fill=(92,104,146))
for (x,yy) in r1[::1]:          # snow on the light side
    if yy<520: 
        L=(560-yy)*rng.uniform(.25,.85); d.line([(x,yy+2),(x+L*.35,yy+L)],fill=(248,240,238) if (int(x)//52)%2 else (196,206,230),width=9)
r2=ridge([(0,690),(300,620),(640,680),(960,600),(1230,660)],18,5); d.polygon(r2+[(W,930),(0,930)],fill=(64,96,104))
d.rectangle([0,800,W,1160],fill=(112,150,176))
ref=im.crop((0,440,W,800)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(7)); im.paste(Image.blend(ref,Image.new('RGB',ref.size,(70,110,140)),.32),(0,800)); d=ImageDraw.Draw(im)
for _ in range(60): yy=rng.integers(810,1150); x=rng.integers(0,W); d.line([(x,yy),(x+rng.integers(60,240),yy)],fill=(226,214,200),width=3)
def pine(x,b,h,c):
    for k in range(int(h/9)):
        u=k/(h/9); w=(4+h*.24*u)*(1+.25*rng.normal()); yy=b-h+u*h
        for s in (-1,1): d.polygon([(x,yy-10),(x+s*w,yy+12+rng.integers(0,8)),(x,yy+9)],fill=tuple(int(v*(1.35 if s<0 else .8)*rng.uniform(.85,1.15)) for v in c))
d.polygon(ridge([(0,1060),(330,1130),(700,1210),(1230,1090)],10,8)+[(W,H),(0,H)],fill=(74,96,46))
for x,b,h in sorted([(60,1130,470),(170,1180,560),(290,1200,380),(1150,1150,520),(1040,1190,410),(945,1200,270),(395,1215,250)],key=lambda t:t[1]): pine(x,b,h,(38,66,46))
for _ in range(900): x=rng.integers(0,W); yy=rng.integers(1190,H); d.line([(x,yy),(x+rng.integers(-9,9),yy-rng.integers(14,44))],fill=[(112,130,52),(156,146,62),(62,88,44),(190,84,44)][rng.choice(4,p=[.42,.24,.3,.04])],width=5)
# repaint in brush strokes that follow the local shapes
base=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(int); out=im.filter(ImageFilter.GaussianBlur(5)); g=np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(6))).astype(float); gy,gx=np.gradient(g); d=ImageDraw.Draw(out)
for size,n in ((26,5200),(13,17000),(6,26000)):
    xs=rng.integers(0,W,n); ys=rng.integers(0,H,n)
    for x,yy in zip(xs,ys):
        m=np.hypot(gx[yy,x],gy[yy,x]); 
        if size==6 and m<1.4: continue
        t=np.arctan2(gx[yy,x],-gy[yy,x]) if m>.6 else rng.normal(0,.16); L=size*rng.uniform(1.4,3); c=base[yy,x]+rng.normal(0,9)
        dx,dy=np.cos(t)*L/2,np.sin(t)*L/2
        for o,s in ((-.3,.90),(0,1.0),(.3,1.10)):
            ox,oy=-np.sin(t)*size*o,np.cos(t)*size*o; d.line([(x-dx+ox,yy-dy+oy),(x+dx+ox,yy+dy+oy)],fill=tuple(int(np.clip(v*s,0,255)) for v in c),width=max(2,int(size*.36)))
out.save('/tmp/look3/src/paint.png')
