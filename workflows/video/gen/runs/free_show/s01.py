"""Scene 1 on the bought template: its camera and timing, our studio. usage: python3 s01.py <art dir> <out.json>"""
import json,sys
A=sys.argv[1].rstrip('/')+'/'; OUT=sys.argv[2]; T='/home/user/tpl/lib/sells/templates/shot_01.json'
sys.path.insert(0,__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','..','..')))
full=json.load(open(T)); ink=[.09,.07,.06]
tx={x['id']:' ' for x in full['template']['params']['texts']}
tx['scene 1/21']={'text':'Bob Ross did','size':80,'fill':ink}; tx['scene 1/20']={'text':'his TV show','size':112,'fill':ink}; tx['Just to sell Comp 1/0']={'text':'for free.','size':200,'fill':[.80,.04,.02]}
foot={str(x['id']):A+'blank.png' for x in full['template']['params']['footage'] if x['name'].lower().endswith(('png','jpg'))}
foot.update({'290':A+'wall.png','56':A+'easel.png','267':A+'brush.png'})
json.dump(dict(texts=tx,accent='#E10600',ease='quad_out',footage=foot,fit=False),open(OUT+'.params','w'))
from extract.aep_template import apply; apply(T,OUT+'.params',OUT)
d=json.load(open(OUT)); C={c['name']:c for c in d['comps']}
off={'scene 1':[2,3,4,7,10,11,12,13,14,15,22,23,24,25,28],'psper':list(range(8)),'8th reel':[48,49,50,51,52,64]}
def setp(l,m,f):
    def w(ps):
        for p in ps:
            if p.get('m')==m:
                if p.get('k'): 
                    for k in p['k']: k['v']=f(k['v'])
                elif 'v' in p: p['v']=f(p['v'])
            w(p.get('c',[]))
    w(l['props'])
for n,ii in off.items():
    for l in C[n]['layers']:
        if l['i'] in ii: l['enabled']=False
S={l['i']:l for l in C['scene 1']['layers']}
def par(l): return next(p for p in l['props'] if p['m']=='ADBE Effect Parade')
def rm(l,*n): q=par(l); q['c']=[e for e in q['c'] if e['n'] not in n]
def key(m,ks,n=None): # quad-out between keys, resting tangents at the ends
    dim=lambda v: v if isinstance(v,list) else [v]; out=[]
    for i,(t,v) in enumerate(ks):
        k=dict(t=t,v=v); k['in']=k['out']=6613; k['ie']=[[0,66.7]]*len(dim(v)); k['oe']=[[0,33.3]]*len(dim(v)); k['in_st']=k['out_st']=[0.0]*len(dim(v)) ; out.append(k)
    return out
rm(S[26],'CC Page Turn','S_Gradient'); S[27]['enabled']=False; rm(S[6],'CC Cylinder','S_Gradient','Curves'); rm(S[9],'S_Gradient'); S[9]['blending_mode']=5212; S[8]['enabled']=False
rm(S[21],'Drop Shadow')
for c in d['comps']:
    if c['name']=='psper': c['h']=1770
for f in d['footage']:
    if f['id']==56: f['height']=3000
CY=1112
setp(S[26],'ADBE Scale',lambda v:[100,100,100]); setp(S[26],'ADBE Position',lambda v:[540,860,0])
from PIL import ImageFont
F=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',1000)
def w(t,s): return F(s).getlength(t)*s/1000-.06*s*len(t)
for i,t,s,y,dx in ((21,'Bob Ross did',128,-62,140),(20,'his TV show',128,58,38)):
    setp(S[i],'ADBE Anchor Point',lambda v:[w(t,s)/2,-s*.36,0]); setp(S[i],'ADBE Position',lambda v:[540+dx,CY+y,-40]); setp(S[i],'ADBE Scale',lambda v:[112]*3 if i==21 else [90]*3)
# "for free." is painted on by the brush: a soft wipe and the brush tip share the same clock
T0,T1=1.36,2.05
setp(S[9],'ADBE Position',lambda v:[635,CY,-6]); setp(S[9],'ADBE Scale',lambda v:[98,98,98])
P=lambda m,**k: dict(n=m,m=m,**k)
par(S[9])['c'].append(dict(n='Linear Wipe',m='ADBE Linear Wipe',c=[P('ADBE Linear Wipe-0001',k=key('',[(T0,88.0),(T1,8.0)])),P('ADBE Linear Wipe-0002',v=-90.0),P('ADBE Linear Wipe-0003',v=26.0)]))
S[6]['parent']=None
def setk(l,m,ks):
    def go(ps):
        for p in ps:
            if p.get('m')==m: p.pop('v',None); p.pop('syn',None); p['k']=key(m,ks); return True
            if go(p.get('c',[])): return True
    assert go(l['props']),m
TX,TY=222,158   # tip offset from the image centre at 100% (tip is up right in the file; turned so it points down left)
setk(S[6],'ADBE Geometry2-0007',[(1.267,184.0),(T0,171.0),(1.52,163.0),(1.70,172.0),(1.88,164.0),(T1,170.0),(2.5,192.0)])
setk(S[6],'ADBE Position',[(1.267,[420.0,CY-260.0,-60.0]),(T0,[484.0,CY-108.0,-20.0]),(T1,[880.0,CY-100.0,-20.0]),(2.16,[886.0,CY-104.0,-22.0]),(2.75,[1330.0,CY-420.0,-90.0])])
json.dump(d,open(OUT,'w'))
