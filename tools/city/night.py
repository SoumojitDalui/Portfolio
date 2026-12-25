"""The whole render list, run on the PC by itself: a sleeping laptop or a dropped connection cannot stop it."""
import subprocess as sp,os,sys,glob,time,tarfile
from concurrent.futures import ThreadPoolExecutor as E
B=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'; T=time.time(); os.makedirs('out',exist_ok=True)
def say(*a): open('out/night.log','a').write('%5.0fs '%(time.time()-T)+' '.join(map(str,a))+'\n')
QUEUE=[[('window',1920,96,'1-75',1),('corner',1920,64,'1-60',1),('corner,carts',2560,160,'25-25',0)],[('window',1920,96,'76-150',1),('corner',1920,64,'61-120',1),('window,steam',2560,160,'65-90',0)]]
def card(g):
    bad=0
    for v,w,s,fr,resume in QUEUE[g]:
        e=dict(os.environ,WALL='344',STEAMDIR='steam-f',CUDA_VISIBLE_DEVICES=str(g)); e.pop('RESUME',None)
        if resume: e['RESUME']='1'
        for go in range(3):
            r=sp.run([B,'-b','--factory-startup','--python-exit-code','3','--python','city.py','--',v,str(w),str(s),fr],env=e,stdout=open(f'out/night-card{g}.log','a'),stderr=sp.STDOUT,stdin=sp.DEVNULL).returncode; say('card',g,v,fr,'exit',r)
            if r==0: break
        bad+=r!=0
    return bad
def pack(v):
    with tarfile.open(f'out/clip-{v}.tar','w') as t: t.add(f'out/clip-{v}',f'clip-{v}')
say('start'); bad=sum(E(2).map(card,(0,1)))
for v,k in(('window','1'),('corner','.5')): say(sp.run([sys.executable,'gradeall.py',v,v,k],capture_output=True,text=True).stdout.strip()); pack(v)
for v,k in(('window','1'),('corner','.5'),('carts','.5'),('steam','.5')): say('still',v,sp.run([sys.executable,'grade.py',f'out/raw-{v}.exr',f'out/f1-{v}.jpg',k],capture_output=True).returncode)
say('NIGHT-DONE','failed',bad)
