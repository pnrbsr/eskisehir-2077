"""Linear shallow-water equations on a staggered grid, coupled to moored buoys."""
import numpy as np
import bpy
def simulate(scene,data):
    wet=np.array(data['mask'],dtype=bool)
    X,Y=np.meshgrid(-104.75+.5*np.arange(184),-35.75+.5*np.arange(184))
    # No normal flux through dry bank faces or the two bridge piers
    along=(X+72.715)*.25585+(Y-21.315)*.96672
    across=(X+72.715)*.96672-(Y-21.315)*.25585
    wet &= ~((abs(abs(along)-13)<.7)&(abs(across-2)<6.9))
    u=np.zeros((184,185));v=np.zeros((185,184))
    mx=wet[:,1:]&wet[:,:-1];my=wet[1:]&wet[:-1]
    dx=.5;dt=1/48;depth=2.4;g=9.81
    assert dt*np.sqrt(2*g*depth)<dx
    eta=.036*np.sin((X-Y)*1.25)*wet
    eta[wet]-=eta[wet].mean()
    old=next(o for o in scene.objects if o.type=='MESH' and o.active_material and o.active_material.name=='Porsuk')
    pts=np.array(data['vertices'])
    base=np.column_stack((pts,np.full(len(pts),-1.65))).astype('f')
    mesh=bpy.data.meshes.new('Porsuk • 0.5 m')
    mesh.from_pydata(base.tolist(),[],data['faces']);mesh.update()
    mesh.materials.append(old.active_material);old.data=mesh;old.name='Porsuk • Sığ su'
    for p in mesh.polygons:p.use_smooth=True
    old.shape_key_add(name='Basis')
    buoys=[o for o in scene.objects if o.name.startswith('Şamandıra')]
    for o in buoys:o.animation_data_clear()
    xy=np.vstack((pts,[tuple(o.location)[:2] for o in buoys]))
    frac=(xy-[-104.75,-35.75])/dx
    i,j=np.clip(np.floor(frac).astype(int),0,182).T
    a,c=np.clip(frac.T-[i,j],0,1)
    fade=np.clip(np.minimum.reduce([frac[:,0],frac[:,1],183-frac[:,0],183-frac[:,1]])/7,0,1)
    z=np.full(len(buoys),-1.65);speed=z*0
    maxwave=0
    for step in range(479):
        seconds=step*dt
        # A travelling atmospheric pressure disturbance drives the free surface.
        pressure=.05*np.exp(-((X+67-2.85*seconds)**2+(Y-21+2.55*seconds)**2)/2.7)
        h=eta+pressure
        u[:,1:-1]=mx*(.999*u[:,1:-1]-g*dt/dx*np.diff(h,axis=1))
        v[1:-1]=my*(.999*v[1:-1]-g*dt/dx*np.diff(h,axis=0))
        eta-=depth*dt/dx*(np.diff(u,axis=1)+np.diff(v,axis=0))
        assert abs(eta.sum())<1e-7
        maxwave=max(maxwave,float(abs(eta).max()))
        ds=fade*((1-c)*((1-a)*eta[j,i]+a*eta[j,i+1])+c*((1-a)*eta[j+1,i]+a*eta[j+1,i+1]))
        for _ in range(5):
            volume=np.pi*.21**2*np.clip(-1.65+ds[len(pts):]-z+.35,0,.7)
            speed+=((998*volume-43)*g-118*speed)/43/240
            z+=speed/240
        if step%2:continue
        frame=1+step//2
        for o,height in zip(buoys,z):
            o.location.z=height;o.keyframe_insert(data_path='location',index=2,frame=frame)
        if step%6==0 or frame==240:
            key=old.shape_key_add(name=f'Su {frame:03}',from_mix=False)
            pos=base.copy();pos[:,2]+=ds[:len(pts)]
            key.data.foreach_set('co',pos.ravel())
            for f,value in [(frame-3,0),(frame,1),(min(240,frame+3) if frame<240 else 243,0)]:
                key.value=value;key.keyframe_insert(data_path='value',frame=f)
    assert .02<maxwave<.3
    scene['Water max amplitude m']=maxwave
    scene['Water volume error m3']=float(abs(eta.sum())*dx**2)
    print('Water test',maxwave,scene['Water volume error m3'],flush=True)
