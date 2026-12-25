"""Lay out the street screens: colour, type, and an object that breaks the frame. compose.py <artdir> <outdir> [a b]"""
import sys,os,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops
import numpy as np
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','fonts')
def font(sz,wt=900,wd=125,f='Archivo'):
    t=ImageFont.truetype(f'{F}/{f}.ttf',int(sz)); 
    if f=='Archivo': t.set_variation_by_axes([wt,wd])
    return t
def fit(t,w,wt=900,wd=125): f=font(400,wt,wd); b=f.getbbox(t); return font(400*w/(b[2]-b[0]),wt,wd)
def put(im,t,x,y,f,col,anchor='la',track=0):
    """Text placed by its real ink edge, with optional letter spacing."""
    d=ImageDraw.Draw(im)
    if track:
        w=sum(f.getlength(c)+track for c in t)-track; x0=x-(w if anchor[0]=='r' else w/2 if anchor[0]=='m' else 0)
        for c in t: d.text((x0,y),c,font=f,fill=col,anchor='l'+anchor[1]); x0+=f.getlength(c)+track
        return w
    b=f.getbbox(t,anchor=anchor); d.text((x-(b[0] if anchor[0]=='l' else 0),y),t,font=f,fill=col,anchor=anchor); return b[2]-b[0]
def grad(w,h,fn):
    y,x=np.mgrid[0:h,0:w].astype(np.float32); c=fn(x/w,y/h); return Image.fromarray(np.clip(c,0,255).astype(np.uint8))
rgb=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],np.float32)
def art(d,n,i): p=f'{d}/ad-{n}/{i:04d}.png'; return Image.open(p if os.path.exists(p) else f'{d}/ad-{n}.png').convert('RGBA')
def lay(im,a,x,y,s,shadow=0,col=(0,0,0),dx=0,dy=0):
    a=a.resize((int(a.width*s),int(a.height*s)),Image.LANCZOS); x,y=int(x-a.width/2),int(y-a.height/2)
    if shadow: k=Image.new('RGBA',im.size,col+(0,)); al=Image.new('L',im.size,0); al.paste(a.getchannel('A'),(x+dx,y+dy)); al=al.filter(ImageFilter.GaussianBlur(shadow)).point(lambda v:int(v*.75)); k.putalpha(al); im.paste(k,(0,0),k)
    im.paste(a,(x,y),a)
def led(im,cab):
    """Cabinet seams and tiny brightness differences: what makes a screen look like a screen."""
    a=np.asarray(im.convert('RGB')).astype(np.float32); h,w=a.shape[:2]; r=np.random.default_rng(5); yy,xx=np.mgrid[0:h,0:w]; g=r.normal(1,.009,(200,200))[(yy//cab)%200,(xx//cab)%200]; g=np.where((yy%cab<1)|(xx%cab<1),g*.95,g); return Image.fromarray(np.clip(a*g[...,None],0,255).astype(np.uint8))
def hero(d,i):
    W,H=1590,1350; v0,v1,ac=rgb('0a0118'),rgb('5a12d6'),rgb('ff2f7d')
    def bg(x,y): r=np.hypot((x-.56)*1.15,(y-.52)); g=np.exp(-(r*2.3)**2)[...,None]; k=np.exp(-(((x-.95)*1.4)**2+((y-1.05)*1.1)**2)*5)[...,None]; return v0+(v1-v0)*g*.95+(ac-v0)*k*.75
    im=grad(W,H,bg); lime=(206,255,64); f=fit('VANTA',W*.93); b=f.getbbox('VANTA'); th=b[3]-b[1]
    # the metal hangs over the name and its lowest points cross in front of it
    y=int(H*.945-th); put(im,'VANTA',int(W*.035),y-b[1],f,lime); lay(im,art(d,'chrome',i),W*.52,H*.425,H/1400*1.08,40,(6,0,20),0,34)
    s=font(64,800,110); put(im,'TONIGHT',int(W*.035),int(H*.055),s,(255,255,255)); put(im,'10 PM',int(W*.965),int(H*.055),s,(255,255,255),'ra'); return led(im,60)
def heroside(d,i):
    W,H=1080,1350; v0,ac=rgb('0a0118'),rgb('ff2f7d'); im=grad(W,H,lambda x,y:v0+(ac-v0)*np.exp(-(((x-.0)*1.0)**2+((y-1.0)*1.0)**2)*2.2)[...,None]*.9); f=fit('VANTA',H*.93); t=Image.new('RGBA',(H,W),(0,0,0,0)); b=f.getbbox('VANTA'); put(t,'VANTA',int(H*.035),int(W/2-(b[3]+b[1])/2),f,(206,255,64)); t=t.rotate(90,expand=True); im.paste(t,(0,0),t); return led(im,60)
def pizza(d,i):
    W,H=700,1480; im=grad(W,H,lambda x,y:rgb('ff2a10')*(1-.38*y[...,None])*(1-.25*np.abs(x-.5)[...,None])+rgb('ffb14a')*np.exp(-(((x-.5)*1.3)**2+((y-.46)*1.5)**2)*7)[...,None]*.35); cr=(255,240,214)
    f=fit('SLICE',W*.90,900,62); b=f.getbbox('SLICE'); put(im,'SLICE',int(W*.05),int(H*.035)-b[1],f,cr); lay(im,art(d,'pizza',i),W*.54,H*.535,1.50*W/1100,26,(70,0,0),16,40)
    f2=fit('TIL 4 AM',W*.90,900,75); b=f2.getbbox('TIL 4 AM'); put(im,'TIL 4 AM',int(W*.05),int(H*.965)-b[3],f2,cr); return led(im,50)
def hand(d,i):
    W,H=1500,900; im=grad(W,H,lambda x,y:rgb('0b22ff')*(1-.55*y[...,None])+rgb('49c6ff')*np.exp(-(((x-.76)*1.5)**2+((y-.45)*1.0)**2)*8)[...,None]*.55); w=(255,255,255)
    f=font(292,900,92); put(im,'BUILD',60,int(H*.075)-f.getbbox('BUILD')[1],f,w); put(im,'NIGHT',60,int(H*.075)+246-f.getbbox('NIGHT')[1],f,w); lay(im,art(d,'hand',i),W*.80,H*.62,1.30*H/1500*1.12,34,(0,6,60),-14,24)
    s=font(74,800,105); put(im,'FREE ENTRY',60,int(H*.925)-84,s,(190,255,70),'ls'); put(im,'6:30 PM, WALK IN',60,int(H*.925),s,w,'ls'); return led(im,60)
def boombox(d,i):
    W,H=800,1300; im=grad(W,H,lambda x,y:rgb('ffb000')*(1-.10*y[...,None])+rgb('ff4a00')*(y**2)[...,None]*.42-rgb('ffb000')*(y**2)[...,None]*.18); k=(18,8,4); f=fit('DUSK',W*.90,900,100); b=f.getbbox('DUSK'); put(im,'DUSK',int(W*.05),int(H*.045)-b[1],f,k); g=fit('SIGNAL',W*.90,900,85); c=g.getbbox('SIGNAL'); put(im,'SIGNAL',int(W*.05),int(H*.045)+(b[3]-b[1])+34-c[1],g,k)
    lay(im,art(d,'boombox',i),W*.5,H*.60,1.08*W/1300*1.15,30,(110,30,0),10,46); s=font(66,850,105); put(im,'ON AIR ALL NIGHT',int(W*.5),int(H*.945),s,k,'ms'); return led(im,53)
def ring(d,i):
    """The arena's wraparound: one slow ribbon of light with the show set into it."""
    import visuals as V; W,H=6200,288; y,x=np.mgrid[0:H,0:W].astype(np.float32); X=x/H*2-W/H; Y=1-y/H*2; ph=math.tau*(i-1)/V.N; X=X/ (W/H)*9.0; c=V.silk(X,Y*.55,ph,V.COLD,1.3); c=c*.30; c=np.minimum(c,.34*np.array((.35,.62,1.25),np.float32)); c=np.clip(c,0,None); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); im=Image.fromarray((np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)); f=font(172,900,125); s=font(68,800,110); u=0; wd=f.getlength('LIVE TONIGHT'); seg=W/2
    for k in range(2): x0=seg*k+390; b=f.getbbox('LIVE TONIGHT'); put(im,'LIVE TONIGHT',x0,H/2-(b[1]+b[3])/2,f,(255,255,255)); put(im,'DOORS 7',x0+wd+60,H/2-11,s,(255,255,255),'ls'); put(im,'SHOW 8',x0+wd+60,H/2+60,s,(255,255,255),'ls')
    return led(im,48)
def marquee(d,i):
    W,H=2400,150; im=Image.new('RGB',(W,H),(7,6,9)); f=font(104,850,112); t=('TONIGHT 8 PM',(255,255,255)),('BOX OFFICE OPEN',(255,164,40)),('DOORS 7 PM',(255,255,255)); x=70
    for s,c in t: b=f.getbbox(s); put(im,s,x,H/2-(b[1]+b[3])/2,f,c); x+=f.getlength(s)+190
    return led(im,50)
def clock(d,i):
    W,H=640,200; im=Image.new('RGB',(W,H),(9,2,1)); f=font(168,800,100); put(im,'20:47',W/2,H/2,f,(255,58,18),'mm'); return led(im,40)
ONLY=sys.argv[5:]
ALL=dict(hero=hero,heroside=heroside,pizza=pizza,hand=hand,boombox=boombox,ring=ring,marquee=marquee,clock=clock)
def one(a): n,d,o,i=a; ALL[n](d,i).save(f'{o}/{n}-{i:04d}.jpg',quality=94,subsampling=0)
if __name__=='__main__':
    from multiprocessing import Pool
    d,o=sys.argv[1:3]; a,b=[int(q) for q in sys.argv[3:5]] if len(sys.argv)>4 else (1,1); os.makedirs(o,exist_ok=True)
    with Pool(8) as p: p.map(one,[(n,d,o,i) for i in range(a,b+1) for n in ALL if i==a and not ONLY or n in ONLY or not ONLY and n in('hero','pizza','hand','boombox','ring')])
    print('composed',a,b)
