"""Artwork for the street screens, path traced. ads.py <gl> <out> <name> <width> <height> <samples> [a-b]"""
import bpy,sys,os,math,time,random
import numpy as np
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:]; GL,OUT,NAME=A[:3]; W,H,SPP=[int(x) for x in A[3:6]]; FR=[int(x) for x in A[6].split('-')] if len(A)>6 else [1,1]; T=time.time(); N=344
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; R=random.Random(4)
def mat(col,rough,metal=0,emit=0,film=0,coat=0,sss=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    if film: b.inputs['Thin Film Thickness'].default_value=film; b.inputs['Thin Film IOR'].default_value=1.45
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.05
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.08,.04,.015)
    return m
def ob(o,m=None,**k):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    [setattr(o,a,b) for a,b in k.items()]; return o
def lamp(loc,tgt,col,e,sx,sy=None):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.color=col; l.size=sx
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector(tgt)-o.location).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); return o
def glb(n,size,loc,rot,rough=None,metal=None):
    a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{GL}/{n}.glb'); new=[o for o in bpy.data.objects if o not in a]; ms=[o for o in new if o.type=='MESH']; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.parent=None; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); v=np.array([x.co for x in o.data.vertices]); c=(v.min(0)+v.max(0))/2; o.data.transform(Matrix.Translation(-Vector(c))); s=size/np.ptp(v,0).max(); o.scale=(s,s,s); o.location=loc; o.rotation_euler=rot; o.data.shade_smooth()
    for m in o.data.materials:
        b=next((n_ for n_ in m.node_tree.nodes if n_.type=='BSDF_PRINCIPLED'),None)
        for k,v_ in(('Roughness',rough),('Metallic',metal)):
            if b and v_ is not None: [m.node_tree.links.remove(l) for l in list(b.inputs[k].links)]; b.inputs[k].default_value=v_
    return o
def cam(loc,tgt,lens,f=0,focus=None):
    c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); C.objects.link(c); S.camera=c; c.location=loc; c.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens
    if f: c.data.dof.use_dof=True; c.data.dof.aperture_fstop=f; c.data.dof.focus_distance=(Vector(focus or tgt)-Vector(loc)).length
    return c
def world(col,s=1): w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*col,1); w.node_tree.nodes['Background'].inputs[1].default_value=s
STEP=lambda f:None
# ------------------------------------------------------------------ liquid chrome for the club night
if NAME=='chrome':
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=1); o=ob(bpy.context.object,mat((.93,.93,.96),.045,1,film=420)); me=o.data; me.shade_smooth(); v0=np.array([x.co for x in me.vertices]); v0/=np.linalg.norm(v0,axis=1,keepdims=True)
    K=34; g=math.pi*(3-math.sqrt(5)); D=np.array([(math.cos(g*i)*math.sqrt(1-(1-2*(i+.5)/K)**2),math.sin(g*i)*math.sqrt(1-(1-2*(i+.5)/K)**2),1-2*(i+.5)/K) for i in range(K)]); rnd=np.random.default_rng(6); PH=rnd.uniform(0,math.tau,K); FQ=rnd.integers(1,4,K); AX=rnd.normal(size=(K,3))
    def STEP(f):
        t=math.tau*(f-1)/N; d=D+.16*np.sin(t*FQ[:,None]+PH[:,None])*AX/np.linalg.norm(AX,axis=1,keepdims=True); d/=np.linalg.norm(d,axis=1,keepdims=True); amp=.34+.30*np.sin(t*FQ+PH); q=v0@d.T; spike=(np.exp((q-1)*26)*amp).sum(1)+(np.exp((q-1)*150)*amp*.55).sum(1); r=.80+spike; me.vertices.foreach_set('co',(v0*r[:,None]).astype(np.float32).ravel()); me.update(); o.rotation_euler=(.25,.1*math.sin(t),t)
    # what chrome reflects is what it looks like: strips of light in a dark room
    lamp((-4,-2.5,2.5),(0,0,0),(1,.08,.42),900,1.2,6); lamp((4.2,-2,1),(0,0,0),(.12,.42,1),1100,1.0,7); lamp((0,-1,5),(0,0,0),(1,.96,.92),500,4,1.2); lamp((0,4,-1),(0,0,0),(1,.32,.06),900,6,1); lamp((1.5,-5.5,-3.5),(0,0,0),(.55,.2,1),260,5,.5); lamp((-1.5,-6,3),(0,0,0),(1,1,1),60,.4,3); world((.004,.003,.010))
    # a soft room for the metal to mirror: violet floor, rose horizon, cold ceiling
    nt=S.world.node_tree; bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.3; nz.inputs['Detail'].default_value=2; sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(tc.outputs['Generated'],nz.inputs[0]); ad=nt.nodes.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.42; nt.links.new(sp.outputs[2],ad.inputs[0]); nt.links.new(nz.outputs[0],ad.inputs[2]); r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.12; e[0].color=(.010,.002,.05,1); e[1].position=.95; e[1].color=(.55,.85,1.3,1)
    for p,c_ in((.34,(.16,.01,.30,1)),(.44,(1.0,.05,.30,1)),(.50,(1.5,.55,.35,1)),(.54,(.05,.01,.10,1)),(.70,(.05,.12,.55,1))): q_=e.new(p); q_.color=c_
    nt.links.new(ad.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.85
    cam((0,-7.6,0),(0,0,0),62)
# ------------------------------------------------------------------ a slice, close enough to smell it
elif NAME=='pizza':
    n=520; tip=1.0; half=math.radians(21); Rr=2.2
    u,v=np.meshgrid(np.linspace(0,1,n),np.linspace(-1,1,n//2)); rr=.02+u*Rr; an=v*half*(1+.03*np.sin(u*23)); X=np.sin(an)*rr; Y=np.cos(an)*rr
    rnd=np.random.default_rng(2)
    def noise(x,y,sc,oct=5,seed=0):
        o=np.zeros_like(x); a=1; r_=np.random.default_rng(seed)
        for _ in range(oct):
            for _ in range(4): th=r_.uniform(0,math.tau); ph=r_.uniform(0,math.tau); o+=a*np.sin((x*math.cos(th)+y*math.sin(th))*sc+ph+1.7*np.sin((x*math.sin(th)-y*math.cos(th))*sc*.7+ph*2))/4
            a*=.52; sc*=2.03
        return o
    crust=1/(1+np.exp(-(rr-Rr*.865)*34)); lip=np.exp(-((rr-Rr*.94)/.115)**2); edge=np.clip((np.abs(v)-.90)/.10,0,1)
    che=noise(X,Y,5.5,5,1); bub=np.clip(noise(X,Y,8,3,5)-.18,0,1); Z=.05+.050*che*(1-crust)+.10*bub*(1-crust)+.30*lip*(1+.22*noise(X,Y,6,4,9))-.05*edge**2*(1-crust); Z-=.10*np.clip(.35-u,0,1)**1.5*2
    # charred cups of pepperoni
    cups=[(.02,1.02,.20),(-.24,1.43,.21),(.33,1.55,.20),(.03,1.66,.19),(-.06,.62,.17)]; pep=np.zeros_like(X); rim=np.zeros_like(X)
    for cx,cy,cr in cups: d=np.hypot(X-cx,Y-cy)/cr*(1+.05*np.sin(np.arctan2(Y-cy,X-cx)*5+cx*9)); ins=1/(1+np.exp((d-1)*38)); pep=np.maximum(pep,ins); rim=np.maximum(rim,np.exp(-((d-.93)/.085)**2)); Z=Z*(1-ins)+ins*(.10+.075*np.clip(d,0,1)**4+.006*noise(X,Y,60,2,3))
    verts=np.stack([X,Y,Z],-1).reshape(-1,3); m_,n_=X.shape; idx=np.arange(m_*n_).reshape(m_,n_); f=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4)
    # base, dropped straight down so the slice has a cut side
    bot=verts.copy(); bot[:,2]=-.06+.02*noise(X,Y,5,2,8).ravel()+ .05*lip.ravel(); ring=np.concatenate([idx[0,:],idx[1:,-1],idx[-1,-2::-1],idx[-2:0:-1,0]]); o2=len(verts); side=[(ring[i],ring[i]+o2,ring[(i+1)%len(ring)]+o2,ring[(i+1)%len(ring)]) for i in range(len(ring))]; me=bpy.data.meshes.new('slice'); me.from_pydata(np.concatenate([verts,bot]).tolist(),[],f.tolist()+[tuple(x[::-1]) for x in (f+o2).tolist()]+side); o=bpy.data.objects.new('slice',me); C.objects.link(o); me.shade_smooth()
    blot=np.clip(noise(X,Y,4.2,5,12)*1.15+.10,0,1); red=np.clip(noise(X,Y,5.2,5,21)*1.7-.42,0,1)*(1-crust); toast=np.clip(bub*2.2+noise(X,Y,17,3,31)*.35-.16,0,1)
    mz=np.array([.92,.70,.36]); gold=np.array([.78,.30,.055]); sauce=np.array([.50,.045,.012]); br=np.array([.62,.27,.07]); dk=np.array([.10,.032,.012]); pp=np.array([.44,.040,.018])
    c=mz*(1-blot[...,None]*.35)+gold*blot[...,None]*.35; c=c*(1-toast[...,None])+np.array([.46,.15,.03])*toast[...,None]; c=c*(1-red[...,None])+sauce*red[...,None]; cr=br*(1-np.clip(noise(X,Y,7,5,41)*1.1+.05,0,1)[...,None]*.75)+dk*np.clip(noise(X,Y,7,5,41)*1.1+.05,0,1)[...,None]*.75; c=c*(1-crust[...,None])+cr*crust[...,None]; c=c*(1-pep[...,None])+(pp*(1+.35*noise(X,Y,70,2,51))[...,None])*pep[...,None]; c=c*(1-rim[...,None]*.80)+dk*rim[...,None]*.80
    full=np.concatenate([c.reshape(-1,3),np.tile([.55,.30,.12],(o2,1))]); a=me.color_attributes.new('c','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.clip(full,0,1),np.ones(len(full))].astype(np.float32).ravel()); g=me.attributes.new('wet','FLOAT','POINT'); g.data.foreach_set('value',np.concatenate([(np.clip(.62+.38*noise(X,Y,9,3,61),0,1)*(1-crust*.85)).ravel(),np.zeros(o2)]).astype(np.float32))
    m=mat((1,1,1),.4,0,sss=.22); nt=m.node_tree; b=nt.nodes['Principled BSDF']; at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='c'; nt.links.new(at.outputs[0],b.inputs['Base Color']); wt=nt.nodes.new('ShaderNodeAttribute'); wt.attribute_name='wet'; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.72; mr.inputs[4].default_value=.16; nt.links.new(wt.outputs['Fac'],mr.inputs[0]); nt.links.new(mr.outputs[0],b.inputs['Roughness']); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=46; no.inputs['Detail'].default_value=6; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.22; bp.inputs['Distance'].default_value=.02; nt.links.new(no.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal']); o.data.materials.append(m)
    # strings of cheese running down from the cut edge
    cm=mat((.95,.76,.42),.22,0,sss=.4)
    for i in range(15):
        t=R.uniform(.14,.80); s=R.choice([-1,1]); rad=.02+t*Rr; x=math.sin(half*s*.97)*rad; y=math.cos(half*s*.97)*rad; L=R.uniform(.12,.62)*(1.3-t); cu=bpy.data.curves.new('s','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=4; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(3)
        for k,(q,w_) in enumerate(((0,.030),(.3,.012),(.75,.007),(1,.020))): p=sp.bezier_points[k]; p.co=(x+s*(.02+.05*q),y+R.uniform(-.01,.01),.03-L*q); p.radius=w_*R.uniform(.8,1.3); p.handle_left_type=p.handle_right_type='AUTO'
        so=bpy.data.objects.new('s',cu); cu.materials.append(cm); C.objects.link(so); so.parent=o
    o.location=(.12,0,-1.12); 
    lamp((3.2,1.5,3.8),(0,0,.2),(1,.76,.50),760,1.2); lamp((-3.4,-2.2,2.2),(0,0,.2),(1,.90,.78),620,2.4); lamp((-2.4,3,1.2),(0,0,.2),(1,.20,.08),520,2); world((.030,.004,.002))
    cam((0,-6.4,.25),(0,0,.12),70,2.2,(0,-.8,.3)); 
    def STEP(f): t=math.tau*(f-1)/N; o.rotation_euler=(math.radians(66+2*math.sin(t)),math.radians(-9),math.radians(9+6*math.sin(t+.8)))
elif NAME=='hand':
    o=glb('robot-hand',3.5,(0,0,-.1),(0,0,0),rough=.22,metal=.9); lamp((-3.5,-2,2.5),(0,0,0),(.75,.88,1),520,1.4,4); lamp((3.6,1.4,1),(0,0,0),(.10,.32,1),1500,1.2,5); lamp((0,-4.5,-3),(0,0,0),(.2,.5,1),120,3,.6); lamp((.2,3,3),(0,0,0),(1,1,1),500,2.4,.8); world((.004,.010,.045))
    # a small light held between the fingertips
    cam((0,-8.2,.1),(0,0,.1),62,2.8,(0,-.4,.4))
    def STEP(f): t=math.tau*(f-1)/N; o.rotation_euler=(math.radians(8+3*math.sin(t)),0,math.radians(-22+13*math.sin(t+1)))
elif NAME=='boombox':
    o=glb('retro-boombox',3.6,(0,0,0),(0,0,math.radians(-24)),rough=.24); lamp((-3.6,-2.6,2.8),(0,0,0),(1,.80,.62),520,1.8); lamp((3.8,1,.6),(0,0,0),(1,.06,.30),1400,1.4,5); lamp((0,3.5,3),(0,0,0),(1,.45,.12),700,3,1); lamp((0,-5,-2.6),(0,0,0),(1,.25,.12),90,4,.6); world((.030,.004,.010))
    cam((0,-8.6,.9),(0,0,0),62,4,(0,-.6,0))
    def STEP(f): t=math.tau*(f-1)/N; o.rotation_euler=(0,math.radians(1.5*math.sin(t*2)),math.radians(-24+12*math.sin(t)))
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices(); [setattr(d,'use',d.type=='OPTIX') for d in pr.devices]; y=S.cycles; y.device='GPU'; y.samples=SPP; y.use_denoising=True; y.max_bounces=8; y.sample_clamp_indirect=8; S.render.resolution_x=W; S.render.resolution_y=H; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Punchy'; S.render.film_transparent=True; S.render.use_persistent_data=FR[1]>FR[0]; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; os.makedirs(f'{OUT}/ad-{NAME}',exist_ok=True)
for f in range(FR[0],FR[1]+1): STEP(f); S.render.filepath=f'{OUT}/ad-{NAME}/{f:04d}.png'; bpy.ops.render.render(write_still=True)
print('AD',NAME,FR,round(time.time()-T,1),'s',flush=True)
