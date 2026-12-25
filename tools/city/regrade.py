"""regrade.py <loop> <night|dusk|day> [workers]: finish a rendered loop again, with every flying car cut out from what is behind it.
Makes out/fin-LOOP/001.jpg ... and, beside each, 001.png: how much of each pixel is flying car (the top 480 rows)."""
import subprocess as sp,sys,os,time,tarfile
from concurrent.futures import ThreadPoolExecutor as E
tag,tm=sys.argv[1:3]; n=int(sys.argv[3]) if len(sys.argv)>3 else 20; t=time.time(); D=f'out/fin-{tag}'; os.makedirs(D,exist_ok=True); log=lambda *a:open(f'out/regrade-{tag}.log','a').write('%5.0fs %s\n'%(time.time()-t,' '.join(map(str,a))))
if not os.path.exists(f'out/plate-{tag}.npy'): sp.run([sys.executable,'plate.py',tag],check=True)
e=dict(os.environ,TIME=tm,PLATE=f'out/plate-{tag}.npy',MATTE='1')
go=lambda f:sp.run([sys.executable,'grade.py',f'out/loop-{tag}-ok/raw-window-{f:03d}.exr',f'{D}/{f:03d}.jpg','1'],env=e,capture_output=True).returncode==0
log('start'); ok=sum(E(n).map(go,range(1,689)))
with tarfile.open(D+'.tar','w') as q: q.add(D,f'fin-{tag}')
log('REGRADE-DONE',ok,'of 688')
