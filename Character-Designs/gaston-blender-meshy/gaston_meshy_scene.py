# Builds gaston_meshy.blend from the Meshy FBX export: 4 separate poses at 1.70 m, matte material, lights, camera, renders.
import bpy, bmesh, numpy as np, os, math, sys
SRC='/home/user/meshy/Meshy_AI_The_Punctual_Conductor_20261212_texture.fbx'
TEXDIR='/home/user/meshy'
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/home/user/blender/outm'
os.makedirs(OUT,exist_ok=True)
NAMES=['Gaston_Greeting','Gaston_Pointing','Gaston_Watch','Gaston_Remembering']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
src=[o for o in bpy.data.objects if o.type=='MESH'][0]
me=src.data
# --- split into 4 by loose parts, grouped by x gaps ---
n=len(me.vertices); co=np.empty(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
co_w=np.array([src.matrix_world @ __import__('mathutils').Vector(c) for c in co[::max(1,n//200000)]])
bpy.context.view_layer.objects.active=src; src.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
parts=[o for o in bpy.data.objects if o.type=='MESH']
print('loose parts',len(parts))
def wbbox(o):
    m=o.matrix_world; cs=[m @ __import__('mathutils').Vector(c) for c in o.bound_box]
    a=np.array(cs); return a.min(0),a.max(0)
info=[(o,)+wbbox(o) for o in parts]
# x histogram of big parts to find 3 gaps
xs=np.concatenate([np.linspace(lo[0],hi[0],20) for o,lo,hi in info if (hi-lo).max()>0.3])
big=max(info,key=lambda t:len(t[0].data.vertices))
allx=np.array([ (lo[0]+hi[0])/2 for o,lo,hi in info])
lo_all=min(t[1][0] for t in info); hi_all=max(t[2][0] for t in info)
# cluster: sort parts by vertex count, take 4 largest as seeds
seeds=sorted(info,key=lambda t:-len(t[0].data.vertices))[:4]
seeds=sorted(seeds,key=lambda t:(t[1][0]+t[2][0])/2)
for s in seeds: print('seed',s[0].name,len(s[0].data.vertices),s[1].round(3),s[2].round(3))
groups=[[s[0]] for s in seeds]
cx=[(s[1][0]+s[2][0])/2 for s in seeds]
for o,lo,hi in info:
    if any(o is s[0] for s in seeds): continue
    c=(lo[0]+hi[0])/2
    # assign to seed whose bbox contains it, else nearest centre
    k=None
    for j,s in enumerate(seeds):
        if s[1][0]-0.02<=c<=s[2][0]+0.02 and s[1][1]-0.05<=(lo[1]+hi[1])/2<=s[2][1]+0.05: k=j;break
    if k is None: k=int(np.argmin([abs(c-x) for x in cx]))
    groups[k].append(o)
objs=[]
for gi,g in enumerate(groups):
    bpy.ops.object.select_all(action='DESELECT')
    for o in g: o.select_set(True)
    bpy.context.view_layer.objects.active=g[0]
    if len(g)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=NAMES[gi]; o.data.name=NAMES[gi]+'_mesh'
    objs.append(o)
# --- apply transforms, scale to 1.70 m tall, origin at feet centre ---
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
H=1.70
for i,o in enumerate(objs):
    lo,hi=wbbox(o)
    s=H/(hi[2]-lo[2])
    v=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    v[:,0]-= (lo[0]+hi[0])/2; v[:,1]-=(lo[1]+hi[1])/2; v[:,2]-=lo[2]; v*=s
    o.data.vertices.foreach_set('co',v.ravel()); o.data.update()
    o.location=((i-1.5)*0.95,0,0)
    o.data.shade_smooth() if hasattr(o.data,'shade_smooth') else None
    dec=o.modifiers.new('ViewportDecimate','DECIMATE'); dec.ratio=0.15; dec.show_render=False; dec.show_viewport=True
    print(o.name,len(o.data.polygons),'tris; height',H,'scale',round(s,4))
# --- matte material ---
mat=bpy.data.materials.new('Gaston_Matte'); mat.use_nodes=True
nt=mat.node_tree; N=nt.nodes; L=nt.links
for nd in list(N): N.remove(nd)
out=N.new('ShaderNodeOutputMaterial'); out.location=(600,0)
bsdf=N.new('ShaderNodeBsdfPrincipled'); bsdf.location=(300,0)
def img(path,cs,loc):
    t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(path); t.image.colorspace_settings.name=cs; t.location=loc; return t
base=img(f'{TEXDIR}/Meshy_AI_The_Punctual_Conductor_20261212_texture.png','sRGB',(-500,300))
rough=img(f'{TEXDIR}/Meshy_AI_The_Punctual_Conductor_20261212_texture_roughness.png','Non-Color',(-500,0))
nrm=img(f'{TEXDIR}/Meshy_AI_The_Punctual_Conductor_20261212_texture_normal.png','Non-Color',(-500,-300))
L.new(base.outputs['Color'],bsdf.inputs['Base Color'])
# roughness map remapped to 0.75..1 so nothing turns glossy
mr=N.new('ShaderNodeMapRange'); mr.location=(-150,0); mr.inputs['To Min'].default_value=0.75; mr.inputs['To Max'].default_value=1.0
L.new(rough.outputs['Color'],mr.inputs['Value']); L.new(mr.outputs['Result'],bsdf.inputs['Roughness'])
nm=N.new('ShaderNodeNormalMap'); nm.location=(-150,-300); nm.inputs['Strength'].default_value=0.8
L.new(nrm.outputs['Color'],nm.inputs['Color']); L.new(nm.outputs['Normal'],bsdf.inputs['Normal'])
bsdf.inputs['Metallic'].default_value=0.0
bsdf.inputs['Specular IOR Level'].default_value=0.15
L.new(bsdf.outputs['BSDF'],out.inputs['Surface'])
for o in objs:
    o.data.materials.clear(); o.data.materials.append(mat)
for m in list(bpy.data.materials):
    if m is not mat and m.users==0: bpy.data.materials.remove(m)
# --- floor (shadow catcher), lights, camera ---
bpy.ops.mesh.primitive_plane_add(size=12,location=(0,0,0)); fl=bpy.context.object; fl.name='Floor_ShadowCatcher'; fl.is_shadow_catcher=True
sc=bpy.context.scene
w=bpy.data.worlds.new('World'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(0.55,0.55,0.55,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.35
def area(name,loc,rot,energy,size):
    l=bpy.data.lights.new(name,'AREA'); l.energy=energy; l.size=size; ob=bpy.data.objects.new(name,l); sc.collection.objects.link(ob); ob.location=loc; ob.rotation_euler=[math.radians(r) for r in rot]; return ob
area('Key_soft',( -2.5,-3.5,3.2),(55,0,-35),900,3.0)
area('Fill_soft',( 3.5,-2.5,1.8),(70,0,55),250,4.0)
cam=bpy.data.cameras.new('Cam'); cam.lens=50; co_=bpy.data.objects.new('Camera',cam); sc.collection.objects.link(co_); sc.camera=co_
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.cycles.use_denoising=True
try: sc.cycles.denoiser='OPENIMAGEDENOISE'
except Exception: pass
sc.render.film_transparent=True
sc.view_settings.view_transform='Standard'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
import mathutils
def shoot(fn,target,dist,yaw,elev,res=(1600,1000),lens=50):
    cam.lens=lens
    t=mathutils.Vector(target); yr=math.radians(yaw); er=math.radians(elev)
    p=t+mathutils.Vector((dist*math.sin(yr)*math.cos(er),-dist*math.cos(yr)*math.cos(er),dist*math.sin(er)))
    co_.location=p; co_.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler()
    sc.render.resolution_x,sc.render.resolution_y=res
    sc.render.filepath=f'{OUT}/{fn}'; bpy.ops.render.render(write_still=True)
MODE=os.environ.get('MODE','all')
if MODE in('all','renders'):
    shoot('gaston_meshy_all_front.png',(0,0,0.85),7.5,0,6)
    shoot('gaston_meshy_all_threequarter.png',(0,0,0.85),7.8,-35,10)
    shoot('gaston_meshy_back.png',(0,0,0.85),7.5,180,6)
    for i,o in enumerate(objs):
        shoot(f'{o.name}_closeup.png',(o.location.x,0,0.95),3.2,-20,5,res=(900,1200))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/gaston_meshy.blend',compress=True)
print('saved')
