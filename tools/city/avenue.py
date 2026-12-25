"""Flicker in one part of the picture, at full size: how often each pixel goes up, down, up again."""
import sys,glob,numpy as np
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor as E
d,box,out=sys.argv[1],tuple(map(int,sys.argv[2].split(','))),sys.argv[3]; a,b=(map(int,sys.argv[4].split('-')) if len(sys.argv)>4 else (1,240))
fs=[f for f in sorted(glob.glob(d+'/*.jpg')) if a<=int(f[-7:-4])<=b]; g=lambda f:np.asarray(Image.open(f).convert('RGB').crop(box),dtype=np.float32).max(-1)
A=np.stack(list(E(6).map(g,fs))); D=np.diff(A,axis=0)
for T in(8,20): r=((np.sign(D[1:])!=np.sign(D[:-1]))&(np.abs(D[1:])>T)&(np.abs(D[:-1])>T)).mean(0); print(f'{d.split("/")[-1]} {len(fs)} frames, change >{T}: flickering pixels {100*(r>.1).mean():.2f}%  average {100*r.mean():.2f}%')
r=((np.sign(D[1:])!=np.sign(D[:-1]))&(np.abs(D[1:])>8)&(np.abs(D[:-1])>8)).mean(0); im=Image.open(fs[len(fs)//2]).convert('RGB').crop(box); h=np.asarray(im,dtype=np.float32)*.35; h[...,0]=np.clip(h[...,0]+r*700,0,255); k=max(1,int(960/im.width)); W=Image.new('RGB',(im.width*k*2+6,im.height*k)); W.paste(im.resize((im.width*k,im.height*k),Image.LANCZOS),(0,0)); W.paste(Image.fromarray(h.astype(np.uint8)).resize((im.width*k,im.height*k),Image.NEAREST),(im.width*k+6,0)); W.save(out,quality=92); np.save(out+'.npy',r)
