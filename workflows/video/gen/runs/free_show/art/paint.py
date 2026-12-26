"""Our own little landscapes, painted in brush strokes. painting(kind, seed, W, H) -> PIL image. No photo or artist's work in here."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
SKY = dict(dusk=[(0,(52,92,150)),(.18,(120,160,196)),(.33,(246,196,142)),(.46,(250,222,176)),(1,(250,222,176))],
           day=[(0,(86,146,196)),(.45,(206,226,226)),(1,(214,230,226))], fire=[(0,(94,52,92)),(.2,(206,84,72)),(.38,(246,168,82)),(.5,(252,214,130)),(1,(252,214,130))],
           grey=[(0,(120,140,158)),(.45,(214,216,212)),(1,(220,220,214))], mint=[(0,(70,140,150)),(.4,(190,220,196)),(1,(240,232,190))])
def ridge(r,W,pts,rough):
    xs=np.arange(0,W+8,6); ys=np.interp(xs,[p[0] for p in pts],[p[1] for p in pts]); return list(zip(xs,ys+sum(np.interp(xs,np.linspace(0,W,k),r.normal(0,rough*14/k,k)) for k in (14,34,80))))
def pine(d,r,x,b,h,c):
    for k in range(int(h/9)):
        u=k/(h/9); w=(4+h*.24*u)*(1+.25*r.normal()); y=b-h+u*h
        for s in (-1,1): d.polygon([(x,y-10),(x+s*w,y+12+r.integers(0,8)),(x,y+9)],fill=tuple(int(np.clip(v*(1.35 if s<0 else .8)*r.uniform(.85,1.15),0,255)) for v in c))
def painting(kind,seed,W=1230,H=1440,strokes=1.):
    """kind: lake | hills | sea | birch | desert"""
    r=np.random.default_rng(seed); sky={'lake':'dusk','hills':'fire','sea':'day','birch':'grey','desert':'mint'}[kind]; st=SKY[sky]; t=np.linspace(0,1,H); w0,h0=1230,1440; big=(w0,h0)
    a=np.zeros((h0,w0,3)); t=np.linspace(0,1,h0); a[:]=np.stack([np.interp(t,[s[0] for s in st],[s[1][k] for s in st]) for k in range(3)],1)[:,None,:]; im=Image.fromarray(a.astype('uint8')); d=ImageDraw.Draw(im); X=lambda *p: [(x*w0,y*h0) for x,y in p]; low=lambda q: q+[(w0,h0),(0,h0)]
    cl={'dusk':(255,214,200),'fire':(255,190,120),'day':(252,252,248),'grey':(236,236,232),'mint':(255,240,214)}[sky]
    for _ in range(24): x,y=r.integers(0,w0),r.integers(90,440); w=r.integers(90,260); d.ellipse([x-w,y-24,x+w,y+24],fill=tuple(int(c-r.integers(0,30)) for c in cl))
    if kind=='lake':
        q=ridge(r,w0,X((0,.39),(.21,.30),(.35,.35),(.57,.15),(.76,.33),(1,.26)),26); d.polygon(low(q),fill=(92,104,146))
        for x,y in q[::1]:
            if y<520: L=(560-y)*r.uniform(.25,.85); d.line([(x,y+2),(x+L*.35,y+L)],fill=(248,240,238) if (int(x)//52)%2 else (196,206,230),width=9)
        d.polygon(low(ridge(r,w0,X((0,.48),(.24,.43),(.52,.47),(.78,.42),(1,.46)),18)),fill=(64,96,104)); d.rectangle([0,800,w0,1160],fill=(112,150,176))
        ref=im.crop((0,440,w0,800)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(7)); im.paste(Image.blend(ref,Image.new('RGB',ref.size,(70,110,140)),.32),(0,800)); d=ImageDraw.Draw(im)
        for _ in range(60): y=r.integers(810,1150); x=r.integers(0,w0); d.line([(x,y),(x+r.integers(60,240),y)],fill=(226,214,200),width=3)
        d.polygon(low(ridge(r,w0,X((0,.74),(.27,.78),(.57,.84),(1,.76)),8)),fill=(74,96,46))
        for x,b,h in sorted([(60,1130,470),(170,1180,560),(290,1200,380),(1150,1150,520),(1040,1190,410),(945,1200,270),(395,1215,250)],key=lambda q:q[1]): pine(d,r,x,b,h,(38,66,46))
        g=(1190,[(112,130,52),(156,146,62),(62,88,44),(190,84,44)])
    elif kind=='hills':
        d.ellipse([760,470,930,640],fill=(255,240,190))
        for y,c in ((.42,(170,92,96)),(.52,(142,78,72)),(.62,(112,84,52)),(.73,(150,112,44)),(.86,(96,92,40))): d.polygon(low(ridge(r,w0,X(*[(k/4,y+r.uniform(-.05,.05)) for k in range(5)]),10)),fill=c)
        for _ in range(9): x=r.integers(0,w0); pine(d,r,x,1100+r.integers(0,160),r.integers(120,300),(70,60,34))
        g=(1130,[(196,150,58),(160,112,44),(120,104,44),(206,90,40)])
    elif kind=='sea':
        d.rectangle([0,620,w0,h0],fill=(44,110,132))
        for y in range(640,1180,34): d.line([(x,y+10*np.sin(x/90.+y)) for x in range(0,w0+20,20)],fill=(206,230,226) if r.random()<.5 else (70,146,160),width=int(5+(y-600)/50))
        d.polygon(low(ridge(r,w0,X((0,.80),(.4,.86),(1,.80)),6)),fill=(220,192,142)); d.polygon(X((.62,.46),(.76,.24),(.80,.24),(1,.34),(1,.5)),fill=(92,82,86)); g=(1340,[(214,184,130),(232,210,164)])
    elif kind=='birch':
        d.polygon(low(ridge(r,w0,X((0,.55),(.5,.5),(1,.56)),16)),fill=(150,104,56)); d.polygon(low(ridge(r,w0,X((0,.8),(.5,.76),(1,.82)),8)),fill=(170,112,44))
        for _ in range(1500): x,y=r.integers(0,w0),r.integers(120,900); q=r.integers(8,22); d.ellipse([x,y,x+q,y+q],fill=[(224,150,40),(206,96,34),(238,184,72),(176,70,34)][r.integers(0,4)])
        for x in (120,330,610,860,1090):
            w=r.integers(26,46); d.polygon([(x,0),(x+w,0),(x+w*1.3,1230),(x-w*.3,1230)],fill=(234,230,220))
            for _ in range(26): y=r.integers(0,1200); d.line([(x,y),(x+r.integers(8,w),y+3)],fill=(60,54,50),width=5)
        g=(1180,[(206,126,40),(170,88,34),(228,170,66)])
    else:
        d.polygon(low(ridge(r,w0,X((0,.5),(.14,.5),(.18,.32),(.40,.31),(.45,.5),(.7,.52),(.73,.40),(.88,.39),(.92,.52),(1,.52)),5)),fill=(188,96,62)); d.polygon(low(ridge(r,w0,X((0,.60),(.5,.57),(1,.62)),10)),fill=(222,154,92)); d.polygon(low(ridge(r,w0,X((0,.78),(.5,.82),(1,.74)),10)),fill=(200,128,70))
        for x,b,h in ((210,1190,330),(980,1240,420)): d.rounded_rectangle([x,b-h,x+58,b],28,fill=(70,112,70)); d.rounded_rectangle([x+70,b-h*.7,x+108,b-h*.3],18,fill=(78,122,76)); d.rectangle([x+40,b-h*.38,x+90,b-h*.3],fill=(70,112,70))
        g=(1250,[(214,150,84),(120,130,70),(232,178,110)])
    for _ in range(900): x=r.integers(0,w0); y=r.integers(g[0],h0); d.line([(x,y),(x+r.integers(-9,9),y-r.integers(14,44))],fill=g[1][r.integers(0,len(g[1]))],width=5)
    base=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(int); out=im.filter(ImageFilter.GaussianBlur(5)); L=np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(6))).astype(float); gy,gx=np.gradient(L); d=ImageDraw.Draw(out)
    for size,n in ((26,5200),(13,17000),(6,26000)):
        xs=r.integers(0,w0,int(n*strokes)); ys=r.integers(0,h0,int(n*strokes))
        for x,y in zip(xs,ys):
            m=np.hypot(gx[y,x],gy[y,x])
            if size==6 and m<1.4: continue
            th=np.arctan2(gx[y,x],-gy[y,x]) if m>.6 else r.normal(0,.16); l=size*r.uniform(1.4,3); c=base[y,x]+r.normal(0,9); dx,dy=np.cos(th)*l/2,np.sin(th)*l/2
            for o,s in ((-.3,.90),(0,1.0),(.3,1.10)): ox,oy=-np.sin(th)*size*o,np.cos(th)*size*o; d.line([(x-dx+ox,y-dy+oy),(x+dx+ox,y+dy+oy)],fill=tuple(int(np.clip(v*s,0,255)) for v in c),width=max(2,int(size*.36)))
    if (W,H)!=big: s=max(W/w0,H/h0); out=out.resize((round(w0*s),round(h0*s)),Image.LANCZOS); x0=(out.width-W)//2; out=out.crop((x0,out.height//2-H//2,x0+W,out.height//2-H//2+H))
    return out
