import subprocess,sys,numpy as np,cv2
# residual motion (px at 1080 wide) per frame: median camera flow + how much objects move on their own
def go(p):
    v=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-vf','scale=270:480,format=gray','-f','rawvideo','-'],capture_output=True).stdout,np.uint8).reshape(-1,480,270)
    o=[]
    for a,b in zip(v,v[1:]):
        f=cv2.calcOpticalFlowFarneback(a,b,None,.5,4,21,3,5,1.1,0); m=np.hypot(f[...,0],f[...,1])*4; w=cv2.GaussianBlur(a,(0,0),3)>40; o.append(m[w].mean() if w.any() else 0)
    return np.array(o)
for p in sys.argv[1:]:
    o=go(p); print(p.split('/')[-1],len(o)+1,'frames; mean',o.mean().round(1),'| share of frames under 2 px:',(o<2).mean().round(2),'under 4:',(o<4).mean().round(2)); print(' '.join(f'{i}:{o[i:i+6].mean():.1f}' for i in range(0,len(o),6)))
