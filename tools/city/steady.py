"""Takes the shimmer out of a loop filmed from a fixed camera, without smearing anything that moves.
   steady.py <raw folder> <new folder> <first> <last> <reach> [loop length]
Every frame of the render is cleaned by itself, so the small error left in it is different each time and
still things seem to flicker. A spot that is not moving should look the same in the neighbouring frames,
so those are averaged in; a spot where something really changed is left alone. Two questions decide:
does the neighbour fit within the spot's own grain, and do short averages (where the grain mostly cancels)
of both moments agree? With the loop length given, the first frame uses the last ones too: no seam.
AV=<folder>: a finer render of one part, given in BOX, is blended in first."""
import sys,os,time,shutil,numpy as np,OpenImageIO as oiio
from concurrent.futures import ThreadPoolExecutor as E
src,dst=sys.argv[1:3]; A,Z,K=map(int,sys.argv[3:6]); LOOP=int(sys.argv[6]) if len(sys.argv)>6 else 0; os.makedirs(dst,exist_ok=True); T=time.time(); N=Z-A+1; V=lambda k,d:float(os.environ.get(k,d)); TH=int(V('TH',20)); CAP,SURE,TIGHT=V('CAP',.006),V('SURE',1.3),V('TIGHT',4); AV=os.environ.get('AV'); BOX=[int(q) for q in os.environ.get('BOX','0,0,0,0').split(',')]; F2,F4=np.float16,np.float32
def read(d,f):
    i=oiio.ImageInput.open(f'{d}/raw-window-{f:03d}.exr'); L={}; k=0
    while i.seek_subimage(k,0):
        q=i.read_image(k,0,0,i.spec().nchannels,'float'); nm=i.spec().getattribute('name') or ''
        for j,x in enumerate(i.spec().channelnames): L[(nm+'|'+x).lower()]=q[...,j]
        k+=1
    i.close(); g=lambda e:next((b for a,b in L.items() if 'combined' in a and a.endswith(e)))
    return np.nan_to_num(np.stack([g('.r'),g('.g'),g('.b'),next(b for a,b in L.items() if 'mist' in a)],-1),nan=1.)
H,W=read(src,A).shape[:2]
if AV:   # the finer part fades in over 16 pixels, so its edge cannot be seen
    x0,y0,x1,y1=BOX; e=lambda n,a,b:np.clip(np.minimum(np.arange(n)-a-2,b-3-np.arange(n))/16,0,1); FM=(e(H,y0,y1)[:,None]*e(W,x0,x1)[None])[...,None].astype(F4)
C=np.zeros((N,H,W,4),F2); G=np.zeros((N,H,W,3),F2); Q=np.zeros((N,H,W),F2); S5=np.zeros((N,H,W,3),F2)
# compare the way the eye does: in the finished picture's brightness, not in raw light
def eye(c): c=np.maximum(c[...,:3],0)*1.35; return np.sqrt(np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1))
def load(n):
    c=read(src,A+n)
    if AV: c=c*(1-FM)+read(AV,A+n)*FM
    C[n]=np.clip(c,-60,60); G[n]=eye(c)
list(E(TH).map(load,range(N))); print('read %d frames %.0fs'%(N,time.time()-T),flush=True)
at=lambda n:n%N if LOOP==N else min(max(n,0),N-1); g=lambda n:G[at(n)].astype(F4)
def box(x,r):
    for ax in(0,1):
        p=np.pad(x,[(r,r) if a==ax else (0,0) for a in(0,1)],'edge'); n=x.shape[ax]; x=sum((p[j:j+n] if ax==0 else p[:,j:j+n]) for j in range(2*r+1))/(2*r+1)
    return x
# grain: neighbouring steps point opposite ways, by exactly its own size squared
def turn(n): a,b,c=g(n-1),g(n),g(n+1); Q[n]=-((c-b)*(b-a)).mean(-1)
def calm(n): S5[n]=sum(g(n+k) for k in range(-2,3))/5
list(E(TH).map(turn,range(N))); list(E(TH).map(calm,range(N)))
def work(n):
    # a car or a light that flies past also goes up and down once: the three largest swings are left out
    s=np.zeros((H,W),F4); m=0; t1=np.full((H,W),-1.,F4); t2=t1.copy(); t3=t1.copy(); near=[k for k in range(-K,K+1) if LOOP==N or 0<=n+k<N]
    for k in near: q=np.clip(Q[at(n+k)].astype(F4),-CAP,CAP); s+=q; m+=1; a=np.maximum(t1,q); q=np.minimum(t1,q); t1=a; a=np.maximum(t2,q); q=np.minimum(t2,q); t2=a; t3=np.maximum(t3,q)
    s=np.clip(box((s-t1-t2-t3)/max(m-3,1)*SURE*F4(np.interp(m,[9,17,25,33],[6.5,3.4,2.4,1.96])),2),1e-6,CAP); q1=1/(2*s+4e-6); q2=1/(2*s/TIGHT+4e-6)
    acc=C[n].astype(F4); tot=np.ones((H,W),F4); g0=g(n); s0=S5[n].astype(F4)
    for k in near:
        if k==0: continue
        o=at(n+k); d=box(((g(o)-g0)**2).mean(-1),1)*q1; e=box(((S5[o].astype(F4)-s0)**2).mean(-1),1)*q2; w=np.exp(-np.maximum(d-1.8,0)*1.2-np.maximum(e-1.6,0)*1.2)*F4(1-(abs(k)/(K+1))**4); acc+=C[o].astype(F4)*w[...,None]; tot+=w
    acc/=tot[...,None]; f=f'{dst}/raw-window-{A+n:03d}.exr'; o=oiio.ImageOutput.create(f); sp=oiio.ImageSpec(W,H,4,'half'); sp.channelnames=('Combined.R','Combined.G','Combined.B','Mist.Z'); sp.attribute('compression','zip'); o.open(f,sp); o.write_image(acc.astype(F4)); o.close()
    st=f'{src}/rawst-window-{A+n:03d}.exr'
    if os.path.exists(st): shutil.copyfile(st,f'{dst}/rawst-window-{A+n:03d}.exr')
    return float(tot.mean())
u=list(E(TH).map(work,range(N))); print('STEADY-DONE %d frames, %.1f averaged on average, %.0fs'%(N,np.mean(u),time.time()-T),flush=True)
