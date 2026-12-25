import bpy as b, json,random,math,sys
from pathlib import Path
from mathutils import Vector as V
from math import sin,cos,pi,ceil
from collections import defaultdict
P=Path(__file__).resolve().parent
d=json.loads((P/'district.json').read_text())
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.unit_settings.system='METRIC'
s.gravity=(0,0,-9.81)
s.render.engine='CYCLES'
s.cycles.samples=36
s.cycles.use_denoising=True
s.cycles.max_bounces=6
s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100
s.render.fps=24
s.frame_end=240
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
random.seed(26)
R=random.random
def mat(name,c,r=.48,m=0,e=0,noise=0):
    a=b.data.materials.new(name);a.use_nodes=True
    a.diffuse_color=(*c,1)
    t=a.node_tree;bs=t.nodes.get('Principled BSDF');i=bs.inputs
    i['Base Color'].default_value=(*c,1);i['Roughness'].default_value=r;i['Metallic'].default_value=m
    if e:
        i['Emission Color'].default_value=(*c,1);i['Emission Strength'].default_value=e
    if noise:
        def node(k,x,y):
            n=t.nodes.new('ShaderNode'+k);n.location=(x,y);return n
        co=node('TexCoord',-1040,-160);n=node('TexNoise',-800,-160);u=node('Bump',-470,-180)
        n.inputs['Scale'].default_value=noise;n.inputs['Detail'].default_value=4
        u.inputs['Strength'].default_value=.48;u.inputs['Distance'].default_value=.065 if noise<3 else .011
        for x,y in [(co.outputs['Object'],n.inputs[0]),(n.outputs[0],u.inputs['Height']),(u.outputs[0],i['Normal'])]:t.links.new(x,y)
    return a
stone=mat('Granit',(.23,.21,.19),.31,noise=8)
tar=mat('Islak asfalt',(.046,.052,.064),.21,noise=18)
green=mat('Park',(.051,.099,.037))
water=mat('Porsuk',(.018,.077,.077),.105,noise=1.65)
wi=water.node_tree.nodes.get('Principled BSDF').inputs
wi['IOR'].default_value=1.333;wi['Transmission Weight'].default_value=.46
steel=mat('Titanyum',(.18,.22,.24),.26,.83)
iron=mat('Antrasit',(.022,.036,.045),.31,.62)
teal=mat('Patina',(.027,.216,.19),.32,.6)
glass=mat('Kaplamalı cam',(.033,.082,.115),.14,.52)
copper=mat('Bakır',(.56,.172,.058),.29,.7)
warm=mat('Kehribar',(1,.39,.095),e=6)
ice=mat('Turkuaz',(.034,.83,1),e=4)
white=mat('Seramik',(.69,.66,.57),.24,.17)
red=mat('Kırmızı',(.65,.021,.009),.28,.4)
walls=[mat('Cephe '+str(j),c,.52,noise=7) for j,c in enumerate([(.48,.39,.3),(.22,.21,.2),(.32,.155,.094),(.39,.39,.36),(.14,.18,.2)])]
B=defaultdict(lambda:[[],[]])
def face(m,vs):
    v,f=B[m];f.append(tuple(range(len(v),len(v)+len(vs))));v.extend(vs)
def box(m,p,x,y,z,u=V((1,0,0))):
    v,f=B[m];k=len(v);a=u*x*.5;h=V((-u.y,u.x,0))*y*.5;q=V((0,0,z*.5));p=V(p)
    v.extend([p+i*a+j*h+l*q for l in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    f.extend([tuple(k+i for i in t) for t in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])
def flush(name,bevel=0):
    c=b.data.collections.new(name);s.collection.children.link(c);objects=[]
    for m,(v,f) in B.items():
        if not f:continue
        mesh=b.data.meshes.new(name+' • '+m.name);mesh.from_pydata(v,[],f);mesh.update()
        o=b.data.objects.new(mesh.name,mesh);c.objects.link(o);mesh.materials.append(m);objects.append(o)
        if bevel:
            mod=o.modifiers.new('Pah','BEVEL');mod.width=bevel;mod.segments=2
    B.clear();return objects
Z=V((0,0,1));O=V((-73,21,0))
def segments(line):
    for a,t in zip(line,line[1:]):
        p=V((*a,0));w=V((*t,0))-p;L=w.length
        if L<.015:continue
        u=w.normalized();yield p,u,u.cross(Z),L
for k,m,z in [('land',stone,0),('road',tar,.016),('path',white,.009),('parks',green,.006),('water',water,-1.65),('bridges',tar,.028)]:
    for tri in d[k]:
        a,t,c=[V((*p,z)) for p in tri]
        face(m,[a,t,c] if (t-a).cross(c-a).z>0 else [c,t,a])
box(iron,(0,0,-4.3),2300,2300,.2)
flush('01 • Adalar')
for line in d['banks']:
    for p,u,n,L in segments(line):
        q=p+u*L/2
        box(stone,q-Z*2,L+.12,.35,4,u)
        if (q-O).length>270:continue
        box(white,q,L+.08,.51,.16,u)
        box(warm,q-Z*.26,L,.38,.036,u)
        for j in range(ceil(L/2)):
            a=p+u*((j+.5)*L/ceil(L/2))
            if abs((a-O).dot(V((.967,-.256,0))))<7.5 or 46<(a-O).length<57:continue
            box(teal,a+Z*.55,.082,.082,1.1,u)
            for z in [.36,.75,1.1]:box(teal,a+Z*z,L/ceil(L/2),.06,.063,u)
flush('02 • Rıhtım')
for line in d['rails']:
    for p,u,n,L in segments(line):
        for j in [-.5,.5]:box(steel,p+u*L/2+n*j+Z*.061,L+.03,.074,.048,u)
flush('03 • Estram')
for outline,tris,H,ident in d['buildings']:
    D=(V((*outline[0],0))-O).length
    tower=D>100 and D<620 and ident%13==2 and len(tris)>=2
    H=max(H,3.1)
    if tower:H=3.6*(10+ident%22)
    m=glass if tower else random.choice(walls)
    for t in tris:face(iron if tower else stone,[(*a,H) for a in t])
    for p,u,n,L in segments(outline):
        a=p+u*L
        face(m,[p,a,a+Z*H,p+Z*H])
        if D>205 and not tower:continue
        q=p+u*(L/2)
        box(copper if tower else iron,q+Z*H,L,.29,.28,u)
        if tower:
            for j in range(ceil(L/2.6)):
                box(steel,p+u*j*L/ceil(L/2)+Z*(H/2),.14,.29,H,u)
            for j in range(1,round(H/3.6)):
                box(ice if j%9==0 else iron,q+Z*(j*3.6),L,.16,.125,u)
            box(ice if ident%2 else warm,p+Z*H*.55,.18,.18,H*.9,u)
        elif L>2.2:
            count=max(1,int(L/3));w=L/count
            for k in range(round(H/3.1)):
                z=1.62+k*3.1
                for j in range(count):
                    v=p+u*((j+.5)*w)+Z*z
                    box(warm if R()<.17 else glass,v,w*.78,.12,1.85,u)
                    if D<90:
                        box(iron,v+n*.08,.062,.075,1.88,u)
                        box(white,v-Z*.96,w*.85,.4,.12,u)
                if D<95:box(copper if k==0 else stone,q+Z*(z+1.18),L,.55,.18,u)
flush('04 • Eskişehir 2077')
exec(compile((P/"scene.py").read_text(encoding="utf-8-sig"),"scene.py","exec"))

