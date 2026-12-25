"""tod.py <dusk|day|night> <card> <width> <samples> <frame> <tag>: one full picture of the window at another time of day"""
import subprocess as sp,os,sys
t,k,w,q,f,tag=sys.argv[1:]; B=r'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'; R=f'D:/claude-render/v3/out/tod-{tag}/'
e=dict(os.environ,TIME=t,WALL='344',ADS='ads344',NADS='344',STEAMDIR='steam-g',CUDA_VISIBLE_DEVICES=k,RAWDIR=R,NOSTEAM='1',NOISE='.005')
r=sp.run([B,'-b','--factory-startup','--python-exit-code','3','--python','city.py','--','window',w,q,f],env=e,capture_output=True,text=True,stdin=sp.DEVNULL); print('\n'.join(l for l in r.stdout.splitlines() if 'rror' in l or l.startswith('[') or 'File "' in l)[-1500:],r.returncode)
import shutil; s_=f'out/{os.environ.get("ST","loop-w7")}/rawst-window-{int(f):03d}.exr'; os.path.exists(s_) and shutil.copyfile(s_,R+'rawst-window.exr'); print('steam',os.path.exists(s_))
r=sp.run([sys.executable,'grade.py',R+'raw-window.exr',f'out/tod-{tag}.jpg','1'],env=e,capture_output=True,text=True); print(r.stdout[-300:],r.stderr[-600:])
