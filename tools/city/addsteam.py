"""addsteam.py <tag> <steam from which loop> : put the steam layer beside the calmed frames, finish and pack them again"""
import subprocess as sp,sys,glob,os,shutil,tarfile,time
from concurrent.futures import ThreadPoolExecutor as E
t,s=sys.argv[1:3]; T=time.time(); ok=f'out/loop-{t}-ok'; D=f'out/clip-{t}'; log=lambda m:open(f'out/addsteam-{t}.log','a').write(m+'\n'); st=glob.glob(f'out/loop-{s}/rawst-window-*.exr'); [shutil.copyfile(f,f'{ok}/{os.path.basename(f)}') for f in st]; fs=sorted(glob.glob(ok+'/raw-window-*.exr')); log(f'{len(st)} steam layers for {len(fs)} frames')
n=sum(E(36).map(lambda f:sp.run([sys.executable,'grade.py',f,f'{D}/{f[-7:-4]}.jpg','1'],capture_output=True).returncode==0,fs))
with tarfile.open(D+'.tar','w') as a: a.add(D,f'clip-{t}')
log(f'ADDSTEAM-DONE {n} frames {time.time()-T:.0f}s')
