"""free_show: every scene of the reel. The bought set gives the camera rigs and scene lengths; pictures, words and action are ours.
usage (from workflows/video): python3 gen/runs/free_show/build.py <art dir> <out dir>   -> <out>/sNN.json + manifest.json. Needs /home/user/tpl."""
import copy, json, os, subprocess, sys
HERE=os.path.dirname(os.path.abspath(__file__)); VID=os.path.abspath(os.path.join(HERE,'..','..','..')); sys.path.insert(0,VID)
from PIL import Image
from library import aeb, style as ST
from library.aeb import Project, K, CENTER, LEFT, fx, reveal
from extract.aep_template import set_eases
A,OUT=[os.path.abspath(x) for x in sys.argv[1:3]]; os.makedirs(OUT,exist_ok=True); Q=ST.EASE_GRAPHS['quad_out']; E=(.2,.6,.3,1)
INK,RED,CREAM='#1A1412','#D6180C','#FFF7E8'; HB,HAND='Helvetica-Bold','InkFree'
TPL='/home/user/tpl/lib/sells/templates/shot_%02d.json'
class Scene:
    def __init__(s,n,dur,rig=None,tweak=None):
        s.n,s.dur=n,dur; s.p=Project(); s.c=s.p.comp('S',dur=dur,motion_blur=True); s.f={}
        if rig: s.rig(rig,tweak)
    def rig(s,shot,tweak):   # the set's own camera and nulls, copied as they are
        t=json.load(open(TPL%s.n)); C=next(c for c in t['comps'] if c['name']==shot); L={l['i']:l for l in C['layers']}; need=set()
        for l in C['layers']:
            i=l['i'] if l['type']=='CameraLayer' else None
            while i is not None: need.add(i); i=L[i].get('parent')
        new={i:copy.deepcopy(L[i]) for i in sorted(need)}
        for i,l in new.items():
            pa=l.pop('parent',None); l.pop('src_id',None); l.pop('i',None); l['name']=f'rig {i} '+l['name']
            if l['type']!='CameraLayer': l['null_layer']=True
            if pa is not None: l['_parent_ref']=new[pa]
            s.c.layers.append(l)
        if tweak: tweak(new)
    def src(s,name):
        if name not in s.f: w,h=Image.open(f'{A}/{name}.png').size; s.f[name]=s.p.still(name+'.png',w,h)
        return s.f[name]
    def img(s,name,x,y,z=0,w=None,rot=None,pos=None,t0=0,t1=None,scale=None,op=None,fxs=(),anchor=None,d3=True,**kw):
        f=s.src(name); k=100*(w/f['width']) if w else 100; L=s.c.footage(f,t0,t1 or s.dur,three_d_layer=d3,motion_blur=True,**kw)
        if fxs: s.c.effects(L,*fxs)
        sc=[k]*3 if scale is None else K(*[(t,[k*v]*3,*e) for t,v,*e in scale])
        return s.c.transform(L,anchor=[*(anchor or (f['width']/2,f['height']/2)),0],pos=pos or [x,y,z],scale=sc,rot=rot,op=op)
    def txt(s,t,x,y,size,color=INK,z=-4,font=HB,at=0,out=None,rev=.45,track=None,fxs=(),pos=None,justify=CENTER,rot=None,by=3):
        L=s.c.text(t[:18],t,at,out or s.dur,font,size,color,tracking=-40 if font==HB and track is None else (track or 0),justify=justify,three_d_layer=True,motion_blur=True,
                   reveal=reveal(at,at+rev,based_on=by,ease=E,blur=6,dy=size*.35) if rev else None)
        if fxs: s.c.effects(L,*fxs)
        return s.c.transform(L,pos=pos or [x,y,z],rot=rot)
    def dump(s):
        
        for l in s.c.layers:   # camera cut: switch between two shutters, so the cut frame is not a double picture
            if l['type']=='CameraLayer' and l['in_point']==0: l['in_point']=-1.   # the first frame's shutter opens before 0; without a camera there it showed the scene twice
            if l['type']=='CameraLayer': l['in_point']-=.0167*(l['in_point']>0); l['out_point']-=.0167*(l['out_point']<s.dur-.1)
        s.c.finalize(); p=f'{OUT}/s{s.n:02d}.json'; s.p.dump(p); d=json.load(open(p)); set_eases(d,Q); json.dump(d,open(p,'w')); return p
def wipe(t0,t1,a=100.,b=0.,ang=-90.,f=24.): return fx('ADBE Linear Wipe','Linear Wipe',**{'0001':K((t0,a,E),(t1,b)),'0002':ang,'0003':f})
def setkeys(new,name,m,f):   # small change to one of the rig's own moves
    l=next(l for l in new.values() if name in l['name'])
    def go(ps):
        for p in ps:
            if p.get('m')==m:
                for k in p.get('k',[]): k['v']=f(k['v'])
                if 'v' in p: p['v']=f(p['v'])
            go(p.get('c',[]))
    go(l['props'])
R={}
def scene(n): return lambda f: R.setdefault(n,f)

@scene(2)
def s02():   # hundreds of shows: a wall of canvases runs past
    s=Scene(2,.8,'scene 2'); W=(4,3,1,5,2)   # five different paintings, never two alike side by side
    s.txt('400+',540,1010,330,RED,z=-30,rev=0); s.txt('episodes',540,1150,132,INK,z=-30,rev=0)
    i=0
    for r,y in enumerate((60,470,1420,1830,2240)):
        for x in range(-420,1700,420): s.img(f'cv{W[(i%6+r*2)%5]}',x+(r%2)*170,y+(i*37%5-2)*14,60+(i*53%4)*70,w=390,rot=(i*29%5-2)*1.1); i+=1
    for x,y in ((-330,960),(1420,1000)): s.img(f'cv{W[i%5]}',x,y,40,w=400); i+=1
    s.img('wall_plain',540,1100,420,w=3400); return s
@scene(8)
def s08():   # one big painted question
    s=Scene(8,.87,'scene 8'); s.txt('Why?',590,1100,540,RED,font=HAND,rev=0,z=-6); s.img('st_line',600,1225,-3,w=700,rot=-2,fxs=[wipe(.10,.42)])
    s.txt('Why?',120,560,420,'#3062A8',font=HAND,rev=0); s.txt('Why?',900,1790,420,'#E2A030',font=HAND,rev=0); s.txt('Why?',1010,520,260,'#427842',font=HAND,rev=0); s.txt('Why?',130,1700,260,'#C98A84',font=HAND,rev=0)
    s.img('cloth',400,1100,40,w=2900); return s
@scene(12)
def s12():   # what he also did: the class plan slides in next to a finished painting
    s=Scene(12,2.4,'scene 12')
    s.img('sheet',0,0,-24,w=760,pos=K((.62,[1720,1330,-24],E),(1.28,[905,985,-24],E),(2.2,[893,978,-24])),rot=K((.62,19.,E),(1.36,5.,E),(2.3,4.)))
    s.txt('He also',400,110,118,CREAM,at=.05,rev=.3); s.txt('taught',400,222,118,CREAM,at=.3,rev=.3); s.img('cv_main',356,600,-10,w=560,rot=-6)
    s.img('brush_flat',300,1330,-8,w=620,rot=-24); s.img('palette',330,1690,-4,w=860,rot=12); s.img('pot_ochre',1010,250,-6,w=330); s.img('pot_blue',1200,520,-6,w=280)
    s.img('table',560,860,0,w=2600); return s
@scene(9)
def s09():   # the show, on every TV
    s=Scene(9,1.47,'scene 9',lambda n: setkeys(n,'Camera','ADBE Camera Depth of Field',lambda v:0.0));   # no lens blur: everything stands on one wall, and 40 layers of it took a minute a frame
    s.txt('and the show',545,1000,128,INK,z=-10,rev=.3); s.txt('is how people',1430,1000,128,INK,z=-10,at=.55,rev=.4); i=0
    for r,y in enumerate((-430,440,1400,2270)):
        for x in range(-700,3300,560): s.img('tv%d'%(0,1,2,4)[(i+r*2)%4],x+(r%2)*150,y,0,w=510); i+=1
        s.img('shelf',1200,y+288,-3,w=6000)
    s.img('wall_plain',1200,960,160,w=6200); return s
@scene(15)
def s15():   # people find the class: painted footprints from every side end at its mat
    s=Scene(15,2.0); s.c.camera('cam',0,2.0,[(0,540,960,-1050.),(2.0,540,945,-985.)],zoom=1050.)
    s.txt('found his',540,1590,150,CREAM,at=.05,rev=.4); s.txt('classes.',540,1755,190,CREAM,at=.55,rev=.4); s.img('mat',540,430,-6,w=860)
    tr=(('blue',[(60,1330),(190,1120),(215,900),(330,715)],24,0.),('ochre',[(1020,1330),(890,1120),(865,900),(750,715)],-24,.14),('green',[(470,1335),(600,1140),(475,945),(590,745)],2,.3),('pink',[(1050,900),(1000,735)],-30,.62),('white',[(30,900),(80,735)],30,.72))
    for c,pts,a,t in tr:
        for j,(x,y) in enumerate(pts): u=t+j*.27+(j%2)*.03; s.img('foot_'+c,x,y,-2,w=96,rot=float(a+(7 if j%2 else -7)),t0=round(u*30)/30,scale=[(u,1.16,E),(u+.13,1.0)])
    s.img('floor',540,960,0,w=2300,rot=90.); return s
@scene(4)
def s04():   # their page: a profile, three columns of their paintings
    
    def calm(n):   # the first swing threw the words off the screen: same moves, about half as wide
        setkeys(n,'Null 13','ADBE Position',lambda v:[50+(v[0]-50)*.5]+v[1:]); setkeys(n,'Primary Null 1','ADBE Position',lambda v:[-404+(v[0]+404)*.45]+v[1:])
    s=Scene(4,1.07,'scene 4',calm); s.txt('Now look at',250,560,142,INK,z=-14,rev=.3); s.txt('your page.',250,710,142,RED,z=-14,at=.32,rev=.3)
    s.img('pot_red',-40,330,-8,w=230); s.img('st_line_b',350,300,-6,w=420); s.img('st_line_b',290,370,-6,w=290)
    for i in range(21): s.img(f'cv{(4,3,1,5,2)[(i%3+i//3*2)%5]}',-90+(i%3)*340,1000+(i//3)*400,0,w=360,rot=((i*7)%5-2)*.5)
    s.img('wall_plain',250,1200,60,w=3600); return s
@scene(5)
def s05():   # the page is on TV, then the title card
    s=Scene(5,3.07,'scene 5',lambda n: setkeys(n,'Null 16','ADBE Position',lambda v:[50+(v[0]-50)*.3]+v[1:]))
    s.txt('Your free posts',545,445,138,INK,z=-20,rev=.7); s.img('st_line',545,520,-16,w=620,t1=1.6833,fxs=[wipe(.75,1.15)])
    s.img('tv_page',628,1040,-10,w=880,t1=1.6833); s.img('tv_title',628,1040,-10,w=880,t0=1.6833)
    s.img('cv3',105,1305,-6,w=250,rot=-5); s.img('shelf',540,1495,-8,w=5200)
    s.img('table',540,3215,-6,w=2600); s.img('wall_big',540,900,80,w=2500); return s
@scene(6)
def s06():   # a new painting goes up every week, then the hearts land on them
    s=Scene(6,4.0,'scene 6',lambda n: setkeys(n,'Primary Null 2','ADBE Position',lambda v:[v[0],39+(v[1]-39)*.35]+v[2:]))   # a third of the set's tilt: the words stay in frame
    s.txt('You teach',540,470,150,INK,font=HAND,at=.03,rev=.4,out=1.62); s.txt('every week,',540,640,150,RED,font=HAND,at=.55,rev=.45,out=1.62)
    s.txt('and people',540,470,150,INK,font=HAND,at=1.66,rev=.35); s.txt('love it.',540,650,190,RED,font=HAND,at=2.3,rev=.3)
    for i in range(6):
        x,y=(255,540,825)[i%3],(905,1270)[i//3]; u=(.05,.5,.72,.94,1.18,1.42)[i]; q=((i*5)%7-3)*.7
        L=s.txt(f'week {i+1}',0,0,130,INK,font=HAND,rev=0,pos=[350,960,-2]); h=s.img('heart',560,690,-6,w=250,t0=round((2.05+i*.11)*30)/30,scale=[(2.05+i*.11,1.3,E),(2.4+i*.11,1.)],rot=-q*2)
        L['_parent_ref']=h['_parent_ref']=s.img(f'cv{(4,3,1,5,2,4)[i]}',0,0,-4,t0=u,w=264,pos=K((u,[x+900-(i%3)*60,y+30,-4],E),(u+.75,[x,y,-4],E),(u+1.5,[x-3,y,-4])),rot=K((u,q+9,E),(u+.75,q,E),(u+1.5,q*.9)))
    s.img('wall_plain',540,960,40,w=2600); return s
@scene(11)
def s11():   # they want more: the camera goes to the next easel, and it is empty
    s=Scene(11,2.0,'scene 11'); s.txt('But when they',560,300,124,INK,z=-20,rev=.6); s.txt('want more,',830,475,170,RED,z=-20,at=.95,rev=.35)
    [s.img('floor_shadow',x,2035,6,w=950) for x in (380,1190,2000)]; s.img('easel_full',380,1290,0,w=820); s.img('easel_empty',1190,1290,0,w=820); s.img('easel_empty',2000,1290,0,w=820); s.img('wall_big',1100,1000,140,w=4300); return s
@scene(7)
def s07():   # a nail and a pale patch: nothing hangs here
    s=Scene(7,1.83,'scene 7'); 
    for t,y,z,a,c in (("there's",770,118,0.,INK),('nothing',920,190,.12,RED),('to join.',1060,118,.78,INK)): s.txt(t,560,y,z,c,at=a,rev=.35)
    s.img('wall_mark',560,1140,0,w=1500); return s
@scene(16)
def s16():   # the easel that stood empty gets their class
    s=Scene(16,1.77,'scene 13'); s.txt('So make them',540,335,136,INK,at=.03,rev=.5); s.txt('a class.',540,510,220,RED,at=.62,rev=.35)
    s.img('sheet_you',0,0,-12,t0=.3,w=700,pos=K((.3,[-420,1080,-12],E),(1.08,[540,1150,-12],E),(1.77,[546,1151,-12])),rot=K((.3,-16.,E),(1.08,-1.5,E),(1.77,-1.2)))
    s.img('easel_empty',540,1450,0,w=930); s.img('wall_big',540,1000,120,w=2500); return s
@scene(17)
def s17():   # a blank canvas, theirs: the follow button is painted on it
    def cam(n): setkeys(n,'Camera 2','ADBE Position',lambda v:[0.0]+v[1:])
    s=Scene(17,4.5,'scene 14',cam); T0,T1=.03,.42
    s.img('brush',0,0,-30,w=560,pos=K((0,[330,700,-30],E),(T1,[1050,690,-30],E),(.80,[1500,300,-60])),rot=K((0,176.,E),(T1,166.,E),(.8,196.)),t1=.9)
    s.txt('Follow',540,892,150,CREAM,z=-14,at=.1,rev=.3); s.img('st_button',540,840,-8,w=640,fxs=[wipe(T0,T1,96,2)])
    s.img('launchback_mark',330,640,-8,w=86); s.txt('launch.back',400,662,72,INK,z=-8,rev=0,justify=LEFT)
    s.txt("and we'll show you how",540,1090,84,INK,font=HAND,at=.62,rev=1.0); s.txt('to make',540,1200,84,INK,font=HAND,at=1.75,rev=.3); s.txt('your first one.',540,1330,128,RED,font=HAND,at=2.2,rev=.6); s.img('st_line',540,1378,-7,w=560,rot=-1.5,fxs=[wipe(2.95,3.35)])
    s.img('easel_blank',540,1360,0,w=1180); s.img('wall_big',540,1000,140,w=2600); return s
if __name__=='__main__':
    aeb.EASE_OVERRIDE=Q; Image.open(VID+'/library/assets/launchback_mark.png').convert('RGBA').save(A+'/launchback_mark.png')
    subprocess.run([sys.executable,HERE+'/s01.py',A,OUT+'/s01.json'],check=True,stdout=subprocess.DEVNULL); M=[dict(label='01',project=OUT+'/s01.json',comp='8th reel',a=0,b=2.53333)]
    for n in (2,8,12,9,15,4,5,6,11,7,16,17):
        t=json.load(open(TPL%n))['template']['window']; d=round((t[1]-t[0])*30)/30; s=R[n](); s.c.dur=max(s.c.dur,d); M.append(dict(label=f'{n:02d}',project=s.dump(),comp='S',a=0,b=round(d,5)))
    json.dump(M,open(OUT+'/manifest.json','w'),indent=1); print(len(M),'scenes',round(sum(m['b']-m['a'] for m in M),2),'s')
