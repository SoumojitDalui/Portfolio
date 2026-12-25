"""The junction under the window, wired like a real one: a T where the avenue meets the cross street.
   Every car follows the car ahead, brakes for its own light and turns only from the lane that may turn.
   The light cycle is one film loop long, so the last frame runs into the first.
   python3 traffic.py  ->  traffic.json, plus a report of every rule it was checked against"""
import math,json,sys
N=688; FPS=30; T=N/FPS; DT=1/60
#        green from-to (seconds)      amber is the 1.5 s after green, then everyone waits a moment
PH={'E1':(0,13.7),'W':(0,7.5),'E2':(9.1,13.7),'S':(15.4,21.3),'N1':(3.0,7.6),'N2':(2.0,5.4)}
AMBER=1.5
LEN=[5.1,4.5,4.1,2.8,1.9,4.1]      # sports, patrol, taxi, pod, scooter, yellow cab
class Path:
    def __init__(s,pts,name,sig,stop,inl,out,turn=None,far=None):
        s.p=pts; s.c=[0]
        for a,b in zip(pts,pts[1:]): s.c.append(s.c[-1]+math.dist(a,b))
        s.L=s.c[-1]; s.name=name; s.sig=sig; s.stop=stop; s.inl=inl; s.out=out; s.turn=turn; s.far=far; s.k=0
    def at(s,d):
        if d<=0: a,b=s.p[0],s.p[1]; u=d/math.dist(a,b); return a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u
        lo,hi=0,len(s.c)-1
        while hi-lo>1:
            m=(lo+hi)//2
            if s.c[m]<=d: lo=m
            else: hi=m
        a,b=s.p[lo],s.p[lo+1]; u=(d-s.c[lo])/(s.c[lo+1]-s.c[lo]); return a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u
def arc(cx,cy,r,a0,a1,n=40): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)),cy+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
X=125; Q=4.2; G=9.0; YT=345
def L_(pts,upto): return sum(math.dist(a,b) for a,b in zip(pts[:upto],pts[1:upto+1]))
E1=Path([(-X,9.4),(X,9.4)],'E1','E1',X-13.7,'E1','E1o')
W2=Path([(X,15.1),(-X,15.1)],'W2','W',X-13.7,'W2','W2o')
W1=Path([(X,17.9),(-X,17.9)],'W1','W',X-13.7,'W1','W1o')
a=[(X,17.9)]+arc(5.6+Q,17.9+Q,Q,270,180)+[(5.6,YT)]; W1R=Path(a,'W1R','W',X-13.7,'W1','N2o',(L_(a,1),L_(a,41)))
a=[(-X,12.1)]+arc(2.1-G,12.1+G,G,270,360)+[(2.1,YT)]; E2L=Path(a,'E2L','E2',X-13.7,'E2','N1o',(L_(a,1),L_(a,41)))
a=[(-2.1,YT)]+arc(-2.1+G,12.1+G,G,180,270)+[(X,12.1)]; S1L=Path(a,'S1L','S',YT-24.6,'S1','E2o',(L_(a,1),L_(a,41)))
a=[(-5.6,YT)]+arc(-5.6-Q,17.9+Q,Q,0,-90)+[(-X,17.9)]; S2R=Path(a,'S2R','S',YT-24.6,'S2','W1o',(L_(a,1),L_(a,41)))
PATHS=[E1,W2,W1,W1R,E2L,S1L,S2R]
FARY=152   # the next light up the avenue, only seen as a glow of brake lights
for p,s in((E2L,'N1'),(W1R,'N2')): p.far=(s,p.turn[1]+FARY-p.p[-2][1])
def green(sig,t): a,b=PH[sig]; u=t%T; return 2 if a<=u<b else 1 if b<=u<b+AMBER else 0
import numpy as np
NP=len(PATHS); INL={n:i for i,n in enumerate(sorted({p.inl for p in PATHS}))}; OUT={n:i for i,n in enumerate(sorted({p.out for p in PATHS}))}
arr=lambda f:np.array([f(p) for p in PATHS],float)
STOP=arr(lambda p:p.stop); PIN=arr(lambda p:INL[p.inl]).astype(int); POUT=arr(lambda p:OUT[p.out]).astype(int); T0=arr(lambda p:p.turn[0] if p.turn else 1e9); T1=arr(lambda p:p.turn[1] if p.turn else 1e9)
OUT0=arr(lambda p:p.turn[1] if p.turn else p.stop+27); VT=arr(lambda p:6.2 if p in(E2L,S1L) else 5.0); VIN=arr(lambda p:16.5 if p.inl[0] in'EW' else 13.); VOUT=arr(lambda p:13. if p.out in('N1o','N2o') else 16.5); PLEN=arr(lambda p:p.L); FAR=arr(lambda p:p.far[1] if p.far else -1e9)
LN=np.array(LEN)
def simulate(cycles,plan,start):
    """Returns one list per film frame from `start` (in half-frame steps): id, model, path, distance, speed, acceleration."""
    ids=[];P=[];K=[];S=[];V=[]; nid=0; due={}
    def add(k,p,s,v):
        nonlocal nid; ids.append(nid); nid+=1; P.append(PATHS.index(p)); K.append(k); S.append(s); V.append(v)
    for p,lane in((S1L,'S1'),(S2R,'S2')):   # the avenue starts full: a queue as far as you can see
        pat=plan[lane]; s=p.stop-3; i=0
        while s>5: add(pat[i%len(pat)][0],p,s,0); s-=8.2; i+=1
        due[lane]=i
    for p,pat,n in((E2L,plan['E2'],8),(W1R,[q for q in plan['W1'] if q[1] is W1R],9)):
        for i in range(n): add(pat[i%len(pat)][0],p,p.far[1]-3-7.6*i,0)
    ids,P,K,S,V=[np.array(q) for q in(ids,P,K,S,V)]; M=np.zeros((2,len(S)),int); S=S.astype(float); V=V.astype(float); cnt={k:0 for k in plan}; out=[]
    for step in range(int(round(cycles*N*2))):
        t=step*DT
        for lane,pat in plan.items():
            if lane[0]=='S':
                q=S[PIN[P]==INL[lane]]; go=(q.min() if len(q) else 99)>8.4; i=due[lane]
                if go: due[lane]+=1
                v=4.
            else: i=cnt[lane]; go=t>=(pat[i%len(pat)][2]+i//len(pat))*T; cnt[lane]+=go; v=15.
            if go: k,p,_=pat[i%len(pat)]; ids=np.append(ids,nid); nid+=1; P=np.append(P,PATHS.index(p)); K=np.append(K,k); S=np.append(S,0.); V=np.append(V,v); M=np.hstack([M,[[0],[0]]])
        v0=VIN[P].copy(); d=T0[P]-S; v0=np.where(d>0,np.minimum(v0,np.sqrt(VT[P]**2+5.2*np.maximum(d,0))),np.where(S<T1[P],VT[P],VOUT[P])); v0=np.where(T0[P]>1e8,VIN[P],v0)
        dS=S[None,:]-S[:,None]; so=S-OUT0[P]; dO=so[None,:]-so[:,None]; same=P[None,:]==P[:,None]; inn=PIN[P][None,:]==PIN[P][:,None]; ou=POUT[P][None,:]==POUT[P][:,None]
        g=np.full(dS.shape,1e9); m=(dS>0)&(same|(inn&(S[None,:]<STOP[P][:,None]+12))); g[m]=dS[m]; m=~m&~same&ou&(dO>0)&(so[:,None]>-14)&(S>STOP[P])[None,:]; g[m]=dO[m]
        g-=(LN[K][None,:]+LN[K][:,None])/2; j=g.argmin(1); r=np.arange(len(S)); gap=g[r,j]; lv=np.where(gap<1e8,V[j],0.)
        need=lambda gp,l_: ((1.9+np.maximum(0,V*.95+V*(V-l_)/(2*math.sqrt(3.3*3.8))))/np.maximum(gp,.3))**2
        pull=need(gap,lv)                       # the car ahead, and each light, are watched at the same time
        for w,(sg,sp) in enumerate((([green(p.sig,t) for p in PATHS],STOP),([green(p.far[0],t) if p.far else 2 for p in PATHS],FAR))):
            st=np.array(sg)[P]; d=sp[P]-S-LN[K]/2; ok=V*V/(2*np.maximum(d,.1))<5.; M[w]=np.where(st==2,0,np.where((M[w]==0)&(st==1),np.where(ok,1,2),np.where((M[w]==0)&(st==0),1,M[w])))   # a driver decides once, when the light turns
            pull=np.maximum(pull,np.where((d>-.4)&(d<90)&(M[w]==1),need(np.maximum(d+1.,.05),0.),0.))
        a=np.clip(3.3*(1-(V/np.maximum(v0,.5))**4-pull),-7.5,3.3)
        nv=np.maximum(0,V+a*DT); S=S+(V+nv)/2*DT; a=(nv-V)/DT; V=nv; keep=S<PLEN[P]
        if not keep.all(): ids,P,K,S,V,a=[q[keep] for q in(ids,P,K,S,V,a)]; M=M[:,keep]
        if step>=start and (step-start)%2==0: out.append((ids.copy(),K.copy(),P.copy(),S.copy(),V.copy(),a.copy()))
    return out
PLAN={'E1':[(5,E1,.02),(0,E1,.10),(5,E1,.30),(3,E1,.52),(1,E1,.80)],
      'E2':[(0,E2L,.05),(5,E2L,.16),(3,E2L,.27)],
      'W1':[(5,W1R,.03),(2,W1,.13),(0,W1R,.62),(5,W1,.80)],
      'W2':[(0,W2,.00),(5,W2,.09),(3,W2,.36),(2,W2,.58),(4,W2,.88)],
      'S1':[(5,S1L,0),(0,S1L,0),(5,S1L,0)],'S2':[(2,S2R,0),(3,S2R,0),(1,S2R,0)]}
if __name__=='__main__':
    import time; t_=time.time(); WARM=int(sys.argv[1]) if len(sys.argv)>1 else 6
    o=simulate(WARM+1+4/N,PLAN,WARM*N*2-2); print('simulated',len(o),'frames in',round(time.time()-t_,1),'s'); worst=0
    for q,p in enumerate(PATHS):
        a,b=[np.sort(o[f][3][o[f][2]==q]) for f in(1,1+N)]; m=min(len(a),len(b)); d=np.abs(a[-m:]-b[-m:]).max() if m else 0; worst=max(worst,d); th=set(); prev={}
        for fr in o[1:N+2]:
            w=fr[2]==q
            for i,s_ in zip(fr[0][w],fr[3][w]):
                if i in prev and prev[i]<p.stop<=s_: th.add(i)
                prev[i]=s_
        print(f'{p.name:4s} cars {len(a):3d} then {len(b):3d}  loop error {d:6.3f} m  through the light: {len(th)}')
    json.dump({'n':N,'frames':[[[int(i),int(k),PATHS[p].name,round(float(s_),3),round(float(v),2),round(float(a),2)] for i,k,p,s_,v,a in zip(*fr)] for fr in o[:N+4]]},open('raw.json','w')); print('worst loop error',round(worst,3))
