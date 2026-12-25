"""A realistic night street for the window: path-traced, original layout, CC0/MIT sources."""
import bpy,sys,os,math,random,time,glob
import numpy as np
from mathutils import Vector,Matrix,Euler
A=sys.argv[sys.argv.index('--')+1:]; VIEW,W,SPP=A[0],int(A[1]),int(A[2]); FRAMES=[int(x) for x in A[3].split('-')] if len(A)>3 else [1]; FRAME=FRAMES[0]; T0=time.time()
TIME=os.environ.get('TIME','night'); LITK,LAMPK={'night':(1,1),'dusk':(.85,.6),'day':(.22,0)}[TIME]   # how strongly windows and street lamps burn
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FAC,GL,OUT=ROOT+'/fac/',ROOT+'/dl-mint/glb/',ROOT+'/v3/out/'; FONT=ROOT+'/v3/rajdhani-bold.ttf'; WALL=int(os.environ.get('WALL','0')); STEAM=ROOT+'/v3/'+os.environ.get('STEAMDIR','steam-f')+'/data/fluid_data_####.vdb'
R=random.Random(77); rr=R.uniform; bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection
def log(*a): print(f'[{time.time()-T0:5.1f}s]',*a,flush=True)
def img(p,data=False):
    i=bpy.data.images.load(p,check_existing=True)
    if data: i.colorspace_settings.name='Non-Color'
    return i
class M:
    """Tiny helper for shader graphs."""
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial')
    def n(s,k,**p):
        x=s.t.nodes.new('ShaderNode'+k); [setattr(x,a,b) for a,b in p.items()]; return x
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None,c=None):
        x=s.n('Math',operation=op)
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: s.l(v,x.inputs[i])
        return x.outputs[0]
    def bsdf(s,col=(.5,.5,.5),rough=.6,metal=0):
        b=s.n('BsdfPrincipled'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; s.l(b.outputs[0],s.out.inputs[0]); return b
def plain(name,col,rough=.6,metal=0,bump=0,scale=3):
    m=M(name); b=m.bsdf(col,rough,metal); co=m.n('TexCoord').outputs['Object']; n=m.n('TexNoise'); n.inputs['Scale'].default_value=scale*.35; n.inputs['Detail'].default_value=9; m.l(co,n.inputs[0]); mx=m.n('MixRGB',blend_type='MULTIPLY'); mx.inputs[0].default_value=.75; mx.inputs[1].default_value=(*col,1); r=m.n('ValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[0].color=(.32,.3,.3,1); r.color_ramp.elements[1].position=.72; r.color_ramp.elements[1].color=(1.15,1.12,1.1,1); m.l(n.outputs[0],r.inputs[0]); m.l(r.outputs[0],mx.inputs[2]); m.l(mx.outputs[0],b.inputs['Base Color'])
    if bump: k=m.n('Bump'); k.inputs['Strength'].default_value=bump; n2=m.n('TexNoise'); n2.inputs['Scale'].default_value=scale*4; n2.inputs['Detail'].default_value=6; m.l(co,n2.inputs[0]); m.l(n2.outputs[0],k.inputs['Height']); m.l(k.outputs[0],b.inputs['Normal'])
    return m.m
def glow(name,col,s):
    m=M(name); e=m.n('Emission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=s; m.l(e.outputs[0],m.out.inputs[0]); return m.m
def hexc(h): h=h.lstrip('#'); return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))
def facade(k,tile,strength,tint=(1,1,1),lit='B',cells=6):
    m=M('fac'+k+lit); b=m.bsdf(); uv=m.n('TexCoord').outputs['UV']; o=m.n('ObjectInfo').outputs['Random']; f=m.math('DIVIDE',m.math('FLOOR',m.math('MULTIPLY',o,cells*7.0)),cells); g=m.math('DIVIDE',m.math('FLOOR',m.math('MULTIPLY',o,cells*31.0)),cells)
    cb=m.n('CombineXYZ'); m.l(f,cb.inputs[0]); m.l(g,cb.inputs[1]); mp=m.n('Mapping'); mp.inputs['Scale'].default_value=(1/tile,1/tile,1); m.l(uv,mp.inputs[0]); ad=m.n('VectorMath',operation='ADD'); m.l(mp.outputs[0],ad.inputs[0]); m.l(cb.outputs[0],ad.inputs[1])
    def tex(p,data=False): t=m.n('TexImage',image=img(p,data)); m.l(ad.outputs[0],t.inputs[0]); return t.outputs[0]
    t=FAC+f't/Facade{k}A_'; c=tex(t+'Color.jpg'); x=m.n('MixRGB',blend_type='MULTIPLY'); x.inputs[0].default_value=1; x.inputs[2].default_value=(*tint,1); m.l(c,x.inputs[1]); m.l(x.outputs[0],b.inputs['Base Color']); m.l(tex(t+'Roughness.jpg',True),b.inputs['Roughness']); nm=m.n('NormalMap'); nm.inputs[0].default_value=1.3; m.l(tex(t+'NormalGL.jpg',True),nm.inputs[1]); m.l(nm.outputs[0],b.inputs['Normal'])
    e=tex(FAC+f'q/Facade{k}{lit}_Emission.jpg'); tn=m.n('ValToRGB'); te=tn.color_ramp.elements; te[0].color=(1,.66,.36,1); te[1].color=(.80,.90,1,1); te[1].position=1; tq=te.new(.55); tq.color=(1,.80,.56,1); m.l(m.math('FRACT',m.math('MULTIPLY',o,13.7)),tn.inputs[0]); tm=m.n('MixRGB',blend_type='MULTIPLY'); tm.inputs[0].default_value=1; m.l(e,tm.inputs[1]); m.l(tn.outputs[0],tm.inputs[2]); m.l(tm.outputs[0],b.inputs['Emission Color']); m.l(m.math('MULTIPLY',m.math('ADD',m.math('MULTIPLY',o,.24),.07),strength*LITK),b.inputs['Emission Strength']); return m.m
def wet(name,p,tile,dark,pud):
    m=M(name); b=m.bsdf(); co=m.n('TexCoord').outputs['Object']; mp=m.n('Mapping'); mp.inputs['Scale'].default_value=(1/tile,)*3; m.l(co,mp.inputs[0]); tx=lambda q,d=False:(lambda t:(m.l(mp.outputs[0],t.inputs[0]),t.outputs[0])[1])(m.n('TexImage',image=img(FAC+f't/{p}_{q}.jpg',d)))
    n=m.n('TexNoise'); n.inputs['Scale'].default_value=.22; n.inputs['Detail'].default_value=5; m.l(co,n.inputs[0]); r=m.n('ValToRGB'); r.color_ramp.elements[0].position=pud; r.color_ramp.elements[1].position=pud+.09; m.l(n.outputs[0],r.inputs[0]); x=m.n('MixRGB',blend_type='MULTIPLY'); x.inputs[0].default_value=1; x.inputs[2].default_value=(*[dark]*3,1); m.l(tx('Color'),x.inputs[1]); m.l(x.outputs[0],b.inputs['Base Color'])
    fd=m.n('MapRange'); fd.inputs[1].default_value,fd.inputs[2].default_value=map(float,os.environ.get('ROADFADE','30,80').split(',')); m.l(m.n('CameraData').outputs['View Distance'],fd.inputs[0])   # far away the grain is finer than a pixel and would sparkle
    m.l(m.math('ADD',m.math('ADD',m.math('MULTIPLY',m.math('MULTIPLY',tx('Roughness',True),.5),r.outputs[0]),.035),m.math('MULTIPLY',fd.outputs[0],.15)),b.inputs['Roughness']); nm=m.n('NormalMap'); m.l(tx('NormalGL',True),nm.inputs[1]); m.l(m.math('MULTIPLY',m.math('MULTIPLY',r.outputs[0],.8),m.math('SUBTRACT',1,m.math('MULTIPLY',fd.outputs[0],.95))),nm.inputs[0]); m.l(nm.outputs[0],b.inputs['Normal']); b.inputs['Specular IOR Level'].default_value=.7; return m.m
# ------------------------------------------------------------------ geometry
def mesh(name,v,f,mat,uv=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); 
    if uv: l=me.uv_layers.new(); l.data.foreach_set('uv',[c for q in uv for c in q])
    me.materials.append(mat); me.validate(); o=bpy.data.objects.new(name,me); C.objects.link(o)
    if smooth: me.shade_smooth()
    return o
def box(x0,x1,y0,y1,z0,z1,mat,bev=0):
    v=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]; f=[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)]; w,d,h=x1-x0,y1-y0,z1-z0; q=lambda a,b:[(0,0),(a,0),(a,b),(0,b)]
    o=mesh('box',v,f,mat,q(w,h)+q(d,h)+q(w,h)+q(d,h)+q(w,d)+q(w,d))
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def drum(cx,cy,r,z0,z1,mat,n=96,r1=None):
    r1=r if r1 is None else r1; v=[];f=[];uv=[]
    for i in range(n+1): a=i/n*math.tau; v+=[(cx+math.cos(a)*r,cy+math.sin(a)*r,z0),(cx+math.cos(a)*r1,cy+math.sin(a)*r1,z1)]
    for i in range(n): f.append((2*i,2*i+2,2*i+3,2*i+1)); L=math.tau*r/n; uv+=[(i*L,0),(i*L+L,0),(i*L+L,z1-z0),(i*L,z1-z0)]
    f.append(tuple(2*i+1 for i in range(n))); uv+=[(0,0)]*n; return mesh('drum',v,f,mat,uv)
def tube(pts,r,mat):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; s=c.splines.new('POLY'); s.points.add(len(pts)-1); [setattr(s.points[i],'co',(*p,1)) for i,p in enumerate(pts)]; c.materials.append(mat); o=bpy.data.objects.new('t',c); C.objects.link(o); return o
_f={}
def text(t,x,y,z,size,mat,rot=0,font=FONT,vertical=False,ext=.06,align='CENTER'):
    if font not in _f: _f[font]=bpy.data.fonts.load(font)
    c=bpy.data.curves.new('txt','FONT'); c.font=_f[font]; c.body='\n'.join(t) if vertical else t; c.size=size; c.extrude=ext; c.align_x=align; c.align_y='CENTER'; c.space_line=.82; c.materials.append(mat); o=bpy.data.objects.new('txt',c); o.location=(x,y,z); o.rotation_euler=(math.pi/2,0,rot); C.objects.link(o); return o
_g={}
def model(n,H,glowk=0):
    """One shared mesh per downloaded model, standing on the ground at height H."""
    if n not in _g:
        a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=GL+n+'.glb'); new=[o for o in bpy.data.objects if o not in a]; ms=[o for o in new if o.type=='MESH']; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active=ms[0]
        if len(ms)>1: bpy.ops.object.join()
        o=bpy.context.view_layer.objects.active; o.parent=None; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); me=o.data; v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); lo,hi=v.min(0),v.max(0); v=(v-[(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2]])/(hi[2]-lo[2]); me.vertices.foreach_set('co',v.ravel()); me.update(); me.shade_smooth(); [bpy.data.objects.remove(q) for q in new]; [glowify(m,glowk) for m in me.materials if glowk]; _g[n]=me
    return _g[n],H
def glowify(m,k,lo=.35):
    """Light strips painted into a texture start to shine."""
    t=m.node_tree; b=next((n for n in t.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not b or not b.inputs['Base Color'].links: return
    s=b.inputs['Base Color'].links[0].from_socket; h=t.nodes.new('ShaderNodeSeparateColor'); h.mode='HSV'; t.links.new(s,h.inputs[0]); a=t.nodes.new('ShaderNodeMath'); a.operation='MULTIPLY'; t.links.new(h.outputs[1],a.inputs[0]); t.links.new(h.outputs[2],a.inputs[1]); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=lo; r.inputs[2].default_value=lo+.25; r.inputs[4].default_value=k; t.links.new(a.outputs[0],r.inputs[0]); t.links.new(s,b.inputs['Emission Color']); t.links.new(r.outputs[0],b.inputs['Emission Strength'])
def put(n,H,x,y,z=0,rot=0,glowk=0,sx=1):
    me,h=model(n,H,glowk); o=bpy.data.objects.new(n,me); o.scale=(h*sx,h*sx,h); o.location=(x,y,z); o.rotation_euler=(0,0,rot); C.objects.link(o); return o
def area(x,y,z,col,e,size,rot,sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); o.location=(x,y,z); o.rotation_euler=rot; C.objects.link(o); return o
# ------------------------------------------------------------------ materials
stone=plain('stone',(.34,.31,.29),.7,0,.25,1.2); dark=plain('dark',(.035,.037,.045),.42,.3,.1,4); steel=plain('steel',(.32,.34,.38),.33,.9,.06,6); conc=plain('conc',(.2,.2,.21),.75,0,.35,1); brickd=plain('awn',(.16,.02,.02),.6); black=plain('black',(.01,.01,.012),.35)
asph=wet('asph','Asphalt033',5,.42,.43); pave=wet('pave','PavingStones128',3.2,.38,.36); warm=glow('warm',(1,.56,.24),1.5); white=glow('white',(.85,.93,1),3.2); red=glow('red',(1,.04,.03),5.5); cyan=glow('cyan',(.05,.8,1),3.6); mag=glow('mag',(1,.05,.5),4.2); amber=glow('amber',(1,.36,.04),4.2); lime=glow('lime',(.4,1,.1),3); violet=glow('violet',(.38,.12,1),4.5)
F={'brick':facade('018',20.5,3.2,(.62,.5,.48)),'grey':facade('019',20.5,3,(.6,.62,.68)),'brown':facade('020',20.5,3.2,(.62,.52,.5)),'lime':facade('021',42,3.4,(.8,.76,.7),cells=12),'rib':facade('022',42,3.2,(.7,.62,.6),cells=12),'glass':facade('023',32,3.4,(.7,.8,.95),cells=8),'slate':facade('024',42,3.4,(.75,.8,.9),cells=12),'grid':facade('025',42,3.2,(.7,.7,.75),cells=12),'glassC':facade('023',32,3.2,(.7,.8,.95),'C',8),'gridC':facade('025',42,3,(.7,.7,.75),'C',12)}
clear=M('clear'); _b=clear.n('BsdfTransparent'); _g2=clear.n('BsdfGlossy'); _g2.inputs['Roughness'].default_value=.03; _fr=clear.n('Fresnel'); _fr.inputs[0].default_value=1.35; _mx=clear.n('MixShader'); clear.l(_fr.outputs[0],_mx.inputs[0]); clear.l(_b.outputs[0],_mx.inputs[1]); clear.l(_g2.outputs[0],_mx.inputs[2]); clear.l(_mx.outputs[0],clear.out.inputs[0]); clear=clear.m
def screen(name,cols,s,sc=(1,1),stripes=9):
    """An animated-looking LED wall: flowing bands of colour with visible pixels."""
    m=M(name); uv=m.n('TexCoord').outputs['UV']; mp=m.n('Mapping'); mp.inputs['Scale'].default_value=(sc[0],sc[1],1); m.l(uv,mp.inputs[0]); w=m.n('TexWave',wave_type='BANDS',bands_direction='DIAGONAL'); w.inputs['Scale'].default_value=1; w.inputs['Distortion'].default_value=stripes; w.inputs['Detail'].default_value=2.4; m.l(mp.outputs[0],w.inputs[0]); r=m.n('ValToRGB'); e=r.color_ramp.elements
    for i,c in enumerate(cols):
        q=e[i] if i<2 else e.new(i/(len(cols)-1)); q.position=i/(len(cols)-1); q.color=(*hexc(c),1)
    m.l(w.outputs[1],r.inputs[0]); em=m.n('Emission'); em.inputs[1].default_value=s; m.l(r.outputs[0],em.inputs[0]); m.l(em.outputs[0],m.out.inputs[0]); return m.m
ledA=screen('ledA',['#0a0420','#5a12c8','#ff2f9e','#17d4ff','#7fe9ff'],1.5,(.07,.05),5.5); ledB=screen('ledB',['#02030c','#0b2a6e','#18c6ff','#ff5a3c','#ffb45c'],1.1,(.022,.09),6); ledC=screen('ledC',['#04060e','#0a3f5e','#27e0c0'],.55,(.1,.16),4); adA=screen('adA',['#120216','#b0124f','#ff6a2a','#ffb45c'],.95,(.03,.03),5); adB=screen('adB',['#020a14','#0c5b86','#4ff0ff','#9fefff'],.9,(.03,.03),4)
def room(x0,x1,y,z0,z1,d,mat,back=None):
    """A lit interior behind glass, so windows have real depth."""
    wall=plain('int',(.42,.34,.27),.8); box(x0,x1,y+d,y+d+.1,z0,z1,back or wall); box(x0,x1,y,y+d,z0-.05,z0,plain('fl',(.16,.13,.11),.35)); box(x0,x1,y,y+d,z1,z1+.05,wall); box(x0-.05,x0,y,y+d,z0,z1,wall); box(x1,x1+.05,y,y+d,z0,z1,wall)
    for i in range(max(1,int((x1-x0)/3))): box(x0+1+i*3,x0+2.2+i*3,y+d*.35,y+d*.5,z1-.12,z1-.06,mat)
    box(x0,x1,y-.02,y,z0,z1,clear)
# ------------------------------------------------------------------ people, exactly as they come
WALK=['walking-pedestrian-man','walking-pedestrian-woman']
STANDING=['cyberpunk-woman-character','cyberpunk-man-character','space-pilot-character','punk-rocker','woman-in-leather-jacket','hacker-in-black-hoodie','man-in-bomber-jacket','woman-in-streetwear','woman-in-raincoat','woman-in-jumpsuit','skateboarder-character','female-skateboarder','drone-pilot','woman-in-tracksuit','woman-holding-phone','man-talking-on-phone','man-texting-on-phone','biker-in-leather-vest','elderly-couple','woman-in-winter-coat','female-sci-fi-soldier','esports-gamer-character']
EATING=['man-eating-a-sandwich','man-drinking-coffee','woman-drinking-coffee']
TALL={'person-in-wheelchair':1.32,'man-sitting-on-chair':1.33,'old-man-sitting-on-bench':1.36,'electric-scooter-rider':1.86,'delivery-rider-on-scooter':1.62,'woman-holding-umbrella':2.12,'space-pilot-character':1.84}
def who(n,x,y,z=.15,rot=0):
    h=TALL.get(n,1.70 if any(k in n for k in('woman','female','elderly')) else 1.81); return put(n,h*rr(.97,1.03),x,y,z,rot)
_bag=[]
def someone(x,y,z=.15,rot=0,pool=STANDING):
    """Deal people like cards, so nobody repeats until everyone has appeared."""
    global _bag
    if not _bag: _bag=list(pool); R.shuffle(_bag)
    return who(_bag.pop(),x,y,z,rot)
FANS={}
for q_ in range(4):
    with bpy.data.libraries.load(OUT+f'crowd-{q_}.blend') as (a_,b_): b_.collections=list(a_.collections)
    FANS.update({c_.name:c_ for c_ in b_.collections})
def fan(i,x,y,z,k=1,rot=0): e=bpy.data.objects.new('fan',None); e.instance_type='COLLECTION'; e.instance_collection=FANS[f'fan{i}']; e.location=(x,y,z); e.scale=(k,k,k); e.rotation_euler=(0,0,rot); C.objects.link(e); return e
def visual(name,s_,cx,cy,sc):
    """Club visuals: a kaleidoscope tunnel that flows for ever. The loop closes after 48 frames."""
    m=M(name); uv=m.n('SeparateXYZ'); m.l(m.n('TexCoord').outputs['UV'],uv.inputs[0]); x=m.math('MULTIPLY',m.math('SUBTRACT',uv.outputs[0],cx),sc); y=m.math('MULTIPLY',m.math('SUBTRACT',uv.outputs[1],cy),sc); r=m.math('SQRT',m.math('ADD',m.math('MULTIPLY',x,x),m.math('MULTIPLY',y,y))); th=m.math('ARCTAN2',y,x); t=m.n('Value'); t.outputs[0].default_value=0; t.outputs[0].keyframe_insert('default_value',frame=1); t.outputs[0].default_value=1; t.outputs[0].keyframe_insert('default_value',frame=49)
    lr=m.math('LOGARITHM',m.math('ADD',r,.02),2.718); petal=m.math('ABSOLUTE',m.math('SINE',m.math('MULTIPLY',th,4))); ring=m.math('FRACT',m.math('SUBTRACT',m.math('ADD',m.math('MULTIPLY',lr,1.15),m.math('MULTIPLY',petal,.42)),m.math('MULTIPLY',t.outputs[0],2))); ray=m.math('POWER',m.math('ABSOLUTE',m.math('SINE',m.math('ADD',m.math('MULTIPLY',th,9),m.math('MULTIPLY',lr,2.2)))),7)
    c=m.n('ValToRGB'); e=c.color_ramp.elements; e[0].position=0; e[0].color=(.006,.002,.03,1); e[1].position=1; e[1].color=(.006,.002,.03,1)
    for p,h in((.18,'#2b0a8f'),(.36,'#e3148f'),(.5,'#ff7a3a'),(.62,'#18c4ff'),(.8,'#0a2f9a')): q=e.new(p); q.color=(*hexc(h),1)
    m.l(ring,c.inputs[0]); em=m.n('Emission'); m.l(c.outputs[0],em.inputs[0]); m.l(m.math('MULTIPLY',m.math('ADD',m.math('MULTIPLY',ray,1.1),.75),m.math('MULTIPLY',m.math('MINIMUM',m.math('ADD',m.math('MULTIPLY',r,1.6),.35),1.25),s_)),em.inputs[1]); m.l(em.outputs[0],m.out.inputs[0]); return m.m
exec(open(os.path.dirname(os.path.abspath(__file__))+'/street.py').read())
