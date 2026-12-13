import * as THREE from 'three';
export type StaticCell={object:THREE.Object3D;minX:number;minZ:number;maxX:number;maxZ:number;visible?:boolean};

/** Keep world coordinates/UVs intact but give frustum culling local bounds. */
export function chunkGeometry(original:THREE.BufferGeometry,cellSize=160){
  const positions=original.getAttribute('position');if(!positions||positions.count<6000)return [original];original.computeBoundingBox();const bounds=original.boundingBox!;if(bounds.max.x-bounds.min.x<cellSize&&bounds.max.z-bounds.min.z<cellSize)return [original];
  const source=original.index?original.toNonIndexed():original,names=Object.keys(source.attributes),attributes=names.map(n=>source.getAttribute(n) as THREE.BufferAttribute),p=source.getAttribute('position'),buckets=new Map<string,number[][]>();
  for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,key=Math.floor(x/cellSize)+','+Math.floor(z/cellSize);let lists=buckets.get(key);if(!lists){lists=names.map(()=>[]);buckets.set(key,lists);}attributes.forEach((attribute,j)=>{for(let v=i;v<i+3;v++)for(let c=0;c<attribute.itemSize;c++)lists![j].push(attribute.array[v*attribute.itemSize+c]);});}
  const result:THREE.BufferGeometry[]=[];for(const lists of buckets.values()){const geo=new THREE.BufferGeometry();names.forEach((name,i)=>geo.setAttribute(name,new THREE.Float32BufferAttribute(lists[i],attributes[i].itemSize)));geo.computeBoundingBox();geo.computeBoundingSphere();result.push(geo);}if(source!==original)source.dispose();original.dispose();return result;
}

/** One huge InstancedMesh cannot cull individual distant trees or railings. */
export function splitInstances(scene:THREE.Scene,cellSize=160){const originals:THREE.InstancedMesh[]=[];scene.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.count>90)originals.push(o);});const transform=new THREE.Matrix4(),point=new THREE.Vector3();
  for(const original of originals){if(original.matrixAutoUpdate)original.updateMatrix();const buckets=new Map<string,THREE.Matrix4[]>();for(let i=0;i<original.count;i++){original.getMatrixAt(i,transform);point.setFromMatrixPosition(transform);const key=Math.floor(point.x/cellSize)+','+Math.floor(point.z/cellSize),list=buckets.get(key)||[];list.push(transform.clone());buckets.set(key,list);}if(buckets.size<=1)continue;const parent=original.parent!;
    for(const list of buckets.values()){const inst=new THREE.InstancedMesh(original.geometry,original.material,list.length);inst.matrix.copy(original.matrix);inst.matrixAutoUpdate=false;inst.castShadow=original.castShadow;inst.receiveShadow=original.receiveShadow;list.forEach((m,i)=>inst.setMatrixAt(i,m));inst.instanceMatrix.needsUpdate=true;inst.computeBoundingBox();inst.computeBoundingSphere();parent.add(inst);}parent.remove(original);original.dispose();}
}
export function collectStaticCells(scene:THREE.Scene,exclude:THREE.Object3D){scene.updateMatrixWorld(true);const cells:StaticCell[]=[];for(const object of scene.children){if(object===exclude||object instanceof THREE.Light||!((object as THREE.Mesh).isMesh||object instanceof THREE.Group))continue;const box=new THREE.Box3().setFromObject(object);if(box.isEmpty())continue;cells.push({object,minX:box.min.x,minZ:box.min.z,maxX:box.max.x,maxZ:box.max.z});}return cells;}
export function updateCellVisibility(cells:StaticCell[],x:number,z:number,radius:number){for(const c of cells){const dx=Math.max(c.minX-x,0,x-c.maxX),dz=Math.max(c.minZ-z,0,z-c.maxZ),limit=radius*(c.visible?1.12:.88);c.visible=dx*dx+dz*dz<limit*limit;c.object.visible=c.visible;}}
