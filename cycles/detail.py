import bmesh
bark=mat('Çınar',(.094,.058,.035),noise=11)
leaves=[mat('Yaprak '+str(i),c,noise=9) for i,c in enumerate([(.095,.14,.031),(.19,.23,.042),(.53,.18,.018),(.34,.08,.019),(.035,.099,.048)])]
def branch(p,q,r,end):
    w=(q-p).normalized();a=w.orthogonal().normalized();h=w.cross(a)
    ring=[cos(i*pi/3)*a+sin(i*pi/3)*h for i in range(7)]
    for x,y in zip(ring,ring[1:]):face(bark,[p+x*r,p+y*r,q+y*end,q+x*end])
bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
sphere=[[v.co.copy() for v in f.verts] for f in bm.faces];bm.free()
grove=b.data.collections.new('08 • Çınarlar');s.collection.children.link(grove)
templates=[]
for j in range(10):
    branch(Z*0,Z*3.6,.22,.12)
    for k in range(15):
        angle=k*2.4
        q=V((cos(angle),sin(angle),0))*(.45+1.5*(1-k/15))+Z*(3.9+k*.21+R()*.78)
        branch(Z*(2.1+k*.096),q,.088,.027)
        m=random.choice(leaves[(j%3)*2:(j%3)*2+2])
        for f in sphere:face(m,[q+x*(1.1+.25*sin(x.z*56)+.16*cos(32*x.x)) for x in f])
        for i in range(320):
            v=V((R()-.5,R()-.5,R()-.5)).normalized()
            a=q+v*(1.02+.55*R());w=v.orthogonal().normalized()*.105
            face(m,[a-w,a+w,a+v.cross(w)*1.7])
    templates.append(flush('Fidan '+str(j)))
for x,y in json.loads((P/'trees.json').read_text()):
    scale=.72+R()*.58;angle=R()*6.28
    for obj in random.choice(templates):
        o=obj.copy();grove.objects.link(o);o.location=(x,y,0);o.scale=(scale,)*3;o.rotation_euler.z=angle
for group in templates:
    for o in group:b.data.objects.remove(o,do_unlink=True)
# Roof service equipment and facade accents
for outline,tris,H,ident in d['buildings']:
    D=(V((*outline[0],0))-O).length
    if D>330 or not tris:continue
    tower=D>100 and ident%13==2 and len(tris)>=2
    if tower:H=3.6*(10+ident%22)
    H=max(H,3.1)
    a,t,c=[V((*p,H)) for p in max(tris,key=lambda tri:abs((V(tri[1])-V(tri[0])).cross(V(tri[2])-V(tri[0]))))]
    q=(a+t+c)/3
    if (a-t).cross(c-a).length<16:continue
    box(iron,q+Z*.49,2.52,1.8,.98)
    box(steel,q+Z*1.01,2.65,1.98,.12)
    for j in range(6):box(steel,q+Z*(.14+j*.14),2.58,1.85,.042)
    if ident%3==0 or tower:
        h=9 if tower else 3.8
        box(steel,q+Z*(h/2),.105,.105,h)
        box(warm,q+Z*h,.19,.19,.24)
        for z in [1.8,2.3,3]:box(steel,q+Z*z,1.26,.046,.046)
flush('09 • Çatılar')
# Dynamic sphere at the pedestrian edge of the bridge. Analytic test of free fall.
def rigid(o,kind,shape):
    b.context.view_layer.objects.active=o
    b.ops.rigidbody.object_add()
    rb=o.rigid_body;rb.type=kind;rb.collision_shape=shape;rb.friction=.62;rb.restitution=.43
    rb.use_margin=True;rb.collision_margin=.001
    return rb
for o in list(b.data.objects):
    if o.name.startswith(('05 • İki Eylül • Granit','01 • Adalar • Granit','04 • Eskişehir 2077 • Cephe','04 • Eskişehir 2077 • Kaplamalı','02 • Rıhtım • Granit')):
        rigid(o,'PASSIVE','MESH')
b.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.11,location=C+U*2+N*6.4+Z*1.555)
ball=b.context.object;ball.name='Fizik • 430 g';ball.data.materials.append(red)
rb=rigid(ball,'ACTIVE','SPHERE');rb.mass=.43;rb.linear_damping=0
s.rigidbody_world.substeps_per_frame=16;s.rigidbody_world.solver_iterations=20
for frame in range(1,100):
    s.frame_set(frame)
    if frame in (7,99):
        z=ball.matrix_world.translation.z
        print('PHYSICS',frame,z,flush=True)
        assert abs(z-(1.555-.5*9.81*.25**2 if frame==7 else .135))<.018
s.frame_set(1)
# Analytic vertical heave for moored cylindrical navigation markers
for x,y in [(-49,-8),(-57,0),(-65,7)]:
    b.ops.mesh.primitive_cylinder_add(vertices=40,radius=.21,depth=.7,location=(x,y,-1.65))
    buoy=b.context.object;buoy.name='Şamandıra';buoy.data.materials.append(red)
    b.ops.mesh.primitive_cylinder_add(vertices=40,radius=.214,depth=.064)
    band=b.context.object;band.parent=buoy;band.location=(0,0,.236);band.data.materials.append(warm)
    z=-1.65;v=0;mass=43
    for frame in range(1,241):
        buoy.location.z=z;buoy.keyframe_insert(data_path='location',index=2,frame=frame)
        for step in range(10):
            time=(frame-1+step/10)/24
            surface=-1.65+.052*sin(3.45*time+x*.7)
            volume=pi*.21**2*min(.7,max(0,surface-z+.35))
            v+=((998*volume-mass)*9.81-118*v)/mass/240
            z+=v/240
s.frame_set(1)
# Dusk sky gradient
t=world.node_tree;tex=t.nodes.new('ShaderNodeTexCoord');sep=t.nodes.new('ShaderNodeSeparateXYZ');ramp=t.nodes.new('ShaderNodeValToRGB')
tex.location=(-900,0);sep.location=(-680,0);ramp.location=(-460,0)
r=ramp.color_ramp;r.elements[0].color=(2.7,1.14,.53,1);r.elements[1].color=(.025,.066,.2,1)
r.elements.new(.23).color=(.32,.54,.96,1);r.elements.new(.52).color=(.075,.18,.44,1)
t.links.new(tex.outputs['Normal'],sep.inputs[0])
neg=t.nodes.new('ShaderNodeMath');neg.operation='MULTIPLY';neg.inputs[1].default_value=-1;neg.location=(-650,-260)
t.links.new(sep.outputs['Z'],neg.inputs[0]);t.links.new(neg.outputs[0],ramp.inputs[0]);t.links.new(ramp.outputs[0],bg.inputs[0])
