import * as THREE from 'three';
export type StaticCell={object:THREE.Object3D;minX:number;minZ:number;maxX:number;maxZ:number;visible?:boolean};

/** Keep world coordinates/UVs intact but give frustum culling local bounds. */
export function chunkGeometry(original:THREE.BufferGeometry,cellSize=160){
  const positions=original.getAttribute('position');if(!positions||positions.count<6000)return [original];original.computeBoundingBox();const bounds=original.boundingBox!;if(bounds.max.x-bounds.min.x<cellSize&&bounds.max.z-bounds.min.z<cellSize)return [original];
  const source=original.index?original.toNonIndexed():original;
  const names=Object.keys(source.attributes),attributes=names.map(name=>source.getAttribute(name) as THREE.BufferAttribute);
  const p=source.getAttribute('position'),cells=new Map<string,number>();
  const buckets:{vertices:number;written:number;arrays:Float32Array[]}[]=[];
  const bucketIds=new Uint32Array(p.count/3);
  for(let i=0;i<p.count;i+=3){
    const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
    const key=Math.floor(x/cellSize)+','+Math.floor(z/cellSize);
    let index=cells.get(key);
    if(index===undefined){
      index=buckets.length;
      cells.set(key,index);
      buckets.push({vertices:0,written:0,arrays:[]});
    }
    bucketIds[i/3]=index;
    buckets[index].vertices+=3;
  }
  for(const bucket of buckets)bucket.arrays=attributes.map(attribute=>new Float32Array(bucket.vertices*attribute.itemSize));
  for(let i=0;i<p.count;i+=3){
    const bucket=buckets[bucketIds[i/3]];
    attributes.forEach((attribute,j)=>{
      const {itemSize,array}=attribute;
      const from=i*itemSize,to=bucket.written*itemSize;
      for(let offset=0;offset<3*itemSize;offset++)bucket.arrays[j][to+offset]=array[from+offset];
    });
    bucket.written+=3;
  }
  const result=buckets.map(({arrays})=>{
    const geo=new THREE.BufferGeometry();
    names.forEach((name,i)=>geo.setAttribute(name,new THREE.BufferAttribute(arrays[i],attributes[i].itemSize)));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  });
  if(source!==original)source.dispose();
  original.dispose();
  return result;
}

/** One huge InstancedMesh cannot cull individual distant trees or railings. */
export function splitInstances(scene:THREE.Scene,cellSize=160){const originals:THREE.InstancedMesh[]=[];scene.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.count>90)originals.push(o);});const transform=new THREE.Matrix4(),point=new THREE.Vector3();
  for(const original of originals){if(original.matrixAutoUpdate)original.updateMatrix();const buckets=new Map<string,THREE.Matrix4[]>();for(let i=0;i<original.count;i++){original.getMatrixAt(i,transform);point.setFromMatrixPosition(transform);const key=Math.floor(point.x/cellSize)+','+Math.floor(point.z/cellSize),list=buckets.get(key)||[];list.push(transform.clone());buckets.set(key,list);}if(buckets.size<=1)continue;const parent=original.parent!;
    for(const list of buckets.values()){const inst=new THREE.InstancedMesh(original.geometry,original.material,list.length);inst.matrix.copy(original.matrix);inst.matrixAutoUpdate=false;inst.castShadow=original.castShadow;inst.receiveShadow=original.receiveShadow;list.forEach((m,i)=>inst.setMatrixAt(i,m));inst.instanceMatrix.needsUpdate=true;inst.computeBoundingBox();inst.computeBoundingSphere();parent.add(inst);}parent.remove(original);original.dispose();}
}
export function collectStaticCells(scene:THREE.Scene,exclude:THREE.Object3D){scene.updateMatrixWorld(true);const cells:StaticCell[]=[];for(const object of scene.children){if(object===exclude||object instanceof THREE.Light||!((object as THREE.Mesh).isMesh||object instanceof THREE.Group))continue;const box=new THREE.Box3().setFromObject(object);if(box.isEmpty())continue;cells.push({object,minX:box.min.x,minZ:box.min.z,maxX:box.max.x,maxZ:box.max.z});}return cells;}
export function updateCellVisibility(cells:StaticCell[],x:number,z:number,radius:number,parent?:THREE.Object3D){
  for(const cell of cells){
    const dx=Math.max(cell.minX-x,0,x-cell.maxX),dz=Math.max(cell.minZ-z,0,z-cell.maxZ);
    const limit=radius*(cell.visible?1.12:.88);
    const visible=dx*dx+dz*dz<limit*limit;
    if(cell.visible===visible)continue;
    cell.visible=visible;
    cell.object.visible=visible;
    // Keep distant meshes out of Three.js's per-frame scene and matrix traversal.
    if(parent){
      if(visible&&cell.object.parent!==parent)parent.add(cell.object);
      if(!visible&&cell.object.parent===parent)parent.remove(cell.object);
    }
  }
}
