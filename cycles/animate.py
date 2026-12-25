"""Run against the base .blend produced by city.py."""
import bpy as b,bmesh,math,json,sys,random
from mathutils import Vector as V,Matrix as M
from math import sin,cos,pi
from pathlib import Path
import numpy as np
P=Path(__file__).resolve().parent
sys.path.insert(0,str(P))
from river import simulate
scene=b.context.scene
scene.frame_set(1)
data=json.loads((P/'motion.json').read_text())
random.seed(77)
def collection(name):
    c=b.data.collections.new(name);scene.collection.children.link(c);return c
cars=collection('12 • Şehir trafiği');people=collection('13 • Yayalar')
def obj(c,name,mesh=None,parent=None):
    o=b.data.objects.new(name,mesh);c.objects.link(o);o.parent=parent
    if mesh is None:o.empty_display_size=.16
    return o
def paint(name,col,em=0):
    m=b.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1)
    inp=m.node_tree.nodes.get('Principled BSDF').inputs
    inp['Base Color'].default_value=(*col,1)
    if em:inp['Emission Color'].default_value=(*col,1);inp['Emission Strength'].default_value=em
    return m
iron,white,red,glass,steel,teal,copper=[b.data.materials[n] for n in ['Antrasit','Seramik','Kırmızı','Kaplamalı cam','Titanyum','Patina','Bakır']]
skin=[paint('Ten',c) for c in ((.59,.32,.18),(.33,.155,.08),(.72,.44,.31))]
navy=paint('Lacivert',(.02,.037,.1));yellow=paint('Sarı',(.98,.47,.01))
head=paint('Far',(.82,.94,1),7);tail=paint('Stop',(1,.012,.004),6)
def model(name,parts):
    mesh=b.data.meshes.new(name);bm=bmesh.new()
    for typ,mat,p,size in parts:
        idx=mesh.materials.find(mat.name)
        if idx<0:idx=len(mesh.materials);mesh.materials.append(mat)
        tr=M.Translation(p)@M.Diagonal((*size,1))
        if typ=='box':vs=bmesh.ops.create_cube(bm,size=1,matrix=tr)['verts']
        elif typ=='wheel':vs=bmesh.ops.create_cone(bm,cap_ends=True,segments=20,radius1=.5,radius2=.5,depth=1,matrix=tr@M.Rotation(pi/2,4,'X'))['verts']
        else:vs=bmesh.ops.create_uvsphere(bm,u_segments=12,v_segments=8,radius=.5,matrix=tr)['verts']
        for v in vs:
            for f in v.link_faces:f.material_index=idx;f.smooth=typ=='oval'
    bm.to_mesh(mesh);bm.free();return mesh
def key(o,prop,frame):o.keyframe_insert(data_path=prop,frame=frame)
def vehicle(color):
    parts=[('box',iron,(0,0,.37),(4.19,1.74,.27)),('box',color,(0,0,.69),(4.35,1.8,.59)),('oval',glass,(-.18,0,.97),(3.42,1.77,1.22)),('box',color,(-.26,0,1.49),(1.52,1.22,.09))]
    for j in [-1,1]:
        parts.extend([('box',head,(2.18,.61*j,.77),(.046,.46,.1)),('box',tail,(-2.18,j*.55,.8),(.04,.65,.12)),('box',iron,(.62,.96*j,1.03),(.2,.17,.1)),('box',steel,(0,.91*j,.48),(2.06,.03,.045))])
    return model('Elektrikli otomobil',parts)
bodies=[vehicle(c) for c in (white,red,iron,teal,yellow,steel,copper,navy)]
wheel=model('Lastik',[('wheel',iron,(0,0,0),(.64,.22,.64)),('wheel',steel,(0,0,0),(.39,.24,.39)),('box',iron,(0,0,0),(.06,.25,.37))])
for track in data['tracks']:
    o=obj(cars,'Araç • '+track['name'],random.choice(bodies))
    o['speed m/s']=track['speed']
    bevel=o.modifiers.new('Gövde','BEVEL');bevel.width=.081;bevel.segments=3
    path=np.array(track['coords']);vx,vy=np.gradient(path,axis=0).T
    angles=np.unwrap(np.arctan2(vy,vx))
    for k,((x,y),angle) in enumerate(zip(path,angles)):
        f=min(240,1+3*k)
        o.location=(x,y,.021);o.rotation_euler.z=angle
        key(o,'location',f);key(o,'rotation_euler',f)
    for side in [-1,1]:
        for axle in [-1.37,1.37]:
            w=obj(cars,'Teker',wheel,o);w.location=(axle,side*.849,.32)
            for f in [1,240]:
                w.rotation_euler.y=track['speed']*(f-1)/24/.32;key(w,'rotation_euler',f)
C=V((-72.715,21.315,0));U=V((9.71,36.69,0)).normalized();N=V((U.y,-U.x,0))
# Accelerate gently along the straight section, keeping both end bogies on the bridge.
tram=obj(cars,'ESTRAM • Hareket')
for o in list(scene.objects):
    if o.name.startswith(('06 •','ESTRAM   /','03   OTOGAR','Cylinder','11 • Tram detay')) and not o.parent:
        if o.name.startswith('Cylinder') and (o.location-C).length>10:continue
        o.parent=tram
for frame in [1,240]:
    tram.location=U*(-8.8 if frame==1 else 8.8);key(tram,'location',frame)
leg=model('Pantolon',[('oval',navy,(0,0,-.205),(.165,.154,.48))])
shin=model('Paça',[('oval',navy,(0,0,-.2),(.133,.135,.475)),('oval',iron,(.052,0,-.412),(.259,.148,.116))])
for lane,offset in enumerate([-3.8,-2.4,5.3,7.7]):
    direction=(-1)**lane
    for idx in range(6):
        shirt=random.choice([teal,yellow,copper,red,white,navy,iron])
        face=random.choice(skin)
        root=obj(people,'Yaya',model('Gövde',[('oval',shirt,(0,0,.27),(.31,.45,.69)),('oval',face,(.025,0,.721),(.208,.193,.274)),('oval',iron,(.003,0,.792),(.224,.209,.176)),('oval',shirt,(0,0,.56),(.236,.242,.19)),('oval',iron,(-.145,0,.3),(.167,.318,.406))]))
        root.rotation_euler.z=math.atan2(U.y,U.x)+(pi if direction<0 else 0)
        scale=random.uniform(.91,1.065);root.scale=(scale,)*3
        arm=model('Kol',[('oval',shirt,(0,0,-.248),(.137,.136,.593)),('oval',face,(.02,0,-.568),(.092,.09,.15))])
        joints=[]
        for side in [-1,1]:
            thigh=obj(people,'Uyluk',leg,root);thigh.location=(0,.095*side,0)
            lower=obj(people,'Diz',shin,thigh);lower.location.z=-.41
            sleeve=obj(people,'Omuz',arm,root);sleeve.location=(0,.23*side,.49)
            joints.append((thigh,lower,sleeve))
        speed=random.uniform(1.19,1.36);phase=random.uniform(0,2*pi)
        for f in [*range(1,240,3),240]:
            time=(f-1)/24;angle=phase+2*pi*speed*time/(1.4*scale)
            dist=-17.6+idx*4.12+speed*time
            root.location=C+U*(direction*dist)+N*offset+V((0,0,.025+scale*(.855-.031*cos(2*angle))))
            key(root,'location',f)
            for j,(thigh,lower,sleeve) in enumerate(joints):
                a=angle+pi*j
                thigh.rotation_euler.y=-.42*cos(a)-.16*max(0,-sin(a))
                lower.rotation_euler.y=.09+.74*max(0,-sin(a))
                sleeve.rotation_euler.y=.33*cos(a)-.13
                for part in (thigh,lower,sleeve):key(part,'rotation_euler',f)
for action in b.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for pt in fc.keyframe_points:pt.interpolation='LINEAR'
simulate(scene,data)
for o in list(scene.objects):
    if o.type=='FONT':
        mesh=b.data.meshes.new_from_object(o.evaluated_get(b.context.evaluated_depsgraph_get()))
        new=obj(o.users_collection[0],o.name+' • Mesh',mesh,o.parent)
        new.matrix_local=o.matrix_local.copy()
        b.data.objects.remove(o,do_unlink=True)
for f in list(b.data.fonts):
    if f.packed_file:b.data.fonts.remove(f,do_unlink=True)
scene.frame_set(1)
scene['Map']='© OpenStreetMap contributors · ODbL · https://www.openstreetmap.org/copyright'
scene['Physics']='g = 9.81 m/s² · 48 Hz shallow water · 240 Hz buoy heave'
scene['Cars']=len(data['tracks']);scene['Walkers']=24
scene.render.filepath='//frames/City_'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(P/'Eskisehir-2077-Motion.blend'),compress=True)
