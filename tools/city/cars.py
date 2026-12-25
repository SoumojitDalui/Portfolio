# Everything that drives. Road traffic comes from traffic.json (traffic.py works out who goes when);
# flying cars keep to four lanes. One loop is LOOP frames and the last frame runs into the first.
import json; sys.path.insert(0,ROOT+'/v3')
import traffic as TR
LOOP=TR.N; east,west=math.pi/2,-math.pi/2
def keys(o,name,**ch):
    """Write whole curves at once: ch maps a property to (frames, one row of values per axis, interpolation)."""
    ac=bpy.data.actions.new('drive '+name); sl=ac.slots.new(id_type='OBJECT',name=name); bag=ac.layers.new('l').strips.new(type='KEYFRAME').channelbag(sl,ensure=True); o.animation_data_create(); o.animation_data.action=ac; o.animation_data.action_slot=sl
    for path,(fr,rows,how) in ch.items():
        for ax,row in rows.items():
            fc=bag.fcurves.new(path,index=ax); fc.keyframe_points.add(len(fr)); co=np.empty(len(fr)*2); co[0::2]=fr; co[1::2]=row; fc.keyframe_points.foreach_set('co',co); fc.keyframe_points.foreach_set('interpolation',np.full(len(fr),how,np.int32)); fc.update()
STEP_,LIN=0,1
def switched(name,col,low,high):
    """A lamp whose brightness follows its object's own colour, so one material serves every car."""
    m=M(name); e=m.n('Emission'); e.inputs[0].default_value=(*col,1); s=m.n('SeparateColor'); m.l(m.n('ObjectInfo').outputs['Color'],s.inputs[0]); m.l(m.math('ADD',m.math('MULTIPLY',s.outputs[0],high-low),low),e.inputs[1]); m.l(e.outputs[0],m.out.inputs[0]); return m.m
BRK=switched('brake',(1,.045,.02),1.5,5.0); IND=switched('ind',(1,.36,.03),0,4.5)
def part(w,d,h,mat,x,y,z,rot=0): o=box(-w/2,w/2,-d/2,d/2,-h/2,h/2,mat); o.location=(x,y,z); o.rotation_euler=(0,0,rot); return o
def hub(objs,name):
    e=bpy.data.objects.new(name,None); C.objects.link(e)
    for o in objs: o.parent=e
    return e
def retint(n,H,new,fn):
    """A second paint job for a model: same mesh, its own materials."""
    if new not in _g:
        me=model(n,H)[0].copy(); ms=[m.copy() for m in me.materials]; me.materials.clear()
        for m in ms: fn(m); me.materials.append(m)
        _g[new]=me
    return _g[new]
def cab(m):
    t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
    if not i.links: return
    s=i.links[0].from_socket; g=t.nodes.new('ShaderNodeRGBToBW'); t.links.new(s,g.inputs[0]); r=t.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.05; e[0].color=(.006,.006,.007,1); e[1].position=.8; e[1].color=(.95,.50,.012,1); q=e.new(.16); q.color=(.05,.035,.012,1); q=e.new(.34); q.color=(.55,.27,.008,1); t.links.new(g.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],i)
def lifted(m):
    """In the air there is no street light to catch the body, so the city glow is built in."""
    t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
    if i.links: t.links.new(i.links[0].from_socket,b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.34
#      model, height, length, lamp spacing, lamp height
CARS=[('cyberpunk-sports-car',1.32,5.1,1.5,.62),('futuristic-police-car',1.4,4.5,1.5,.62),('electric-taxi-car',1.62,4.1,1.35,.72),('autonomous-robotaxi-pod',2.6,2.8,1.5,.8),('delivery-rider-on-scooter',1.78,1.9,0,.8),('yellow',1.62,4.1,1.35,.72)]
def car(k,name,beam=True):
    """Front faces -y. Returns the hub that moves, the brake lamps and the indicators (left pair, right pair)."""
    n,h,L,w,lz=CARS[k]
    if k==4: return hub([who(n,0,0,0,0),part(.10,.05,.10,HL,0,-.95,.82)],name),[],([],[])
    if k==5: b=bpy.data.objects.new('cab',retint('electric-taxi-car',h,'yellow',cab)); b.scale=(h,)*3; C.objects.link(b)
    else: b=put(n,h,0,0,0,0,2.5 if k==0 else 0)
    O=[b]; br=[]; ind=([],[])
    for q in(-1,1):
        O.append(part(.30,.06,.12,HL,q*w/2,-L/2,lz)); t=part(.46,.06,.1,BRK,q*w/2,L/2,lz+.12); br.append(t); O.append(t)
        for y in(-L/2-.01,L/2+.01): i=part(.12,.06,.1,IND,q*(w/2+.24),y,lz+.02); ind[q<0].append(i); O.append(i)   # facing -y, the driver's left is +x
    if k in(2,5): O.append(part(.40,.10,.13,dark,0,-L/2-.02,lz-.075))       # plain grille where the model had a maker's badge
    if beam: a=area(0,-L/2-.3,lz,(1,.90,.78),30,1.8,(math.pi/2*.86,0,math.pi)); a.visible_glossy=False; O.append(a)
    return hub(O,name),br,ind
HL=glow('hl',(1,.93,.82),1.9); TL=glow('tl',(1,.05,.025),1.9)
D=json.load(open(ROOT+'/v3/traffic.json')); by={p.name:p for p in TR.PATHS}; runs={}
for f,fr in enumerate(D['frames']):
    for i,k,nm,s,v,a in fr: runs.setdefault(i,(k,nm,[]))[2].append((f,s,v,a))
for i,(k,nm,r) in runs.items():
    p=by[nm]; fr=np.array([q[0] for q in r],float); xy=[]; hd=[]
    for f,s,v,a in r: b,c_=p.at(s-1.3),p.at(s+1.3); xy.append(((b[0]+c_[0])/2,(b[1]+c_[1])/2)); hd.append(math.atan2(c_[1]-b[1],c_[0]-b[0])+math.pi/2)
    xy=np.array(xy); hd=np.unwrap(np.array(hd)); near=xy[:,1].min()<130
    if fr[0]>LOOP+1: continue
    e,br,ind=car(k,f'car{i}',near and ('OLDLAMPS' in os.environ or nm[0] in 'EW')); z=np.zeros(len(fr))
    # before it arrives and after it has gone, a car waits out of sight under the road
    F_=np.concatenate([[fr[0]-1],fr,[fr[-1]+1]]); ex=lambda u:np.concatenate([u[:1],u,u[-1:]]); zz=np.concatenate([[-40.],z,[-40.]])
    keys(e,f'car{i}',location=(F_,{0:ex(xy[:,0]),1:ex(xy[:,1]),2:zz},LIN),rotation_euler=(F_,{2:ex(hd)},LIN))
    A_=np.array([q[3] for q in r]); V_=np.array([q[2] for q in r]); on=((A_<-.7)|(V_<.25)).astype(float)
    for j in range(1,len(on)-1):                                             # no one taps the brakes for a thirtieth of a second
        if on[j]!=on[j-1] and on[j:j+6].mean() not in(0,1): on[j]=on[j-1]
    for q in br: keys(q,f'brake{i}',color=(fr,{0:on},STEP_))
    if p.turn and near:
        # down the avenue only the car at the front signals, fading like a real lamp: a whole queue flashing together reads as flicker
        S_=np.array([q[1] for q in r]); act=(S_>p.turn[0]-(10 if nm[0]=='S' else 34))&(S_<p.turn[1]-1); ph=(fr-1)%43; bl=np.where(act,np.clip(np.minimum(ph/6,(26-ph)/6),0,1),0.); left=nm in('E2L','S1L')
        for q in ind[0 if left else 1]: keys(q,f'ind{i}',color=(fr,{0:bl},LIN))
        for q in ind[1 if left else 0]: q.color=(0,0,0,1)
    else:
        for q in ind[0]+ind[1]: q.color=(0,0,0,1)
log('traffic',len(runs),'cars')
# ---------------------------------------------------------------- signals: yellow heads on mast arms, the way the city hangs them
if 'OLDLAMPS' not in os.environ:
    # A queue of a hundred tiny lamps close together is what made the avenue shimmer: the renderer has to guess which
    # one lights each spot. They are seen, and mirrored in wet road, but they no longer light walls and posts.
    for m in(HL,TL,BRK,IND): m.cycles.emission_sampling='NONE'
    for o in bpy.data.objects:
        if o.type=='MESH' and o.data.materials and o.data.materials[0] in(HL,TL,BRK,IND): o.visible_diffuse=o.visible_volume_scatter=False
LAMP=[switched('sr',(1,.035,.02),.02,7.5),switched('sa',(1,.42,.03),.02,6.5),switched('sg',(.05,1,.48),.02,6.0)]; hous=plain('hous',(.40,.24,.012),.45); blk=plain('blk',(.012,.012,.014),.5)
FRS=np.arange(-1,LOOP+4,dtype=float); state=lambda sig:np.array([TR.green(sig,((f-1)/TR.FPS)%TR.T) for f in FRS])
def head(x,y,z,yaw,sig):
    """Three lamps in a housing; at yaw 0 it faces -y."""
    O=[part(.46,.34,1.32,hous,0,.12,0),part(.62,.03,1.5,blk,0,.02,0)]; st=state(sig)
    for j,(zz,want) in enumerate(((.42,0),(0,1),(-.42,2))):
        l=drum(0,0,.165,0,.05,LAMP[j],24); l.rotation_euler=(math.pi/2,0,0); l.location=(0,-.05,zz); keys(l,f'lamp{sig}{j}',color=(FRS,{0:(st==want).astype(float)},STEP_)); O.append(l)
        v=drum(0,0,.20,0,.24,blk,20,.20); v.rotation_euler=(math.pi/2,0,0); v.location=(0,-.03,zz+.045); v.scale=(1,.55,1); v.location.z=zz+.17; O.append(v)
    e=hub(O,'head'); e.location=(x,y,z); e.rotation_euler=(0,0,yaw); return e
def mast(px,py,qx,qy,z=6.0): drum(px,py,.17,.15,z+.9,steel,20,.12); drum(px,py,.30,.15,.6,steel,20); tube([(px,py,z+.25),((px+qx)/2,(py+qy)/2,z+.62),(qx,qy,z+.68)],.075,steel); tube([(px,py,z+.85),(px+(qx-px)*.55,py+(qy-py)*.55,z+.64)],.025,steel)
E_,W_=math.pi/2,-math.pi/2       # yaw that faces east / west
mast(9.3,20.3,9.3,8.9); head(9.3,9.4,5.75,W_+.42,'E1'); head(9.3,12.1,5.75,W_+.42,'E2')
mast(-10.6,20.3,-10.6,14.6); head(-10.6,15.1,5.75,E_-.42,'W'); head(-10.6,17.9,5.75,E_-.42,'W')
mast(-9.0,7.2,-1.6,7.2); head(-5.6,7.2,5.75,math.pi,'S'); head(-2.1,7.2,5.75,math.pi,'S')
WK=switched('walk',(.85,.93,1),.02,4.0); DW=switched('dont',(1,.24,.03),.02,4.0); go=(state('S')==2).astype(float)
for x in(9.3,-10.6):
    part(.46,.22,.50,blk,x,20.0,3.0); a=part(.13,.03,.26,WK,x+.09,19.87,3.0); b=part(.13,.03,.26,DW,x-.09,19.87,3.0); keys(a,'walk',color=(FRS,{0:go},STEP_)); keys(b,'dont',color=(FRS,{0:1-go},STEP_))
# stop lines
box(-14.2,-13.75,8.1,13.4,0,.003,line); box(13.75,14.2,13.95,19.4,0,.003,line); box(-7.8,-.25,24.0,24.45,0,.003,line)
for i in range(8):
    y=8.5+i*1.38; box(-13.0,-10.4,y,y+.62,0,.002,line); box(10.4,13.0,y,y+.62,0,.002,line)
# ---------------------------------------------------------------- the sky lanes
LG=[glow('u1',(.45,.78,1),3.0),glow('u2',(1,.66,.34),2.8)]
def flyer(k,name):
    n,h,L,w,lz=CARS[k]; b=bpy.data.objects.new('fly',retint(n,h,'fly-'+n,lifted)); b.scale=(h,)*3; C.objects.link(b); O=[b]
    for q in(-1,1):
        O+=[part(.42,.06,.13,HL,q*w/2,-L/2,lz),part(.62,.06,.10,TL,q*w/2,L/2,lz+.12)]
        for y in(-L*.30,L*.30): d=drum(0,0,.19,0,.10,LG[k==5],18); d.location=(q*w*.44,y,-.02); O.append(d); d=drum(0,0,.34,0,.20,steel,18); d.location=(q*w*.44,y,.02); O.append(d)
    O.append(part(.05,.05,.05,red,0,L*.1,h+.02)); return hub(O,name)
def skylane(lane,axis,at,z,rot,sp,times,half):
    """Four cars, unevenly spaced, repeated: moving a whole number of patterns per loop brings back the same picture."""
    P_=4*sp; n=math.ceil(2*half/P_)*4; span=n*sp; v=times*P_/LOOP; jit=[rr(-.28,.28)*sp for _ in range(4)]; side=[rr(-.8,.8) for _ in range(4)]; up=[rr(-.6,.6) for _ in range(4)]; way=1 if rot in(E_,math.pi) else -1
    for i in range(n):
        e=flyer((5,1,2,1)[(i%4+lane)%4],f'fly{lane}-{i}'); u=(i*sp+jit[i%4]+way*v*(FRS-1))%span-half; o_=np.full(len(FRS),at+side[i%4]); bob=z+up[i%4]+.12*np.sin((FRS-1)/LOOP*math.tau*6+i%4*1.7); j=np.abs(np.diff(u))>span/2; bob[np.append(j,False)|np.insert(j,0,False)]=-60   # the jump back to the start happens underground, or it would smear across the sky
        keys(e,f'fly{lane}-{i}',location=(FRS,{0:u if axis=='x' else o_,1:o_ if axis=='x' else u+half-62,2:bob},LIN)); e.rotation_euler=(.045,0,rot)
skylane(0,'x',68,56.5,E_,30,6,125); skylane(1,'x',74,62.5,W_,34,6,130); skylane(2,'x',112,79,E_,44,6,150); skylane(3,'x',122,88,W_,52,5,160)
# None along the avenue: from the desk that gap is mostly lit windows, and small lights passing in front of them read as flicker
[rr(0,1) for _ in range(24)]   # what those two lanes used to draw, so that everything placed after them stays where it was
# two more run low over the road, close to the window
skylane(6,'x',11.5,27.5,E_,58,3,90); skylane(7,'x',17.5,31.2,W_,76,2,90)
