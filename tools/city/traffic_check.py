"""Rules a driver would notice: no contact, no running a red, no sudden jumps, both directions served, a perfect loop."""
import json,math,traffic as t  # run traffic.py 12 first,numpy as np
D=json.load(open('raw.json'))['frames']; by={p.name:p for p in t.PATHS}; bad=0
def pose(p,s): a,b=p.at(s-1.3),p.at(s+1.3); return (a[0]+b[0])/2,(a[1]+b[1])/2,math.atan2(b[1]-a[1],b[0]-a[0])
W=[1.85,1.8,1.7,1.9,.8,1.7]; hits=set(); close=9
for f in range(1,t.N+1,2):
    c=[(i,k,*pose(by[n],s)) for i,k,n,s,v,a in D[f] if by[n].at(s)[1]<150]; P=np.array([(x,y) for _,_,x,y,_ in c]); d=np.hypot(*(P[:,None]-P[None]).transpose(2,0,1)); np.fill_diagonal(d,99)
    for a,b in zip(*np.where(d<6)):
        if a>=b: continue
        def pts(q): i,k,x,y,h=q; return [(x+math.cos(h)*u*t.LEN[k]/2-math.sin(h)*w*W[k]/2,y+math.sin(h)*u*t.LEN[k]/2+math.cos(h)*w*W[k]/2) for u in(-1,-.5,0,.5,1) for w in(-1,0,1)]
        def inside(z,q): i,k,x,y,h=q; dx,dy=z[0]-x,z[1]-y; return abs(dx*math.cos(h)+dy*math.sin(h))<t.LEN[k]/2 and abs(-dx*math.sin(h)+dy*math.cos(h))<W[k]/2
        if any(inside(z,c[b]) for z in pts(c[a])) or any(inside(z,c[a]) for z in pts(c[b])): hits.add((c[a][0],c[b][0],f))
print('cars touching:',len({h[:2] for h in hits}),list(hits)[:3])
reds=0; jump=0; amax=0; amin=0; prev={}
for f in range(0,t.N+3):
    tm=((f-1)/t.FPS)%t.T
    for i,k,n,s,v,a in D[f]:
        p=by[n]
        if i in prev:
            front=t.LEN[k]/2; o=prev[i]
            if o+front<p.stop<=s+front and t.green(p.sig,tm)==0: reds+=1; print('  red:',n,round(tm,2),v)
            jump=max(jump,abs((s-o)*t.FPS-v))
        prev[i]=s; amax=max(amax,a); amin=min(amin,a if p.at(s)[1]<150 and abs(p.at(s)[0])<70 else 0)
print('ran a red:',reds,'| biggest step beyond its own speed:',round(jump,2),'m/s | hardest pull-away',round(amax,1),'hardest braking',round(amin,1),'m/s2')
A={(n,round(s,1)) for _,_,n,s,_,_ in D[1]}; mv=[sum(v>1 for _,_,n,s,v,_ in D[f] if n in q) for q in(('E1','W1','W2','E2L','W1R'),('S1L','S2R')) for f in range(1,t.N+1,1)]; h=len(mv)//2
print('cars moving on the cross street: least',min(mv[:h]),'most',max(mv[:h]),'| coming down the avenue: least',min(mv[h:]),'most',max(mv[h:]))
