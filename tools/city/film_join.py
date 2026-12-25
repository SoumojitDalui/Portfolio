"""film_join.py <shots folder> <out.mp4> <repeats>: the page's pictures as one loop that runs back into itself.
The city repeats exactly every 688 pictures. The room does not (coffee steam, radio), so 24 pictures filmed past the
join are dissolved into the first 24: the city is the same in both, only the room is eased over."""
import sys,subprocess as sp,numpy as np,os
from PIL import Image
d,out,rep=sys.argv[1],sys.argv[2],int(sys.argv[3]); L,X=688,24; f=lambda n:np.asarray(Image.open(f'{d}/{n:03d}.jpg').convert('RGB'),dtype=np.float32)
def pic(i):
    if i>X: return f(i).astype(np.uint8)
    w=i/(X+1); return (f(L+i)*(1-w)+f(i)*w+.5).astype(np.uint8)
h,w=pic(1).shape[:2]; one=out.replace('.mp4','-one.mkv')
p=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','30','-i','-','-c:v','libx264','-preset','ultrafast','-qp','6','-pix_fmt','yuv444p',one],stdin=sp.PIPE)
for i in range(1,L+1): p.stdin.write(pic(i).tobytes())
p.stdin.close(); p.wait()
sp.run(['ffmpeg','-v','error','-y','-stream_loop',str(rep-1),'-i',one,'-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',out],check=True); os.remove(one); print(out,os.path.getsize(out)//1000,'kB')
