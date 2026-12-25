"""The DJ as a shadow: one unbroken recorded take, a loose hoodie simulated as cloth, seen from the crowd.
   dj.py <rocketbox> <out> sim            -> out/dj.blend   (pose + cloth, 344-frame loop)
   dj.py <rocketbox> <out> draw a-b [w]   -> out/matte/####.png"""
import bpy,sys,os,math,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Matrix,Vector,Quaternion,kdtree
A=sys.argv[sys.argv.index('--')+1:]; RB,OUT,MODE=A[:3]; T=time.time(); N=344; PRE=50; F0=22
def log(*a): print(f'[{time.time()-T:5.1f}s]',*a,flush=True)
if MODE=='sim':
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.fps=30
    import mocap; from mocap import *
    arm,body=person(RB,'Male_Adult_20'); src=take(RB,'m','cheer_02'); W0=arm.matrix_world.copy(); bn=lambda k:next(b.name for b in arm.data.bones if b.name.endswith(k)); J={k:(W0@arm.data.bones[bn(k)].matrix_local).translation for k in('Head','Neck','L Hand','R Hand','L Forearm','R Forearm','L UpperArm','R UpperArm','Pelvis','L Thigh')}
    # ---- the point: right arm out over the crowd, one finger, held for a beat
    kids={b.name:[c.name for c in b.children_recursive] for b in arm.data.bones}
    def edit(P,f):
        def aim(b,ch,tgt,w):
            p=P[b][0].to_translation(); d=P[ch][0].to_translation()-p; t=(W0.inverted().to_3x3()@Vector(tgt)).normalized(); q=Quaternion().slerp(d.normalized().rotation_difference(t),w); X=Matrix.Translation(p)@q.to_matrix().to_4x4()@Matrix.Translation(-p)
            for k in [b]+kids[b]: P[k][0]=X@P[k][0]
        w=mocap.smooth((f-139)/11)*(1-mocap.smooth((f-176)/12))
        if w>0:
            bob=.05*math.sin((f-139)*math.tau/15); aim(bn('R UpperArm'),bn('R Forearm'),(-.93,-.30,.20+bob),w); aim(bn('R Forearm'),bn('R Hand'),(-.95,-.22,.30+bob*1.5),w); aim(bn('R Hand'),bn('R Finger2'),(-.97,-.2,.26+bob),w); [aim(bn(a),bn(b),(-.97,-.2,.24+bob),w) for a,b in(('R Finger1','R Finger11'),('R Finger11','R Finger12'))]
        return P
    def world(f):
        o=pose_at(src,arm,f); P={}
        for b in arm.data.bones: r=b.matrix_local; base=P[b.parent.name][0]@b.parent.matrix_local.inverted()@r if b.parent else r.copy(); P[b.name]=[base@Matrix.LocRotScale(o[b.name][0],o[b.name][1],None)]
        P=edit(P,f); out={}
        for b in arm.data.bones: r=b.matrix_local; base=P[b.parent.name][0]@b.parent.matrix_local.inverted()@r if b.parent else r.copy(); m=base.inverted()@P[b.name][0]; out[b.name]=(m.to_translation(),m.to_quaternion())
        return out
    # the point needs time to land, so the take slows a little while it is held
    def when(i): return F0+i
    L=[world(when(i)) for i in range(N)]; X=16
    for j in range(X): i=N-X+j; L[i]=blend(L[i],world(max(0,F0-(X-j))),mocap.smooth((j+1)/X))
    seq=[L[i%N] for i in range(-PRE,N+1)]; rest={k:(Vector((0,0,0)),Quaternion()) for k in L[0]}
    for i in range(24): seq[i]=blend(rest,seq[i],mocap.smooth(i/24))
    for i in range(1,len(seq)):
        for k,(l,q) in seq[i].items():
            if q.dot(seq[i-1][k][1])<0: seq[i][k]=(l,-q)
    for i,p in enumerate(seq): key(arm,p,i-PRE+1)
    log('posed',len(seq)); S.frame_start=1-PRE; S.frame_end=N+1
    # ---- hoodie: a shell a few centimetres off the body, cut open at hem, cuffs and neck
    arm.data.pose_position='REST'; bpy.context.view_layer.update(); pts=[]; own=[]
    keep=('Spine','Clavicle','UpperArm','Forearm','Pelvis','Thigh')
    for m in body:
        W=m.matrix_world; g={x.index:x.name for x in m.vertex_groups}
        P_=[W@v.co for v in m.data.vertices]; dom=[max(v.groups,key=lambda q:q.weight).group if v.groups else -1 for v in m.data.vertices]; ok=[d>=0 and any(k in g[d] for k in keep) for d in dom]; pts+=[p for p,o in zip(P_,ok) if o]
        for e in m.data.edges:
            a,b=e.vertices
            if ok[a] and ok[b]: n=int((P_[a]-P_[b]).length/.012); pts+=[P_[a].lerp(P_[b],(i+1)/(n+1)) for i in range(n)]
    hem=J['Pelvis'].z-.13; nz=J['Neck'].z; pts=[p for p in pts if hem-.03<p.z<nz+.05]
    for i in range(40):   # the hood lying on the shoulders
        a=i/40*math.tau
        for r_,z_ in((.085,.035),(.10,.0),(.075,.06)): pts.append(Vector((J['Neck'].x+math.cos(a)*r_*1.15,J['Neck'].y+.035+math.sin(a)*r_*(1.35 if math.sin(a)>0 else .9),nz+z_-.03*math.sin(a)*-1)))
    kd=kdtree.KDTree(len(pts)); [kd.insert(p,i) for i,p in enumerate(pts)]; kd.balance(); P=np.array(pts); lo,hi=P.min(0)-.1,P.max(0)+.1; h=.0165; dim=np.ceil((hi-lo)/h).astype(int); F=np.full(dim,.2,np.float32)
    sh=(J['L UpperArm']+J['R UpperArm'])/2
    def ease(p):
        ax=abs(p.x-J['Neck'].x); lx=abs(J['L UpperArm'].x-J['Neck'].x)
        if ax>lx+.03: return .024+.018*min(1,(ax-lx)/.35)               # sleeves widen to the elbow and cuff
        return .016+.050*max(0,min(1,(sh.z-.04-p.z)/.42))                # hangs loose from the chest down
    for i in range(dim[0]):
        for j in range(dim[1]):
            for k in range(dim[2]):
                p=Vector((lo[0]+i*h,lo[1]+j*h,lo[2]+k*h)); _,_,d=kd.find(p)
                if d<.12: F[i,j,k]=d-ease(p)
    import openvdb as vdb; g=vdb.FloatGrid(background=.2); g.copyFromArray(F); v,q=g.convertToQuads(0.0); v=v*h+lo; log('shell',len(v),len(q))
    # keep only the outer skin
    par=np.arange(len(v))
    def root(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for f in q:
        r=root(f[0]); 
        for x in f[1:]: par[root(x)]=r
    lab=np.array([root(i) for i in range(len(v))]); big=max(set(lab),key=lambda c:np.ptp(v[lab==c],0).sum())
    ok=lab==big
    ok&=v[:,2]>hem
    for s in('L','R'):
        w_=np.array(J[s+' Hand']); e_=np.array(J[s+' Forearm']); d=(w_-e_)/np.linalg.norm(w_-e_); ok&=~(((v-w_)@d>-.012)&(np.abs(v[:,0]-J['Neck'].x)>.35))
    nk=np.array(J['Neck']); ok&=~((np.hypot(v[:,0]-nk[0],v[:,1]-nk[1]-.01)<.078)&(v[:,2]>nk[2]-.02))
    ix=-np.ones(len(v),int); ix[ok]=np.arange(ok.sum()); q=np.array([f for f in q if ok[f].all()]); used=np.unique(q); q=ix[q]; me=bpy.data.meshes.new('hoodie'); me.from_pydata(v[ok].tolist(),[],q.tolist()); me.validate()
    G=bpy.data.objects.new('hoodie',me); S.collection.objects.link(G); import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm,geom=[x for x in bm.verts if not x.link_faces],context='VERTS'); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); [bmesh.ops.smooth_vert(bm,verts=[x for x in bm.verts if not x.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True) for _ in range(3)]; bm.to_mesh(me); bm.free(); log('hoodie',len(me.vertices))
    # skin weights from the nearest part of the body
    bw=[];bp=[]
    for m in body:
        g={x.index:x.name for x in m.vertex_groups}
        for x in m.data.vertices: bp.append(m.matrix_world@x.co); bw.append({g[y.group]:y.weight for y in x.groups if y.weight>.02 and not any(k in g[y.group] for k in('Hand','Finger','Head'))})
    use=[i for i,w in enumerate(bw) if w]; kb=kdtree.KDTree(len(use)); [kb.insert(bp[i],i) for i in use]; kb.balance(); vg={}; pin=G.vertex_groups.new(name='pin')
    for x in me.vertices:
        acc={}
        for _,i,d in kb.find_n(x.co,6):
            for b,w in bw[i].items(): acc[b]=acc.get(b,0)+w/(d+.01)
        t=sum(acc.values())
        for b,w in acc.items(): vg.setdefault(b,None); vg[b]=vg[b] or G.vertex_groups.new(name=b); vg[b].add([x.index],w/t,'REPLACE')
        ax=abs(x.co.x-J['Neck'].x); lx=abs(J['L UpperArm'].x-J['Neck'].x); up=mocap.smooth((x.co.z-(sh.z-.10))/.10)
        pin.add([x.index],max(.03,.92*up*(1-mocap.smooth((ax-lx+.02)/.10))) if ax<lx+.09 else .10,'REPLACE')
    arm.data.pose_position='POSE'
    am=G.modifiers.new('a','ARMATURE'); am.object=arm
    for m in body: c=m.modifiers.new('c','COLLISION'); m.collision.thickness_outer=.006; m.collision.cloth_friction=8; m.collision.damping=.2
    cl=G.modifiers.new('c','CLOTH'); s=cl.settings; s.quality=9; s.mass=.32; s.tension_stiffness=s.compression_stiffness=18; s.shear_stiffness=6; s.bending_stiffness=.35; s.tension_damping=s.compression_damping=6; s.air_damping=1.1; s.vertex_group_mass='pin'; s.pin_stiffness=1.6; cl.collision_settings.collision_quality=3; cl.collision_settings.distance_min=.005; cl.collision_settings.use_self_collision=False; cl.point_cache.frame_start=1-PRE; cl.point_cache.frame_end=N+1
    sm=G.modifiers.new('s','SUBSURF'); sm.levels=sm.render_levels=1; so=G.modifiers.new('t','SOLIDIFY'); so.thickness=.006
    # ---- headphones, fixed to the head
    hd=arm.pose.bones[bn('Head')]; S.frame_set(1-PRE); k=[]
    top=max((m.matrix_world@v.co).z for m in body for v in m.data.vertices); hv=[m.matrix_world@v.co for m in body for v in m.data.vertices if (m.matrix_world@v.co).z>J['Head'].z+.03]; hx=(max(p.x for p in hv)-min(p.x for p in hv))/2; hc=Vector((J['Neck'].x,sum(p.y for p in hv)/len(hv),J['Head'].z+.075)); log('head',round(hx,3),round(top,3))
    cu=bpy.data.curves.new('band','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.013; sp=cu.splines.new('NURBS'); pp=[(math.cos(a)*(hx+.016),0,math.sin(a)*(top-hc.z+.012)) for a in [i/12*math.pi for i in range(13)]]; sp.points.add(len(pp)-1); [setattr(sp.points[i],'co',(*p,1)) for i,p in enumerate(pp)]; sp.use_endpoint_u=True; b=bpy.data.objects.new('band',cu); b.location=hc; k.append(b); S.collection.objects.link(b)
    for sg in(-1,1): bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=hc+Vector((sg*(hx+.018),0,0)),segments=24,ring_count=16); c=bpy.context.object; c.scale=(.026,.043,.052); k.append(c)
    # rest-space offset, then follow the bone
    for o in k: bpy.context.view_layer.update(); off=(W0@arm.data.bones[bn('Head')].matrix_local).inverted()@o.matrix_world; cn=o.constraints.new('COPY_TRANSFORMS'); e=bpy.data.objects.new('e',None); S.collection.objects.link(e); e.parent=arm; e.parent_type='BONE'; e.parent_bone=bn('Head'); e.matrix_parent_inverse=Matrix.Translation((0,arm.data.bones[bn('Head')].length,0)).inverted(); e.matrix_basis=off; cn.target=e
    log('simulating')
    for f in range(1-PRE,N+2):
        S.frame_set(f)
        if f%60==0: log('frame',f)
    # freeze the cloth into plain moving points and close its loop
    dg=bpy.context.evaluated_depsgraph_get(); src_=[]
    with bpy.context.temp_override(point_cache=cl.point_cache,object=G,active_object=G): bpy.ops.ptcache.bake_from_cache()
    sm.show_viewport=so.show_viewport=False; C_=[]
    for f in range(1-PRE,N+1):
        S.frame_set(f); e=G.evaluated_get(bpy.context.evaluated_depsgraph_get()); a=np.empty(len(e.data.vertices)*3); e.data.vertices.foreach_get('co',a); C_.append(a.reshape(-1,3))
    C_=np.stack(C_).astype(np.float32); K=C_[PRE:].copy()
    for j in range(X): t=mocap.smooth((j+1)/X); K[N-X+j]=K[N-X+j]*(1-t)+C_[PRE-X+j]*t
    np.save(OUT+'/hoodie.npy',K); print('CLOTH',K.shape,'max drift from body',round(float(np.abs(K).max()),2)); G.modifiers.remove(cl); G.modifiers.remove(am); sm.show_viewport=so.show_viewport=True
    bpy.data.objects.remove(src); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/dj.blend',compress=True); log('saved')
else:
    a,b=[int(x) for x in A[3].split('-')]; W=int(A[4]) if len(A)>4 else 1440; bpy.ops.wm.open_mainfile(filepath=OUT+'/dj.blend'); S=bpy.context.scene; G=bpy.data.objects['hoodie']; K=np.load(OUT+'/hoodie.npy')
    G.shape_key_clear(); me=G.data; bs=G.shape_key_add(name='b')
    # a shape key per frame lets motion blur see the cloth move
    lo,hi=a-1,b+1
    for f in range(lo,hi+1):
        sk=G.shape_key_add(name=str(f),from_mix=False); sk.data.foreach_set('co',(K[(f-1)%N]).ravel()); 
        for g,v in((f-1,0),(f,1),(f+1,0)): sk.value=v; sk.keyframe_insert('value',frame=g)
    ac=me.shape_keys.animation_data.action
    for bag in ac.layers[0].strips[0].channelbags:
        for fc in bag.fcurves: [setattr(q,'interpolation','LINEAR') for q in fc.keyframe_points]
    m=bpy.data.materials.new('k'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(0,0,0,1); nt.links.new(e.outputs[0],o.inputs[0])
    for o in S.objects:
        if o.type in('MESH','CURVE'): o.data.materials.clear(); o.data.materials.append(m); o.hide_render=False
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera=c; c.data.sensor_width=36; c.data.lens=36*4.6/3.5; c.location=(-.15,-4.6,.95); c.rotation_euler=(math.radians(90),0,0); c.data.shift_y=(1.545-.95)/3.5; c.data.shift_x=.035
    tb=bpy.data.objects.new('turn',None); S.collection.objects.link(tb)
    S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices(); [setattr(d,'use',d.type=='OPTIX') for d in pr.devices]; y=S.cycles; y.device='GPU'; y.samples=28; y.use_denoising=False; y.max_bounces=0; S.render.film_transparent=True; S.render.use_motion_blur=True; S.render.motion_blur_shutter=.7; S.render.resolution_x=W; S.render.resolution_y=round(W/2.127); S.render.use_persistent_data=True; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='8'; os.makedirs(OUT+'/matte',exist_ok=True)
    st=int(A[5]) if len(A)>5 else 1
    for f in [a]+list(range(a,b+1,st)): S.frame_set(f-1); S.frame_set(f); S.render.filepath=OUT+f'/matte/{f:04d}.png'; bpy.ops.render.render(write_still=True)
    log('drew',a,b)
