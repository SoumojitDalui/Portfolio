"""The crowd: real people-shaped bodies, each playing a different stretch of a recorded take. 344-frame loop."""
import bpy,sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
A=sys.argv[sys.argv.index('--')+1:]; RB,OUT,part=A[0],A[1],int(A[2]); T=time.time(); N=344
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.fps=30
from mocap import *
cast=[('Male_Adult_05','cheer_02',22),('Female_Adult_07','cheer_02',30),('Male_Adult_10','dancing_silly',420),('Female_Party_02','dancing_silly',300),('Male_Adult_12','cheer_02',300),('Female_Adult_12','dancing_aggressive',60),('Male_Adult_20','dancing_cool',40),('Female_Adult_05','cheer_02',120),
      ('Male_Adult_03','cheer_02',90),('Female_Adult_15','dancing_silly',120),('Male_Adult_17','dancing_aggressive',40),('Business_Female_01','dancing_cool',60),('Male_Adult_05','dancing_aggressive',300),('Female_Adult_07','dancing_aggressive',200),('Delivery_Male_01','cheer_02',200),('Female_Party_02','cheer_02',60)]
keep=[]; share=cast[part::4]
for i,(who,tk,f0) in enumerate(share):
    sex='f' if 'Female' in who else 'm'; arm,body=person(RB,who); s=take(RB,sex,tk); s.name; end=int(max(k.co[0] for bag in s.animation_data.action.layers[0].strips[0].channelbags for fc in bag.fcurves for k in fc.keyframe_points)); f0=max(20,min(f0,end-N-2)); L=loop(s,arm,f0,N); L=L+[L[0]]
    for q,p in enumerate(L): key(arm,p,q+1)
    key(arm,L[-2],0)
    m=bpy.data.materials.new('cloth'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; g=(.018,.03,.05)[i%3]; b.inputs['Base Color'].default_value=(g,g*.9,g*1.15,1); b.inputs['Roughness'].default_value=.62
    col=bpy.data.collections.new(f'fan{part+4*i}'); S.collection.children.link(col)
    for x in [arm]+body:
        for c in list(x.users_collection): c.objects.unlink(x)
        col.objects.link(x)
        if x.type=='MESH': x.data.materials.clear(); x.data.materials.append(m)
    keep.append(col); print('FAN',part+4*i,who,tk,f0,end,round(time.time()-T),'s',flush=True)
bpy.data.libraries.write(f'{OUT}/crowd-{part}.blend',set(keep),fake_user=True,compress=True); print('SAVED')
