"""Street steam: the billows come from a fine grid, not from noise added afterwards.
   steam.py -- <out> <resolution> <frames> <wind> <heat> <jet m/s> <fade frames> <swirl> <time scale>"""
import bpy,sys,os,math,time,random
A=sys.argv[sys.argv.index('--')+1:]; OUT,RES,N=A[0],int(A[1]),int(A[2]); WK,BE,VZ=[float(x) for x in A[3:6]]; DS=int(A[6]); VO=float(A[7]); TS=float(A[8]); T=time.time(); R=random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.fps=30; S.frame_start=1; S.frame_end=N; S.gravity=(0,0,-9.81)
# the pipe mouth is at the origin; wind blows along +x
bpy.ops.mesh.primitive_cube_add(size=1,location=(3.3,0,3.05)); D=bpy.context.object; D.scale=(8.6,3.4,6.5); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
m=D.modifiers.new('f','FLUID'); m.fluid_type='DOMAIN'; d=m.domain_settings; d.domain_type='GAS'; d.resolution_max=RES; d.use_adaptive_domain=False; d.use_noise=False
d.alpha=.9; d.beta=BE; d.vorticity=VO; d.use_dissolve_smoke=DS>0; d.dissolve_speed=max(1,DS); d.use_dissolve_smoke_log=True; d.time_scale=TS; d.cfl_condition=3; d.timesteps_max=16; d.timesteps_min=2
for k in('front','back','left','right','top','bottom'): setattr(d,'use_collision_border_'+k,False)
d.cache_directory=OUT; d.cache_type='ALL'; d.cache_frame_start=1; d.cache_frame_end=N; d.cache_data_format='OPENVDB'; d.openvdb_cache_compress_type='BLOSC'; d.openvdb_data_depth='16'
def puff(x,y,r,k):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=.22,location=(x,y,.14),vertices=28); f=bpy.context.object; q=f.modifiers.new('f','FLUID'); q.fluid_type='FLOW'; s=q.flow_settings; s.flow_type='SMOKE'; s.flow_behavior='INFLOW'; s.surface_distance=.5; s.volume_density=1; s.subframes=2; s.use_initial_velocity=True; s.velocity_normal=0
    tx=bpy.data.textures.new('p%d'%k,'CLOUDS'); tx.noise_scale=.22; tx.noise_depth=1; tx.contrast=2.6; s.use_texture=True; s.noise_texture=tx; s.texture_map_type='AUTO'; s.texture_size=1
    # the pipe breathes: strong puffs, weak ones, never two alike
    t=1; fr=1
    while fr<=N+20:
        g=R.random(); s.density=.45+1.05*g; s.temperature=.7+.8*g; s.velocity_coord=(R.uniform(-.35,.35),R.uniform(-.35,.35),VZ*(.55+.85*g)); s.texture_offset=fr/30*2.6+k*3
        for a in('density','temperature','velocity_coord','texture_offset'): s.keyframe_insert(a,frame=fr)
        fr+=R.randint(5,14)
puff(-.13,.04,.24,0); puff(.15,-.06,.21,1)
def field(kind,loc,rot,st,**k):
    bpy.ops.object.effector_add(type=kind,location=loc,rotation=rot); e=bpy.context.object.field; e.strength=st; [setattr(e,a,b) for a,b in k.items()]; return e
w=field('WIND',(-4,0,4),(0,math.pi/2,0),WK,flow=.8,noise=1.0); fr=1
while fr<=N+30: w.strength=WK*R.uniform(.45,1.75); w.keyframe_insert('strength',frame=fr); fr+=R.randint(18,40)
field('TURBULENCE',(1,0,5),(0,0,0),WK*1.7,size=1.7,flow=.5,noise=.4); field('TURBULENCE',(1,0,2),(0,0,0),WK*1.0,size=.7,flow=.4)
bpy.context.view_layer.objects.active=D; D.select_set(True)
with bpy.context.temp_override(object=D,active_object=D,selected_objects=[D]): r=bpy.ops.fluid.bake_all()
print('BAKED',r,round(time.time()-T),'s',flush=True)
for r_,_,fs in os.walk(OUT): print(r_,len(fs),round(sum(os.path.getsize(r_+'/'+x) for x in fs)/1e6),'MB')
