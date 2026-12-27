"""free_show v2: the set's own scenes, unchanged layout/moves; only pictures, light and words change."""
import json,os,re,subprocess,sys,glob
import numpy as np
sys.path.insert(0,'/home/user/LaunchBACK/workflows/video')
from gen import textfit
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import holders
VID='/home/user/LaunchBACK/workflows/video'; T='/home/user/tpl/lib/sells'; R='/tmp/v2/red'; W='/tmp/v2/p'; os.makedirs(W,exist_ok=True)
P=lambda f:os.path.join(R,f)
SW={1:{'1914':'s_1914.png','54':'b_54.png','267':'s_267.png','218':'s_218.png','467':'s_467.png'},
    12:{'1429':'s_1429.png','1409':'s_1409.png','1407':'b_1407.png','1656':'s_1656.png','1652':'s_1652.png'},
    9:{'959':'s_959.mp4','1092':'s_1092.png'},
    16:{k:f's_{k}.png' for k in ('1698','1692','1690','1696','1700','1694','467')}}
SW[16]['1686']='s_1686.mp4'
MARK=VID+'/library/assets/launchback_mark.png'
SW.update({2:{'624':'b_624.jpg','458':'s_458.png','267':'s_267.png','467':'s_467.png',**{k:'s_mark.png' for k in('544','534','532','530','536','538','542')}},
    8:{'947':'s_947.png'},7:{'947':'s_947.png'},15:{'1674':'s_1674.png','467':'s_467.png'},4:{'620':'s_947.png','713':'s_713.png','745':'b_745.gif'},
    5:{'713':'s_713.png','745':'b_745.gif'},6:{},11:{'1652':'s_1652.png','1259':'s_467.png'},17:{'1914':'s_1914b.png','1969':'s_1914b.png'}})
TX={1:{'Just to sell Comp 1/0':'for free.','psper/3':'Bob Ross','psper/4':'TV','psper/5':'free','psper/6':'Host :\nOn :\nEntry : ','reminder/2':'Paint along','reminder/3':'at home !!','scene 1/21':'Bob Ross did','scene 1/20':'his TV show'},
    12:{'scene 12/12':'Because he','scene 12/11':'also taught'},
    9:{'scene 9/14':'and the show ','scene 9/12':'is how'},
    16:{'scene 13/8':'MAKE','scene 13/9':'THEM','scene 13/10':'A','scene 13/11':'CLASS'}}
CAP=['How to paint a sky in ten minutes with only three brushes, and why your clouds keep going flat.\nThe one colour every beginner forgets, and how I mix it from two tubes you have already.\n','A quiet lake at sunset, painted from start to finish. Paint along with me and take your time.\nWhat to do when a painting goes wrong halfway, and the five strokes that make a tree look real.\n']
TX.update({2:{'scene 2/1':'launch.back'},8:{f'scene 8/{i}':'Why' for i in range(5,14)},
    15:{'8th reel/23':'people found ','8th reel/24':'his','8th reel/26':'classes.'},
    4:{'scene 4/21':'Now look at','scene 4/20':'your page.',**{f'scene 4/{i}':CAP[i%2] for i in (2,7,8,9,10,11,12)}},
    5:{'scene 5/24':'Your free posts','scene 5/4':'are the show.'},
    6:{'scene 6/12':'You teach','scene 6/10':'every week,','scene 6/9':'and people ','scene 6/11':'love it.'},
    11:{'scene 11/12':'But when','scene 11/14':'they want','scene 11/6':'more,'},
    7:{'scene 7/4':"there's nothing",'scene 7/3':'to join.'},
    17:{'scene 14/2':'| |','scene 14/37':'Follow','scene 14/28':'launch.back','scene 14/26':"and we'll show you",'scene 14/27':"and we'll show you",'scene 14/18':'launch.back','scene 14/16':'Follow',
        'scene 14/15':'how to make','scene 14/6':'Start with the thing you already teach','scene 14/13':'your first one.','scene 14/5':'A small class, built from your posts'}})
SIZE={(4,'scene 4/20'):84,(16,'scene 13/9'):290,(16,'scene 13/8'):320,(16,'scene 13/11'):345,(11,'scene 11/6'):190,(11,'scene 11/14'):74}
POS={16:[('scene 13',15,220,0)],1:[('scene 1',21,0,-55),('scene 1',20,0,93)],7:[('scene 7',3,120,0)],11:[('scene 11',6,110,34)]}
def g2b(n):   # leftover greens (glows, solids, gradients) -> blue: swap G and B
    if isinstance(n,list):
        if len(n) in (3,4) and all(isinstance(v,(int,float)) for v in n) and all(0<=v<=1 for v in n[:3]) and n[1]>n[0]+.04 and n[1]>=n[2]: n[1],n[2]=n[2],n[1]; return
        for v in n: g2b(v)
    elif isinstance(n,dict):
        if n.get('_gradient'):
            for st in n.get('colors',[]):
                if len(st)==5 and st[3]>st[2]+.04 and st[3]>=st[4]: st[3],st[4]=st[4],st[3]
            return
        for v in n.values(): g2b(v)
lut=json.load(open(T+'/luts.json' if os.path.exists(T+'/luts.json') else T+'/render_footage/luts.json'))
def true_hue(d,n=17):   # the set's teal film grade -> same light and dark, true colours (blue stays blue, paintings keep their colours)
    lum=lambda r,g,b:.3*r+.59*g+.11*b
    for i in range(n**3):
        r,g,b=(i%n)*255/(n-1),(i//n%n)*255/(n-1),(i//n//n)*255/(n-1); a=lum(*d[3*i:3*i+3]); l=lum(r,g,b)
        for j,c in enumerate((r,g,b)): d[3*i+j]=max(0,min(255,round(a+(c-l)*min(1.15,(a+20)/(l+20)))))
true_hue(lut['1598|1']['data'])
d=lut['630|1']['data']; d[:]=[round(c*255/16) for b in range(17) for g in range(17) for r in range(17) for c in (r,g,b)]   # measured from a washed-out pair: plain instead
json.dump(lut,open(P('luts_blue.json'),'w'))
TINT=next(e for c in json.load(open(T+'/templates/shot_06.json'))['comps'] for l in c['layers'] if l['name']=='line graph.jpg' for g in l['props'] if g.get('m')=='ADBE Effect Parade' for e in g['c'] if e['n']=='Tint')
def build(n):
    f=f'{T}/templates/shot_{n:02d}.json'; full=json.load(open(f)); t=full['template']; tx={}
    for x in t['params']['texts']:
        new=TX[n].get(x['id'])
        if x['id'].startswith('scene 2/') and (n==1 or x['id'] in ('scene 2/15','scene 2/16','scene 2/17')): new='for free.'
        if new is None: tx[x['id']]=' '; continue
        held=next((h for h in holders.HOLDERS.get(n,[]) if x['id'].split('/')[0]==h['comp'] and int(x['id'].split('/')[1]) in h['texts']),None)
        sz=SIZE.get((n,x['id'])) or (x['size']*held.get('k',{}).get(int(x['id'].split('/')[1]),1) if held else None) or textfit.fit(x['font'],x['size'],x['text'],new); tx[x['id']]={'text':new,'size':sz} if sz!=x['size'] else new
    foot={k:P(v) for k,v in SW[n].items()}
    a='#1F5EFF'; pj=f'{W}/params_{n:02d}.json'; json.dump(dict(texts=tx,accent=a,bands=[[60,200]],ease='quad_out',footage=foot),open(pj,'w'))
    out=f'{W}/s{n:02d}.json'; r=subprocess.run([sys.executable,'-m','extract.aep_template','apply',f,pj,out],cwd=VID,capture_output=True,text=True)
    if r.returncode: sys.exit(r.stderr)
    pd=json.load(open(out)); g2b(pd['comps']); g2b([q['color'] for q in pd['footage'] if q.get('color')]); holders.TPLTEXT[n]=t['params']['texts']; holders.fit_holders(pd,n,tx); tune(n,pd)
    open(out,'w').write(json.dumps(pd).replace('KODAK PORTRA 400','LAUNCH.BACK 400')); return t['window']
def tune(n,pd):
    def lay(c,i): return next(l for q in pd['comps'] if q['name']==c for l in q['layers'] if l['i']==i)
    def pos(l): return next(x for g in l['props'] if g.get('m')=='ADBE Transform Group' for x in g['c'] if x['m']=='ADBE Position')
    for c,i,dx,dy in POS.get(n,[]):
        p=pos(lay(c,i))
        for q in (p['k'] if p.get('k') else [p]): q['v']=[q['v'][0]+dx,q['v'][1]+dy]+list(q['v'][2:])
    if n==1:   # red underline as long as "for free.", not "Just to sell"
        l=json.dumps(lay('scene 1',8)); assert l.count('299.37726, 529.04419')==1
        q=next(c for c in pd['comps'] if c['name']=='scene 1')['layers']; k=next(j for j,x in enumerate(q) if x['i']==8); q[k]=json.loads(l.replace('299.37726, 529.04419','64.0, 532.4'))
    if n in (4,7,11):   # white walls -> the poster's pale blue
        for q in pd['footage']:
            if q.get('color') and min(q['color'][:3])>.85: q['color']=[.72,.82,.93]+list(q['color'][3:])
    def drop(l,*names):
        for g in l['props']:
            if g.get('m')=='ADBE Effect Parade': g['c']=[e for e in g['c'] if e.get('n') not in names]
    def fx(l,name): return next(e for g in l['props'] if g.get('m')=='ADBE Effect Parade' for e in g['c'] if e['n']==name)
    def tint(l,black,white):
        for x in fx(l,'Tint')['c'][:2]: x['v']=(black if x['n']=='Map Black To' else white)+[0.0]
    def lift(o):   # pure screen blue reads almost black: our #1F5EFF hue instead, dark parts a bit lighter
        if isinstance(o,list):
            st=len(o)==5; c=o[2:] if st else o[:3]
            if len(o) in (3,4,5) and all(isinstance(v,(int,float)) for v in o) and all(0<=v<=1 for v in c) and c[2]>.05 and c[0]<.3*c[2] and c[1]<.36*c[2]:
                b=min(1,c[2]*1.25); o[2 if st else 0:5 if st else 3]=[.12*b,.37*b,b]; return
            for v in o: lift(v)
        elif isinstance(o,dict):
            for v in o.values(): lift(v)
    def text(l,**kw):
        l['text'].update({{'size':'font_size','fill':'fill_color'}[k]:v for k,v in kw.items()})
        for g in l['props']:
            if g.get('m')=='ADBE Text Properties': g['c'][0]['v'].update(kw)
    def grad(o,a,b):
        if isinstance(o,dict):
            if o.get('_gradient'): o['colors'][0][2:]=a; o['colors'][-1][2:]=b; return 1
            return sum(grad(v,a,b) for v in o.values())
        return sum(grad(v,a,b) for v in o) if isinstance(o,list) else 0
    if n==15:   # still painting where footage moved: slow push-in
        l=lay('8th reel',27); sc=next(x for g in l['props'] if g.get('m')=='ADBE Transform Group' for x in g['c'] if x['m']=='ADBE Scale'); v0=sc.pop('v'); a,b=27.23333,29.23333
        v1=[v0[0]*1.08,v0[1]*1.08]+list(v0[2:]); e=[[(y-x)/(b-a),33.333] for x,y in zip(v0,v1)]
        sc['k']=[dict(t=a,v=v0,ie=e,oe=e,**{'in':6612,'out':6612}),dict(t=b,v=v1,ie=e,oe=e,**{'in':6612,'out':6612})]
    if n==6:   # blue wall, white and blue balls
        tint(lay('scene 6',20),[.01,.04,.12],[.70,.86,1.0])
        for i in range(14,20):
            b=i in (14,19); fx(lay('scene 6',i),'Fill')['off']=True   # flat fill off, so the ball's own shading shows
            if b:   # the set's dark balls have one flat colour: borrow the pale balls' shaded fill
                L=lay('scene 6',i); r=json.loads(json.dumps(next(g for g in lay('scene 6',15)['props'] if g.get('m')=='ADBE Root Vectors Group'))); L['props']=[r if g.get('m')=='ADBE Root Vectors Group' else g for g in L['props']]
            assert grad([g for g in lay('scene 6',i)['props'] if g.get('m')=='ADBE Root Vectors Group'],[.01,.04,.30] if b else [.36,.40,.48],[.06,.24,.95] if b else [.86,.90,.95])
            next(x for x in fx(lay('scene 6',i),'CC Light Sweep')['c'] if x.get('n')=='Light Color')['v']=[.30,.45,1.0,1.0] if b else [.42,.43,.44,1.0]
        for i,z,dy in ((9,102,9),(10,102,9),(11,100,5),(12,102,6)):   # short lines: bigger letters fill the gap between the balls
            text(lay('scene 6',i),size=z)
            q=pos(lay('scene 6',i))
            for k in (q['k'] if q.get('k') else [q]): k['v']=[k['v'][0],k['v'][1]+dy]+list(k['v'][2:])
    if n==7:   # the flip to white -> a flip to the pale blue
        t=json.loads(json.dumps(TINT)); l=lay('scene 7',2)
        for g in l['props']:
            if g.get('m')=='ADBE Effect Parade': g['c']=[t if e['n']=='Invert' else e for e in g['c']]
        tint(l,[.76,.86,.97],[.0,.02,.08])
    if n==17:   # light words on the blue pill
        lift(next(q for q in pd['comps'] if q['name']=='scene 14')['layers']); [lift(q) for q in pd['footage'] if q.get('color')]
        for q in pd['footage']:   # deep navy, not black
            if q.get('color') and q.get('name','').startswith('Dark Green Solid'): q['color']=[.02,.072,.205]+list(q['color'][3:])
        for ri in (34,33):   # small pill hugs its words
            for r in holders._rects(lay('scene 14',ri)['props'],[]):
                sz=next(x for x in r['c'] if x['m']=='ADBE Vector Rect Size'); w=max(v[0] for v in holders._vals(sz))
                for q in (sz['k'] if sz.get('k') else [sz]): q['v']=[q['v'][0]*.89]+list(q['v'][1:])
                holders._addx(next(x for x in r['c'] if x['m']=='ADBE Vector Rect Position'),-w*.055)
        for i in (37,38,28,16,26,27): text(lay('scene 14',i),fill=[.95,.97,1.0])
        fx(lay('scene 14',43),'Fill')['c'][2]['v']=[.95,.97,1.0,1.0]
    if n==5:
        lift(next(q for q in pd['comps'] if q['name']=='scene 5')['layers']); [lift(q) for q in pd['footage'] if q.get('color')]
        fx(lay('scene 5',27),'Fill')['c'][2]['v']=[.10,.42,1.0,1.0]   # the glow, as bright as the set's
        q=next(x for g in lay('scene 5',27)['props'] if g.get('m')=='ADBE Transform Group' for x in g['c'] if x['m']=='ADBE Opacity')
        for k in (q['k'] if q.get('k') else [q]): k['v']=min(100,(k['v'][0] if isinstance(k['v'],list) else k['v'])*1.9)
        text(lay('scene 5',24),size=54,fill=[.93,.96,1.0]); text(lay('scene 5',4),size=81); drop(lay('scene 5',13),'Color Balance (HLS)')
        for q in [pos(lay('scene 5',4))]:
            for k in (q['k'] if q.get('k') else [q]): k['v']=[k['v'][0],k['v'][1]+16]+list(k['v'][2:])
    if n==8:   # red echoes -> blue
        def r2b(x):
            if isinstance(x,list):
                if len(x) in (3,4) and all(isinstance(v,(int,float)) for v in x) and x[0]>.15 and x[0]>3*max(x[1],x[2]): x[0],x[1],x[2]=.12*x[0]/.67,.37*x[0]/.67,min(1,x[0]/.67); return
                for v in x: r2b(v)
            elif isinstance(x,dict):
                if x.get('_gradient'):
                    for st in x.get('colors',[]):
                        if len(st)==5 and st[2]>.15 and st[2]>3*max(st[3],st[4]): c=st[2]; st[2:]=[.12*c/.67,.37*c/.67,min(1,c/.67)]
                    return
                for v in x.values(): r2b(v)
        r2b(pd['comps'])
    if n in (4,5):   # chat icon -> a real portrait, so no flat fill over it
        for i in (17,20): drop(lay('scene 5',i),'Fill')
    if n==16:   # cream paper -> pale blue paper
        for g in lay('scene 13',20)['props']:
            for e in (g['c'] if g.get('m')=='ADBE Effect Parade' else []):
                for x in e['c']:
                    if x['m'].endswith('0002') and isinstance(x.get('v'),list): x['v']=[.72,.82,.93,1.0]
holders.HOLDERS[5][1]['k']={4:1.92}; holders.HOLDERS[17][0]['k']={28:.8}; holders.HOLDERS[17][1]['k']={26:.8,27:.8}; holders.HOLDERS[17][2]['k']={18:.76}   # "are the show." is short: bigger letters keep the bubble's size
ORDER=(1,2,8,12,9,15,4,5,6,11,7,16,17)
if __name__=='__main__':
    for n in [int(a) for a in sys.argv[1:]] or ORDER: print(n,build(n))
