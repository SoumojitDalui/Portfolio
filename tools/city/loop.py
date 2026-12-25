"""Render, calm, finish and pack one loop on the PC by itself: a sleeping laptop or a dropped connection cannot stop it.
   loop.py <name> <first> <last> <base samples:noise, or the word later to read it from base-NAME.txt when its turn comes> <avenue samples:noise> <workers per card> <steam from which loop> [night|dusk|day]
Three things are rendered: the whole picture, the avenue again at far higher quality (it is 9 % of the picture and full
of small lights), and the steam (taken over from an earlier loop, it does not change). Then steady.py takes the shimmer out."""
import subprocess as sp,os,sys,glob,time,tarfile,shutil
from concurrent.futures import ThreadPoolExecutor as E
B=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'; T=time.time(); TAG=sys.argv[1]; A,Z=map(int,sys.argv[2:4]); BASE,FINE=sys.argv[4:6]; PER=int(sys.argv[6]); ST=sys.argv[7]; os.environ['TIME']=sys.argv[8] if len(sys.argv)>8 else 'night'; LEN=688; BOX='760,500,1160,940'; R='D:/claude-render/v3/out/loop-'; RAW,AV,OUT=f'{R}{TAG}/',f'{R}{TAG}-av/',f'{R}{TAG}-ok/'; [os.makedirs(d,exist_ok=True) for d in(RAW,AV,OUT)]
def say(*a): open(f'out/loop-{TAG}.log','a').write('%5.0fs '%(time.time()-T)+' '.join(map(str,a))+'\n')
fr=list(range(A,Z+1)); size=-(-len(fr)//(2*PER)); parts=[(kind,fr[i:i+size]) for kind in('fine','base') for i in range(0,len(fr),size)]; import queue; card=queue.Queue(); [card.put(i%2) for i in range(2*PER)]
def work(j):
    i,(kind,p)=j; k=card.get(); q,noise=(open(f'base-{TAG}.txt').read().strip() if BASE=='later' and kind=='base' else BASE if kind=='base' else FINE).split(':'); e=dict(os.environ,WALL='344',ADS='ads344',NADS='344',STEAMDIR='steam-g',CUDA_VISIBLE_DEVICES=str(k),RAWDIR=RAW if kind=='base' else AV,RESUME='1',NOSTEAM='1',NOISE=noise)
    if kind=='fine': e.update(CROP=BOX,PART='1')
    try:
        for go in range(3):
            r=sp.run([B,'-b','--factory-startup','--python-exit-code','3','--python','city.py','--','window','1920',q,f'{p[0]}-{p[-1]}' if len(p)>1 else f'{p[0]}-{p[0]+1}'],env=e,stdout=open(f'out/loop-{TAG}-{i}.log','a'),stderr=sp.STDOUT,stdin=sp.DEVNULL).returncode; say(kind,p[0],p[-1],'exit',r)
            if r==0: return 0
        return 1
    finally: card.put(k)
say('start',len(fr),'frames in',len(parts),'parts'); bad=sum(E(2*PER).map(work,enumerate(parts))); say('rendered, failed parts',bad)
for f in fr:
    s=f'D:/claude-render/v3/out/{ST}/rawst-window-{f:03d}.exr'; d=f'{RAW}rawst-window-{f:03d}.exr'
    if os.path.exists(s) and not os.path.exists(d): shutil.copyfile(s,d)
say('steam layers',len(glob.glob(RAW+'rawst-*.exr')),'of',len(fr))
r=sp.run([sys.executable,'-u','steady.py',RAW[:-1],OUT[:-1],str(A),str(Z),'14',str(LEN if len(fr)==LEN else 0)],env=dict(os.environ,AV=AV[:-1],BOX=BOX,TH='40'),stdout=open(f'out/steady-{TAG}.log','w'),stderr=sp.STDOUT).returncode; say('calmed, exit',r)
D=f'out/clip-{TAG}'; os.makedirs(D,exist_ok=True); fs=sorted(glob.glob(OUT+'raw-window-*.exr'))
ok=sum(E(20).map(lambda f:sp.run([sys.executable,'grade.py',f,f'{D}/{f[-7:-4]}.jpg','1'],capture_output=True).returncode==0,fs))
with tarfile.open(D+'.tar','w') as t: t.add(D,f'clip-{TAG}')
say('LOOP-DONE','failed',bad,'graded',ok,'of',len(fr))
