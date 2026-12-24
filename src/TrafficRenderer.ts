import { buildTeamBus } from './TeamTransit';
import * as THREE from 'three';
import { vehicleGeometry } from './VehicleMesh';
import { buildTofasExterior } from './TofasCar';
import type { V3 } from './City';

export interface CarModelSpec {
  id: string;
  color: V3;
  player: boolean;
  model?: 'modern' | 'navy' | 'white' | 'tofas' | 'esbus';
}

export interface CarInstance {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  shadow: THREE.Mesh;
  lod?: THREE.LOD;
  brake?: THREE.MeshBasicMaterial;
}

interface PackedCarGeo {
  body: Map<number, THREE.BufferGeometry>;
  wheels: { pivot: [number, number]; mat: number; geo: THREE.BufferGeometry }[];
}

export function createContactShadowMesh(
  contactShadowTex: THREE.Texture,
  disposables: { dispose(): void }[],
  w: number,
  d: number,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.105;
  disposables.push(geo, mat);
  return mesh;
}

export class VehiclePool {
  readonly pool = new Map<string, CarInstance>();
  private readonly geoCache = new Map<string, PackedCarGeo>();
  private readonly disposables: { dispose(): void }[] = [];
  private npcSimpleBodyGeo: THREE.BoxGeometry | null = null;
  private npcSimpleCabGeo: THREE.BoxGeometry | null = null;
  private npcSimpleGlassMat: THREE.MeshLambertMaterial | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly contactShadowTex: THREE.Texture,
  ) {}

  private getCarMeshData(color: V3, player: boolean): PackedCarGeo {
    const key = color.join(',') + '/' + player;
    const existing = this.geoCache.get(key);
    if (existing) return existing;

    const raw = vehicleGeometry(color, player);
    const bodyBuckets = new Map<number, { p: number[]; n: number[]; c: number[] }>();
    const wheelBuckets = new Map<string, { pivot: [number, number]; mat: number; p: number[]; n: number[]; c: number[] }>();

    for (let i = 0; i < raw.length; i += 13) {
      const px = raw[i], py = raw[i + 1], pz = raw[i + 2];
      const nx = raw[i + 3], ny = raw[i + 4], nz = raw[i + 5];
      const cr = raw[i + 6], cg = raw[i + 7], cb = raw[i + 8];
      const pivZ = raw[i + 10], pivY = raw[i + 11], mat = raw[i + 12];

      if (pivY > 0.1) {
        const wKey = (player && pivZ < 0 ? Math.sign(px) + '/' : '') + `${pivZ.toFixed(2)}_${pivY.toFixed(2)}_${mat}`;
        let wb = wheelBuckets.get(wKey);
        if (!wb) {
          wb = { pivot: [pivZ, pivY], mat, p: [], n: [], c: [] };
          wheelBuckets.set(wKey, wb);
        }
        wb.p.push(px, py - pivY, pz - pivZ);
        wb.n.push(nx, ny, nz);
        wb.c.push(cr, cg, cb);
      } else {
        let bb = bodyBuckets.get(mat);
        if (!bb) {
          bb = { p: [], n: [], c: [] };
          bodyBuckets.set(mat, bb);
        }
        bb.p.push(px, py, pz);
        bb.n.push(nx, ny, nz);
        bb.c.push(cr, cg, cb);
      }
    }

    const toGeo = (p: number[], n: number[], c: number[]) => {
      const indices: number[] = [];
      const va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3(), vn = new THREE.Vector3();
      for (let i = 0; i < p.length; i += 9) {
        va.fromArray(p, i);
        vb.fromArray(p, i + 3);
        vd.fromArray(p, i + 6);
        vn.fromArray(n, i);
        const reversed = vb.sub(va).cross(vd.sub(va)).dot(vn) < 0;
        const j = i / 3;
        indices.push(j, j + (reversed ? 2 : 1), j + (reversed ? 1 : 2));
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(indices);
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      this.disposables.push(g);
      return g;
    };

    const body = new Map<number, THREE.BufferGeometry>();
    for (const [m, b] of bodyBuckets) body.set(m, toGeo(b.p, b.n, b.c));
    const wheels = [...wheelBuckets.values()].map(w => ({
      pivot: w.pivot,
      mat: w.mat,
      geo: toGeo(w.p, w.n, w.c),
    }));

    const packed: PackedCarGeo = { body, wheels };
    this.geoCache.set(key, packed);
    return packed;
  }

  private carMaterial(matId: number): THREE.Material {
    if (matId === 2) {
      return new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: 0.28,
        envMapIntensity: 0.44,
        clearcoat: 0.55,
        clearcoatRoughness: 0.19,
        side: THREE.DoubleSide,
      });
    }
    if (matId === 3) {
      return new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.14,
        metalness: 0.28,
        envMapIntensity: 0.26,
        clearcoat: 0.38,
        side: THREE.DoubleSide,
      });
    }
    if (matId === 5) {
      return new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.18,
        metalness: 0.92,
        side: THREE.DoubleSide,
      });
    }
    if (matId === 6 || matId === 7) {
      return new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    }
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: matId === 4 ? 0.88 : 0.65,
      side: THREE.DoubleSide,
    });
  }

  getOrCreate(car: CarModelSpec): CarInstance {
    const existing = this.pool.get(car.id);
    if (existing) return existing;

    if (car.player && car.model === 'esbus') {
      const bus = buildTeamBus(this.disposables);
      const shadow = createContactShadowMesh(this.contactShadowTex, this.disposables, 2.95, 8.6);
      bus.root.add(shadow);
      this.scene.add(bus.root);
      const instance = { ...bus, shadow };
      this.pool.set(car.id, instance);
      return instance;
    }

    if (car.player && car.model === 'tofas') {
      const tofas = buildTofasExterior();
      this.disposables.push(...tofas.disposables);
      const shadow = createContactShadowMesh(this.contactShadowTex, this.disposables, 2.7, 5.1);
      tofas.root.add(shadow);
      this.scene.add(tofas.root);
      const inst: CarInstance = { root: tofas.root, wheels: tofas.wheels, shadow, brake: tofas.brake };
      this.pool.set(car.id, inst);
      return inst;
    }

    const data = this.getCarMeshData(car.color, car.player);
    const root = new THREE.Group();
    const wheels: THREE.Mesh[] = [];

    let brake: THREE.MeshBasicMaterial | undefined;
    for (const [matId, geo] of data.body) {
      const mat = this.carMaterial(matId);
      if (matId === 7 && mat instanceof THREE.MeshBasicMaterial) brake = mat;
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }

    for (const w of data.wheels) {
      const mat = this.carMaterial(w.mat);
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(w.geo, mat);
      if (car.player && w.pivot[0] < 0) {
        const cx = Math.sign(w.geo.getAttribute('position').getX(0)) * 0.976;
        if (!w.geo.userData.centered) {
          w.geo.translate(-cx, 0, 0);
          w.geo.userData.centered = true;
        }
        mesh.position.x = cx;
        mesh.rotation.order = 'YXZ';
      }
      mesh.position.y = w.pivot[1];
      mesh.position.z = w.pivot[0];
      mesh.castShadow = true;
      root.add(mesh);
      wheels.push(mesh);
    }

    if (car.player) {
      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 86;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#11191f';
      ctx.fillRect(0, 0, 384, 86);
      ctx.fillStyle = '#edf1ec';
      ctx.fillRect(5, 5, 374, 76);
      ctx.fillStyle = '#1647ac';
      ctx.fillRect(5, 5, 42, 76);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 22px Arial';
      ctx.fillText('TR', 11, 69);
      ctx.fillStyle = '#09131d';
      ctx.font = 'bold 60px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('26 ESK 77', 212, 65, 309);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.PlaneGeometry(0.68, 0.152);
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      const plate = new THREE.Mesh(geo, mat);
      plate.position.set(0, 0.564, 2.285);
      root.add(plate);
      this.disposables.push(geo, mat, tex);
    }

    const shadow = createContactShadowMesh(this.contactShadowTex, this.disposables, 3.1, 5.4);
    root.add(shadow);

    let lod: THREE.LOD | undefined;
    if (!car.player) {
      const detailed = new THREE.Group();
      while (root.children.length) detailed.add(root.children[0]);
      if (!this.npcSimpleBodyGeo) {
        this.npcSimpleBodyGeo = new THREE.BoxGeometry(2.2, 0.7, 4.4);
        this.npcSimpleCabGeo = new THREE.BoxGeometry(1.8, 0.55, 2.2);
        this.npcSimpleGlassMat = new THREE.MeshLambertMaterial({ color: 0x233c4a });
        this.disposables.push(this.npcSimpleBodyGeo, this.npcSimpleCabGeo, this.npcSimpleGlassMat);
      }
      const simple = new THREE.Group();
      const bodyMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(...car.color) });
      const body = new THREE.Mesh(this.npcSimpleBodyGeo, bodyMat);
      const cab = new THREE.Mesh(this.npcSimpleCabGeo!, this.npcSimpleGlassMat!);
      body.position.y = 0.7;
      cab.position.set(0, 1.27, 0.1);
      simple.add(body, cab);
      lod = new THREE.LOD();
      lod.addLevel(detailed, 0);
      lod.addLevel(simple, 110);
      root.add(lod);
      this.disposables.push(bodyMat);
    }

    this.scene.add(root);
    const inst: CarInstance = { root, wheels, shadow, lod, brake };
    this.pool.set(car.id, inst);
    return inst;
  }

  hideInactive(activeIds: Set<string>) {
    for (const [id, inst] of this.pool) {
      if (!activeIds.has(id)) inst.root.visible = false;
    }
  }

  dispose() {
    for (const d of this.disposables) d.dispose();
    this.pool.clear();
    this.geoCache.clear();
  }
}
