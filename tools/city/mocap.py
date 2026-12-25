"""Shared: load a performer, play a recorded take on them with the hips actually moving."""
import bpy,os,math
from mathutils import Matrix,Vector,Quaternion
def fbx(p):
    a=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=p,use_anim=True,automatic_bone_orientation=False,ignore_leaf_bones=False); return [o for o in bpy.data.objects if o not in a]
_c={}
def take(RB,sex,name):
    k=f'{sex}_{name}'
    if k not in _c:
        obs=fbx(f'{RB}/anim/{k}.fbx'); arm=next(o for o in obs if o.type=='ARMATURE'); [bpy.data.objects.remove(o) for o in obs if o.type=='MESH']; arm.hide_render=True; _c[k]=arm; bpy.context.scene.frame_set(0); bpy.context.view_layer.update(); h=hip(arm); HIP[arm.name]=h.z; X0[arm.name]=(h.x,h.y)
    return _c[k]
def person(RB,who):
    o=fbx(f'{RB}/people/{who}/{who}.fbx'); arm=next(x for x in o if x.type=='ARMATURE'); arm.animation_data_clear(); bpy.context.view_layer.update(); REST[arm.name]=hip(arm).z; DW[arm.name]=arm.matrix_world.copy(); return arm,[x for x in o if x.type=='MESH']
def pose_at(src,dst,f):
    """World-true joint angles, plus the hip travel, which this rig keeps on the skeleton object itself."""
    S=bpy.context.scene; i=int(math.floor(f)); S.frame_set(i,subframe=f-i); P={}; out={}; W=dst.matrix_world.inverted()@src.matrix_world; Wq=W.to_quaternion(); kz=REST[dst.name]/HIP[src.name]
    for b in dst.data.bones:
        r=b.matrix_local; q=src.pose.bones.get(b.name); base=P[b.parent.name]@b.parent.matrix_local.inverted()@r if b.parent else r.copy()
        if q is None: M=base
        elif not b.parent: h=(src.matrix_world@q.matrix).to_translation(); h=Vector(((h.x-X0[src.name][0])*kz,(h.y-X0[src.name][1])*kz,h.z*kz)); M=Matrix.LocRotScale(DW[dst.name].inverted()@h,Wq@q.matrix.to_quaternion(),None)
        else: M=Matrix.LocRotScale(base.to_translation(),Wq@q.matrix.to_quaternion(),None)
        P[b.name]=M; m=base.inverted()@M; out[b.name]=(m.to_translation(),m.to_quaternion())
    return out
REST={}; HIP={}; X0={}; DW={}
def hip(arm): return (arm.matrix_world@next(b for b in arm.pose.bones if not b.parent).matrix).to_translation()
def blend(a,b,t): return {k:(a[k][0].lerp(b[k][0],t),a[k][1].slerp(b[k][1],t)) for k in a}
def key(arm,p,fr):
    for pb in arm.pose.bones:
        l,q=p[pb.name]; pb.rotation_mode='QUATERNION'
        if getattr(pb,'_lq',None) is None: pass
        pb.location=l; pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=fr)
        if pb.parent is None or pb.name.endswith('Pelvis'): pb.keyframe_insert('location',frame=fr)
def smooth(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def loop(src,dst,f0,n,x=18,speed=1.):
    """n frames cut from a take, closed into a loop by easing the tail into the run-up before f0."""
    P=[pose_at(src,dst,f0+i*speed) for i in range(n)]
    for j in range(x):
        i=n-x+j; P[i]=blend(P[i],pose_at(src,dst,max(0,f0-(x-j)*speed)),smooth((j+1)/x))
    # no quaternion flips between neighbours
    for i in range(1,n):
        for k,(l,q) in P[i].items():
            if q.dot(P[i-1][k][1])<0: P[i][k]=(l,-q)
    return P
