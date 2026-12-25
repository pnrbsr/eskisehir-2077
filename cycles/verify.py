import bpy
s=bpy.context.scene
assert s.render.engine=='CYCLES' and s.camera.name=='01 Porsuk'
assert len([o for o in s.objects if o.type=='CAMERA'])==2
assert s.frame_current==1 and abs(s.gravity.z+9.81)<1e-5
assert all(f.packed_file for f in bpy.data.fonts if f.filepath!='<builtin>')
ball=s.objects['Fizik • 430 g']
zs=[]
for frame in range(1,100):
    s.frame_set(frame)
    zs.append(ball.matrix_world.translation.z)
assert abs(zs[6]-(1.555-9.81*.25**2/2))<.01
assert abs(zs[-1]-.135)<.005
print('PASS',len(s.objects),s.render.engine,zs[6],zs[-1],sum(o.rigid_body is not None for o in s.objects))
