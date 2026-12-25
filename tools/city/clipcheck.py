"""clipcheck.py <clip> <x0,y0,x1,y1 of the avenue> <join frame or 0>: flicker in the avenue and the step across the join, in the finished clip"""
import sys,subprocess as sp,numpy as np
f,box,j=sys.argv[1],tuple(map(int,sys.argv[2].split(','))),int(sys.argv[3]); x0,y0,x1,y1=box; w,h=x1-x0,y1-y0
def grab(vf,w,h,n,ss=0): r=sp.run(['ffmpeg','-v','error','-ss',str(ss),'-i',f,'-vf',vf,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; return np.frombuffer(r,np.uint8).reshape(-1,h,w,3).astype(np.float32)
A=grab(f'crop={w}:{h}:{x0}:{y0}',w,h,300,2).max(-1); D=np.diff(A,axis=0); o=[]
for T in(8,20): r=((np.sign(D[1:])!=np.sign(D[:-1]))&(np.abs(D[1:])>T)&(np.abs(D[:-1])>T)).mean(0); o.append('over %d: %.2f%%'%(T,100*(r>.1).mean()))
print(f,'avenue flicker',', '.join(o))
if j: B=grab('scale=480:270',480,270,150,j/30-2.5).astype(np.int16); s=np.abs(np.diff(B,axis=0)).mean((1,2,3)); j=75; print('   step across the join at most %.2f, ordinary steps %.2f to %.2f, middle %.2f'%(s[j-2:j+1].max(),np.percentile(s,2),np.percentile(s,98),np.median(s)))
