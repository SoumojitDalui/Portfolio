"""Grade a run of frames in parallel."""
import sys,subprocess,glob
from concurrent.futures import ThreadPoolExecutor as E
v,name,k=sys.argv[1:4]; fs=sorted(glob.glob(f'out/raw-{v}-[0-9][0-9][0-9].exr')); go=lambda f:subprocess.run([sys.executable,'grade.py',f,f'out/clip-{name}/{f[-7:-4]}.jpg',k],capture_output=True).returncode
import os; os.makedirs(f'out/clip-{name}',exist_ok=True); print('graded',len(fs),'frames, failures',sum(1 for r in E(14).map(go,fs) if r))
