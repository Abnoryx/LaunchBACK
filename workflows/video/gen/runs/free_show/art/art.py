"""Every picture of free_show, drawn by code into <out>. usage: python3 gen/runs/free_show/art/art.py <out dir>   (TV: our library z_tv.png, regraded)"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); VID=os.path.abspath(os.path.join(HERE,'..','..','..','..')); sys.path.insert(0,HERE)
from paint import painting
O=sys.argv[1].rstrip('/')+'/'; os.makedirs(O,exist_ok=True); rng=np.random.default_rng(3); S=lambda im,n: im.save(O+n+'.png')
RED=(214,24,12); INK=(26,20,18); PAINT=dict(red=(206,30,20),blue=(48,98,168),ochre=(226,160,48),green=(66,120,66),pink=(240,170,160),white=(244,240,230))
B=lambda s: ImageFont.truetype('/home/user/tpl/fonts/helv/Helvetica-Bold.ttf',s); import glob
HF=[f for f in glob.glob(VID+'/engine/node_modules/@fontsource/patrick-hand/files/*latin-400*.woff*')+glob.glob('/home/user/tpl/fonts/**/*atrick*',recursive=True)]
def noise(w,h,s,amp): n=Image.fromarray((rng.random((max(2,h//s),max(2,w//s)))*255).astype('uint8')).resize((w,h),Image.BICUBIC); return (np.asarray(n)/255.-.5)*amp
I=lambda a: Image.fromarray(a.clip(0,255).astype('uint8'))
def shadowed(im,pad=60,blur=20,off=(14,20),op=120):
    c=Image.new('RGBA',(im.width+2*pad,im.height+2*pad),(0,0,0,0)); m=Image.new('L',c.size,0); m.paste(im.split()[3],(pad+off[0],pad+off[1])); m=m.filter(ImageFilter.GaussianBlur(blur)).point(lambda v:v*op//255)
    c.paste((40,24,12),(0,0),m); c.putalpha(m); c.alpha_composite(im,(pad,pad)); return c
def weave(w,h,base=(243,236,222)):
    a=np.zeros((h,w,3))+base; a+=((np.sin(np.arange(w)*2*np.pi/6)[None,:]+np.sin(np.arange(h)*2*np.pi/6)[:,None])*3.0)[...,None]; return a+(noise(w,h,60,8)+noise(w,h,260,10))[...,None]
def cover(cw,ch,part):   # which of the canvas is painted, with loose stroke ends
    M=Image.new('L',(cw,ch),0); d=ImageDraw.Draw(M); y1=int(ch*part)
    for _ in range(int(260*max(part,.2))):
        y=rng.integers(-20,max(1,y1-30)); x=rng.integers(-60,int(cw*.88)); L=rng.integers(int(cw*.2),int(cw*.5)); th=rng.integers(int(ch*.026),int(ch*.054))
        for q in range(th): o=rng.integers(0,int(cw*.055)+1); d.line([(x+o,y+q),(x+L-rng.integers(0,int(cw*.07)+1),y+q-L*.05)],fill=int(rng.integers(215,256)),width=1)
    if part>0: d.rectangle([int(cw*.037),int(ch*.028),int(cw*.963),int(ch*(part-.12 if part<1 else .972))],fill=255)
    m=np.asarray(M.filter(ImageFilter.GaussianBlur(1.1)))/255.; e=int(cw*.02); m=m.copy(); m[:,:e]=0; m[:,-e:]=0; m[:e]=0; m[-e:]=0; return m[...,None]
def canvas(p,part,cw=1230,ch=1440):
    b=weave(cw,ch); 
    if part>0: m=cover(cw,ch,part); b=b*(1-m)+(np.asarray(p.resize((cw,ch),Image.LANCZOS)).astype(float)*1.03)*m
    b[:, :3]*=.9; b[:, -4:]*=.84; b[-5:]*=.8; return I(b).convert('RGBA')
def wood(w,h,dark=1.,col=(176,122,72)):
    a=np.zeros((h,w,3))+col; g=noise(w,h,6,30); v=h>w; g=np.repeat(g.mean(0 if v else 1,keepdims=True)*2.2,h if v else w,0 if v else 1); a+=(g+noise(w,h,40,8))[...,None]; sh=1-.28*np.linspace(-1,1,w if v else h)**4; a*=(sh[None,:,None] if v else sh[:,None,None]); return I(a*dark).convert('RGBA')
def easel(cv):   # 1620x3000, canvas at (195,262)
    im=Image.new('RGBA',(1620,3000),(0,0,0,0))
    for ang,x in ((-3,190),(3,1290)): im.alpha_composite(wood(74,2960,.82).rotate(ang,expand=True,resample=Image.BICUBIC),(x-30,20))
    im.alpha_composite(wood(92,2990,.9),(764,8))
    if cv is not None:
        sh=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(sh).rectangle([210,290,1440,1730],fill=(50,30,15,150)); im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22))); im.alpha_composite(cv,(195,262))
    im.alpha_composite(wood(1400,74),(110,1696)); im.alpha_composite(wood(250,70),(685,205)); return im
def wall(w,h,window=True,mark=False):
    b=np.zeros((h,w,3))+[246,228,198]; b+=(noise(w,h,150,16)+noise(w,h,30,7)+noise(w,h,4,5))[...,None]
    if window:
        l=Image.new('L',(w,h),0); d=ImageDraw.Draw(l); k=w/832
        for i in range(2):
            for j in range(2):
                y0=(230+j*330)*k; x0=(-90+i*230)*k; d.polygon([(x0+.3*y0,y0),(x0+.3*y0+200*k,y0),(x0+.3*(y0+300*k)+200*k,y0+300*k),(x0+.3*(y0+300*k),y0+300*k)],fill=255)
        b*=(.80+.24*np.asarray(l.filter(ImageFilter.GaussianBlur(9*k)))[...,None]/255.)
    else: b*=.92
    return I(b)
def planks(w,h,n,col,splat=0,vert=True,dark=1.):
    im=Image.new('RGB',(w,h)); s=(w if vert else h)//n+1
    for i in range(n): c=np.array(col)*rng.uniform(.9,1.07); q=wood(s,h if vert else w,dark,tuple(c)) if vert else wood(w,s,dark,tuple(c)); im.paste(q.convert('RGB'),(i*s,0) if vert else (0,i*s))
    d=ImageDraw.Draw(im,'RGBA')
    for i in range(1,n): d.line([(i*s,0),(i*s,h)] if vert else [(0,i*s),(w,i*s)],fill=(50,28,14,170),width=5)
    for _ in range(splat):
        c=list(PAINT.values())[rng.integers(0,6)]; x,y=rng.integers(0,w),rng.integers(0,h); r=rng.integers(4,20); d.ellipse([x-r,y-r*.9,x+r,y+r*.9],fill=c+(225,))
        for _ in range(4): a=rng.uniform(0,6.3); q=rng.uniform(1.3,2.8)*r; z=r*rng.uniform(.1,.35); d.ellipse([x+np.cos(a)*q-z,y+np.sin(a)*q-z,x+np.cos(a)*q+z,y+np.sin(a)*q+z],fill=c+(225,))
    return im
def stroke(w,h,col,seed,taper=.5):   # one loaded brush stroke, bristle by bristle
    r=np.random.default_rng(seed); a=np.zeros((h,w,4),float); prof=np.interp(np.arange(h),np.linspace(0,h,24),r.normal(0,1,24)); st=np.clip(np.abs(np.linspace(-1,1,h))**3*70+18*np.abs(prof)+r.random(h)*12,0,w*.12); en=w-np.clip(np.abs(np.linspace(-1,1,h))**2*60+34*np.abs(np.roll(prof,7))+r.random(h)*w*.05,0,w*.3)
    for y in range(h):
        x0,x1=int(st[y]),int(en[y]); a[y,x0:x1,:3]=np.array(col)*(1+.09*prof[y])+r.normal(0,3); a[y,x0:x1,3]=255
        if r.random()<taper*.5: g=int(w*r.uniform(.72,.93)); a[y,g:x1,3]*=.0 if r.random()<.6 else .5
    a[:int(h*.06)]*=[1,1,1,.6]; return Image.fromarray(a.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(.7))
def brush():
    k=4; a=np.zeros((110*k,500*k,4)); cy=55*k
    for x in range(500*k):
        u=x/(500*k)
        if u<.60: h=(5+9*np.sin(min(1,(u+.03)/.60)*np.pi*.62)**1.5)*k; c=np.array([168,34,24]) if u>.03 else np.array([240,230,210])
        elif u<.74: h=(13+3*(u-.6)/.14)*k; c=np.array([196,192,186])*(.82 if abs((u-.63)%.045)<.006 else 1)
        else: q=(u-.74)/.26; h=(16+7*np.sin(min(q*1.5,1)*np.pi/2)-19*max(0,q-.35)**1.6/.65**1.6)*k; c=np.array([214,176,120]) if q<.42+.05*np.sin(x*.7) else np.array([214,24,12])
        h=max(h,1); ys=np.arange(int(cy-h),int(cy+h)); v=(ys-cy)/h; a[ys,x,:3]=np.clip(c[None]*(1.18-.55*np.abs(v+.35)**1.6)[:,None],0,255); a[ys,x,3]=255
    bri=rng.normal(0,14,(110*k,1)); z=int(.74*500*k); a[:,z:,:3]=np.clip(a[:,z:,:3]+bri[:,None],0,255)
    return Image.fromarray(a.astype('uint8'))
kinds=['lake','hills','sea','birch','desert']; main=painting('lake',11)
S(easel(canvas(main,.60)),'easel'); S(easel(canvas(main,1.)),'easel_full'); S(easel(None),'easel_empty'); S(easel(canvas(None,0)),'easel_blank'); S(shadowed(canvas(main,1.,820,960)),'cv_main'); S(shadowed(canvas(main,.8,820,960)),'cv_main80'); S(shadowed(canvas(None,0,1230,1440)),'cv_blank')
for i in range(8):
    p=painting(kinds[(i+1)%5],30+i,620,726,.8); S(shadowed(canvas(p,1.,620,726),40,14,(10,14)),f'cv{i}'); S(shadowed(canvas(p,(.42,.62,.3,.75,.5,.36,.66,.55)[i],620,726),40,14,(10,14)),f'ch{i}')
    if i<4: S(p,f'scr{i}')
wall(832,1476).save(O+'wall.png'); wall(1400,2300,True).resize((2800,4600)).save(O+'wall_big.png'); wall(1400,2000,False).resize((2800,4000)).save(O+'wall_plain.png')
w=wall(1080,1920,False); m=Image.new('L',w.size,0); ImageDraw.Draw(m).rectangle([236,420,844,1134],fill=255); m=m.filter(ImageFilter.GaussianBlur(5)); w=Image.composite(I(np.asarray(w).astype(float)*1.12+6),I(np.asarray(w).astype(float)*.86),m); d=ImageDraw.Draw(w,'RGBA')
d.ellipse([530,366,576,404],fill=(60,40,25,110)); d.ellipse([520,346,560,386],fill=(112,104,96)); d.ellipse([527,351,545,366],fill=(230,226,220)); w.resize((2160,3840),Image.BICUBIC).save(O+'wall_mark.png')
I(weave(2400,3400)).save(O+'cloth.png'); planks(2600,3400,9,(150,98,58),150,True,.95).save(O+'table.png'); S(shadowed(wood(3200,58,.9)),'shelf'); planks(2400,3400,13,(196,150,102),46,True,1.).save(O+'floor.png')
S(brush().resize((900,198),Image.LANCZOS),'brush_flat'); C=Image.new('RGBA',(500,433),(0,0,0,0)); b=brush().resize((560,123),Image.LANCZOS).rotate(38,expand=True,resample=Image.BICUBIC); C.alpha_composite(b.resize((int(b.width*433/b.height),433),Image.LANCZOS).crop((0,0,500,433))); S(C,'brush'); S(Image.new('RGBA',(8,8),(0,0,0,0)),'blank')
S(stroke(1000,250,RED,4),'st_button'); [S(stroke(1000,210,PAINT[c],21+i),'band_'+c) for i,c in enumerate(('red','blue','ochre'))]; S(stroke(900,40,RED,9),'st_line'); S(stroke(900,40,PAINT['blue'],12),'st_line_b')
for n,c in PAINT.items():   # paint pots from above
    k=3; q=Image.new('RGBA',(300*k,300*k),(0,0,0,0)); d=ImageDraw.Draw(q); e=lambda r,f,dx=0,dy=0: d.ellipse([(150-r+dx)*k,(150-r+dy)*k,(150+r+dx)*k,(150+r+dy)*k],fill=f)
    e(128,(150,146,140)); e(124,(214,210,202)); e(114,(128,124,118)); e(110,tuple(int(v*.72) for v in c)); e(106,c,2,4); hi=tuple(min(255,int(v*1.18+22)) for v in c); d.arc([70*k,72*k,228*k,230*k],195,268,fill=hi,width=9*k)
    for a in (40,170): x,y=150+119*np.cos(np.radians(a)),150+119*np.sin(np.radians(a)); d.ellipse([(x-9)*k,(y-6)*k,(x+9)*k,(y+6)*k],fill=c)
    S(shadowed(q.resize((300,300),Image.LANCZOS),40,14,(12,18)),'pot_'+n)
    f=Image.new('RGBA',(130*k,300*k),(0,0,0,0)); d=ImageDraw.Draw(f); d.ellipse([22*k,6*k,112*k,150*k],fill=c+(235,)); d.polygon([(30*k,90*k),(106*k,90*k),(92*k,185*k),(44*k,185*k)],fill=c+(235,)); d.rounded_rectangle([38*k,204*k,98*k,290*k],28*k,fill=c+(235,))
    for y in range(24,180,22): d.line([(20*k,y*k),(114*k,(y+6)*k)],fill=(0,0,0,0),width=4*k)
    S(f.resize((130,300),Image.LANCZOS),'foot_'+n)
t=Image.open(VID+'/library/assets/z_tv.png').convert('RGBA'); a=np.asarray(t).astype(float); L=(a[...,:3].max(-1)/255.)**.62; sat=(a[...,0]-a[...,1])/np.maximum(a[...,0],1); wd=np.stack([L*214+16,L*138+10,L*82+8],-1); gr=np.stack([L*236,L*226,L*206],-1); f=np.clip(sat*1.6,0,1)[...,None]; a[...,:3]=wd*f+gr*(1-f); a[985:,:,3]=0
y0,x0,y1,x1=392,104,866,632; t=Image.fromarray(a.clip(0,255).astype('uint8')); sm=Image.new('L',t.size,0); ImageDraw.Draw(sm).rounded_rectangle([x0,y0,x1,y1],96,fill=255); sm=sm.filter(ImageFilter.GaussianBlur(2))
def tv(p):
    q=t.copy(); z=Image.new('RGBA',t.size,(0,0,0,0)); pw,ph=x1-x0+1,y1-y0+1; s=max(pw/p.width,ph/p.height); pp=p.convert('RGB').resize((round(p.width*s),round(p.height*s)),Image.LANCZOS); o=(pp.height-ph)//4; pp=pp.crop(((pp.width-pw)//2,o,(pp.width-pw)//2+pw,o+ph)); g=np.asarray(pp).astype(float); yy,xx=np.mgrid[-1:1:ph*1j,-1:1:pw*1j]; g*=(1.06-.34*(xx**4+yy**4)/1.4)[...,None]; g[::4]*=.93; g+=np.clip(1-np.hypot(xx+.55,yy+.62)*2.4,0,1)[...,None]*46; z.paste(I(g),(x0,y0)); q.paste(z,(0,0),sm); b=Image.new('RGBA',t.size,(0,0,0,0)); d=ImageDraw.Draw(b); [d.rounded_rectangle(r,k,fill=(58,34,20)) for r,k in (([33,330,846,936],24),([90,930,792,964],6),([112,960,172,1000],3),([708,960,766,1000],3))]; b.alpha_composite(q); return b   # solid body: the dark parts of the picture are see-through
for i,p in enumerate([main]+[painting(kinds[i+1],60+i) for i in range(4)]): S(tv(p),f'tv{i}')
g=Image.new('RGB',(1056,948),(246,240,228)); d=ImageDraw.Draw(g); d.ellipse([44,40,164,160],fill=RED); d.rounded_rectangle([196,60,520,92],16,fill=(60,48,42)); d.rounded_rectangle([196,112,420,136],12,fill=(190,176,158))   # the viewer's own page: small canvases in three columns
for i in range(6): q=Image.open(O+f'cv{i}.png').convert('RGBA').crop((40,40,660,766)).resize((322,377)); g.paste(q.convert('RGB'),(22+(i%3)*345,196+(i//3)*392))
S(g.convert('RGBA'),'page'); S(tv(g),'tv_page')
g=Image.new('RGB',(1056,948),(186,30,20)); d=ImageDraw.Draw(g); [d.polygon([(528,474),(528+1200*np.cos(k*np.pi/12),474+1200*np.sin(k*np.pi/12)),(528+1200*np.cos((k+.5)*np.pi/12),474+1200*np.sin((k+.5)*np.pi/12))],fill=(206,44,30)) for k in range(24)]
d.text((528,300),'ARE THE',font=B(120),fill=(250,238,214),anchor='mm'); d.text((528,490),'SHOW',font=B(235),fill=(250,238,214),anchor='mm'); S(tv(g),'tv_title')
def paper(w,h): b=np.zeros((h,w,3))+[252,247,236]; b+=(noise(w,h,90,8)+noise(w,h,3,4))[...,None]; return I(b).convert('RGBA')
def plan(a,b,rows):   # a class plan: his in s12, the viewer's own in s16
    p=paper(820,1060); d=ImageDraw.Draw(p); d.rectangle([0,0,820,250],fill=RED); d.text((410,86),a,font=B(118),fill=(255,250,240),anchor='mm'); d.text((410,186),b,font=B(88),fill=(255,250,240),anchor='mm')
    for i,(s,c) in enumerate(zip(rows,('blue','white','green','red'))):
        y=350+i*170; col=PAINT[c] if c!='white' else (150,160,196); d.ellipse([70,y-44,158,y+44],fill=col); d.text((114,y+2),str(i+1),font=B(52),fill=(255,250,240),anchor='mm'); d.text((200,y+2),s,font=B(66),fill=INK,anchor='lm'); d.line([(70,y+84),(750,y+84)],fill=(214,202,182),width=3)
    return shadowed(p,60,20)
S(plan('PAINTING','CLASS',('Sky','Mountains','Trees','Your own')),'sheet'); S(plan('YOUR','CLASS',('Lesson one','Lesson two','Lesson three','Lesson four')),'sheet_you')
fs=Image.new('RGBA',(1500,240),(0,0,0,0)); ImageDraw.Draw(fs).ellipse([120,60,1380,180],fill=(50,30,15,120)); S(fs.filter(ImageFilter.GaussianBlur(26)),'floor_shadow')
m=Image.new('RGBA',(860,520),(0,0,0,0)); d=ImageDraw.Draw(m); d.rounded_rectangle([0,0,859,519],26,fill=(150,30,20)); d.rounded_rectangle([26,26,833,493],16,outline=(244,226,196),width=7); q=np.asarray(m).astype(float); q[...,:3]+=(noise(860,520,3,26))[...,None]; m=I(q); d=ImageDraw.Draw(m); d.text((430,190),'PAINTING',font=B(132),fill=(250,240,220),anchor='mm'); d.text((430,336),'CLASS',font=B(132),fill=(250,240,220),anchor='mm'); f=Image.new('RGBA',(980,520),(0,0,0,0)); d=ImageDraw.Draw(f); [d.line([(x0,y),(x1,y+int(rng.integers(-5,6)))],fill=(236,220,190),width=7) for y in range(16,512,15) for x0,x1 in ((62,6),(918,974))]; f.alpha_composite(m,(60,0)); S(shadowed(f,60,16,(8,10)),'mat')
k=3; h=Image.new('L',(360*k,330*k),0); d=ImageDraw.Draw(h); tt=np.linspace(0,2*np.pi,200); d.polygon([((180+10.2*16*np.sin(u)**3)*k,(150-10.2*(13*np.cos(u)-5*np.cos(2*u)-2*np.cos(3*u)-np.cos(4*u)))*k) for u in tt],fill=255); sk=stroke(360*k,330*k,RED,21,.0); q=np.asarray(sk).copy(); q[...,3]=np.asarray(h); im=Image.fromarray(q); q=np.asarray(im).astype(float); q[...,:3]=np.array(RED)+np.repeat(noise(4,330*k,14,40).mean(1)[:,None],360*k,1)[...,None]; S(I(q).resize((360,330),Image.LANCZOS),'heart')
pl=Image.new('RGBA',(1300,980),(0,0,0,0)); q=planks(1300,980,1,(202,150,94),0,False).convert('RGBA'); mm=Image.new('L',(1300,980),0); d=ImageDraw.Draw(mm); d.ellipse([20,40,1280,940],fill=255); d.ellipse([560,740,940,1180],fill=0); d.ellipse([930,660,1060,790],fill=0); q.putalpha(mm.filter(ImageFilter.GaussianBlur(2))); d=ImageDraw.Draw(q)
for (x,y),c in zip(((210,520),(300,300),(520,190),(760,170),(990,270),(1110,470)),PAINT.values()):
    for j in range(5): r=84-j*13; ox,oy=rng.integers(-14,15,2); d.ellipse([x-r+ox,y-r*.82+oy,x+r+ox,y+r*.82+oy],fill=tuple(int(np.clip(v*(.86+.08*j),0,255)) for v in c))
S(shadowed(q,60,22),'palette'); print(len(os.listdir(O)),'files')
