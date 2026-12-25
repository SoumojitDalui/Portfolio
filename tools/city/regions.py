"""regions.py <first-last> <frames folder> ... : flicker at full size in each part of the window picture. The map goes to <folder>-map.jpg"""
import sys,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as E
a,z=map(int,sys.argv[1].split('-')); P={'avenue':(820,560,1060,890),'crossing':(740,890,1200,1010),'street left':(0,890,740,1010),'street right':(1200,890,1920,1010),'club wall':(200,590,640,790),'boards':(430,320,1920,735),'buildings left':(0,450,420,890),'buildings right':(1070,735,1920,890),'sky':(0,0,1920,160)}
for d in sys.argv[2:]:
    A=np.stack(list(E(6).map(lambda f:np.asarray(Image.open(f'{d}/{f:03d}.jpg').convert('L'),dtype=np.int16),range(a,z+1)))); D=np.diff(A,axis=0); same=(np.sign(D[1:])!=np.sign(D[:-1])); r=(same&(np.abs(D[1:])>8)&(np.abs(D[:-1])>8)).mean(0); q=(same&(np.abs(D[1:])>20)&(np.abs(D[:-1])>20)).mean(0)
    print(d.split('/')[-1],' '.join(f'| {n} {100*(r[y0:y1,x0:x1]>.1).mean():.1f}/{100*(q[y0:y1,x0:x1]>.1).mean():.1f}' for n,(x0,y0,x1,y1) in P.items()))
    im=np.asarray(Image.open(f'{d}/{(a+z)//2:03d}.jpg').convert('RGB'),dtype=np.float32)*.4; im[...,0]=np.clip(im[...,0]+r*700,0,255); Image.fromarray(im.astype(np.uint8)).save(d+'-map.jpg',quality=88)
