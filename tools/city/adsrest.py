"""Draws board objects for the frames that are missing from the full 344-frame loop, both cards at once, and packs them."""
import subprocess as sp,os,time,glob,tarfile
from concurrent.futures import ThreadPoolExecutor as E
B=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'; O='D:/claude-render/v3/out'; T=time.time()
say=lambda *a: open('out/adsrest.log','a').write('%4.0fs '%(time.time()-T)+' '.join(map(str,a))+'\n')
J=[('chrome',1200,1200,90,0,'151-247'),('chrome',1200,1200,90,1,'248-344'),('pizza',900,1309,90,1,'151-247'),('pizza',900,1309,90,0,'248-344'),('hand',1000,1250,80,0,'151-344'),('boombox',1000,769,80,1,'151-344')]
def go(j):
    n,w,h,s,g,f=j; r=sp.run([B,'-b','--factory-startup','--python-exit-code','3','--python','ads.py','--','D:/claude-render/ads',O,n,str(w),str(h),str(s),f],env=dict(os.environ,CUDA_VISIBLE_DEVICES=str(g)),stdout=open(f'out/adsrest-{n}-{f}.log','w'),stderr=sp.STDOUT,stdin=sp.DEVNULL).returncode; say(n,f,'exit',r); return r
say('start'); bad=sum(map(bool,E(6).map(go,J)))
with tarfile.open('out/adsrest.tar','w') as t: [t.add(f'{O}/ad-{n}/{i:04d}.png',f'ad-{n}/{i:04d}.png') for n in('chrome','pizza','hand','boombox') for i in range(151,345)]
say('REST-DONE failed',bad)
