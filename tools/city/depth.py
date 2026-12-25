"""How far away everything is, as one small grey picture (empty street): fog on the page follows it.
Whatever passes by is always nearer than what is behind it, so the far end of all moments is the empty street."""
import numpy as np,OpenImageIO as oiio
from concurrent.futures import ThreadPoolExecutor as E
def read(f):
    i=oiio.ImageInput.open(f'out/loop-w7-ok/raw-window-{f:03d}.exr'); q=i.read_image(0,0,3,4,'float')[...,0]; i.close(); return np.clip(np.nan_to_num(q,nan=1.),0,1)
A=np.stack(list(E(8).map(read,range(1,689,7)))); m=np.empty(A.shape[1:],np.float32)
def row(y): m[y:y+60]=np.percentile(A[:,y:y+60],88,0)
list(E(8).map(row,range(0,1080,60))); P=np.nan_to_num(np.load('out/plate-w7.npy')[...,3].astype(np.float32),nan=1.)
d=m-P; bad=(d>.02)&(np.arange(1080)[:,None]<480); ys,xs=np.where(bad); print('plate nearer than the empty street:',len(ys),'pixels'); 
for k in range(0,1920,80):
    q=xs//80*80==k
    if q.sum()>25: print('  x',xs[q].min(),xs[q].max(),'y',ys[q].min(),ys[q].max(),'n',q.sum(),'by %.2f'%d[ys[q],xs[q]].max())
z=70+1200*m; z[m>.985]=4000; far=1-np.exp(-(z-60)/420)   # 0 at the quay, 1 in the sky
h,w=far.shape; far=far.reshape(h//2,2,w//2,2).mean((1,3)); o=oiio.ImageOutput.create('out/depth.png'); sp=oiio.ImageSpec(w//2,h//2,1,'uint8'); o.open('out/depth.png',sp); o.write_image((far*255+.5).astype(np.uint8)[...,None]); o.close()
