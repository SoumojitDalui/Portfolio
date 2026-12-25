"""The club wall: flowing light, with the DJ's shadow falling across it. 344 frames that loop.
   python visuals.py <out> <matte dir or -> a b step width"""
import sys,os,math,numpy as np
N=344
def hexc(h): return np.array([(int(h[i:i+2],16)/255)**2.2 for i in(0,2,4)],np.float32)
def ramp(v,stops):
    v=np.clip(v,0,1); xs=[s[0] for s in stops]; cs=np.stack([hexc(s[1])*s[2] for s in stops]); return np.stack([np.interp(v,xs,cs[:,k]) for k in range(3)],-1).astype(np.float32)
def grid(w,h): a=w/h; x,y=np.meshgrid(np.linspace(-a,a,w,dtype=np.float32),np.linspace(1,-1,h,dtype=np.float32)); return x,y
def silk(x,y,ph,pal,seed=0.):
    """Folded light: a few warps of the plane, then lit like cloth."""
    px,py=x*1.05+seed,y*1.05
    for k in range(1,6):
        a=.62/k; px=px+a*np.sin(k*1.27*py+ph*(1 if k%2 else -1)+k*1.9+seed); py=py+a*np.cos(k*1.13*px+ph*(1 if k%3 else 2)*.5*2+k*.7)
    h=np.sin(px*1.6+py*.9)+.5*np.sin(py*2.1-px*.7+ph); gy,gx=np.gradient(h); s=x.shape[1]/900; gx*=s*26; gy*=s*26; inv=1/np.sqrt(gx*gx+gy*gy+1); lit=np.clip((-gx*.55+gy*.65+.52)*inv,0,1); rim=np.clip((gx*.75-gy*.2+.05)*inv,0,1)
    c=ramp(.10+.55*(h+1.5)/3+.30*lit,pal[0]); c+=ramp(rim,pal[1])*(rim**3)[...,None]*1.2; c+=(lit**22)[...,None]*np.array([1.,.82,.86],np.float32)*1.5; return c
def tunnel(x,y,ph,cols):
    """Rounded frames of light travelling out of the dark towards the crowd."""
    r=np.maximum(np.abs(x)*.62,np.abs(y))*.55+np.hypot(x*.62,y)*.45; d=1/(r+.035); out=np.zeros(x.shape+(3,),np.float32); a=np.arctan2(y,x)
    f=d*1.05+ph/math.tau*3; k=np.floor(f); u=f-k; w=np.clip(.030+.05*r,0,.2); line=np.exp(-((u-.5)/w)**2); halo=np.exp(-np.abs(u-.5)*7)*.16; fade=np.clip(r*1.5,0,1)**1.2; sweep=.55+.45*np.cos(a*2-ph+k*1.7); mixv=(np.sin(k*2.4)*.5+.5)[...,None]
    out=((line+halo)*fade*sweep)[...,None]*(cols[0]*(1-mixv)+cols[1]*mixv); core=np.exp(-(r*3.0)**2)[...,None]*cols[2]+np.exp(-r*3.2)[...,None]*cols[1]*.35; return out*2.6+core
WARM=([(0,'05010f',1),(.34,'22053f',1),(.56,'a80f5c',1.05),(.76,'ff3d2a',1.2),(.92,'ffa566',1.3),(1,'fff0dc',1.4)],[(0,'000000',1),(.5,'3a1cff',1),(1,'35b6ff',1.2)])
COLD=([(0,'02030c',1),(.36,'0a1048',1),(.6,'1a45d0',1.1),(.8,'27b8f0',1.1),(.94,'b8f0ff',1.2),(1,'ffffff',1.3)],[(0,'000000',1),(.5,'7a14c8',1),(1,'ff3fa0',1.1)])
def wall(i,w,h):
    x,y=grid(w,h); ph=math.tau*i/N; t=i/N
    # three looks, eased from one to the next, back to the first at the end
    s=lambda a,b:(lambda q:q*q*(3-2*q))(min(1,max(0,(t-a)/(b-a)))); w2=s(.32,.38)*(1-s(.62,.68)); w3=s(.62,.68)*(1-s(.94,1.0)); w1=max(0,1-w2-w3); c=0
    if w1>0: c=c+w1*silk(x,y,ph,WARM)
    if w2>0: c=c+w2*tunnel(x,y,ph*2,(hexc('ff2f86')*1.2,hexc('6a5bff')*1.3,hexc('ff3f9a')*1.5))
    if w3>0: c=c+w3*silk(x*1.1,y*1.1,ph,COLD,3.1)
    # a pool of light behind the performer, so the shadow always reads
    c=c*(.62+.75*np.exp(-((x-.02)**2*.8+(y+.05)**2*1.1)))[...,None]; return c
def blur(a,r):
    if r<.5: return a
    n=int(r*2.5)+1; k=np.exp(-np.arange(-n,n+1)**2/(2*r*r)); k/=k.sum()
    for ax in(0,1): a=np.apply_along_axis(lambda m:np.convolve(np.pad(m,n,'edge'),k,'valid'),ax,a)
    return a
def job(a):
    i,out,matte,w=a; import OpenImageIO as oiio; h=round(w/2.127); c=wall(i,w,h)
    if matte!='-':
        m=oiio.ImageInput.open(f'{matte}/{i+1:04d}.png').read_image(0,0,0,4,'float')[...,3]
        if m.shape!=(h,w): b=oiio.ImageBuf(m[...,None].copy()); m=oiio.ImageBufAlgo.resize(b,roi=oiio.ROI(0,w,0,h)).get_pixels()[...,0]
        # two lamps throw it: a dark core with a soft edge, and a wider ghost beside it
        s=w/1440; core=blur(m,3.2*s); wide=blur(m,15*s); g=np.zeros_like(m); dx,dy=int(46*s),int(10*s); g[:-dy,dx:]=blur(m,24*s)[dy:,:-dx]; keep=(1-.955*np.clip(core*.82+wide*.18,0,1))*(1-.30*g*(1-core)); c=c*keep[...,None]+hexc('1c0a38')*.10*core[...,None]
    # cabinet seams of an LED wall
    S=w/28.5; yy,xx=np.mgrid[0:h,0:w]; r=np.random.default_rng(3); cab=r.normal(1,.012,(40,70))[(yy/S).astype(int)%40,(xx/S).astype(int)%70]; c=c*cab[...,None]
    c=np.clip(c,0,4); o=oiio.ImageOutput.create(f'{out}/{i+1:04d}.exr'); sp=oiio.ImageSpec(w,h,3,'half'); sp.attribute('compression','dwaa:60'); o.open(f'{out}/{i+1:04d}.exr',sp); o.write_image(c.astype(np.float32)); o.close(); return i
if __name__=='__main__':
    import time; from multiprocessing import Pool; t=time.time(); out,matte,a,b,st,w=sys.argv[1],sys.argv[2],*[int(x) for x in sys.argv[3:7]]; os.makedirs(out,exist_ok=True)
    with Pool(24) as p: n=len(p.map(job,[(i,out,matte,w) for i in range(a,b,st)],chunksize=2))
    print('wall',n,'frames',round(time.time()-t,1),'s')
