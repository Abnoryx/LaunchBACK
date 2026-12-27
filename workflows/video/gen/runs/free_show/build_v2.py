"""free_show v2: the set's own scenes, unchanged layout/moves; only pictures, light and words change."""
import json,os,re,subprocess,sys,glob
import numpy as np
sys.path.insert(0,'/home/user/LaunchBACK/workflows/video')
from gen import textfit
VID='/home/user/LaunchBACK/workflows/video'; T='/home/user/tpl/lib/sells'; R='/tmp/v2/red'; W='/tmp/v2/p'; os.makedirs(W,exist_ok=True)
P=lambda f:os.path.join(R,f)
SW={1:{'1914':'s_1914.png','54':'b_54.png','267':'s_267.png','218':'s_218.png','467':'s_467.png'},
    12:{'1429':'s_1429.png','1409':'s_1409.png','1407':'b_1407.png','1656':'s_1656.png','1652':'s_1652.png'},
    9:{'959':'s_959.mp4','1092':'s_1092.png'},
    16:{k:f's_{k}.png' for k in ('1698','1692','1690','1696','1700','1694','467')}}
SW[16]['1686']='s_1686.mp4'
TX={1:{'Just to sell Comp 1/0':'for free.','psper/3':'Bob Ross','psper/4':'TV','psper/5':'free','psper/6':'Host :\nOn :\nEntry : ','reminder/2':'Paint along','reminder/3':'at home !!','scene 1/21':'Bob Ross did','scene 1/20':'his TV show'},
    12:{'scene 12/12':'Because he','scene 12/11':'also taught'},
    9:{'scene 9/14':'and the show ','scene 9/12':'is how'},
    16:{'scene 13/8':'MAKE','scene 13/9':'THEM','scene 13/10':'A','scene 13/11':'CLASS'}}
SIZE={(16,'scene 13/9'):290,(16,'scene 13/8'):320,(16,'scene 13/11'):345}
POS={16:[('scene 13',15,220,0)],1:[('scene 1',21,0,-55),('scene 1',20,0,93)]}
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
json.dump(lut,open(P('luts_blue.json'),'w'))
def build(n):
    f=f'{T}/templates/shot_{n:02d}.json'; full=json.load(open(f)); t=full['template']; tx={}
    for x in t['params']['texts']:
        new=TX[n].get(x['id'])
        if x['id'].startswith('scene 2/'): new='for free.'
        if new is None: tx[x['id']]=' '; continue
        sz=SIZE.get((n,x['id'])) or textfit.fit(x['font'],x['size'],x['text'],new); tx[x['id']]={'text':new,'size':sz} if sz!=x['size'] else new
    foot={k:P(v) for k,v in SW[n].items()}
    a='#1F5EFF'; pj=f'{W}/params_{n:02d}.json'; json.dump(dict(texts=tx,accent=a,bands=[[60,200]],ease='quad_out',footage=foot),open(pj,'w'))
    out=f'{W}/s{n:02d}.json'; r=subprocess.run([sys.executable,'-m','extract.aep_template','apply',f,pj,out],cwd=VID,capture_output=True,text=True)
    if r.returncode: sys.exit(r.stderr)
    pd=json.load(open(out)); g2b(pd['comps']); g2b([q['color'] for q in pd['footage'] if q.get('color')]); tune(n,pd)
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
    if n==16:   # cream paper -> pale blue paper
        for g in lay('scene 13',20)['props']:
            for e in (g['c'] if g.get('m')=='ADBE Effect Parade' else []):
                for x in e['c']:
                    if x['m'].endswith('0002') and isinstance(x.get('v'),list): x['v']=[.72,.82,.93,1.0]
if __name__=='__main__':
    for n in (1,12,9,16): print(n,build(n))
