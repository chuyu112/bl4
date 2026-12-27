"""Blender batch workshop for the five playable character rigs and the reliquary."""
import bpy, bmesh, struct, json, base64, random, math
from math import pi, sin, cos, sqrt
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=json.loads((root/'checks/bind.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
scene.frame_start=1
scene.frame_end=97
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.011
scene.tool_settings.use_keyframe_insert_auto=False
for name,t in [('Run',1),('Strike',25),('Art',49),('Ultimate',73)]:scene.timeline_markers.new(name,frame=t)
table={}
def rgb(c):return ((c>>16)&255,(c>>8)&255,c&255)
def clamp(x):return min(255,max(0,round(x)))
def blender(v):return (v[0],-v[2],v[1])
def game(v):return (v[0],v[2],-v[1])
class Forge:
 def __init__(self,key,data=None):
  self.key=key
  self.points=[];self.features=[];self.faces=[]
  self.rig=data['rig'] if data else []
  self.joints={q['name']:i for i,q in enumerate(self.rig)}
  self.joint=0
  if not data:return
  h=int(key[-1])
  for j in range(len(data['position'])//3):
   a=j*4;x,y,z=data['position'][j*3:j*3+3]
   r,g,b,m=data['ink'][a:a+4];u,v=data['uv'][j*2:j*2+2]
   bone,second=data['skinIndex'][a:a+2]
   name=self.rig[bone]['name']
   # Taper the shell around the anatomy. Keep joint pivots and weapon grips fixed.
   if name.startswith(('leg','thigh','foot','elbow')):
    bind=self.rig[bone]
    factor=.84 if h in (1,2,4) else .93
    x=bind['x']+(x-bind['x'])*factor
    z=bind['z']+(z-bind['z'])*factor
   if name=='root' and y<79 and z>11:
    z+=sin(1.42*x+.123*y)*1.29
    x+=sin(.16*y)*.63
    y+=min(1,abs(79-y)/42)*sin(x*1.93)*1.83
   if name=='cape':
    z+=sin(.63*x+.032*y)*1.3*sin(max(0,(126-y))*.026)
   if name=='head' and h in [0,3]:
    z+=max(0,1-abs(x)/4)*max(0,1-abs(y-138)/5)*max(0,z/12)*.77
   self.points.append(blender((x,y,z)))
   self.features.append([clamp(r*255),clamp(g*255),clamp(b*255),int(m),0,bone,second,clamp(data['skinWeight'][a+1]*255),clamp(u*255),clamp(v*255)])
  self.faces=[tuple(data['tri'][j:j+3]) for j in range(0,len(data['tri']),3)]
 def vertex(self,p,color,mode=1,u=0,v=0):
  self.points.append(blender(p));self.features.append([*rgb(color),mode,0,self.joint,0,0,clamp(u*255),clamp(v*255)])
  return len(self.points)-1
 def grid(self,w,h,fn,c,m=1):
  for k in range(h+1):
   for j in range(w+1):
    a=self.vertex(fn(j/w,k/h),c,m,j/w,k/h)
    if j and k:self.faces.append((a-w-2,a-w-1,a,a-1))
 def turn(self,x,z,rows,c,m=1,n=12):
  def sample(u,v):
   y,r=rows[round(v*(len(rows)-1))];return (x+r*sin(2*pi*u),y,z+r*cos(2*pi*u))
  self.grid(n,len(rows)-1,sample,c,m)
 def tube(self,pts,r,c,m=1,n=6):
  stations=[];ref=Vector((0,0,1))
  for i,p in enumerate(pts):
   t=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)])).normalized()
   if abs(t.dot(ref))>.997:ref=Vector((1,0,0))
   a=t.cross(ref).normalized();ref=a.cross(t).normalized()
   radius=r if isinstance(r,(float,int)) else r[i]
   stations.append((Vector(p),a*radius,ref*radius))
  def sample(u,v):
   p,a,b=stations[round(v*(len(pts)-1))];return p+a*cos(2*pi*u)+b*sin(2*pi*u)
  self.grid(n,len(pts)-1,sample,c,m)
 def block(self,x,y,z,w,h,d,c,m=8):
  # Three-section bevel profile and chamfered corners.
  e=min(w,h,d)*.084
  pts=[]
  for level,recess in [(-h/2,e),(-h/2+e,0),(h/2-e,0),(h/2,e)]:
   X=w/2-recess;Z=d/2-recess
   pts.append([self.vertex((x+a,y+level,z+b),c,m) for a,b in [(X-e,Z),(-X+e,Z),(-X,Z-e),(-X,-Z+e),(-X+e,-Z),(X-e,-Z),(X,-Z+e),(X,Z-e)]])
  for a,b in zip(pts,pts[1:]):
   for i in range(8):self.faces.append((a[i-1],a[i],b[i],b[i-1]))
  self.faces.extend([tuple(reversed(pts[0])),tuple(pts[3])])
 def finish(self,title,offset,unit,data=None):
  mesh=bpy.data.meshes.new(title)
  mesh.from_pydata(self.points,[],self.faces)
  mesh.update()
  bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY')
  bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  bm.to_mesh(mesh);bm.free();mesh.update()
  assert len(mesh.vertices)==len(self.features)<65535
  ob=bpy.data.objects.new(title,mesh);scene.collection.objects.link(ob)
  ob.location=offset
  color=mesh.color_attributes.new(name='Patina',type='BYTE_COLOR',domain='POINT')
  color.data.foreach_set('color_srgb',[n/255 for f in self.features for n in (*f[0:3],255)])
  attr=mesh.attributes.new('MaterialIndex','INT','POINT')
  attr.data.foreach_set('value',[f[3] for f in self.features])
  tex=mesh.uv_layers.new(name='Textile')
  tex.data.foreach_set('uv',[x/255 for i in mesh.loops for x in self.features[i.vertex_index][-2:]])
  for name,metal,rough in [('Forged steel',.86,.38),('Textile',.08,.79),('Stone',.02,.84),('Ember',.12,.33)]:
   mat=bpy.data.materials.new(title+' • '+name);mat.use_nodes=True
   nodes=mat.node_tree.nodes;shader=nodes.get('Principled BSDF')
   ink=nodes.new('ShaderNodeVertexColor');ink.layer_name='Patina';ink.location=(-510,170)
   mat.node_tree.links.new(ink.outputs['Color'],shader.inputs['Base Color'])
   shader.inputs['Metallic'].default_value=metal;shader.inputs['Roughness'].default_value=rough
   mesh.materials.append(mat)
  for p in mesh.polygons:
   m=self.features[p.vertices[0]][3];p.material_index=0 if m in (1,4) else 3 if m==5 else 1 if m<4 else 2;p.use_smooth=m<6
  if self.rig:
   arm=bpy.data.armatures.new(title+' • skeleton');body=bpy.data.objects.new(title+' • rig',arm)
   scene.collection.objects.link(body);body.location=offset;arm.display_type='STICK'
   bpy.context.view_layer.objects.active=body;body.select_set(True)
   bpy.ops.object.mode_set(mode='EDIT')
   for i,q in enumerate(self.rig):
    b=arm.edit_bones.new(q['name']);b.head=blender([q['x'],q['y'],q['z']]);b.tail=b.head+Vector((0,5,0))
    if 'parent' in q:b.parent=arm.edit_bones[self.rig[q['parent']]['name']]
   bpy.ops.object.mode_set(mode='OBJECT')
   for i,q in enumerate(self.rig):
    group=ob.vertex_groups.new(name=q['name'])
    ids=[j for j,f in enumerate(self.features) if f[5]==i and not f[7]]
    if ids:group.add(ids,1,'REPLACE')
   for j,f in enumerate(self.features):
    if f[7]:
     ob.vertex_groups[f[5]].add([j],1-f[7]/255,'REPLACE')
     ob.vertex_groups[f[6]].add([j],f[7]/255,'REPLACE')
   mod=ob.modifiers.new('Armature','ARMATURE');mod.object=body
   for j,frame in enumerate(data['frames']):
    for i,q in enumerate(self.rig):
     b=body.pose.bones[q['name']];b.rotation_mode='QUATERNION';b.location=frame[i][:3];b.rotation_quaternion=frame[i][3:]
     b.keyframe_insert(data_path='rotation_quaternion',frame=j+1)
     if i==0:b.keyframe_insert(data_path='location',frame=j+1)
   body.select_set(False)
  buf=bytearray()
  for p,f in zip(mesh.vertices,self.features):buf.extend(struct.pack('<hhh10B',*[round(k/unit) for k in game(p.co)],*f))
  for face in mesh.polygons:buf.extend(struct.pack('<HHH',*face.vertices))
  table[self.key]=dict(blob=base64.b64encode(buf).decode(),rig=self.rig,count=len(mesh.vertices),unit=unit)
  print(title,len(mesh.vertices),'vertices',len(mesh.polygons),'triangles',flush=True)

def armour(h,data):
 f=Forge('hero'+str(h),data)
 steel=[0x696d72,0x75808d,0x443c38,0x928269,0x4b4551][h]
 gold=[0xb0936b,0xaba9a4,0x986949,0xc2a16c,0x998478][h]
 for side in [-1,1]:
  s=str(side)
  f.joint=f.joints['arm'+s]
  x0=f.rig[f.joint]['x']
  if h in (0,3):
   # Articulated scalloped lames, a stop-rib and embossed radial fluting.
   for i in range(5):
    radius=(13 if side<0 else 11.8)-i*.98
    def point(u,v):
     a=u*pi*2
     width=radius*((1-v**2.35)**.55 if not i else 1-.15*v)
     r=width*(1+.044*cos(16*a))
     return (x0+side*(i*1.74+r*sin(a)),114-i*3.53+(14 if not i else 6)*v+(1-v)*(1.23*cos(8*a)-1.9*cos(a)),r*1.15*cos(a))
    f.grid(48,8 if not i else 3,point,steel,4)
    f.tube([point(j/48,0) for j in range(49)],.61,gold,1,5)
    if not i:
     for j in range(-4,5):
      f.tube([point(.25+j/16,k/10) for k in range(11)],[.08,.36,.53,.61,.68,.6,.55,.4,.37,.3,.05],gold if not j else 0x9b9c96,1,5)
     f.tube([(x0+side*k,127+sin(k/14*pi)*4,11-1.4*k) for k in range(16)], [.17]+[.91]*14+[.13],gold,1,7)
   # Leather harness and studs at the upper arm.
  for j in [0,1]:
   f.turn(x0+4.6*side,0,[(99+j*3,7.33),(101+j*3,7.5),(101.5+j*3,7.27)],gold if j else 0x352620,1,16)
  f.joint=f.joints['elbow'+s]
  X=f.rig[f.joint]['x']
  for i in range(5):
   a=(i-2)*.42
   f.tube([(X+side*cos(a)*r,y,z+sin(a)*r) for y,z,r in [(75,9,6.33),(81,7,8),(86,5,8.55),(90,4,7.2)]],[.12,.5,.53,.18],gold,1,6)
  f.joint=f.joints['leg'+s];X=f.rig[f.joint]['x']
  for i in range(5):
   k=(i-2)*.41
   f.tube([(X+sin(k)*r,y,1+r*cos(k)) for r,y in [(6,11),(7,18),(8,24),(8.9,31),(9,36)]],[.06,.31,.54,.62,.2],gold if not i else steel,1,6)
  f.joint=f.joints['spine']
  for i in range(8):
   u=i/7
   f.turn(side*(12+2.4*u),10+i*.23,[(108+i-.59,.15),(108+i,.68),(108+i+.63,.12)],gold,1,6)
  if h in (1,4):
   # Pendant chains and a fan of individual curved raven feathers.
   for q in range(19):
    a=(q-9)*.128
    L=18+11*cos(a*2.1)
    def feather(u,v):
     w=(u-.5)*4*sin(pi*v)**.6
     return (side*(15+v*(9+L*.29)+w),124+9*sin(pi*v)-L*v*v,cos(q*3)+a*10-14*v+w)
    f.grid(3,8,feather,0x302935 if h==4 else 0x8a8176,2)
    f.tube([feather(.5,i/6) for i in range(7)],.24,gold,1,4)
  f.joint=f.joints['root']
  for i in range(3):
   f.tube([(side*(10.5+7.5*sin(pi*u/17)),87-8*sin(pi*u/17)+i,12-u*1.35) for u in range(18)],.34,gold,1,5)
  if h==2:
   for i in range(3):
    f.tube([(side*(15+i*2),86,7),(side*(17+i*2),76,6),(side*(22+i*2),58-i*3,2)],[2.2,2,.3],0x392720,0)
 f.finish(['Ash Knight','Rime Weaver','Red Veil','Storm Warden','Grave Oracle'][h],((h-2)*165,0,0),.01,data)
for h,d in enumerate(source):armour(h,d)
def cathedral():
 f=Forge('abbey')
 stone=0x71675a;slate=0x4d4843;trim=0x99856b;gold=0xa77b43;iron=0x3a3432;glow=0xc17b39
 f.block(0,-116,0,399,803,127,slate)
 f.block(0,277,-7,390,83,117,stone)
 for j in range(4):
  f.block(0,-8+9*j,77,331-j*19,11,137-j*25,stone)
 # Deeply recessed doors and strap hinges
 for i in range(-8,9):
  x=i*10.1;h=179-abs(x)*.28
  f.block(x,16+h/2,72,10,h,10,0x392921,7)
 for s in [-1,1]:
  for j in [43,75,116,149]:
   f.block(43*s,j,79,80,3.8,2.5,iron,1)
   for i in [12,45,72]:f.turn(i*s,81,[(j-1,0),(j,1.22),(j+1,0)],gold,1,6)
  for i,(w,r,z) in enumerate([(84,5,84),(90,3.7,88),(96,2.1,90),(102,6,93),(111,2.6,101),(116,3,91),(122,5,84)]):
   def arch(a):return (s*w*(1-a*a),143+w*1.26*(a*1.37-.37*a*a),z)
   path=[(s*w,19,z)]+[arch(j/21) for j in range(22)]
   f.tube(path,r,trim if i%2 else stone,7,8)
   for y in [36,126,138]:f.turn(s*w,z,[(y-5,r),(y-1,r+1.6),(y+3,r+1.7),(y+6,r)],gold if i==1 else trim)
  X=s*163
  f.block(X,151,61,66,353,86,stone)
  for y in [26,48,185,273,306,335]:
   f.block(X,y,65,79,11,99,trim,7)
  for i in range(-2,3):
   f.turn(X+i*12,104,[(34,8),(53,6.7),(179,5.3),(188,7.5),(290,4),(307,7.4)],slate if i%2 else trim,7,9)
  f.turn(X,54,[(327,50),(352,43),(443,7),(456,4),(488,0)],slate,7,8)
  for j in range(8):
   a=j*pi/4
   f.tube([(X+47*cos(a),342,54+47*sin(a)),(X+8*cos(a),434,54+8*sin(a)),(X,466,54)],[3.7,1.6,.3],trim,7,5)
  for dx in [-30,30]:
   f.turn(X+dx,104,[(316,8),(360,5.5),(391,0)],trim,7,6)
  for j in range(3):
   x=s*(135+j*27)
   f.turn(x,121,[(22,5),(56,5),(60,0)],0xbba486,0,8)
   f.turn(x,121,[(60,1),(62,1.55),(70,0)],glow,5,6)
 # Rose window and radiating quatrefoil tracery.
 def ring(x,y,z,R,r,c,m=7,n=48):
  f.tube([(x+R*cos(i*2*pi/n),y+R*sin(i*2*pi/n),z) for i in range(n+1)],r,c,m,6)
 for R,r,c in [(51,4,slate),(47,2,trim),(43,1.2,gold),(12,2,stone),(7,1,trim)]:
  ring(0,211,101,R,r,c)
 for j in range(12):
  a=j*pi/6
  f.tube([(k*cos(a),211+k*sin(a),102) for k in [10,46]],1.3,stone,7,5)
  x=33*cos(a+pi/12);y=211+33*sin(a+pi/12)
  ring(x,y,102,7.43,1.15,trim,7,14)
  ring(x,y,100,5.1,1.21,glow,5,14)
  f.tube([(13*cos(a+.26),211+13*sin(a+.26),99),(25*cos(a+.26),211+25*sin(a+.26),99)],[.51,2],glow,5,6)
 for j in range(9):
  f.block(0,318+13*j,-2,334-j*33,16,132,slate,7)
  for s in [-1,1]:f.block(s*(158-j*16),324+13*j,3,36,5.3,152,trim,7)
 for i in range(-6,7):
  f.turn(i*19,69,[(294,2.2),(324,2.5),(355-abs(i)*4,0)],gold,1,6)
 f.turn(0,30,[(420,6),(498,4),(509,0)],iron,1,8)
 f.tube([(-22,478,30),(22,478,30)],4,iron,1,6)
 f.finish('The Reliquary', (0,530,0),.025)
cathedral()
scene.frame_set(1)
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active;space.shading.color_type='VERTEX';space.shading.show_cavity=True
   space.region_3d.view_location=(0,74,95);space.region_3d.view_distance=831
   space.region_3d.view_rotation=(.84,.54,0,0);space.clip_end=10000
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'authoring/EmberOath.blend'),compress=True)
(root/'src/sculpts.json').write_text(json.dumps({"abbey":table["abbey"]},separators=(',',':')))

