"""Lens and film finishing: haze by distance, glow, soft highlights, a little grain."""
import sys,numpy as np,OpenImageIO as oiio
src,dst,k=sys.argv[1],sys.argv[2],float(sys.argv[3]) if len(sys.argv)>3 else 1
i=oiio.ImageInput.open(src); ch={}; k_=0
while i.seek_subimage(k_,0):
    q_=i.read_image(k_,0,0,i.spec().nchannels,'float')
    for j_,x in enumerate(i.spec().channelnames): ch[(i.spec().getattribute('name') or '')+'|'+x]=q_[...,j_]
    k_+=1
i.close(); L={a.lower():b for a,b in ch.items()}; get=lambda *e:next(b for a,b in L.items() if all(t in a for t in e[:-1]) and a.endswith(e[-1]))
c=np.stack([get('combined','.'+q) if any('combined' in a and a.endswith('.'+q) for a in L) else get('combined',q) for q in 'rgb'],-1)
m_=next(b for a,b in L.items() if 'mist' in a); m_=np.clip(np.nan_to_num(m_,nan=1.),0,1)
# PLATE=<file from plate.py>: a flying car is blurred by its speed, so its pixels are part car, part whatever is behind it.
# Work out the share that is car, and give the car the haze of its own distance and the rest the haze of what is behind.
import os; PLATE=os.environ.get('PLATE'); CAR=None; LOW=480   # below this row nothing flies
if PLATE:
    p_=np.load(PLATE,mmap_mode='r')[:LOW+6]; back_=np.zeros_like(c); back_[:LOW+6]=np.nan_to_num(np.asarray(p_[...,:3],np.float32)); far_=np.clip(np.nan_to_num(np.asarray(p_[...,3],np.float32),nan=1.),0,1); near=m_[:LOW+6]; t_=near
    for ax,n_ in((0,5),(1,26)): t_=np.min([np.roll(t_,k_,ax) for k_ in range(-n_,n_+1)],0)   # the middle of a car is all car: that is its distance
    t_=np.minimum(t_,.16); q_=np.clip((far_-near-.004)/np.maximum(far_-t_-.004,.02),0,1)*(far_-near>.012); CAR=np.zeros_like(m_); CAR[:LOW]=q_[:LOW]*np.clip((LOW-np.arange(LOW))/20,0,1)[:,None]
    mine_=np.zeros_like(m_); mine_[:LOW+6]=t_; mine_=70+1200*mine_[...,None]; m_=m_.copy(); m_[:LOW]=far_[:LOW]
# rays lost in fog or glass only ever read as too far: keep the nearest neighbour, then soften
raw_=m_
for ax in(0,1): m_=np.min([np.roll(m_,k_,ax) for k_ in(-2,-1,0,1,2)],0)
for ax in(0,1): m_=sum(np.roll(m_,k_,ax)*w_ for k_,w_ in((-3,.06),(-2,.12),(-1,.2),(0,.24),(1,.2),(2,.12),(3,.06)))
near_=np.clip((.16-m_)/.05,0,1); m_=m_*near_+raw_*(1-near_)   # far towers keep their exact edge
TIME=os.environ.get('TIME','night'); SKYPART=0.
if TIME!='night':   # an edge against the sky is part sky, part wall: haze only the wall, by the wall's own distance, or it gets a pale outline
    lo_=hi_=raw_
    for ax in(0,1): lo_=np.min([np.roll(lo_,k_,ax) for k_ in(-3,-2,-1,0,1,2,3)],0); hi_=np.max([np.roll(hi_,k_,ax) for k_ in(-3,-2,-1,0,1,2,3)],0)
    edge_=hi_>.985; SKYPART=np.where(edge_,np.clip((raw_-lo_)/np.maximum(1-lo_,1e-3),0,1),0); m_=np.where(edge_&(raw_<=.985),lo_,m_)
z=70+1200*m_; z=np.where(m_>.985,2500,z)
c=np.nan_to_num(c); h,w=c.shape[:2]; u=np.linspace(0,1,w)[None,:,None]; v=np.linspace(1,0,h)[:,None,None]; z=np.where(z>2500,2500,z)[...,None]
s=np.clip((u-.25)/.5,0,1); s=s*s*(3-2*s); fog=(1-s)*np.array([.018,.085,.13])+s*np.array([.15,.04,.115])+np.array([.10,.045,.02])*np.exp(-np.clip(v-.3,0,1)*9);
AIR=1.0
if TIME!='night':   # by day the air takes the colour of the sky behind it, and the sky itself is already painted
    hz=np.clip((v-.42)/.5,0,1); mid=np.exp(-((u-.5)/.20)**2)
    fog=(np.array([1.35,.52,.20])*(.45+.55*mid)*(1-hz)**2+np.array([.20,.13,.30])*(1-(1-hz)**2)) if TIME=='dusk' else np.array([.62,.76,.90])*(1-hz)+np.array([.36,.55,.86])*hz
    fog=fog/np.maximum(.20+.42*np.exp(-np.clip(v-.35,0,1)*3.4),.01); SKYPART=np.asarray(SKYPART)[...,None]; AIR=np.where(z>=2500,0,1-SKYPART)*np.where(z>=2500,0,.55 if TIME=='dusk' else .42)*(.62 if TIME=='dusk' else 1)
air_=fog*(.20+.42*np.exp(-np.clip(v-.35,0,1)*3.4)); hz_=(1-np.exp(-np.maximum(z-70,0)/430))*k*AIR
if CAR is None: c=c+(air_-c*.72)*hz_
else:
    own_=(1-np.exp(-np.maximum(mine_-70,0)/430))*k*(1 if TIME=='night' else .55*.62 if TIME=='dusk' else .42); q_=CAR[...,None]; on_=np.clip(q_/.06,0,1); body_=(c-(1-q_)*back_)*on_
    c=c+(air_*(1-q_)-(c-body_)*.72)*hz_+(air_*q_-body_*.72)*own_
    if os.environ.get('MATTE'):
        o=oiio.ImageOutput.create(dst.rsplit('.',1)[0]+'.png'); sp=oiio.ImageSpec(w,LOW,1,'uint8'); o.open(dst.rsplit('.',1)[0]+'.png',sp); o.write_image((CAR[:LOW]*255+.5).astype(np.uint8)[...,None]); o.close()
# the steam layer goes on top; its last grain is far finer than any real wisp, so a two-pixel blur removes it
import os; sp_=src.replace('raw-','rawst-')
if os.path.exists(sp_):
    q=oiio.ImageInput.open(sp_); t_=np.nan_to_num(q.read_image(0,0,0,4,'float')); q.close(); sg=w/1920*1.9; r_=int(np.ceil(sg*3)); kr=np.exp(-np.arange(-r_,r_+1)**2/(2*sg*sg)); kr/=kr.sum()
    for ax in(0,1): t_=sum(np.roll(t_,n_-r_,ax)*k_v for n_,k_v in enumerate(kr))
    c=c*(1-np.clip(t_[...,3:4],0,1))+(t_[...,:3] if TIME!='day' else t_[...,:3].mean(-1,keepdims=True)*np.array([2.5,2.55,2.6]))*(1.1 if TIME=='dusk' else 1)
def blur(x,r):
    q=max(1,int(r//4)); y=x[:h//q*q,:w//q*q].reshape(h//q,q,w//q,q,3).mean((1,3)); R=max(1,int(r/q*2)); t=np.arange(-R,R+1); g=np.exp(-t*t/(2*(R/2)**2)); g/=g.sum()
    for ax in(0,1): p=np.pad(y,[(R,R) if d==ax else (0,0) for d in range(3)],'edge'); y=np.apply_along_axis(lambda m:np.convolve(m,g,'valid'),ax,p)
    yy=np.clip((np.arange(h)+.5)/q-.5,0,y.shape[0]-1); xx=np.clip((np.arange(w)+.5)/q-.5,0,y.shape[1]-1); y0,x0=yy.astype(int),xx.astype(int); y1,x1=np.minimum(y0+1,y.shape[0]-1),np.minimum(x0+1,y.shape[1]-1); fy,fx=(yy-y0)[:,None,None],(xx-x0)[None,:,None]; return (y[y0][:,x0]*(1-fx)+y[y0][:,x1]*fx)*(1-fy)+(y[y1][:,x0]*(1-fx)+y[y1][:,x1]*fx)*fy
b=np.minimum(np.maximum(c-.7,0),7); c=c+blur(b,w/300)*.2+blur(b,w/90)*.13+blur(b,w/28)*.09
c=np.maximum(c*1.35,0); l=(c*[.2126,.7152,.0722]).sum(-1,keepdims=True); film=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1); held=c*film(l)/np.maximum(l,1e-5); c=np.clip(held*.35+film(c)*.65,0,1); c=np.where(c<.0031308,c*12.92,1.055*np.power(np.maximum(c,1e-8),1/2.4)-.055); c+=(np.random.default_rng(1).normal(0,.006,(h,w,1))); c*=1-.22*(((u-.5)*1.2)**2+((v-.5)*1.0)**2)
o=oiio.ImageOutput.create(dst); sp=oiio.ImageSpec(w,h,3,'uint8'); sp.attribute('CompressionQuality',93); o.open(dst,sp); o.write_image((np.clip(c,0,1)*255+.5).astype(np.uint8)); o.close(); print('graded',dst,w,h,'depth',float(z.min()),float(z.max()))
