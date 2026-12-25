"""Find walls that lie in exactly the same plane and overlap: those are what strobes."""
import bpy,sys
from collections import defaultdict
P=defaultdict(list)
for o in bpy.data.objects:
    if o.type!='MESH' or o.name.split('.')[0] not in('box','panel','mesh','drum','arch','tw','led','mb','sl'): continue
    if o.animation_data: continue
    M=o.matrix_world
    for f in o.data.polygons:
        n=(M.to_3x3()@f.normal).normalized(); ax=max(range(3),key=lambda i:abs(n[i]))
        if abs(n[ax])<.9999: continue
        v=[M@o.data.vertices[i].co for i in f.vertices]; b=[(min(q[i] for q in v),max(q[i] for q in v)) for i in range(3) if i!=ax]
        P[(ax,1 if n[ax]>0 else -1,round(v[0][ax],4))].append((b,o.data.materials[0].name,o.name))
bad=[]
for k,L in P.items():
    for i in range(len(L)):
        for j in range(i):
            if L[i][1]==L[j][1]: continue
            w=[min(L[i][0][q][1],L[j][0][q][1])-max(L[i][0][q][0],L[j][0][q][0]) for q in(0,1)]
            if min(w)>.05: bad.append((w[0]*w[1],'xyz'[k[0]],k[1]*1,k[2],L[i][1],L[j][1],[tuple(round(c,1) for c in b) for b in L[i][0]],[tuple(round(c,1) for c in b) for b in L[j][0]]))
bad=[b for b in bad if not(b[1]=='z' and b[2]<0)]; bad.sort(reverse=True); print('COPLANAR',len(bad)); [print('COPLANAR',round(b[0],2),*b[1:]) for b in bad[:28]]
