"""Fit real pictures (public-domain museum scans, CC0 photos) to the exact size of the footage they replace."""
import json, os, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageOps
H='/tmp/ph/hi/'; S='/home/user/tpl/lib/sells/assets/'; O='/tmp/v2/red/'
F='/home/user/LaunchBACK/workflows/video/library/assets/fonts/'
def cover(p,w,h,cx=.5,cy=.5,z=1.0):
    im=(Image.open(p) if isinstance(p,str) else p).convert('RGB'); return ImageOps.fit(im,(w,h),Image.LANCZOS,0,(cx,cy)) if z==1 else zoom(im,w,h,cx,cy,z)
def zoom(im,w,h,cx,cy,z):
    a=w/h; iw,ih=im.size; cw,ch=(iw,iw/a) if iw/ih<a else (ih*a,ih); cw/=z; ch/=z
    x=min(max(cx*iw-cw/2,0),iw-cw); y=min(max(cy*ih-ch/2,0),ih-ch); return im.resize((w,h),Image.LANCZOS,box=(x,y,x+cw,y+ch))
def blue(p,o,forced=False):   # greens of the set -> blue (swap G and B), alpha kept
    im=Image.open(p).convert('RGBA'); a=np.array(im); g=a[...,1].astype(int); m=(g>a[...,0].astype(int)+6)&(g>=a[...,2]) if not forced else np.ones(g.shape,bool)
    b=a.copy(); b[...,1],b[...,2]=a[...,2],a[...,1]; a[m]=b[m]; Image.fromarray(a).save(O+o); return O+o
# TV with a landscape playing on its real screen (perspective-mapped, glass reflections kept on top)
def tv():
    im=Image.open('/tmp/ph/wm/Televisor_Portátil_Portland_RP-09_(1970).jpg').convert('RGB').resize((1981,1287),Image.LANCZOS)
    k=1981/400; quad=[(52*k,42*k),(263*k,70*k),(266*k,226*k),(52*k,214*k)]
    return im,quad
def warp(src,quad,size):
    w,h=src.size; A=[];B=[]
    for (X,Y),(x,y) in zip(quad,[(0,0),(w,0),(w,h),(0,h)]):
        A+= [[X,Y,1,0,0,0,-x*X,-x*Y],[0,0,0,X,Y,1,-y*X,-y*Y]]; B+=[x,y]
    c=np.linalg.solve(np.array(A,float),np.array(B,float)); return src.transform(size,Image.PERSPECTIVE,c,Image.BICUBIC)

# --- the pictures
L=lambda i:H+f'{i}.jpg'
# --- TV
im=Image.open('/tmp/ph/tv.jpg').convert('RGB'); q=[(232,292),(1268,338),(1222,1052),(258,1022)]
src=cover(L(76571),1200,820,.45,.5,1.12); src=ImageEnhance.Color(ImageEnhance.Brightness(src).enhance(1.5)).enhance(1.35)
w=np.asarray(warp(src,q,im.size)).astype(np.float32); m=Image.new('L',(im.size[0]//2,im.size[1]//2),0)
ImageDraw.Draw(m).polygon([(x/2,y/2) for x,y in q],fill=255); m=m.filter(ImageFilter.GaussianBlur(30)).point(lambda v:max(0,min(255,int((v-100)*3.2)))).filter(ImageFilter.GaussianBlur(5)).resize(im.size)
b=np.asarray(im).astype(np.float32); refl=np.clip(b-95,0,255)*.55; al=np.asarray(m).astype(np.float32)[...,None]/255
scan=(1-.10*(np.arange(im.size[1])%6<3))[:,None,None]; tvp=np.clip(b*(1-al)+(np.clip(w*scan+14,0,255)+refl)*al,0,255).astype(np.uint8)
t=Image.fromarray(tvp); 
br=t.crop((1560,1045,1712,1135)); t.paste(br.filter(ImageFilter.GaussianBlur(14)),(1560,1045))   # maker's name off
t.save('/tmp/v2/tv_full.png'); mk=Image.new('L',im.size,0); d=ImageDraw.Draw(mk)
d.polygon([(22,130),(40,95),(80,86),(1880,208),(1935,225),(1955,265),(1925,600),(1880,905),(1862,985),(1836,1170),(1800,1196),(1460,1210),(120,1214),(80,1195),(68,1140),(30,500)],fill=255)
d.line([(706,118),(712,48),(735,33),(1290,72),(1303,95),(1285,160)],fill=255,width=30,joint='curve')
mk=mk.filter(ImageFilter.GaussianBlur(2)); t.putalpha(mk); t.save(O+'tv_cut.png')
sq=Image.new('RGBA',(1024,1024),(0,0,0,0)); tt=t.crop((0,20,1981,1230)); tt=tt.resize((660,round(660*1210/1981)),Image.LANCZOS); sq.alpha_composite(tt,(182,(1024-tt.size[1])//2)); sq.save(O+'s_1914.png')
# --- board, mat, paper -> blue
blue(S+'idea board.png','b_54.png'); blue(S+'board.jpg','b_1407.png',True)
# --- polaroid: the painter with his palette
a=cover(L(110661),1050,1050,.42,.30,1.0); a=ImageEnhance.Brightness(a).enhance(1.6); a.save(O+'s_1429.png')
# --- book: real landscape cover
bk=Image.new('RGB',(1538,2175),(246,232,200)); pc=cover(L(90048),1538,1020,.62,.55); pc=ImageEnhance.Brightness(pc).enhance(1.35); bk.paste(pc,(0,1155))
# mat: navy base, warm cream lines, maker's text off
a=np.asarray(Image.open(S+'board.jpg').convert('RGB')).astype(np.float32); ln=np.clip((a[...,0]-25)/130,0,1)[...,None]; lum=(a.mean(-1)/75)[...,None]
o=(np.array([30,74,158])*np.clip(lum,.6,1.4))*(1-ln)+np.array([224,206,170])*ln; o=o.clip(0,255).astype(np.uint8); mi=Image.fromarray(o); W_,H_=mi.size
for x0,y0,x1,y1 in ((.045,.065,.20,.155),(.86,.055,.965,.105),(.80,.945,.99,.99)):
    b=tuple(int(v*k) for v,k in zip((x0,y0,x1,y1),(W_,H_,W_,H_))); ImageDraw.Draw(mi).rectangle(b,fill=(30,74,158))
mi.save(O+'b_1407.png')
bb=np.asarray(Image.open(S+'idea board.png').convert('RGBA')).astype(np.float32).copy(); l=bb[...,:3].mean(-1,keepdims=True); gr=(bb[...,1]>bb[...,0]+6)
bb[...,:3][gr]=(np.array([.34,.62,1.20])*l)[gr]; Image.fromarray(bb.clip(0,255).astype(np.uint8)).save(O+'b_54.png')
# loose print of a painting, where the banknote flew
mo=Image.open(S+'money_PNG3524 (1).png').convert('RGBA'); print('money bbox',mo.getchannel('A').getbbox())
pr=Image.new('RGB',(1000,720),(243,239,230)); pr.paste(cover(L(64715),940,660),(30,30)); pr=pr.convert('RGBA').resize((500,360),Image.LANCZOS)
c=Image.new('RGBA',(500,433),(0,0,0,0)); r=pr.resize((440,317),Image.LANCZOS).rotate(34,Image.BICUBIC,expand=True); r.thumbnail((500,433),Image.LANCZOS); c.alpha_composite(r,((500-r.width)//2,(433-r.height)//2)); c.save(O+'s_267.png')
# book cover type
f=lambda s:ImageFont.truetype('/home/user/tpl/fonts/coolvetica_compressed_rg.ttf',s)
d=ImageDraw.Draw(bk)
def line(t,y,w,fill):
    s=100
    while d.textlength(t,font=f(s+5))<w: s+=5
    d.text((bk.width/2,y),t,font=f(s),fill=fill,anchor='mm'); return s
print(line('PAINTING',345,1300,(20,34,74)),line('CLASSES',835,1300,(176,24,18)))
sp=np.asarray(bk).astype(np.float32); sp[:,:46]*=.72; sp[:,46:56]*=1.12; Image.fromarray(sp.clip(0,255).astype(np.uint8)).save(O+'s_1409.png')
# newspaper headline
nw=Image.open(S+'f1f3e9e07658e1fd741f6b3be42d7506.jpg').convert('RGB'); print(nw.size)

d=ImageDraw.Draw(nw)
def bw(im): return ImageOps.autocontrast(im.convert('L'),1).convert('RGB')
def wipe(x0,y0,x1,y1): nw.paste(nw.crop((44,1190,44+4,1194)).resize((1,1)).resize((x1-x0,y1-y0)),(x0,y0)); d.rectangle((x0,y0,x1,y1),fill=(233,233,230))
hv=lambda s,b='Helvetica-Bold':ImageFont.truetype(f'/home/user/tpl/fonts/helv/{b}.ttf',s); K=(18,18,18)
wipe(44,120,1154,342); d.text((600,232),'FREE PAINTING SHOW',font=ImageFont.truetype('/home/user/tpl/fonts/coolvetica_compressed_rg.ttf',235),fill=K,anchor='mm')
wipe(44,356,1154,420); d.text((600,388),'EVERY WEEK ON PUBLIC TV',font=hv(48),fill=K,anchor='mm')
nw.paste(bw(cover(L(94127),718,638)),(44,426)); nw.paste(bw(cover(L(68388),374,268,.6,.5)),(780,426))
wipe(40,1072,770,1145); d.text((46,1110),'Paint along at home',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',46),fill=K,anchor='lm')
wipe(778,740,1156,808); d.text((782,775),'On air tonight',font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',42),fill=K,anchor='lm')
nw.save(O+'s_218.png')
# portraits: real oil paintings, 2x2 grid with thin white frames, every cell changes on its own beat (like the footage it replaces)
FC={110661:(.55,.17,2.3),14650:(.52,.27,1.9),14655:(.5,.33,2.5),15708:(.5,.35,1.9),16600:(.5,.25,2.1),24684:(.55,.2,2.4),27307:(.56,.2,2.8),44775:(.62,.28,2.6),
    69003:(.5,.32,1.9),80607:(.45,.42,1.35),862:(.5,.35,1.8),864:(.5,.3,1.5),94840:(.5,.3,2.0),94841:(.62,.2,3.0)}
def face(i,w,h,k=1.0):
    cx,cy,z=FC[i]; im=cover(L(i),w,h,cx,cy,z*k); a=np.asarray(im).astype(np.float32); m=a.mean()
    a*=min(2.1,max(.6,92/m)); yy,xx=np.mgrid[0:h,0:w]; v=(1-.5*np.clip(((xx/w-.5)**2+(yy/h-.42)**2)*2.2,0,1))*np.clip(np.minimum(yy/h/.12,(1-yy/h)/.30),.12,1); return Image.fromarray((a*v[...,None]).clip(0,255).astype(np.uint8))
if __name__=='__main__':
    ids=[69003,110661,80607,15708,14655,864,16600,14650,27307,94840,24684,44775,862,94841]
    cw,ch=354,634; cells=[(4,4),(362,4),(4,642),(362,642)]; N=288; ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','24','-i','-','-c:v','libx264','-crf','14','-g','12','-pix_fmt','yuv420p',O+'s_959.mp4'],stdin=subprocess.PIPE)
    F_={i:face(i,cw,ch) for i in ids}
    small={i:F_[i].resize((175,315),Image.LANCZOS) for i in ids}
    og=next(S+x['name'] for x in json.load(open('/home/user/tpl/lib/sells/templates/shot_09.json'))['template']['params']['footage'] if str(x['id'])=='959')
    raw=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',og,'-vf','scale=72:128,format=gray','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,128,72).astype(int)
    df=np.abs(np.diff(raw,axis=0)).mean((1,2)); flips={0}|{k+1 for k,v in enumerate(df) if v>12}; print('flip frames',sorted(flips)[:24],'of',len(raw)); step=-1
    for n in range(N):
        fr=Image.new('RGB',(720,1280),(225,225,225))
        step+=n in flips
        if n<31:
            for c,(x,y) in enumerate(cells): fr.paste(F_[ids[(c+5*step)%len(ids)]],(x,y))
        else:   # like the clip: the wall splits into a crowd at frame 31
            for c in range(16): fr.paste(small[ids[(c*3+c//4+5*step)%len(ids)]],(4+(c%4)*179,4+(c//4)*319))
        ff.stdin.write(fr.tobytes())
    ff.stdin.close(); ff.wait()
    sh=Image.new('RGB',(177*14,317)); [sh.paste(F_[i].resize((177,317)),(177*k,0)) for k,i in enumerate(ids)]; sh.save('/tmp/v2/faces.jpg')
    # poster tiles
    cover(L(68388),1920,1080).save(O+'s_1698.png'); im=Image.new('RGB',(720,1280),(225,225,225))
    for c,(x,y) in enumerate(cells): im.paste(F_[ids[c]],(x,y))
    im.save(O+'s_1692.png'); cover(L(110661),720,1280,.42,.4,1.25).save(O+'s_1690.png'); cover(L(62393),720,1280,.65,.45,1.1).save(O+'s_1696.png')
    cover(L(151108),720,1280).save(O+'s_1700.png'); tvs=Image.open('/tmp/v2/tv_full.png').convert('RGB').crop((0,60,1981,1174)); ImageEnhance.Brightness(cover(tvs,736,414)).enhance(1.45).save(O+'s_1694.png')
    og=next(S+x['name'] for x in json.load(open('/home/user/tpl/lib/sells/templates/shot_16.json'))['template']['params']['footage'] if str(x['id'])=='1686')
    raw=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',og,'-vf','scale=72:128,format=gray','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,128,72).astype(int)
    df=np.abs(np.diff(raw,axis=0)).mean((1,2)); flips={0}|{k+1 for k,v in enumerate(df) if v>14}; print('1686 flips',sorted(flips)[:30],'of',len(raw)); step=-1
    pics=[ImageEnhance.Brightness(cover(L(i),720,1280,cx,cy,z)).enhance(1.35) for i,cx,cy,z in ((57163,.5,.4,1),(110661,.42,.3,1.1),(4783,.6,.5,1),(80607,.45,.42,1),(90048,.6,.5,1),(62393,.6,.4,1),(43145,.35,.4,1),(151108,.5,.4,1),(81545,.42,.5,1),(68388,.6,.5,1))]
    ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','30','-i','-','-c:v','libx264','-crf','14','-g','12','-pix_fmt','yuv420p',O+'s_1686.mp4'],stdin=subprocess.PIPE)
    for n in range(len(raw)):
        step+=n in flips; ff.stdin.write(pics[step%len(pics)].tobytes())
    ff.stdin.close(); ff.wait()
    cover(L(16823),720,1280,.6,.5).save(O+'s_1656.png')

g=np.asarray(Image.open(S+'grunge.jpg').convert('L').resize((2120,1414))).astype(np.float32); Image.fromarray((g[...,None]*np.array([.50,.78,1.45])).clip(0,255).astype(np.uint8)).save(O+'s_1092.png')
# film-frame photos: maker's print off, our handle on (same as the 9 Dec reel)
n=7
a=np.array(Image.open(S+'7b5fa151219f73421cdf5def86583fba (1).jpg').convert('RGB')); w=a.shape[1]; b=int(w*.11); a[:,:b]=8; a[:,w-b:]=8; Image.fromarray(a).save(O+'s_1652.png')
fr=Image.open(S+'camera winder frame.jpg').convert('RGB'); d=ImageDraw.Draw(fr); ft=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',17)
for x0,y0,x1,y1 in ((10,122,190,148),(325,122,500,148),(270,1140,452,1166)): d.rectangle([x0,y0,x1,y1],fill=(0,0,0)); d.text((x0+4,y0+3),'LAUNCH.BACK 400',font=ft,fill=(235,235,235))
fr.save(O+'s_467.png')

# --- the other nine scenes
S9=Image.open('/tmp/v2/red/tv_cut.png').convert('RGBA'); S9=S9.crop(S9.getbbox()); S9.thumbnail((590,590),Image.LANCZOS)
c=Image.new('RGBA',(600,600),(0,0,0,0)); c.alpha_composite(S9,((600-S9.width)//2,(600-S9.height)//2)); c.save(O+'s_458.png')
VID='/home/user/LaunchBACK/workflows/video/'; mark=Image.open(VID+'library/assets/launchback_mark.png').convert('RGBA'); mark=mark.crop(mark.getbbox())
for o,w,k in (('s_mark.png',512,.7),('s_1914b.png',1024,.55)):
    q=mark.copy(); q.thumbnail((int(w*k),)*2,Image.LANCZOS); c=Image.new('RGBA',(w,w),(0,0,0,0)); c.alpha_composite(q,((w-q.width)//2,(w-q.height)//2)); c.save(O+o)
fr=Image.open(S+'7b5fa151219f73421cdf5def86583fba (1).jpg').convert('RGB'); a=np.array(fr); on=(a[:,80:108].max(2)>60).any(1); ys=np.where(on)[0]
runs=[]   # printed film-brand name on the left band -> ours, same place and colour
for y in ys:
    if runs and y-runs[-1][1]<30: runs[-1][1]=y
    else: runs.append([y,y])
for y0,y1 in runs:
    if y1-y0<120: continue
    xs=np.where((a[y0:y1+1,75:115].max(2)>60).any(0))[0]+75; col=tuple(int(v) for v in np.median(a[y0:y1+1,75:115][a[y0:y1+1,75:115].max(2)>150],axis=0)); print('film name',y0,y1,xs[0],xs[-1],col)
    a[y0-3:y1+4,75:115]=0; f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',60); w=int(f.getlength('LAUNCH.BACK 400')); t=Image.new('RGB',(w,64)); ImageDraw.Draw(t).text((0,0),'LAUNCH.BACK 400',font=f,fill=col); t=t.crop(t.getbbox())
    t=t.resize((y1-y0,xs[-1]-xs[0]+1),Image.LANCZOS).rotate(90,expand=True); im=Image.fromarray(a); im.paste(t,(int(xs[0]),int(y0))); a=np.array(im)
Image.fromarray(a).save(O+'s_947.png')
im=cover(L(90333),720,1280,.505,.46,1.22); a=np.asarray(im).astype(np.float32)/255; l=a@np.array([.3,.59,.11],np.float32); lo,hi=np.percentile(l,[2,99.2]); a=((a-lo)/(hi-lo)).clip(0,1); l=((l-lo)/(hi-lo)).clip(0,1)
t=l*l*(3-2*l); a=a*(t/np.maximum(l,.02))[...,None]*.5+a*.5   # more contrast, own colours kept, blue in the shadows
a=a*np.array([.80,.80,1.0],np.float32)*(.35+.65*l[...,None])+l[...,None]**.6*np.array([.07,.17,.62],np.float32)*.95+np.array([.015,.025,.10],np.float32)
yy,xx=np.mgrid[0:1280,0:720].astype(np.float32); v=1-.55*np.clip(np.hypot((xx-370)/520,(yy-560)/760)-.45,0,1); v*=np.interp(yy,[0,230,300,420,520,1280],[1,.72,.62,.72,1,1])
Image.fromarray(((a*v[...,None]).clip(0,1)*255).astype(np.uint8)).save(O+'s_1674.png')
p=cover(L(110661),600,600,.56,.13,2.1); mk=Image.new('L',(2400,2400),0); ImageDraw.Draw(mk).ellipse([0,0,2399,2399],fill=255); p=ImageEnhance.Brightness(p).enhance(1.45); p.putalpha(mk.resize((600,600),Image.LANCZOS)); p.save(O+'s_713.png')
from PIL import ImageSequence
g=Image.open(S+'ec065b89d758f757fc2de597612648d2.gif'); fr=[]
for f in ImageSequence.Iterator(g):
    h=np.array(f.convert('RGB').convert('HSV')); m=(h[...,1]>64); h[...,0][m]=157; fr.append(Image.fromarray(h,'HSV').convert('RGB'))
fr[0].save(O+'b_745.gif',save_all=True,append_images=fr[1:],loop=0,duration=g.info.get('duration',40),disposal=2)
lg=np.asarray(Image.open(S+'line graph.jpg').convert('RGB')).astype(np.float32); l=lg@np.array([.3,.59,.11],np.float32); l=l/np.percentile(l,90)*250   # graph paper in our blue light
Image.fromarray((l[...,None]*np.array([.74,.85,.97],np.float32)).clip(0,255).astype(np.uint8)).save(O+'b_624.jpg',quality=93)
