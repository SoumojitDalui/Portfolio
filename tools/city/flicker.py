"""Flicker test. A lamp that strobes goes up, down, up: count reversals of real size at every pixel.
   Things that pass by once, or drift smoothly, do not count."""
import sys,glob,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as E
d,out=sys.argv[1:3]; fs=sorted(glob.glob(d+'/*.jpg')); g=lambda f:np.asarray(Image.open(f).convert('L').resize((960,540),Image.BOX),dtype=np.float32)
A=np.stack(list(E(8).map(g,fs))); D=np.diff(A,axis=0); T=10; rev=((np.sign(D[1:])!=np.sign(D[:-1]))&(np.abs(D[1:])>T)&(np.abs(D[:-1])>T)).mean(0)
b=A.mean((1,2)); print(d.split('/')[-1],len(fs),'frames | picture that strobes (reverses in >15% of frames):',round(float((rev>.15).mean()*100),2),'% | average reversals per pixel:',round(float(rev.mean()*100),2),'% | whole-picture wobble',round(float(np.abs(np.diff(b,2)).mean()),3))
Image.fromarray(np.clip(rev*500,0,255).astype(np.uint8)).save(out)
