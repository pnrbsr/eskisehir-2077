# Executed after city.py in the same Blender process
U=V((9.71,36.69,0)).normalized();N=U.cross(Z)
C=V((-72.715,21.315,0))
def deck(m,x,y,z,l,w,h):box(m,C+U*x+N*y+Z*z,l,w,h,U)
deck(stone,0,2,-.38,39,14,.81)
for j in [-5,9]:
    deck(teal,0,j,-.31,39,.32,.85)
    deck(warm,0,j,-.14,39,.36,.065)
    for z in [.28,.72,1.19]:deck(teal,0,j,z,39,.09,.095)
    for x in range(-19,20):deck(teal,x,j,.62,.07,.07,1.22)
    for x in [-16,-8,0,8,16]:
        deck(iron,x,j,2.15,.135,.135,4.3)
        deck(copper,x,j,4.2,.62,.62,.13)
        deck(warm,x,j,3.85,.36,.36,.58)
        deck(iron,x,j,3.51,.52,.52,.085)
for x in [-13,13]:
    deck(stone,x,2,-2.42,1.4,13.8,3.34)
    deck(teal,x,2,-.85,2.25,14,.29)
for j in [-4,-1,2,5,8]:
    deck(iron,0,j,-.86,38,.38,.34)
flush('05 • İki Eylül',.016)
# Tram car, running surface 85 mm above the origin
for x in [-6,0,6]:
    deck(iron,x,0,.64,5.86,2.27,.48)
    deck(white,x,0,1.23,5.91,2.41,.76)
    deck(glass,x,0,2.18,5.94,2.4,1.34)
    deck(white,x,0,2.98,5.94,2.43,.25)
    deck(red,x,0,1.51,5.96,2.46,.19)
    deck(steel,x,0,3.24,3.46,1.81,.31)
    for j in [-1,1]:
        deck(ice,x,1.21*j,2.78,5.94,.053,.045)
        for t in [-2.85,-1.55,0,1.55,2.85]:deck(iron,x+t,j*1.2,2.17,.1,.075,1.21)
        for t in [-1.8,1.8]:
            b.ops.mesh.primitive_cylinder_add(vertices=32,radius=.315,depth=.092,location=C+U*(x+t)+N*(j*.5)+Z*.4)
            wheel=b.context.object;wheel.rotation_euler=N.to_track_quat('Z','Y').to_euler();wheel.data.materials.append(steel)
for x in [-3,3]:deck(iron,x,0,1.83,.16,2.34,2.24)
for j in [-1,1]:deck(warm,8.97,j*.82,1.18,.06,.45,.115)
flush('06 • ESTRAM',.038)
def sign(txt,p,normal,size,m):
    f=b.data.curves.new(txt,'FONT');f.body=txt;f.align_x='CENTER';f.align_y='CENTER'
    f.size=size;f.extrude=.012;f.materials.append(m)
    font=Path('C:/Windows/Fonts/arialbd.ttf')
    if font.is_file():f.font=b.data.fonts.load(str(font),check_existing=True)
    o=b.data.objects.new(txt,f);s.collection.objects.link(o);o.location=p;o.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
sign('ESTRAM   /   26',C+N*1.225+Z*1.14,N,.32,iron)
sign('03   OTOGAR',C+U*6+N*1.23+Z*2.49,N,.23,warm)
deck(iron,0,9.21,-.36,9,.12,.8)
sign('İ K İ   E Y L Ü L    •    2 0 7 7',C+N*9.29-Z*.36,N,.52,warm)
flush('07 • Tabela')
def light(name,kind,p,power,color):
    a=b.data.lights.new(name,kind);a.energy=power;a.color=color
    o=b.data.objects.new(name,a);s.collection.objects.link(o);o.location=p;return o
for x in [-16,-8,0,8,16]:
    l=light('Köprü','POINT',C+U*x+N*9.49+Z*3.77,105,(1,.49,.2));l.data.shadow_soft_size=.36
world=b.data.worlds.new('Mavi saat');s.world=world;world.use_nodes=True
t=world.node_tree;bg=t.nodes.get('Background')
bg.inputs[0].default_value=(.29,.47,.79,1);bg.inputs[1].default_value=.71
sun=light('Gün batımı','SUN',(0,0,70),2.1,(1,.55,.28))
sun.rotation_euler=V((.85,-.18,-.42)).to_track_quat('-Z','Y').to_euler();sun.data.angle=.05
exec(compile((P/"detail.py").read_text(encoding="utf8"),"detail.py","exec"))
exec(compile((P/"finish.py").read_text(encoding="utf8"),"finish.py","exec"))
def camera(name,p,target,lens):
    a=b.data.cameras.new(name);a.lens=lens;a.clip_end=4000
    o=b.data.objects.new(name,a);s.collection.objects.link(o);o.location=p;o.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
    return o
hero=camera('01 Porsuk',(-40,-17,1.46),(-73,21,6.6),31)
bird=camera('02 Adalar', (41,-83,73),(-87,28,5),39)
s.camera=hero
s.render.filepath=str(P/'Porsuk.png')
s.render.image_settings.file_format='PNG'
for area in b.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.clip_end=4000
        area.spaces.active.overlay.show_overlays=False
s['Map']='? OpenStreetMap contributors ? ODbL ? https://www.openstreetmap.org/copyright'
s['Units']='1 BU = 1 m'
s['Physics']='Rigid body, gravity 9.81 m/s?, buoy heave at 240 Hz'
b.ops.file.pack_all()
s.render.use_persistent_data=True
if '--draft' in sys.argv:
    s.render.resolution_percentage=40;s.cycles.samples=3
else:
    s.render.filepath='//Porsuk.png'
    b.context.preferences.filepaths.save_version=0
    b.ops.wm.save_as_mainfile(filepath=str(P/'Eskisehir-2077.blend'))
if '--base' in sys.argv:
    sys.exit(0)
if '--draft' not in sys.argv:
    s.cycles.samples=14
for cam in [hero,bird]:
    s.camera=cam;s.render.filepath=str(P/(cam.name[3:]+('.test' if '--draft' in sys.argv else '')+'.png'))
    b.ops.render.render(write_still=True)

