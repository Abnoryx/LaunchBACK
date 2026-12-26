from PIL import Image, ImageDraw, ImageFilter
import numpy as np
Image.MAX_IMAGE_PIXELS=None
O='/tmp/look3/assets/'; rng=np.random.default_rng(3)
def noise(w,h,s,amp):
    n=Image.fromarray((rng.random((max(2,h//s),max(2,w//s)))*255).astype('uint8')).resize((w,h),Image.BICUBIC); return (np.asarray(n)/255.-.5)*amp
# studio wall: warm cream plaster, soft window light from the left, wooden floorline
W,H=832,1476
b=np.zeros((H,W,3))+[246,228,198]; b+=(noise(W,H,120,16)+noise(W,H,24,7)+noise(W,H,3,5))[...,None]
yy,xx=np.mgrid[0:H,0:W]; light=np.zeros((H,W))
for k in range(2):
    for j in range(2):
        u=xx-0.30*yy; x0=-90+k*230; y0=230+j*330
        light=np.maximum(light,((u>x0)&(u<x0+200)&(yy>y0)&(yy<y0+300))*1.)
l=Image.fromarray((light*255).astype('uint8')).filter(ImageFilter.GaussianBlur(9)); b*=(0.80+0.24*np.asarray(l)[...,None]/255.)
Image.fromarray(b.clip(0,255).astype('uint8')).save(O+'wall.png')
# easel + canvas (1620x2025), the painting is only part done
im=Image.new('RGBA',(1620,3000),(0,0,0,0)); 
def wood(w,h,dark=1.):
    a=np.zeros((h,w,3))+[176,122,72]; a+=(np.repeat(noise(w,max(h//40,2),4,46),40,0)[:h] if h>w else np.repeat(noise(max(w//40,2),h,4,46),40,1)[:,:w])[...,None] if False else 0
    g=noise(w,h,6,30)
    if h>w: g=np.repeat(g.mean(0,keepdims=True)*2.2,h,0)
    else: g=np.repeat(g.mean(1,keepdims=True)*2.2,w,1)
    a+=g[...,None]; e=np.linspace(-1,1,w if h>w else h); sh=1-.28*e**4
    a*=(sh[None,:,None] if h>w else sh[:,None,None]); return Image.fromarray((a*dark).clip(0,255).astype('uint8')).convert('RGBA')
for ang,x in ((-3,190),(3,1290)):
    leg=wood(74,2960,.82).rotate(ang,expand=True,resample=Image.BICUBIC); im.alpha_composite(leg,(x-30,20))
im.alpha_composite(wood(92,2990,.9),(764,8))
cw,ch=1230,1440; cv=np.zeros((ch,cw,3))+[243,236,222]; t=(np.sin(np.arange(cw)*2*np.pi/6)[None,:]+np.sin(np.arange(ch)*2*np.pi/6)[:,None])*3.2; cv+=t[...,None]; cv+=noise(cw,ch,60,7)[...,None]
p=Image.open('/tmp/look3/src/paint.png').convert('RGB'); pw,ph=p.size; r=cw/ch; x0=0; w=int(ph*r); x0=min(x0,pw-w); p=p.crop((x0,0,x0+w,ph)).resize((cw,ch),Image.LANCZOS)
pa=np.asarray(p).astype(float)*1.03; pa+=t[...,None]*.8
# brushed edge: painted from the top, strokes run out towards the bottom
m=np.zeros((ch,cw)); M=Image.new('L',(cw,ch),0); d=ImageDraw.Draw(M)
for i in range(230):
    y=rng.integers(-20,int(ch*.60)); x=rng.integers(-60,cw-120); L=rng.integers(260,620); th=rng.integers(38,78); 
    for q in range(th): 
        o=rng.integers(0,70); d.line([(x+o,y+q+0.0),(x+L-rng.integers(0,90),y+q-L*.05)],fill=int(rng.integers(215,256)),width=1)
d.rectangle([46,40,cw-46,int(ch*.50)],fill=255); M=M.filter(ImageFilter.GaussianBlur(1.1)); m=np.asarray(M)/255.; m[:, :26]=0; m[:, -26:]=0; m[:22]=0
out=cv*(1-m[...,None])+pa*m[...,None]; c=Image.fromarray(out.clip(0,255).astype('uint8')).convert('RGBA')
sh=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(sh).rectangle([210,290,210+cw,290+ch],fill=(50,30,15,150)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)))
im.alpha_composite(c,(195,262)); im.alpha_composite(wood(1400,74),(110,262+ch-6)); im.alpha_composite(wood(250,70),(685,205)); im.save(O+'easel.png')
# paint brush, 500x433, red paint on the tip
S=4; B=Image.new('RGBA',(500*S,110*S),(0,0,0,0)); a=np.zeros((110*S,500*S,4)); cy=55*S
for x in range(500*S):
    u=x/(500*S)
    if u<.60: h=(5+9*np.sin(min(1,(u+.03)/.60)*np.pi*.62)**1.5)*S; col=np.array([168,34,24]) if u>.03 else np.array([240,230,210])
    elif u<.74: h=(13+3*(u-.6)/.14)*S; col=np.array([196,192,186])*(.82 if abs((u-.63)%.045)<.006 else 1)
    else: q=(u-.74)/.26; h=(16+7*np.sin(min(q*1.5,1)*np.pi/2)-19*max(0,q-.35)**1.6/.65**1.6)*S; col=np.array([214,176,120]) if q<.42+.05*np.sin(x*.7) else np.array([226,30,14])
    h=max(h,1); ys=np.arange(int(cy-h),int(cy+h)); v=(ys-cy)/h; sh=1.18-.55*np.abs(v+.35)**1.6
    a[ys,x,:3]=np.clip(col[None]*sh[:,None]+(rng.normal(0,1,len(ys))*0)[:,None],0,255); a[ys,x,3]=255
bri=rng.normal(0,14,(110*S,1)); a[:,int(.74*500*S):,:3]=np.clip(a[:,int(.74*500*S):,:3]+bri[:,None],0,255)
B=Image.fromarray(a.astype('uint8')).resize((560,123),Image.LANCZOS).rotate(38,expand=True,resample=Image.BICUBIC)
C=Image.new('RGBA',(500,433),(0,0,0,0)); C.alpha_composite(B.resize((int(B.width*433/B.height),433),Image.LANCZOS).crop((0,0,500,433))); C.save(O+'brush.png')
Image.new('RGBA',(8,8),(0,0,0,0)).save(O+'blank.png')
