"""plate.py <loop name> [stride]: the street without anything that moves, in colour and distance, from the calmed frames of a loop.
Goes to out/plate-NAME.npy (rows, columns, red green blue distance)."""
import sys,numpy as np,OpenImageIO as oiio
from concurrent.futures import ThreadPoolExecutor as E
tag=sys.argv[1]; st=int(sys.argv[2]) if len(sys.argv)>2 else 11
def read(f):
    i=oiio.ImageInput.open(f'out/loop-{tag}-ok/raw-window-{f:03d}.exr'); q=i.read_image(0,0,0,4,'half'); i.close(); return q
A=np.stack(list(E(8).map(read,range(1,689,st)))); print(A.shape,flush=True); P=np.empty(A.shape[1:],np.float32)
def row(y): P[y:y+60]=np.median(A[:,y:y+60].astype(np.float32),0)
list(E(8).map(row,range(0,A.shape[1],60))); np.save(f'out/plate-{tag}.npy',P.astype(np.float16)); print('plate',tag,float(np.nanmax(P)))
