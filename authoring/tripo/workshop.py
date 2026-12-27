"""Build an editable Blender workshop from the skinned game-ready GLBs."""
from pathlib import Path
import bpy
import math
import json
from mathutils import Vector, Matrix

ROOT=Path(__file__).resolve().parents[2]
folder=ROOT/'dist'/'烬誓-Tripo角色'
paths=sorted(folder.glob('*.glb'))
marks=json.loads((ROOT/'src'/'formation.json').read_text())
assert len(paths)==len(marks)==5
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name="烬誓 · 五位英雄"
scene.render.fps=60
scene.frame_start=0
scene.frame_end=480
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.save_version=0
for idx,path in enumerate(paths):
    name=path.stem.split('-',1)[1]
    before=set(bpy.data.objects)
    prior=set(bpy.data.actions)
    result=bpy.ops.import_scene.gltf(filepath=str(path),import_pack_images=True,
        merge_vertices=False,import_shading='NORMALS',bone_heuristic='BLENDER',disable_bone_shape=True)
    assert "FINISHED" in result
    new=set(bpy.data.objects)-before
    actions=list(set(bpy.data.actions)-prior)
    rigs=[obj for obj in new if obj.type=='ARMATURE']
    parts=[obj for obj in new if obj.type=='MESH']
    assert len(rigs)==1 and len(parts)>0
    arm=rigs[0]
    assert len(arm.data.bones)==[19,33,19,35,33][idx],(name,len(arm.data.bones))
    assert len(actions)==[17,15,16,15,15][idx],(name,len(actions),[a.name for a in actions])
    pack=bpy.data.collections.new(path.stem)
    scene.collection.children.link(pack)
    # Keep the same left to right order, resting action and depth as the game.
    displayed=next(a for a in actions if a.name.endswith('_Formation'))
    arm.animation_data.action=displayed
    arm.animation_data.action_slot=displayed.slots[0]
    x,z,yaw=marks[idx]
    placement=Matrix.Translation(Vector((x*.01,-z*.01,0))) @ Matrix.Rotation(yaw,4,'Z')
    for obj in new:
        for layer in list(obj.users_collection):
            layer.objects.unlink(obj)
        pack.objects.link(obj)
        if not obj.parent:
            obj.matrix_world=placement @ obj.matrix_world
    arm.name=name+' · 动作'
    arm.data.name=name+f' · {len(arm.data.bones)} 骨骼'
    arm.data.display_type='STICK'
    arm.show_in_front=False
    arm.hide_render=True
    for action in actions:action.use_fake_user=True
    for part in parts:
        part.name=name+' · 模型'
        assert len(part.data.vertices)>35000
        assert len(part.vertex_groups)>=15
        assert part.find_armature()==arm
    print("HERO",idx,name,len(arm.data.bones),len(actions),len(parts),len(parts[0].data.polygons),flush=True)
# Pack only generated surface maps. No dependencies on the user's home directory.
for im in bpy.data.images:
    if im.source=='FILE':
        if not im.packed_file:im.pack()
        # Set the optional extraction name without reloading a synthetic
        # glTF path (Blender has already loaded the bytes from the GLB).
        im.filepath_raw='//'+bpy.path.clean_name(im.name)+'.png'
        for entry in im.packed_files:entry.filepath=im.filepath_raw
        assert im.packed_file
scene.frame_set(0)
bpy.ops.object.select_all(action='DESELECT')
def area(name,loc,energy,color,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=energy
    data.shape='DISK'
    data.size=size
    data.color=color
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=loc
    obj.rotation_euler=(Vector((0.,0.,1.13))-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj
area('暖光',(-3.6,-4.3,4.7),520,(1,.79,.59),5.5)
area('天光',(4.2,-3.5,3.5),410,(.69,.78,1),4.1)
area('轮廓光',(0,2.8,3.9),920,(.75,.86,1),4.6)
cam=bpy.data.objects.new('五位英雄',bpy.data.cameras.new('工作室'))
scene.collection.objects.link(cam)
cam.location=(0,-10,1.966)
cam.rotation_euler=(Vector((0.,0.,.86))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=4.818
scene.camera=cam
scene.render.resolution_x=3840
scene.render.resolution_y=2160
scene.render.resolution_percentage=100
world=bpy.data.worlds.new("石窟")
world.color=(.038,.044,.056)
scene.world=world
# Optional studio set. Keep it in a separate collection and outside the
# GLB exports. Every finish is procedural and works without image paths.
platform=bpy.data.collections.new("展台 · 渲染时可隐藏")
scene.collection.children.link(platform)
def surface(name,a,b,scale,rough,metal):
    mat=bpy.data.materials.new(name)
    if mat.node_tree is None:mat.use_nodes=True
    node=mat.node_tree.nodes
    connect=mat.node_tree.links.new
    shader=node.get('Principled BSDF')
    shader.inputs["Roughness"].default_value=rough
    shader.inputs["Metallic"].default_value=metal
    mat.diffuse_color=(*b,1.)
    coords=node.new('ShaderNodeTexCoord')
    coords.location=(-920,-160)
    grain=node.new('ShaderNodeTexNoise')
    grain.inputs["Scale"].default_value=scale
    grain.inputs["Detail"].default_value=6.
    grain.inputs["Roughness"].default_value=.67
    grain.location=(-690,0)
    connect(coords.outputs['Object'],grain.inputs['Vector'])
    variation=node.new('ShaderNodeValToRGB')
    variation.color_ramp.elements[0].position=.24
    variation.color_ramp.elements[0].color=(*a,1.)
    variation.color_ramp.elements[1].position=.73
    variation.color_ramp.elements[1].color=(*b,1.)
    variation.location=(-460,170)
    connect(grain.outputs['Fac'],variation.inputs[0])
    connect(variation.outputs[0],shader.inputs['Base Color'])
    grit=node.new('ShaderNodeBump')
    grit.inputs['Strength'].default_value=.44
    grit.inputs['Distance'].default_value=.014 if not metal else .002
    grit.location=(-330,-218)
    connect(grain.outputs['Fac'],grit.inputs['Height'])
    connect(grit.outputs['Normal'],shader.inputs['Normal'])
    return mat
slate=surface("石板",(.008,.009,.013),(.061,.045,.036),12,.534,.13)
bronze=surface("暗金镶线",(.06,.032,.013),(.33,.206,.093),46,.37,.76)
soot=surface("幕后",(.002,.003,.006),(.014,.017,.024),1.8,.95,0)
def assign(name,mat,bevel=0.):
    obj=bpy.context.object
    for group in list(obj.users_collection):
        group.objects.unlink(obj)
    platform.objects.link(obj)
    obj.name=name
    obj.data.materials.append(mat)
    obj.hide_select=True
    if bevel:
        modifier=obj.modifiers.new('修边','BEVEL')
        modifier.width=bevel
        modifier.segments=3
for idx,(radius,z,height,mat) in enumerate([
    (2.83,-.151,.13,slate),(2.76,-.096,.04,bronze),(2.69,-.059,.108,slate)
]):
    bpy.ops.mesh.primitive_cylinder_add(vertices=256,radius=radius,depth=height,location=(0,0,z))
    assign('石台 '+str(idx),mat,.007)
for idx,radius in enumerate([1.32,1.36,2.2,2.51,2.545,2.622]):
    bpy.ops.mesh.primitive_torus_add(major_segments=256,minor_segments=6,major_radius=radius,
        minor_radius=.005 if idx in (0,3,5) else .0024,location=(0,0,-.0056))
    assign('嵌金 '+str(idx),bronze)
bpy.ops.mesh.primitive_plane_add(size=32,location=(0,3,-.218))
assign('场地',soot)
bpy.ops.mesh.primitive_plane_add(size=32,location=(0,4,4),rotation=(math.pi/2,0,0))
assign('暗墙',soot)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=None

for screen in bpy.data.screens:
    for area_ in screen.areas:
        if area_.type=='VIEW_3D':
            space=area_.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='SOLID'
            space.shading.color_type='TEXTURE'
            space.shading.show_cavity=True
            space.region_3d.view_location=(0,0,.92)
            space.region_3d.view_distance=3.63
            space.region_3d.view_rotation=(.707107,.707107,0,0)
            space.region_3d.view_perspective='ORTHO'
save=ROOT/'authoring'/'TripoHeroes.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(save),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(save))
assert len([o for o in bpy.data.objects if o.type=="ARMATURE"])==5
assert len(bpy.data.actions)==78
for arm in (o for o in bpy.data.objects if o.type=='ARMATURE'):
    assert arm.animation_data.action.name.endswith('_Formation')
    assert arm.animation_data.action_slot is not None
    assert len(arm.animation_data.nla_tracks)>=15
images=[im for im in bpy.data.images if im.source=='FILE']
assert len(images)>=15,len(images)
for im in images:
    assert im.packed_file and im.packed_file.size>1024
    assert min(im.size)>720, (im.name,list(im.size))
    assert im.filepath.startswith('//') and not '/' in im.filepath[2:]
print("Self-contained",len(images),"maps, checked dimensions and packed bytes",flush=True)
print("Reopened",save.name,len(bpy.data.actions),"actions",flush=True)
