"""joins.py <folder> <pattern with %04d> <frames>: is the step from the last frame back to the first like any other step?"""
import sys,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as E
d,p,n=sys.argv[1],sys.argv[2],int(sys.argv[3]); A=np.stack(list(E(4).map(lambda i:np.asarray(Image.open(f'{d}/{p%i}').convert('RGB').resize((320,180),Image.BOX),dtype=np.float32),range(1,n+1)))); s=np.abs(np.diff(np.concatenate([A,A[:1]]),axis=0)).mean((1,2,3))
o=np.argsort(s)[::-1][:5]; print('%-10s usual step %.2f, 95%% below %.2f, last to first %.2f, largest at'%(p[:p.index('-')] if '-' in p else p,np.median(s),np.percentile(s,95),s[-1]),[(int(i)+1,round(float(s[i]),2)) for i in o])
