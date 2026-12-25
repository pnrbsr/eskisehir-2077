import bpy,sys
from pathlib import Path
s=bpy.context.scene
cars=[o for o in s.objects if 'speed m/s' in o]
people=[o for o in s.objects if o.name.startswith('Yaya')]
tram=s.objects['ESTRAM • Hareket']
print('COUNT',len(cars),len(people),len(tram.children),flush=True)
assert len(cars)==s['Cars'] and len(people)==24 and len(tram.children)>=20
water=s.objects['Porsuk • Sığ su']
assert len(water.data.shape_keys.key_blocks)==82
assert s['Water volume error m3']<1e-7
assert s.render.engine=='CYCLES'
assert not any(f.packed_file for f in bpy.data.fonts)
s.frame_set(1)
tracks=cars+people+[tram]
initial=[o.location.copy() for o in tracks]
for f in (60,120,180,240):
    s.frame_set(f)
    assert min((o.location-a).length for o,a in zip(tracks,initial))>2
    assert abs(sum(k.value for k in water.data.shape_keys.key_blocks[1:])-1)<.002
print('PASS',s['Water max amplitude m'],s['Water volume error m3'],flush=True)
if '--preview' in sys.argv:
    s.render.resolution_percentage=60;s.cycles.samples=5
    for frame,name,cam in [(114,'Trafik','02 Adalar'),(174,'Kopru','01 Porsuk')]:
        s.frame_set(frame);s.camera=s.objects[cam];s.render.filepath=str(Path(__file__).parent/(name+'.png'))
        bpy.ops.render.render(write_still=True)
