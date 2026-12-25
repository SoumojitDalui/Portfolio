"""Four ways of rendering the same small part, two on each card: which one stands still?   crops.py <x0,y0,x1,y1> <first-last> <reach> name:samples:noise[:SETTING=value] ..."""
import subprocess as sp,os,sys,glob,tarfile,time
from concurrent.futures import ThreadPoolExecutor as E
B=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'; box,fr,k=sys.argv[1:4]; a,z=fr.split('-'); T=time.time(); log=lambda *q:open('out/crops.log','a').write('%4.0fs '%(time.time()-T)+' '.join(map(str,q))+'\n'); open('out/crops.log','w').close()
def go(j):
    i,v=j; n,spp,noise,*f=v.split(':'); d=f'D:/claude-render/v3/out/loop-{n}/'; os.makedirs(d,exist_ok=True); [os.remove(q) for q in glob.glob(d+'raw*.exr')]
    e=dict(os.environ,WALL='344',ADS='ads344',NADS='150' if int(z)<=150 else '344',STEAMDIR='steam-g',CUDA_VISIBLE_DEVICES=str(i%2),RAWDIR=d,NOSTEAM='1',CROP=box,NOISE=noise,**dict(q.split('=') if '=' in q else (q,'1') for q in f)); r=sp.run([B,'-b','--factory-startup','--python-exit-code','3','--python','city.py','--','window','1920',spp,fr],env=e,stdout=open(f'out/crops-{n}.log','w'),stderr=sp.STDOUT,stdin=sp.DEVNULL).returncode; log(n,'rendered, exit',r)
    sp.run([sys.executable,'-u','steady.py',d[:-1],f'out/loop-{n}q',a,z,k],env=dict(os.environ,TH='10'),stdout=open(f'out/crops-{n}q.log','w'),stderr=sp.STDOUT)
    for t in(n,n+'q'):
        os.makedirs(f'out/clip-{t}',exist_ok=True); [sp.run([sys.executable,'grade.py',q,f'out/clip-{t}/{q[-7:-4]}.jpg','1'],capture_output=True) for q in sorted(glob.glob(f'out/loop-{t}/raw-window-*.exr'))]
    log(n,'graded'); return n
V=sys.argv[4:]; N=list(E(6).map(go,enumerate(V)))
with tarfile.open('out/crops.tar','w') as t: [t.add(f'out/clip-{n}{q}',f'clip-{n}{q}') for n in N for q in('','q')]
log('CROPS-DONE')
