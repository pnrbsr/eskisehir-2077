import * as THREE from 'three';
import {buildLandmarks} from './CityLandmarks';
import {gondolaPose,gondolaStations} from './Gondola';
import type {GondolaStation} from './Gondola';
import {terrainSampler} from './Terrain';
import {attached,isLocalKonak,venueFootprintId,venueIds,esparkChimney,centralLandmarksById} from './LocalPlaces';
import {addResidentialWall,residentialStyle} from './ResidentialFacade';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin, TileCompressionPlugin, UnloadTilesPlugin } from '3d-tiles-renderer/plugins';
import { ReorientationPlugin } from '3d-tiles-renderer/three/plugins';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import {
  buildingOutline,
  distance,
  inside,
  landmarks,
  length,
  nearPath,
  project,
  sample,
  segmentDistance,
} from './MapData';
import type { Building, MapData, P } from './MapData';
import { createCityTextures } from './Textures';
import type { CityTextures } from './Textures';
import { vehicleGeometry } from './VehicleMesh';
import {
  computeShopMounts,
  computeStreetSigns,
  createShopSignTexture,
  createStreetSignTexture,
  createTramStopTexture,
  placeBuilding,
  turkishCategory,
} from './Signage';
import type { ProjectedLabel, SignMount, StreetSignMount } from './Signage';
import { TasteStops3D } from './TasteStops3D';
import { Sumer78Cafe, SUMER_78_BUILDING_ID } from './Sumer78Cafe';
import { KareKahveCafe, KARE_KAHVE_POI_ID } from './KareKahve';
import { buildTofasExterior, TofasCockpit } from './TofasCar';
import { OdunpazariWinterLights } from './OdunpazariWinterLights';
import { CenterNewYearLights } from './CenterNewYearLights';
import { NightSkyCelestial } from './NightSkyTelescope';
import {chunkGeometry,splitInstances,collectStaticCells,updateCellVisibility} from './RenderChunks';
import type {StaticCell} from './RenderChunks';
import {sharedSpatial,SpatialGrid} from './Spatial';
import {fitRoad,streetFacade} from './RoadFit';
import type {RoadPoint} from './RoadFit';
import type { PlacedGuideStop } from './TasteStops3D';
import { origin } from './MapData';

export type { PlacedGuideStop, ProjectedLabel };

export type V3 = [number, number, number];

export interface RenderCar {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  color: V3;
  player: boolean;
  model?: 'modern' | 'navy' | 'white' | 'tofas';
  spin: number;
  braking?: boolean;
  steering?: number;
  visible?: boolean;
}

export interface RenderTramCar {
  x: number;
  z: number;
  yaw: number;
  headlightFront?: boolean;
  headlightBack?: boolean;
  taillightFront?: boolean;
  taillightBack?: boolean;
}

export interface RenderPedestrian {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  color: V3;
}

export interface RenderFrameState {
  eye: V3;
  target: V3;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  actorYaw: number;
  playerMoving: boolean;
  sledding?: boolean;
  onGondola?: boolean;
  gondolaTime?: number;
  gondolaStationId?: number;
  showWoman: boolean;
  showCat: boolean;
  catPos: V3;
  clock: number;
  dt: number;
  quality: number;
  evening?: boolean;
  telescopeZoom?: number;
  cockpit?: boolean;
  speed?: number;
  fastMoving?: boolean;
  cars: RenderCar[];
  tram: RenderTramCar[];
  pedestrians: RenderPedestrian[];
  missionPos: P | null;
  routePoints: P[] | null;
  destinationPoint: P | null;
  raceGate?: {x:number;y:number;z:number;yaw:number;index:number;total:number};
}

/** Simple indexed/non-indexed triangle accumulator for fast merged static batches. */
const flatTerrainFoot=()=>0;
const sunlightOffset=new THREE.Vector3(-92,100,60);
const shadowRight=new THREE.Vector3(60,0,92).normalize();
const shadowUp=new THREE.Vector3().crossVectors(sunlightOffset,shadowRight).normalize();

class GeoBuilder {
  elevation=0;
  terrainFoot:(x:number,z:number)=>number=flatTerrainFoot;
  pos: number[] = [];
  norm: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  hasColor: boolean;

  constructor(hasColor = false) {
    this.hasColor = hasColor;
  }

  tri(
    a: V3,
    b: V3,
    c: V3,
    n: V3,
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    tint?: V3,
  ) {
    if(this.elevation||this.terrainFoot!==flatTerrainFoot){
      for(const [x,y,z] of [a,b,c]){
        // Keep the upper floors rigid. Stretch the wall base to meet sloping ground.
        const blend=1-Math.max(0,Math.min(1,y/3));
        this.pos.push(x,y+this.elevation+(blend?(this.terrainFoot(x,z)-this.elevation)*blend:0),z);
      }
    }else this.pos.push(...a,...b,...c);
    this.norm.push(...n, ...n, ...n);
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    if (this.hasColor) {
      const k = tint || [1, 1, 1];
      this.col.push(...k, ...k, ...k);
    }
  }

  quad(
    a: V3,
    b: V3,
    c: V3,
    d: V3,
    n: V3,
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    ud: [number, number],
    tint?: V3,
  ) {
    this.tri(a, b, c, n, ua, ub, uc, tint);
    this.tri(a, c, d, n, ua, uc, ud, tint);
  }

  toGeometry(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.hasColor) {
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    }
    return g;
  }
}

function earClip(poly: P[]): [P, P, P][] {
  const ring = buildingOutline(poly);
  if (ring.length < 4) return [];
  const points = ring.slice(0, -1);
  const cross = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let cleaned = true;
  while (cleaned && points.length > 3) {
    cleaned = false;
    for (let i = 0; i < points.length; i++) {
      const prev = points[(i + points.length - 1) % points.length];
      const curr = points[i];
      const next = points[(i + 1) % points.length];
      if (Math.abs(cross(prev, curr, next)) < 1e-4) {
        points.splice(i, 1);
        cleaned = true;
        break;
      }
    }
  }
  if (points.length < 3) return [];
  const ids = points.map((_, i) => i);
  const tris: [P, P, P][] = [];
  let guard = 0;
  while (ids.length > 2 && guard++ < points.length * points.length) {
    let found = false;
    for (let i = 0; i < ids.length; i++) {
      const ai = ids[(i + ids.length - 1) % ids.length];
      const bi = ids[i];
      const ci = ids[(i + 1) % ids.length];
      const a = points[ai];
      const b = points[bi];
      const c = points[ci];
      if (cross(a, b, c) < 1e-4) continue;
      const has = ids.some(
        j =>
          j !== ai &&
          j !== bi &&
          j !== ci &&
          cross(a, b, points[j]) > -1e-5 &&
          cross(b, c, points[j]) > -1e-5 &&
          cross(c, a, points[j]) > -1e-5,
      );
      if (has) continue;
      tris.push([a, b, c]);
      ids.splice(i, 1);
      found = true;
      break;
    }
    if (!found) break;
  }
  return tris;
}

function addHorizontalPoly(b: GeoBuilder, poly: P[], y: number, uvScale: number, tint?: V3, holes: P[][] = []) {
  let triangles = earClip(poly);
  if (holes.length) {
    const toContour = (ring: P[]) => buildingOutline(ring).slice(0,-1).map(([x,z])=>new THREE.Vector2(x,z));
    const outer=toContour(poly), inner=holes.map(toContour);
    const indices=THREE.ShapeUtils.triangulateShape(outer,inner);
    const vertices=[...outer,...inner.flat()].map(({x,y}):P=>[x,y]);
    triangles=indices.map(([a,b,c])=>{
      const p=vertices[a],q=vertices[b],r=vertices[c];
      return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])>=0?[p,q,r]:[p,r,q];
    });
  }
  for (const [p0,p1,p2] of triangles) {
    // Winding in XZ for +Y normal (CCW when viewed from +Y): p0 -> p2 -> p1
    b.tri(
      [p0[0], y, p0[1]],
      [p2[0], y, p2[1]],
      [p1[0], y, p1[1]],
      [0, 1, 0],
      [p0[0] / uvScale, p0[1] / uvScale],
      [p2[0] / uvScale, p2[1] / uvScale],
      [p1[0] / uvScale, p1[1] / uvScale],
      tint,
    );
  }
}

function addRoadRibbon(
  b: GeoBuilder,
  points: P[],
  width: number,
  y: number,
  uRepeatAcross: number,
  vMeters: number,
  withCurb = false,
  curbHeight = 0.12,
  curbBuilder?: GeoBuilder,
) {
  let dist = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const p = points[i];
    const len = distance(a, p);
    if (len < 0.02) continue;
    const dx = ((p[1] - a[1]) / len) * (width / 2);
    const dz = (-(p[0] - a[0]) / len) * (width / 2);
    const v0 = dist / vMeters;
    const v1 = (dist + len) / vMeters;
    const aL: V3 = [a[0] + dx, y, a[1] + dz];
    const bL: V3 = [p[0] + dx, y, p[1] + dz];
    const bR: V3 = [p[0] - dx, y, p[1] - dz];
    const aR: V3 = [a[0] - dx, y, a[1] - dz];
    // +Y facing quad: aL -> aR -> bR -> bL
    b.quad(aL, aR, bR, bL, [0, 1, 0], [0, v0], [uRepeatAcross, v0], [uRepeatAcross, v1], [0, v1]);

    if (withCurb && curbBuilder) {
      const nx = (p[1] - a[1]) / len;
      const nz = -(p[0] - a[0]) / len;
      // Left curb vertical face (outward normal +nx, +nz)
      curbBuilder.quad(
        [bL[0], y - curbHeight, bL[2]],
        [aL[0], y - curbHeight, aL[2]],
        aL,
        bL,
        [nx, 0, nz],
        [v1, 0],
        [v0, 0],
        [v0, 1],
        [v1, 1],
      );
      // Right curb vertical face (outward normal -nx, -nz)
      curbBuilder.quad(
        [aR[0], y - curbHeight, aR[2]],
        [bR[0], y - curbHeight, bR[2]],
        bR,
        aR,
        [-nx, 0, -nz],
        [v0, 0],
        [v1, 0],
        [v1, 1],
        [v0, 1],
      );
    }
    dist += len;
  }
  // Smooth joint disks at internal bends (slightly lowered to avoid Z-fighting)
  const jy = y - 0.001;
  for (const pt of points.slice(1, -1)) {
    for (let k = 0; k < 8; k++) {
      const ang0 = (k * Math.PI) / 4;
      const ang1 = ((k + 1) * Math.PI) / 4;
      const x0 = pt[0] + Math.cos(ang0) * (width / 2);
      const z0 = pt[1] + Math.sin(ang0) * (width / 2);
      const x1 = pt[0] + Math.cos(ang1) * (width / 2);
      const z1 = pt[1] + Math.sin(ang1) * (width / 2);
      b.tri(
        [pt[0], jy, pt[1]],
        [x1, jy, z1],
        [x0, jy, z0],
        [0, 1, 0],
        [0.5, 0.5],
        [0.5, 0.5],
        [0.5, 0.5],
      );
    }
  }
}

/** Road surface with a separate half width per side at every vertex. */
function addFittedRibbon(b: GeoBuilder, line: RoadPoint[], width: number, extra: number, y: number, uRepeatAcross: number, vMeters: number, curbHeight = 0, curbBuilder?: GeoBuilder) {
  let dist = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const p = line[i];
    const len = distance(a.p, p.p);
    if (len < 0.02) continue;
    const nx = (p.p[1] - a.p[1]) / len;
    const nz = -(p.p[0] - a.p[0]) / len;
    const at = (v: RoadPoint, side: number, height = y): V3 => {
      const half = (side > 0 ? v.left : v.right) + extra;
      return [v.p[0] + nx * half * side, height, v.p[1] + nz * half * side];
    };
    const v0 = dist / vMeters;
    const v1 = (dist + len) / vMeters;
    // Crop the texture where a side is narrowed so lane markings stay on the centreline.
    const u = (v: RoadPoint, side: number) => uRepeatAcross * (0.5 - side * ((side > 0 ? v.left : v.right) + extra) / (width + extra * 2));
    b.quad(at(a, 1), at(a, -1), at(p, -1), at(p, 1), [0, 1, 0], [u(a, 1), v0], [u(a, -1), v0], [u(p, -1), v1], [u(p, 1), v1]);
    if (curbBuilder) {
      curbBuilder.quad(at(p, 1, y - curbHeight), at(a, 1, y - curbHeight), at(a, 1), at(p, 1), [nx, 0, nz], [v1, 0], [v0, 0], [v0, 1], [v1, 1]);
      curbBuilder.quad(at(a, -1, y - curbHeight), at(p, -1, y - curbHeight), at(p, -1), at(a, -1), [-nx, 0, -nz], [v0, 0], [v1, 0], [v1, 1], [v0, 1]);
    }
    dist += len;
  }
  // Smooth joint disks at the bends of the original road.
  for (const v of line) {
    if (!v.bend) continue;
    const radius = Math.min(v.left, v.right) + extra;
    for (let k = 0; k < 8; k++) {
      const ang0 = (k * Math.PI) / 4;
      const ang1 = ((k + 1) * Math.PI) / 4;
      b.tri([v.p[0], y - 0.001, v.p[1]], [v.p[0] + Math.cos(ang1) * radius, y - 0.001, v.p[1] + Math.sin(ang1) * radius], [v.p[0] + Math.cos(ang0) * radius, y - 0.001, v.p[1] + Math.sin(ang0) * radius], [0, 1, 0], [0.5, 0.5], [0.5, 0.5], [0.5, 0.5]);
    }
  }
}

function addCladWall(batch:GeoBuilder,a:P,b:P,height:number,base:number,tint:V3){
  const len=distance(a,b),nx=(b[1]-a[1])/len,nz=(a[0]-b[0])/len;
  const strip=(start:number,end:number,offset:number,color:V3)=>{
    batch.quad([b[0]+nx*offset,start,b[1]+nz*offset],[a[0]+nx*offset,start,a[1]+nz*offset],
      [a[0]+nx*offset,end,a[1]+nz*offset],[b[0]+nx*offset,end,b[1]+nz*offset],
      [nx,0,nz],[0,0],[1,0],[1,1],[0,1],color);
  };
  strip(base,height,0,tint);
  if(base===0)strip(0,Math.min(.64,height),.025,[.36,.38,.39]);
  strip(Math.max(base,height-.17),height+.02,.032,[.35,.38,.41]);
}

function buildingTint(tag: string | undefined, id: number, material=''): V3 {
  const names: Record<string, V3> = {
    white: [1.0, 1.0, 0.98],
    beige: [0.97, 0.93, 0.85],
    cream: [0.99, 0.96, 0.88],
    yellow: [0.98, 0.9, 0.7],
    orange: [0.95, 0.78, 0.65],
    red: [0.88, 0.66, 0.6],
    brown: [0.76, 0.66, 0.58],
    grey: [0.86, 0.88, 0.9],
    gray: [0.86, 0.88, 0.9],
    blue: [0.82, 0.9, 0.96],
    green: [0.84, 0.92, 0.84],
    pink: [0.95, 0.84, 0.85],
  };
  const v = tag?.trim().toLowerCase();
  if (v && names[v]) return names[v];
  if (v && /^#[0-9a-f]{6}$/.test(v)) {
    // Keep tint subtle so facade texture details remain realistic
    return [
      0.55 + (parseInt(v.slice(1, 3), 16) / 255) * 0.45,
      0.55 + (parseInt(v.slice(3, 5), 16) / 255) * 0.45,
      0.55 + (parseInt(v.slice(5, 7), 16) / 255) * 0.45,
    ];
  }
  const surface=material.toLowerCase();
  if(surface.includes('brick')||surface.includes('tuğla')||surface.includes('tugla'))return [1.0,.91,.84];
  if(surface.includes('wood')||surface.includes('timber')||surface.includes('ahşap'))return [1.0,.93,.82];
  if(surface.includes('stone')||surface.includes('taş'))return [.97,.96,.9];
  if(surface.includes('glass'))return [.83,.92,1.0];
  const tints: V3[] = [
    [1.0, 0.98, 0.94],
    [0.95, 0.92, 0.88],
    [0.92, 0.95, 0.97],
    [0.98, 0.93, 0.86],
    [0.94, 0.94, 0.91],
  ];
  return tints[Math.abs(id) % tints.length];
}

interface CarInstance {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  shadow: THREE.Mesh;
  lod?:THREE.LOD;
  brake?: THREE.MeshBasicMaterial;
}

interface WomanInstance {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
}

interface PedInstance {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  coatMat: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
}

export class ThreeRenderer {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  skyDome: THREE.Mesh;
  textures: CityTextures;
  envRT: THREE.WebGLRenderTarget;
  labels: string[];
  mapData: MapData;
  terrainHeight:(x:number,z:number)=>number;

  // Dynamic street-facing shop signboards & Turkish street name signs
  shopMounts: SpatialGrid<SignMount>;
  streetMounts: SpatialGrid<StreetSignMount>;
  shopSignTexCache = new Map<number, THREE.CanvasTexture>();
  streetSignTexCache = new Map<string, THREE.CanvasTexture>();
  activeShopSigns = new Map<number, THREE.Group>();
  activeStreetSigns = new Map<string, THREE.Group>();
  private pendingShops:SignMount[]=[];
  private pendingStreets:StreetSignMount[]=[];
  signRefreshPos: P = [1e9, 1e9];
  boats: { group: THREE.Group; baseY: number; phase: number }[] = [];
  castlePos: P | null = null;
  tasteStops: TasteStops3D | null = null;
  sumer78: Sumer78Cafe | null = null;
  kareKahve: KareKahveCafe | null = null;
  tofasCockpit: TofasCockpit;
  odunpazariLights: OdunpazariWinterLights | null = null;
  centerNewYearLights: CenterNewYearLights | null = null;
  nightSky: NightSkyCelestial | null = null;
  eveningFacadeMats: THREE.MeshStandardMaterial[] = [];
  eveningShopMat: THREE.MeshStandardMaterial | null = null;
  jet: THREE.Group;
  private jetPass?: {cycle:number;x:number;y:number;z:number;dx:number;dz:number};

  // Dynamic visual pools
  carPool = new Map<string, CarInstance>();
  raceGate: THREE.Group | null = null;
  raceGateTexture: THREE.CanvasTexture | null = null;
  raceGateKey = '';
  carGeoCache = new Map<string, { body: Map<number, THREE.BufferGeometry>; wheels: { pivot: [number, number]; mat: number; geo: THREE.BufferGeometry }[] }>();
  tramGroup: THREE.Group;
  tramCars: { group: THREE.Group; frontLight: THREE.MeshStandardMaterial; backLight: THREE.MeshStandardMaterial }[] = [];
  woman: WomanInstance;
  sled: THREE.Group;
  sledTracks: THREE.InstancedMesh;
  sledTrackCursor = 0;
  sledTrackCount = 0;
  lastSledTrackPos: P = [1e9, 1e9];
  sledSpray: THREE.Mesh[] = [];
  gondolaStops:GondolaStation[]=[];
  gondolaModels=new Map<number,{boat:THREE.Group;pier:THREE.Group}>();
  cat: THREE.Group;
  pedPool: PedInstance[] = [];
  missionBeacon: THREE.Group;
  routeLine: THREE.Mesh | null = null;
  routeKey = '';
  destBeacon: THREE.Group;
  snowNearPoints: THREE.Points;
  snowFarPoints: THREE.Points;
  private readonly snowClock={value:0};
  waterMaterial: THREE.MeshPhysicalMaterial;
  disposables: { dispose(): void }[] = [];
  private readonly labelScratchVec = new THREE.Vector3();
  private npcSimpleBodyGeo: THREE.BoxGeometry | null = null;
  private npcSimpleCabGeo: THREE.BoxGeometry | null = null;
  private npcSimpleGlassMat: THREE.MeshLambertMaterial | null = null;
  lastQuality = -1;
  lastEvening = false;
  lastFov = 58;
  reelsCapture = false;
  staticCells:StaticCell[]=[];
  cullX=Infinity;cullZ=Infinity;cullAt=0;cullRadius=0;
  private readonly mobileQuery:MediaQueryList;
  viewportWidth=0;viewportHeight=0;viewportRatio=0;frameAt=0;frameMs=20;resolutionScale=1;autoAt=0;
  performanceStats={fps:0,drawCalls:0,triangles:0,pixelRatio:1};
  googleTiles: TilesRenderer | null = null;
  googleCredits: HTMLDivElement | null = null;
  googleCreditsAt = 0;
  private googleTick = -Infinity;
  private googleDeadline = 0;
  private googleProbeAt = 0;
  private googleRay = Object.assign(new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0), 0, 180), {firstHitOnly:true});
  googleDataCredits: HTMLSpanElement | null = null;
  googleStatus: HTMLSpanElement | null = null;
  tasteStopUpdateAt = 0;

  constructor(canvas: HTMLCanvasElement, mapData: MapData, labels: string[], missionCoords: P[]) {
    this.mapData = mapData;
    this.terrainHeight=terrainSampler(mapData);
    this.gondolaStops=gondolaStations(mapData);
    this.labels = labels;

    this.mobileQuery=window.matchMedia('(pointer: coarse), (max-width: 760px)');
    const mobile=this.mobileQuery.matches;
    const reelsCapture=new URLSearchParams(window.location.search).get('reels')==='1';
    this.reelsCapture=reelsCapture;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      // Enable MSAA for high-quality Reels capture while keeping mobile bandwidth lean.
      antialias: reelsCapture,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.textures = createCityTextures(maxAniso);

    const scene = new THREE.Scene();
    scene.matrixAutoUpdate=false;
    scene.background = new THREE.Color(0xcbdde9);
    scene.fog = new THREE.FogExp2(0xd2e1ee, 0.00172);
    this.scene = scene;
    this.jet = new THREE.Group();
    const jetMat = new THREE.MeshBasicMaterial({color:0x364a5c,side:THREE.DoubleSide});
    const glass = new THREE.MeshBasicMaterial({color:0x8aafc2});
    const exhaust = new THREE.MeshBasicMaterial({color:0xffa43a});
    this.disposables.push(jetMat,glass,exhaust);
    const jetPart = (geometry:THREE.BufferGeometry,material:THREE.Material,x=0,y=0) => {
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(x,y,0);
      this.jet.add(mesh);
      this.disposables.push(geometry);
      return mesh;
    };
    jetPart(new THREE.CylinderGeometry(.71,.52,8,12),jetMat,-.9).rotation.z=-Math.PI/2;
    jetPart(new THREE.ConeGeometry(.71,2.9,12),jetMat,4.55).rotation.z=-Math.PI/2;
    jetPart(new THREE.SphereGeometry(1,10,6),glass,1.75,.45).scale.set(1.4,.55,.57);
    const wings=new THREE.Shape().moveTo(1.75,0).lineTo(-1.85,4.3).lineTo(-3.05,4.3)
      .lineTo(-2.5,0).lineTo(-3.05,-4.3).lineTo(-1.85,-4.3).closePath();
    jetPart(new THREE.ShapeGeometry(wings),jetMat).rotation.x=Math.PI/2;
    const tail=new THREE.Shape().moveTo(-2.4,0).lineTo(-4.15,1.95).lineTo(-4.82,1.95).lineTo(-4.82,0).closePath();
    jetPart(new THREE.ShapeGeometry(tail),jetMat,0,.36);
    jetPart(new THREE.SphereGeometry(.29,8,6),exhaust,-4.97);
    this.jet.visible=false;
    scene.add(this.jet);

    this.camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.14, 1800);

    // Procedural winter sky IBL for PBR reflections (car paint, glass, wet asphalt, river)
    this.envRT = this.buildEnvironment(renderer);
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = 0.78;

    // Sky dome with world-locked sun & winter clouds
    this.skyDome = this.buildSkyDome();
    scene.add(this.skyDome);

    // Hemisphere + directional winter afternoon sun with soft shadow map
    const hemi = new THREE.HemisphereLight(0xc2dbf0, 0x6f7782, 0.85);
    scene.add(hemi);
    this.hemi = hemi;

    const sun = new THREE.DirectionalLight(0xfff0d9, 2.35);
    sun.position.set(-100, 112, 62);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 340;
    const d = 96;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);
    scene.add(sun.target);
    this.sun = sun;

    // Animated water material for Porsuk River
    this.waterMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x085468),
      emissive: new THREE.Color(0x023d48),
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0,
      clearcoat: 0.06,
      clearcoatRoughness: 0.32,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.23, 0.23),
    });
    this.disposables.push(this.waterMaterial);

    // Build entire static Eskişehir world
    this.buildStaticWorld(mapData, missionCoords);
    buildLandmarks(scene,mapData,this.disposables);
    splitInstances(scene);
    this.staticCells=collectStaticCells(scene,this.skyDome).filter(cell=>cell.object!==this.jet&&cell.object!==this.nightSky?.skyGroup);
    for(const {object} of this.staticCells) if(object instanceof THREE.Mesh) object.matrixAutoUpdate=false;
    // The playable world is the local OSM scene. A key alone must never
    // replace it with terrain imagery during play.
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'google3d'
        && import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
      this.initGoogleTiles(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
    }

    // Precompute street-facing shop signboards & Turkish street name signposts across the entire map
    const modeledPoiIds = new Set([...venueIds,...centralLandmarksById.keys()]);
    for (const stop of this.tasteStops?.placed ?? []) {
      if (stop.facadePoiId !== undefined) modeledPoiIds.add(stop.facadePoiId);
    }
    this.shopMounts = new SpatialGrid(computeShopMounts(mapData, modeledPoiIds), m=>[m.x,m.z,m.x,m.z]);
    this.streetMounts = new SpatialGrid(computeStreetSigns(mapData), m=>[m.x,m.z,m.x,m.z]);

    // Dynamic entities
    this.tramGroup = new THREE.Group();
    scene.add(this.tramGroup);
    this.buildTram();

    this.woman = this.buildWoman();
    scene.add(this.woman.root);
    this.sled = this.buildSled();
    scene.add(this.sled);
    this.sledTracks = this.buildSledTracks();
    scene.add(this.sledTracks);
    if(this.gondolaStops.length)this.buildGondolaModels();

    this.cat = this.buildCat();
    this.tofasCockpit = new TofasCockpit(scene);
    this.cat.visible = false;
    scene.add(this.cat);

    this.missionBeacon = this.buildBeacon(0x12d6e0, 1.0);
    scene.add(this.missionBeacon);

    this.destBeacon = this.buildBeacon(0x0cb3b8, 0.85);
    this.destBeacon.visible = false;
    scene.add(this.destBeacon);

    this.snowNearPoints = this.buildSnowLayer(840,34,18,0.22,0.84,3.1,1.8,0.7);
    scene.add(this.snowNearPoints);

    this.snowFarPoints = this.buildSnowLayer(1060,76,28,0.30,0.74,2.4,1.4,0.5);
    scene.add(this.snowFarPoints);
  }

  private initGoogleTiles(apiKey: string) {
    const tiles = new TilesRenderer();
    tiles.registerPlugin(new GoogleCloudAuthPlugin({
      apiToken: apiKey,
      autoRefreshToken: true,
      useRecommendedSettings: true,
      logoUrl: 'https://maps.gstatic.com/mapfiles/api-3/images/google4.png',
    }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.registerPlugin(new UnloadTilesPlugin());
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    draco.setWorkerLimit(2);
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));

    // Use the tile renderer's WGS84 transform, anchored at Eskişehir ground level.
    tiles.registerPlugin(new ReorientationPlugin({
      lat: THREE.MathUtils.degToRad(origin.lat),
      lon: THREE.MathUtils.degToRad(origin.lon),
      height: 792,
      // Rotate the tangent frame BEFORE inversion so the origin stays fixed.
      azimuth: Math.PI,
      recenter: true,
    }));
    tiles.setCamera(this.camera);
    tiles.downloadQueue.maxJobsPerOrigin = 4;
    tiles.parseQueue.maxJobs = 1;
    tiles.group.visible = false;
    this.scene.add(tiles.group);
    this.googleTiles = tiles;

    const credits = document.createElement('div');
    credits.className = 'google-tiles-credit';
    credits.style.cssText = 'position:absolute;z-index:8;right:12px;bottom:12px;max-width:min(70vw,720px);padding:4px 7px;border-radius:3px;background:rgba(255,255,255,.82);color:#333;font:11px/1.35 Arial,sans-serif;pointer-events:auto;text-align:right';
    const logo = document.createElement('img');
    logo.src = 'https://maps.gstatic.com/mapfiles/api-3/images/google4.png';
    logo.alt = 'Google';
    logo.style.cssText = 'display:block;width:66px;height:auto;margin:0 0 2px auto';
    const dataCredits = document.createElement('span');
    dataCredits.textContent = 'Google Maps';
    const status = document.createElement('span');
    status.textContent = '3D harita verisi bekleniyor…';
    status.style.cssText = 'display:block;color:#7b3d00;font-size:10px;margin-top:2px';
    credits.append(logo, dataCredits, status);
    tiles.addEventListener('load-error', ({ error }) => {
      if (this.googleTiles !== tiles) return;
      const statusCode = error.message.match(/(?:error code|status(?: code)?)\s*(\d{3})/i)?.[1];
      let message = statusCode === '403'
        ? 'Google 403: Maps Tiles API, faturalandırma ve anahtar kısıtlamalarını kontrol et.'
        : statusCode === '400'
          ? 'Google 400: API anahtarı veya Maps Tiles API ayarını kontrol et.'
          : statusCode === '429'
            ? 'Google 429: istek kotası aşıldı.'
            : `Google harita verisi alınamadı: ${error.message.replace(apiKey, '[anahtar]').slice(0, 100)}`;
      if (this.googleStatus) this.googleStatus.textContent = message;
      console.warn('Google 3D Tiles load error:', message);
    });
    this.renderer.domElement.parentElement?.appendChild(credits);
    this.googleCredits = credits;
    this.googleDataCredits = dataCredits;
    this.googleStatus = status;
  }

  private updateGoogle(now:number, x:number, z:number) {
    const tiles=this.googleTiles;
    if (!tiles || now-this.googleTick<80) return;
    this.googleTick=now;
    if (!this.googleDeadline) this.googleDeadline=now+15000;
    this.camera.updateMatrixWorld(true);
    tiles.group.updateMatrixWorld();
    tiles.setResolutionFromRenderer(this.camera,this.renderer);
    tiles.update();

    // Only use detailed tiles with a surface beneath the player. Coarse
    // globe tiles can be selected long before street geometry is available.
    if (now>=this.googleProbeAt || !tiles.visibleTiles.size) {
      this.googleProbeAt=now+500;
      let ready=false;
      for (const tile of tiles.visibleTiles) {
        if (tile.geometricError>5) continue;
        this.googleRay.ray.origin.set(x,90,z);
        const hit=this.googleRay.intersectObject(tiles.group,false)[0];
        if (hit && Math.abs(hit.point.y)<75) {
          tiles.group.position.y-=hit.point.y+.08;
          tiles.group.updateMatrixWorld(true);
          ready=true;
        }
        break;
      }
      tiles.group.visible=ready;
      if(ready) {
        this.googleDeadline=now+15000;
        if(this.googleStatus)this.googleStatus.textContent='';
      }
    }
    if(!tiles.group.visible && now>=this.googleDeadline) {
      this.googleTiles=null;
      this.scene.remove(tiles.group);
      tiles.dispose();
      this.googleCredits?.remove();
      this.googleCredits=null;
      console.info('Google 3D unavailable at street level. Continuing with local OSM.');
      return;
    }
    if (tiles.group.visible && now-this.googleCreditsAt>900) {
      const source=tiles.getAttributions().filter(a=>a.type==='string').map(a=>a.value).filter(Boolean).join(' / ');
      if(this.googleDataCredits)this.googleDataCredits.textContent=source?'Google / '+source:'Google Maps';
      this.googleCreditsAt=now;
    }
  }

  private buildEnvironment(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(50, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vPos; void main(){
        vec3 d = normalize(vPos);
        vec3 ground = vec3(0.42, 0.47, 0.52);
        vec3 horizon = vec3(0.84, 0.90, 0.95);
        vec3 zenith = vec3(0.28, 0.54, 0.82);
        vec3 col = d.y < 0.0 ? mix(horizon, ground, clamp(-d.y * 2.5, 0.0, 1.0)) : mix(horizon, zenith, smoothstep(0.0, 0.75, d.y));
        vec3 sunDir = normalize(vec3(-0.52, 0.56, 0.34));
        float s = max(0.0, dot(d, sunDir));
        col += vec3(1.4, 1.15, 0.85) * pow(s, 36.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    const rt = pmrem.fromScene(envScene, 0.03);
    skyGeo.dispose();
    skyMat.dispose();
    pmrem.dispose();
    return rt;
  }

  private buildSkyDome() {
    const geo = new THREE.SphereGeometry(1400, 32, 20);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uEvening: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform float uTime;
        uniform float uEvening;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for(int i=0;i<4;i++){ v += a * noise(p); p *= 2.04; a *= 0.5; }
          return v;
        }
        void main(){
          vec3 d = normalize(vDir);
          vec3 dayHorizon = vec3(0.80, 0.88, 0.94);
          vec3 dayZenith = vec3(0.24, 0.52, 0.80);
          vec3 eveHorizon = vec3(0.27, 0.21, 0.34);
          vec3 eveZenith = vec3(0.035, 0.068, 0.145);
          vec3 horizon = mix(dayHorizon, eveHorizon, uEvening);
          vec3 zenith = mix(dayZenith, eveZenith, uEvening);
          vec3 col = mix(horizon, zenith, smoothstep(-0.02, 0.65, d.y));
          // Warm western winter twilight afterglow along the horizon in evening mode
          if(uEvening > 0.01){
            float duskBand = exp(-abs(d.y - 0.03) * 7.5);
            float west = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(-0.78, 0.0, 0.62))));
            col += vec3(0.36, 0.17, 0.13) * duskBand * (0.35 + 0.65 * pow(west, 2.2)) * uEvening;
          }
          // Soft winter clouds above horizon
          if(d.y > 0.03){
            vec2 uv = d.xz / (d.y + 0.16) * 0.85 + vec2(uTime * 0.005, uTime * 0.002);
            float c = smoothstep(0.46, 0.82, fbm(uv));
            float fade = smoothstep(0.03, 0.22, d.y);
            vec3 dayCloud = mix(vec3(0.84, 0.88, 0.92), vec3(0.99, 0.96, 0.92), smoothstep(0.45, 0.85, c));
            vec3 eveCloud = mix(vec3(0.11, 0.14, 0.23), vec3(0.32, 0.22, 0.28), smoothstep(0.45, 0.85, c));
            vec3 cloudCol = mix(dayCloud, eveCloud, uEvening);
            col = mix(col, cloudCol, c * mix(0.58, 0.48, uEvening) * fade);
          }
          // World-locked afternoon sun matching directional light (fades out in evening)
          vec3 sunDir = normalize(vec3(-0.52, 0.56, 0.34));
          float s = max(0.0, dot(d, sunDir));
          float dayFactor = 1.0 - uEvening;
          col += (vec3(0.32, 0.24, 0.12) * pow(s, 18.0) + vec3(0.65, 0.55, 0.35) * pow(s, 180.0)) * dayFactor;
          if(s > 0.9990 && dayFactor > 0.5) col = vec3(1.0, 0.98, 0.90);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.disposables.push(geo, mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -10;
    return mesh;
  }

  private addMesh(
    geo: THREE.BufferGeometry | null,
    mat: THREE.Material,
    castShadow = false,
    receiveShadow = true,
    followTerrain = false,
  ) {
    if (!geo) return null;
    if(followTerrain&&this.mapData.terrain){
      const pos=geo.getAttribute('position');
      for(let i=0;i<pos.count;i++){
        pos.setY(i,pos.getY(i)+this.terrainHeight(pos.getX(i),pos.getZ(i)));
      }
      geo.computeVertexNormals();
    }
    const chunks=chunkGeometry(geo);if(chunks.length>1){let first:THREE.Mesh|null=null;for(const chunk of chunks){const cell=new THREE.Mesh(chunk,mat);cell.castShadow=castShadow;cell.receiveShadow=receiveShadow;cell.matrixAutoUpdate=false;this.scene.add(cell);this.disposables.push(chunk);first??=cell;}return first;}geo=chunks[0];
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate=false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    this.scene.add(mesh);
    this.disposables.push(geo);
    return mesh;
  }

  private blockedBuilding(x: number, z: number, r: number, buildings: Building[]) {
    for (const b of buildings===this.mapData.buildings?sharedSpatial(this.mapData).buildings.query(x,z,r):buildings) {
      if (x < b.bounds[0] - r || x > b.bounds[2] + r || z < b.bounds[1] - r || z > b.bounds[3] + r) continue;
      if (inside([x, z], b.points) || nearPath([x, z], b.points) < r) return true;
    }
    return false;
  }

  private inWater(x: number, z: number, pad: number, data: MapData) {
    return sharedSpatial(data).inWater(x,z,pad);


  }

  private buildStaticWorld(data: MapData, missionCoords: P[]) {
    const b = data.bounds;
    const width = b[2] - b[0];
    const depth = b[3] - b[1];

    // 1. Snowy terrain plane. River water is deliberately above it so the flat snow base cannot cover Porsuk.
    this.textures.snowMap.repeat.set(Math.max(40, Math.round((width + 800) / 36)), Math.max(40, Math.round((depth + 800) / 36)));
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowMap,
      roughness: 0.92,
      metalness: 0.0,
    });
    const west=b[0]-400,north=b[1]-400,east=b[2]+400,south=b[3]+400;
    const groundPatch=(x0:number,z0:number,x1:number,z1:number,elevated=false)=>{
      if(x1<=x0||z1<=z0)return;
      const w=x1-x0,d=z1-z0;
      const geo=new THREE.PlaneGeometry(w,d,elevated?Math.ceil(w/6):1,elevated?Math.ceil(d/6):1);
      geo.rotateX(-Math.PI/2);
      geo.translate((x0+x1)/2,-.035,(z0+z1)/2);
      const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv');
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i);
        uv.setXY(i,(x-west)/(east-west),(south-z)/(south-north));
        if(elevated)pos.setY(i,this.terrainHeight(x,z)-.075);
      }
      if(elevated)geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,groundMat);
      mesh.receiveShadow=true;
      this.scene.add(mesh);
      this.disposables.push(geo);
    };
    const grid=data.terrain;
    if(grid){
      const x0=grid.x,z0=grid.z,x1=x0+(grid.cols-1)*grid.stepX,z1=z0+(grid.rows-1)*grid.stepZ;
      groundPatch(west,north,east,z0);
      groundPatch(west,z1,east,south);
      groundPatch(west,z0,x0,z1);
      groundPatch(x1,z0,east,z1);
      groundPatch(x0,z0,x1,z1,true);
    }else groundPatch(west,north,east,south);
    this.disposables.push(groundMat);

    // 2. Winter Parks, Green Areas, Sports Courts & Playgrounds (Kanlıkavak, Sazova, Adalar, neighborhood parks)
    const parkB = new GeoBuilder();
    for (const park of data.parks || []) {
      addHorizontalPoly(parkB, park, 0.008, 18);
    }
    const parkMat = new THREE.MeshStandardMaterial({
      map: this.textures.parkMap,
      roughness: 0.94,
    });
    this.disposables.push(parkMat);
    this.addMesh(parkB.toGeometry(), parkMat, false, true, true);

    // Real OSM Playgrounds, Sports Pitches & Tracks inside parks
    const playB = new GeoBuilder();
    const courtB = new GeoBuilder();
    for (const pitch of data.pitches || []) {
      if (pitch.type === 'playground' || pitch.type === 'fitness_station') {
        addHorizontalPoly(playB, pitch.points, 0.022, 8);
      } else {
        addHorizontalPoly(courtB, pitch.points, 0.02, 10);
      }
    }
    const playMat = new THREE.MeshStandardMaterial({ color: 0xb67b63, roughness: 0.88 });
    const courtMat = new THREE.MeshStandardMaterial({ color: 0x5c7c73, roughness: 0.86 });
    this.disposables.push(playMat, courtMat);
    this.addMesh(playB.toGeometry(), playMat, false, true, true);
    this.addMesh(courtB.toGeometry(), courtMat, false, true, true);

    // Real OSM Park Benches, Picnic Tables & Stone Fountains (Kanlıkavak, Sazova, Adalar)
    if ((data.benches || []).length) {
      const osmBenches: THREE.Matrix4[] = [];
      const bDummy = new THREE.Object3D();
      for (const [bx, bz] of (data.benches || []).slice(0, 450)) {
        if (this.blockedBuilding(bx, bz, 0.3, data.buildings) || this.inWater(bx, bz, 0.3, data)) continue;
        bDummy.position.set(bx, 0.44, bz);
        bDummy.rotation.set(0, ((bx * 0.3 + bz * 0.7) % Math.PI), 0);
        bDummy.scale.set(0.62, 0.48, 1.75);
        bDummy.updateMatrix();
        osmBenches.push(bDummy.matrix.clone());
      }
      const osmBenchMat = new THREE.MeshStandardMaterial({ color: 0x6f482e, roughness: 0.84 });
      this.disposables.push(osmBenchMat);
      this.addInstancedBoxes(osmBenches, osmBenchMat, true);
    }
    if ((data.fountains || []).length) {
      const fMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd1, roughness: 0.78 });
      const fWaterMat = new THREE.MeshPhysicalMaterial({ color: 0x3b7c96, roughness: 0.12, clearcoat: 1.0 });
      const basinGeo = new THREE.CylinderGeometry(1.75, 1.95, 0.65, 14);
      const colGeo = new THREE.CylinderGeometry(0.32, 0.42, 1.5, 10);
      const waterGeo = new THREE.CylinderGeometry(1.55, 1.55, 0.12, 14);
      this.disposables.push(fMat, fWaterMat, basinGeo, colGeo, waterGeo);
      for (const [fx, fz] of (data.fountains || []).slice(0, 40)) {
        const fg = new THREE.Group();
        fg.position.set(fx, 0.04+this.terrainHeight(fx,fz), fz);
        const basin = new THREE.Mesh(basinGeo, fMat);
        basin.position.y = 0.32;
        basin.castShadow = true;
        basin.receiveShadow = true;
        fg.add(basin);
        const col = new THREE.Mesh(colGeo, fMat);
        col.position.y = 1.05;
        col.castShadow = true;
        fg.add(col);
        const w = new THREE.Mesh(waterGeo, fWaterMat);
        w.position.y = 0.62;
        fg.add(w);
        this.scene.add(fg);
      }
    }

    // 3. Porsuk River & Water Bodies (sunken below street level + stone quay embankments!)
    const waterB = new GeoBuilder();
    const quayB = new GeoBuilder();
    const quayCapB = new GeoBuilder();
    const waterY = 0.025;
    const waterBedY = -0.72;
    const quayTop = 0.08;

    const waterIndex=sharedSpatial(data).waters;
    for (const water of data.waters) {
      const holes=(data.waterIslands??[]).filter(ring=>inside(ring[0],water));
      addHorizontalPoly(waterB, water, waterY, 14, undefined, holes);
      const outline = buildingOutline(water);
      for (let i = 1; i < outline.length; i++) {
        const a = outline[i - 1];
        const p = outline[i];
        const len = distance(a, p);
        if (len < 0.4) continue;
        // Skip quay walls under bridges
        const mid: P = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2];
        if (sharedSpatial(data).roads.query(...mid,1.2).some(s=>s.road.bridge && segmentDistance(mid,s.a,s.b)<s.road.width/2+1.2)) continue;
        const nx = -(p[1] - a[1]) / len;
        const nz = (p[0] - a[0]) / len;
        quayB.quad(
          [a[0], waterBedY, a[1]],
          [p[0], waterBedY, p[1]],
          [p[0], quayTop, p[1]],
          [a[0], quayTop, a[1]],
          [nx, 0, nz],
          [0, 0],
          [len / 3.5, 0],
          [len / 3.5, 0.45],
          [0, 0.45],
        );
      }
    }

    for (const river of data.rivers) {
      // Keep the real shoreline wherever OSM has a water polygon. A second
      // constant-width strip with stone curbs makes a road down the river.
      for (let i = 1; i < river.points.length; i++) {
        const a = river.points[i - 1];
        const p = river.points[i];
        const len = distance(a, p);
        if (len < 0.4) continue;
        const midPoint:P=[(a[0]+p[0])/2,(a[1]+p[1])/2];
        if(waterIndex.query(...midPoint).some(ring=>inside(midPoint,ring))) continue;
        addRoadRibbon(waterB,[a,p],river.width,waterY-.005,1,14);
        const nx = (p[1] - a[1]) / len;
        const nz = -(p[0] - a[0]) / len;
        const hw = river.width / 2;
        for (const side of [-1, 1]) {
          const ax = a[0] + nx * hw * side;
          const az = a[1] + nz * hw * side;
          const bx = p[0] + nx * hw * side;
          const bz = p[1] + nz * hw * side;
          const mid: P = [(ax + bx) / 2, (az + bz) / 2];
          if (sharedSpatial(data).roads.query(...mid,1.2).some(s=>s.road.bridge && segmentDistance(mid,s.a,s.b)<s.road.width/2+1.2)) continue;
          // Stone wall facing river
          const wnx = -nx * side;
          const wnz = -nz * side;
          if (side > 0) {
            quayB.quad(
              [ax, waterBedY, az],
              [bx, waterBedY, bz],
              [bx, quayTop, bz],
              [ax, quayTop, az],
              [wnx, 0, wnz],
              [0, 0],
              [len / 3.5, 0],
              [len / 3.5, 0.45],
              [0, 0.45],
            );
          } else {
            quayB.quad(
              [bx, waterBedY, bz],
              [ax, waterBedY, az],
              [ax, quayTop, az],
              [bx, quayTop, bz],
              [wnx, 0, wnz],
              [0, 0],
              [len / 3.5, 0],
              [len / 3.5, 0.45],
              [0, 0.45],
            );
          }
          // Stone coping cap along bank top
          const capOut = 0.55 * side;
          const c0: V3 = [ax, quayTop + 0.06, az];
          const c1: V3 = [bx, quayTop + 0.06, bz];
          const c2: V3 = [bx + nx * capOut, quayTop + 0.06, bz + nz * capOut];
          const c3: V3 = [ax + nx * capOut, quayTop + 0.06, az + nz * capOut];
          if (side > 0) {
            quayCapB.quad(c0, c1, c2, c3, [0, 1, 0], [0, 0], [len / 2, 0], [len / 2, 0.3], [0, 0.3]);
          } else {
            quayCapB.quad(c1, c0, c3, c2, [0, 1, 0], [0, 0], [len / 2, 0], [len / 2, 0.3], [0, 0.3]);
          }
        }
      }
    }
    const waterGeometry=waterB.toGeometry();
    if(waterGeometry){
      // Continuous flowing ripples across adjoining segments.
      const pos=waterGeometry.getAttribute('position'),uv=waterGeometry.getAttribute('uv');
      for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/9,pos.getZ(i)/5);
      this.addMesh(waterGeometry,this.waterMaterial,false,true);
    }

    const quayMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneQuayMap,
      bumpMap: this.textures.stoneQuayBump,
      bumpScale: 0.08,
      roughness: 0.88,
    });
    const quayCapMat = new THREE.MeshStandardMaterial({
      color: 0xc8cfd4,
      roughness: 0.82,
    });
    this.disposables.push(quayMat, quayCapMat);
    this.addMesh(quayB.toGeometry(), quayMat, true, true);
    this.addMesh(quayCapB.toGeometry(), quayCapMat, true, true);

    // 4. Roads, Raised Sidewalks with Curbs, Cobblestone Plazas & Bridges
    const asphaltB = new GeoBuilder();
    const threeLaneAsphaltB = new GeoBuilder();
    const museumCyclewayB = new GeoBuilder();
    const pavingB = new GeoBuilder();
    const sidewalkB = new GeoBuilder();
    const curbB = new GeoBuilder();
    const crossingB = new GeoBuilder();
    const museumBoulevard = data.roads.filter(road=>[274650363,372823946].includes(road.id));
    const bridgeRailMatrices: THREE.Matrix4[] = [];
    const bridgePostMatrices: THREE.Matrix4[] = [];

    const sortedRoads = data.roads.slice().sort((a, p) => Number(a.bridge) - Number(p.bridge));
    const dummy = new THREE.Object3D();

    for (const road of sortedRoads) {
      // Indoor corridors are inside buildings and have no street surface.
      if (road.type === 'corridor') continue;
      const pedestrian = ['pedestrian', 'footway', 'path', 'steps', 'cycleway'].includes(road.type);
      const tier = road.bridge
        ? 5
        : road.type === 'primary'
          ? 4
          : road.type === 'secondary'
            ? 3
            : road.type === 'tertiary'
              ? 2
              : pedestrian
                ? 0
                : 1;
      const baseY = road.bridge ? 0.24 : 0.045 + tier * 0.004;

      if (road.tags.area === 'yes' && road.points.length > 3) {
        addHorizontalPoly(pavingB, road.points, baseY + 0.02, 4.5);
        continue;
      }

      // Raised sidewalk flanking road
      let line: RoadPoint[] = road.bridge
        ? road.points.map((p, i) => ({ p, left: road.width / 2, right: road.width / 2, bend: i > 0 && i < road.points.length - 1 }))
        : fitRoad(road.points, road.width, sharedSpatial(data).buildings);
      if(grid){
        const right=grid.x+(grid.cols-1)*grid.stepX,bottom=grid.z+(grid.rows-1)*grid.stepZ;
        line=line.flatMap((p,i)=>{
          const next=line[i+1];
          if(!next||Math.max(p.p[0],next.p[0])<grid.x||Math.min(p.p[0],next.p[0])>right||
            Math.max(p.p[1],next.p[1])<grid.z||Math.min(p.p[1],next.p[1])>bottom)return [p];
          const count=Math.max(1,Math.ceil(distance(p.p,next.p)/5));
          return Array.from({length:count},(_,k):RoadPoint=>{
            if(k===0)return p;
            const t=k/count;
            return {p:[p.p[0]+(next.p[0]-p.p[0])*t,p.p[1]+(next.p[1]-p.p[1])*t],
              left:p.left+(next.left-p.left)*t,right:p.right+(next.right-p.right)*t,bend:false};
          });
        });
      }
      addFittedRibbon(sidewalkB, line, road.width, pedestrian ? 0.3 : 1.4, baseY - 0.012, 2, 5, road.bridge ? 0.45 : 0.09, pedestrian ? undefined : curbB);

      if (pedestrian) {
        const isMuseumCycleway=[1155364589,1155364591].includes(road.id);
        addFittedRibbon(isMuseumCycleway?museumCyclewayB:pavingB, line, road.width, 0, baseY + 0.02, Math.max(1, Math.round(road.width / 2.2)), 4.5);
        if(road.tags['crossing:markings']==='zebra' && road.points.some(p=>distance(p,[-504,1235])<140)){
          const crossingLength=length(road.points);
          for(let offset=.42;offset<crossingLength-.42;offset+=.82){
            const a=sample(road.points,offset-.22), b=sample(road.points,offset+.22);
            const p:P=[(a.x+b.x)/2,(a.z+b.z)/2];
            if(museumBoulevard.some(lane=>nearPath(p,lane.points)<lane.width/2-.3)){
              addRoadRibbon(crossingB,[[a.x,a.z],[b.x,b.z]],3,.087,1,1);
            }
          }
        }
      } else {
        const threeLane=road.tags.oneway==='yes'&&road.tags.lanes==='3';
        addFittedRibbon(threeLane?threeLaneAsphaltB:asphaltB, line, road.width, 0, baseY + 0.022, 1, 12);
      }

      if (road.bridge) {
        for (let i = 1; i < road.points.length; i++) {
          const a = road.points[i - 1];
          const p = road.points[i];
          const len = distance(a, p);
          if (len < 0.05) continue;
          const off = road.width / 2 + 0.45;
          const dx = ((p[1] - a[1]) / len) * off;
          const dz = (-(p[0] - a[0]) / len) * off;
          const yaw = Math.atan2(p[0] - a[0], -(p[1] - a[1]));
          for (const side of [-1, 1]) {
            const mx = (a[0] + p[0]) / 2 + dx * side;
            const mz = (a[1] + p[1]) / 2 + dz * side;
            dummy.position.set(mx, 1.15, mz);
            dummy.rotation.set(0, -yaw, 0);
            dummy.scale.set(0.11, 0.09, len);
            dummy.updateMatrix();
            bridgeRailMatrices.push(dummy.matrix.clone());

            // Mid bar
            dummy.position.set(mx, 0.72, mz);
            dummy.scale.set(0.06, 0.05, len);
            dummy.updateMatrix();
            bridgeRailMatrices.push(dummy.matrix.clone());

            for (let dist = 0; dist <= len; dist += 2.6) {
              const t = dist / len;
              dummy.position.set(a[0] + (p[0] - a[0]) * t + dx * side, 0.7, a[1] + (p[1] - a[1]) * t + dz * side);
              dummy.rotation.set(0, -yaw, 0);
              dummy.scale.set(0.1, 0.96, 0.1);
              dummy.updateMatrix();
              bridgePostMatrices.push(dummy.matrix.clone());
            }
          }
        }
      }
    }

    const crossingMat = new THREE.MeshStandardMaterial({color:0xede9db,roughness:.9});
    this.disposables.push(crossingMat);
    if(crossingB.pos.length)this.addMesh(crossingB.toGeometry(),crossingMat,false,true, true);
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      roughnessMap: this.textures.asphaltRoughness,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.03,
      roughness: 0.85,
      metalness: 0.05,
    });
    const pavingMat = new THREE.MeshStandardMaterial({
      map: this.textures.pavingMap,
      bumpMap: this.textures.pavingBump,
      bumpScale: 0.04,
      roughness: 0.84,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkMap,
      roughness: 0.86,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3aa,
      roughness: 0.9,
    });
    this.disposables.push(asphaltMat, pavingMat, sidewalkMat, curbMat);
    this.addMesh(asphaltB.toGeometry(), asphaltMat, false, true, true);
    if(threeLaneAsphaltB.pos.length){
      const threeLaneMat=asphaltMat.clone();
      threeLaneMat.map=this.textures.threeLaneAsphaltMap;
      this.disposables.push(threeLaneMat);
      this.addMesh(threeLaneAsphaltB.toGeometry(),threeLaneMat,false,true, true);
    }
    if(museumCyclewayB.pos.length){
      const cyclewayMat=new THREE.MeshStandardMaterial({color:0x668c91,roughness:.9});
      this.disposables.push(cyclewayMat);
      this.addMesh(museumCyclewayB.toGeometry(),cyclewayMat,false,true, true);
    }
    this.addMesh(pavingB.toGeometry(), pavingMat, false, true, true);
    this.addMesh(sidewalkB.toGeometry(), sidewalkMat, false, true, true);
    this.addMesh(curbB.toGeometry(), curbMat, true, true, true);

    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x20353f,
      roughness: 0.45,
      metalness: 0.65,
    });
    this.disposables.push(ironMat);
    this.addInstancedBoxes(bridgeRailMatrices, ironMat, true);
    this.addInstancedBoxes(bridgePostMatrices, ironMat, true);

    // 5. ESTRAM Tram Tracks (gravel ballast + metallic steel rails)
    const ballastB = new GeoBuilder();
    const railB = new GeoBuilder();
    for (const t of data.trams) {
      addRoadRibbon(ballastB, t.points, 2.5, 0.088, 1, 6);
      for (let i = 1; i < t.points.length; i++) {
        const a = t.points[i - 1];
        const p = t.points[i];
        const len = distance(a, p);
        if (len < 0.02) continue;
        const dx = ((p[1] - a[1]) / len) * 0.5;
        const dz = (-(p[0] - a[0]) / len) * 0.5;
        for (const k of [-1, 1]) {
          addRoadRibbon(
            railB,
            [
              [a[0] + dx * k, a[1] + dz * k],
              [p[0] + dx * k, p[1] + dz * k],
            ],
            0.075,
            0.125,
            1,
            4,
          );
        }
      }
    }
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x7b8186, roughness: 0.95 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.28, metalness: 0.88 });
    this.disposables.push(ballastMat, railMat);
    this.addMesh(ballastB.toGeometry(), ballastMat, false, true, true);
    this.addMesh(railB.toGeometry(), railMat, false, true, true);

    // 6. Eskişehir Buildings (4 PBR Facade Styles + Commercial Ground Floors + 3D Balconies + Sloped Terracotta Roofs)
    // Detect Masal Şatosu in Sazova Park so we replace its flat OSM box with a dedicated 3D fairy-tale castle!
    const hubs = landmarks.map(l => project(l.lat, l.lon));
    const distHub = (x: number, z: number) => Math.min(...hubs.map(([hx, hz]) => Math.hypot(x - hx, z - hz)));
    const sazovaRef = project(39.7654, 30.471);
    const hasSazova = sazovaRef[0] > b[0] && sazovaRef[0] < b[2] && sazovaRef[1] > b[1] && sazovaRef[1] < b[3];
    let castlePos: P | null = hasSazova ? sazovaRef : null;
    const castleBuildingIds = new Set<number>();
    if (hasSazova) {
      let bestCastleDist = 42;
      for (const building of data.buildings) {
        const cx = (building.bounds[0] + building.bounds[2]) / 2;
        const cz = (building.bounds[1] + building.bounds[3]) / 2;
        const name = (building.tags.name || '').toLocaleLowerCase('tr');
        const d = Math.hypot(cx - sazovaRef[0], cz - sazovaRef[1]);
        if (name.includes('masal') && name.includes('şato')) {
          castlePos = [cx, cz];
          castleBuildingIds.add(building.id);
          bestCastleDist = 0;
        } else if (d < 34) {
          castleBuildingIds.add(building.id);
          if (d < bestCastleDist) {
            bestCastleDist = d;
            castlePos = [cx, cz];
          }
        }
      }
    }

    const facadeBuilders = this.textures.facades.map(() => new GeoBuilder(true));
    const residentialFacadeB = new GeoBuilder(true);
    const solidFacadeB = new GeoBuilder(true);
    const shopfrontB = new GeoBuilder();
    const canopies = new GeoBuilder(true);
    const pitchedRoofB = new GeoBuilder();
    const flatRoofB = new GeoBuilder();
    const balconySlabs: THREE.Matrix4[] = [];
    const balconyRails: THREE.Matrix4[] = [];
    const chimneys: THREE.Matrix4[] = [];
    const retailAmenityTypes=new Set(['cafe','restaurant','fast_food','food_court','pharmacy','bank','atm','hotel','pub','bar','bakery','pastry','hairdresser','cinema','theatre','clinic','doctors','dentist']);
    const terrainEast=grid?grid.x+(grid.cols-1)*grid.stepX:0;
    const terrainSouth=grid?grid.z+(grid.rows-1)*grid.stepZ:0;
    const roadIndex=sharedSpatial(data).roads;
    const modeledBuildings=new Set(data.pois.filter(p=>venueIds.has(p.id)&&!attached.has(p.id)).map(p=>venueFootprintId(p.id)));
    const buildingRingsByBounds=new Map<string,Building>();
    const shopBuildingIds=new Set<number>();
    for(const poi of data.pois){
      if(!poi.tags?.shop&&!retailAmenityTypes.has(poi.type))continue;
      const best=placeBuilding(data,poi);
      if(best)shopBuildingIds.add(best.id);
    }

    for (const building of data.buildings) {
      if (castleBuildingIds.has(building.id)||building.id===207891035||building.id===SUMER_78_BUILDING_ID||building.id===esparkChimney.id||centralLandmarksById.has(building.id)
        ||isLocalKonak(building)||modeledBuildings.has(building.id)) continue;
      const h = building.height;
      const outline = buildingOutline(building.points);
      if (outline.length < 4) continue;
      const boundsKey=building.bounds.join(',');
      const previousBuilding=buildingRingsByBounds.get(boundsKey);
      const previous=previousBuilding&&buildingOutline(previousBuilding.points);
      if(previous&&previous.length===outline.length){
        const start=previous.findIndex(([x,z])=>x===outline[0][0]&&z===outline[0][1]);
        if(start>=0&&outline.slice(0,-1).every(([x,z],i)=>{
          const other=previous[(start+i)%(previous.length-1)];
          return x===other[0]&&z===other[1];
        }))continue;
      }
      buildingRingsByBounds.set(boundsKey,building);
      const style = Math.abs(building.id) % facadeBuilders.length;
      const fb = facadeBuilders[style];
      const tint = buildingTint(building.tags['building:facade:colour']||building.tags['building:colour']||building.tags['building:facade:color'], building.id,building.tags['building:facade:material']||building.tags['building:material']||'');
      const cx = (building.bounds[0] + building.bounds[2]) / 2;
      const cz = (building.bounds[1] + building.bounds[3]) / 2;
      const distCenter = distHub(cx, cz);
      const retail = h >= 3 && (shopBuildingIds.has(building.id)||!!building.tags.shop||retailAmenityTypes.has(building.tags.amenity||''));

      // Centroid for sloped hip roof
      const ringPts = outline.slice(0, -1);
      let meanX = 0;
      let meanZ = 0;
      for (const pt of ringPts) {
        meanX += pt[0];
        meanZ += pt[1];
      }
      meanX /= ringPts.length;
      meanZ /= ringPts.length;
      const span = Math.hypot(building.bounds[2] - building.bounds[0], building.bounds[3] - building.bounds[1]);
      const roofShape=(building.tags['roof:shape']||'').toLowerCase();
      const kind=(building.tags.building||'yes').toLowerCase();
      const houseLike=['house','detached','semidetached_house','bungalow','cabin','terrace','hut','barn'].includes(kind);
      const industrial=['industrial','warehouse','factory','hangar','shed','storage_tank'].includes(kind);
      const footprintArea=ringPts.reduce((sum,p,i)=>{const q=ringPts[(i+1)%ringPts.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2;
      const residential=!building.tags.amenity||retail?residentialStyle(cx,cz,kind,h,Math.abs(footprintArea),span):undefined;
      const frontage=residential||retail?streetFacade(outline,roadIndex):0;
      if(grid){
        const anchored=building.bounds[0]<terrainEast&&building.bounds[2]>grid.x
          &&building.bounds[1]<terrainSouth&&building.bounds[3]>grid.z;
        const elevation=anchored?this.terrainHeight(cx,cz):0;
        for(const builder of [fb,solidFacadeB,residentialFacadeB,shopfrontB,canopies,pitchedRoofB,flatRoofB]){
          builder.elevation=elevation;
          builder.terrainFoot=anchored?this.terrainHeight:flatTerrainFoot;
        }
      }
      const smallMappedHouse=kind==='yes'&&building.levels<=2&&Math.abs(footprintArea)<150&&span<24&&distCenter>220;
      const explicitPitched=['gabled','hipped','pyramidal','half-hipped','crosspitched','gambrel','mansard','round','onion','cone','dome','skillion'].includes(roofShape);
      const inferredPitched=!roofShape&&(residential==='house'||houseLike||smallMappedHouse);
      const usePitchedRoof = h < 26 && span < 42 && span > 4 && inside([meanX, meanZ], ringPts)&&(explicitPitched||inferredPitched);
      const taggedRoofHeight=parseFloat(building.tags['roof:height']||'');
      const roofPeak = h + (Number.isFinite(taggedRoofHeight)&&taggedRoofHeight>0?Math.min(8,taggedRoofHeight):Math.min(2.6, Math.max(1.1, span * 0.085)));

      for (let i = 1; i < outline.length; i++) {
        const a = outline[i - 1];
        const p = outline[i];
        const len = distance(a, p);
        if (len < 0.05) continue;
        const dx = (p[0] - a[0]) / len;
        const dz = (p[1] - a[1]) / len;
        const nx = dz;
        const nz = -dx;
        const uRepeat = Math.max(0.25, Math.round(len / 3.2) * 0.5);
        const hasShopGround=retail&&i===frontage;
        const shopHeight=Math.min(3.1,h);
        const wallStartY=hasShopGround?shopHeight:0;

        // Commercial ground-floor shopfront band
        if (hasShopGround) {
          const su = Math.max(1, Math.round(len / 6.0));
          const row = Math.abs(building.id * 17 + i * 3) % 4;
          const bottom = (row+.007)/4, top = (row+.993)/4;
          // Batch snow-capped projecting awnings with their contrasting valances.
          if (len>4 && len<42 && row!==1) {
            const cloth:V3=row===0?[.28,.11,.035]:row===2?[.36,.035,.025]:[.025,.14,.12];
            const edge=(t:number,y:number,depth:number):V3=>[a[0]+dx*t+nx*depth,y,a[1]+dz*t+nz*depth];
            for(let k=0;k<su;k++){
              const l=len*k/su+.22,r=len*(k+1)/su-.22;
              const lip=row===2?.94:.56;
              const canopyTop=Math.min(3.04,shopHeight-.06),canopyBottom=Math.max(.45,canopyTop-.56);
              const left=edge(l,canopyBottom+.18,lip),right=edge(r,canopyBottom+.18,lip);
              canopies.quad(edge(l,canopyTop,0),edge(r,canopyTop,0),right,left,[nx*.4,.91,nz*.4],[0,0],[1,0],[1,1],[0,1],[.76,.83,.9]);
              canopies.quad(right,left,edge(l,canopyBottom,lip),edge(r,canopyBottom,lip),[nx,0,nz],[0,0],[1,0],[1,1],[0,1],cloth);
            }
          }
          shopfrontB.quad(
            [p[0], 0, p[1]],
            [a[0], 0, a[1]],
            [a[0], shopHeight, a[1]],
            [p[0], shopHeight, p[1]],
            [nx, 0, nz],
            [0, bottom],
            [su, bottom],
            [su, top],
            [0, top],
          );
        }

        // Upper (or full) PBR apartment facade
        if(residential&&h>wallStartY+.2&&(residential==='house'||i===frontage)){
          addResidentialWall(residentialFacadeB,a,p,h,wallStartY,tint,residential,i===frontage);
        }else if(industrial&&h>wallStartY+.2){
          addCladWall(solidFacadeB,a,p,h,wallStartY,tint.map(value=>value*.70) as V3);
        }else if (h > wallStartY + 0.2) {
          const vRepeat = (h - wallStartY) / 6.2;
          fb.quad(
            [p[0], wallStartY, p[1]],
            [a[0], wallStartY, a[1]],
            [a[0], h, a[1]],
            [p[0], h, p[1]],
            [nx, 0, nz],
            [0, 0],
            [uRepeat, 0],
            [uRepeat, vRepeat],
            [0, vRepeat],
            tint,
          );
        }

        // 3D Balconies on central residential apartments (cast real shadows onto facades!)
        if (residential!=='house' && !industrial && distCenter < 260 && len > 5.5 && h >= 9.0 && (building.id + i) % 2 === 0 && balconySlabs.length < 1800) {
          const floors = Math.min(6, Math.floor((h - 3.2) / 3.1));
          const wallYaw = Math.atan2(dx, -dz);
          const bx = (a[0] + p[0]) / 2 + nx * 0.48;
          const bz = (a[1] + p[1]) / 2 + nz * 0.48;
          const bw = Math.min(3.4, len * 0.42);
          for (let fl = 1; fl <= floors; fl++) {
            const by = fl * 3.1;
            dummy.position.set(bx, by, bz);
            dummy.rotation.set(0, -wallYaw, 0);
            dummy.scale.set(0.95, 0.14, bw);
            dummy.updateMatrix();
            balconySlabs.push(dummy.matrix.clone());

            dummy.position.set(bx + nx * 0.42, by + 0.52, bz + nz * 0.42);
            dummy.scale.set(0.08, 0.92, bw);
            dummy.updateMatrix();
            balconyRails.push(dummy.matrix.clone());
          }
        }

        // Sloped terracotta roof face
        if (usePitchedRoof) {
          const apex: V3 = [meanX, roofPeak, meanZ];
          const v0: V3 = [a[0] + nx * 0.22, h - 0.05, a[1] + nz * 0.22];
          const v1: V3 = [p[0] + nx * 0.22, h - 0.05, p[1] + nz * 0.22];
          // Outward roof face normal: (v0 - v1) x (apex - v1)
          const e1x = v0[0] - v1[0];
          const e1y = v0[1] - v1[1];
          const e1z = v0[2] - v1[2];
          const e2x = apex[0] - v1[0];
          const e2y = apex[1] - v1[1];
          const e2z = apex[2] - v1[2];
          const rnx = e1y * e2z - e1z * e2y;
          const rny = e1z * e2x - e1x * e2z;
          const rnz = e1x * e2y - e1y * e2x;
          const rl = Math.hypot(rnx, rny, rnz) || 1;
          pitchedRoofB.tri(
            v1,
            v0,
            apex,
            [rnx / rl, rny / rl, rnz / rl],
            [0, 0],
            [len / 3.5, 0],
            [len / 7, 1.5],
          );
        }
      }

      if (!usePitchedRoof) {
        addHorizontalPoly(flatRoofB, outline, h + 0.04, 10);
      } else if (distCenter < 350 && chimneys.length < 400 && building.id % 2 === 0) {
        dummy.position.set(meanX + 0.6, roofPeak + 0.35, meanZ - 0.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.55, 1.15, 0.55);
        dummy.updateMatrix();
        chimneys.push(dummy.matrix.clone());
      }
    }

    for (let i = 0; i < facadeBuilders.length; i++) {
      const pack = this.textures.facades[i];
      const mat = new THREE.MeshStandardMaterial({
        map: pack.map,
        roughnessMap: pack.roughnessMap,
        bumpMap: pack.bumpMap,
        bumpScale: 0.06,
        emissive: new THREE.Color(0xffe0aa),
        emissiveMap: pack.emissiveMap,
        emissiveIntensity: 0.72,
        vertexColors: true,
        roughness: 1.0,
        metalness: 0.08,
      });
      this.disposables.push(mat);
      this.eveningFacadeMats.push(mat);
      this.addMesh(facadeBuilders[i].toGeometry(), mat, true, true);
    }

    const shopMat = new THREE.MeshStandardMaterial({
      map: this.textures.shopfrontMap,
      roughnessMap: this.textures.shopfrontRoughness,
      emissive: new THREE.Color(0xffdfa6),
      emissiveMap: this.textures.shopfrontEmissive,
      emissiveIntensity: 0.34,
      roughness: 1.0,
      metalness: 0.12,
    });
    this.eveningShopMat = shopMat;
    const pitchedRoofMat = new THREE.MeshStandardMaterial({
      map: this.textures.roofMap,
      bumpMap: this.textures.roofBump,
      bumpScale: 0.07,
      roughness: 0.82,
    });
    const flatRoofMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowMap,
      color: 0xe6eff6,
      roughness: 0.9,
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc9cfd4, roughness: 0.88 });
    const railGlassMat = new THREE.MeshStandardMaterial({ color: 0x3b4d59, roughness: 0.25, metalness: 0.45 });
    const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x7b4c3f, roughness: 0.9 });
    this.disposables.push(shopMat, pitchedRoofMat, flatRoofMat, concreteMat, railGlassMat, chimneyMat);

    const solidFacadeMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87});
    const residentialFacadeMat=new THREE.MeshStandardMaterial({map:this.textures.residentialFacade,vertexColors:true,roughness:.87});
    this.disposables.push(solidFacadeMat,residentialFacadeMat);
    this.addMesh(residentialFacadeB.toGeometry(),residentialFacadeMat,true,true);
    this.addMesh(solidFacadeB.toGeometry(),solidFacadeMat,true,true);
    this.addMesh(shopfrontB.toGeometry(), shopMat, true, true);
    const canopyMaterial=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    this.disposables.push(canopyMaterial);
    this.addMesh(canopies.toGeometry(),canopyMaterial,true,true);
    this.addMesh(pitchedRoofB.toGeometry(), pitchedRoofMat, true, true);
    this.addMesh(flatRoofB.toGeometry(), flatRoofMat, false, true);
    this.addInstancedBoxes(balconySlabs, concreteMat, true);
    this.addInstancedBoxes(balconyRails, railGlassMat, true);
    this.addInstancedBoxes(chimneys, chimneyMat, true);

    // 6b. Iconic 3D Masal Şatosu in Sazova Science, Culture and Art Park
    this.castlePos = castlePos;
    if (castlePos) {
      this.buildMasalSatosu(castlePos[0], castlePos[1]);
    }

    // 7. Real OSM ESTRAM Tram Stops, Porsuk River Waterfront & Famous Eskişehir Taste Stops with waiting crowds!
    this.buildTramStops(data);
    this.buildPorsukWaterfront(data);
    this.tasteStops = new TasteStops3D(this.scene, data, castlePos, this.textures.contactShadow);
    if (data.buildings.some(b => b.id === SUMER_78_BUILDING_ID)) {
      this.sumer78 = new Sumer78Cafe(this.scene, data, this.textures.contactShadow);
    }
    if (data.pois.some(p => p.id === KARE_KAHVE_POI_ID)) {
      this.kareKahve = new KareKahveCafe(this.scene, data, this.textures.contactShadow);
    }
    if (data.buildings.some(b => b.id === 1061164222)) {
      this.odunpazariLights = new OdunpazariWinterLights(this.scene, data);
    }
    this.centerNewYearLights = new CenterNewYearLights(this.scene, data);
    this.nightSky = new NightSkyCelestial(this.scene, data);

    // 8. Winter Trees (real OSM trees + riverside & boulevard & park trees)
    this.buildTrees(data);

    // 9. Street Lamps with Warm Glowing Lanterns & Riverside Benches
    this.buildStreetFurniture(data);

    // 10. Mission Transmitter Towers
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x1e3540, roughness: 0.45, metalness: 0.6 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x12e0eb,
      emissive: 0x0de5f0,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    this.disposables.push(towerMat, glowMat);
    const towerBases: THREE.Matrix4[] = [];
    const towerMasts: THREE.Matrix4[] = [];
    const towerPanels: THREE.Matrix4[] = [];
    for (const [mx, mz] of missionCoords) {
      dummy.position.set(mx, 1.1, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.75, 2.2, 0.65);
      dummy.updateMatrix();
      towerBases.push(dummy.matrix.clone());

      dummy.position.set(mx, 3.2, mz);
      dummy.scale.set(0.08, 3.2, 0.08);
      dummy.updateMatrix();
      towerMasts.push(dummy.matrix.clone());

      dummy.position.set(mx, 1.55, mz + 0.34);
      dummy.scale.set(0.46, 0.68, 0.04);
      dummy.updateMatrix();
      towerPanels.push(dummy.matrix.clone());
    }
    this.addInstancedBoxes(towerBases, towerMat, true);
    this.addInstancedBoxes(towerMasts, towerMat, true);
    this.addInstancedBoxes(towerPanels, glowMat, false);

    // 11. Subtle perimeter fence at downloaded area boundary
    const fenceBars: THREE.Matrix4[] = [];
    const fencePosts: THREE.Matrix4[] = [];
    for (const x of [b[0] + 1, b[2] - 1]) {
      dummy.position.set(x, 1.0, (b[1] + b[3]) / 2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.24, 0.14, depth);
      dummy.updateMatrix();
      fenceBars.push(dummy.matrix.clone());
      for (let z = b[1]; z < b[3]; z += 16) {
        dummy.position.set(x, 0.55, z);
        dummy.scale.set(0.16, 1.1, 0.16);
        dummy.updateMatrix();
        fencePosts.push(dummy.matrix.clone());
      }
    }
    for (const z of [b[1] + 1, b[3] - 1]) {
      dummy.position.set((b[0] + b[2]) / 2, 1.0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(width, 0.14, 0.24);
      dummy.updateMatrix();
      fenceBars.push(dummy.matrix.clone());
      for (let x = b[0]; x < b[2]; x += 16) {
        dummy.position.set(x, 0.55, z);
        dummy.scale.set(0.16, 1.1, 0.16);
        dummy.updateMatrix();
        fencePosts.push(dummy.matrix.clone());
      }
    }
    this.addInstancedBoxes(fenceBars, ironMat, false);
    this.addInstancedBoxes(fencePosts, ironMat, false);
  }

  private buildMasalSatosu(x: number, z: number) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xeae1cf, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd5c7ad, roughness: 0.82 });
    const plinthMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneQuayMap,
      bumpMap: this.textures.stoneQuayBump,
      bumpScale: 0.06,
      color: 0xd8d2c7,
      roughness: 0.86,
    });
    const spireMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b4d8f,
      roughness: 0.34,
      metalness: 0.18,
      clearcoat: 0.55,
    });
    const accentSpireMat = new THREE.MeshPhysicalMaterial({
      color: 0x2663a8,
      roughness: 0.36,
      metalness: 0.15,
      clearcoat: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.22, metalness: 0.92 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x2a4054,
      emissive: 0xffd584,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x4b2e1f, roughness: 0.8 });
    this.disposables.push(stoneMat, trimMat, plinthMat, spireMat, accentSpireMat, goldMat, winMat, gateMat);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3, rotY = 0) => {
      this.disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      m.rotation.y = rotY;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };

    // Tiered stone terrace & grand palace body
    add(new THREE.BoxGeometry(28, 1.4, 24), plinthMat, [0, 0.7, 0]);
    add(new THREE.BoxGeometry(22, 8.5, 17), stoneMat, [0, 5.65, 0]);
    add(new THREE.BoxGeometry(22.6, 0.65, 17.6), trimMat, [0, 10.0, 0]);

    // Upper central keep
    add(new THREE.BoxGeometry(12.5, 6.8, 10.5), stoneMat, [0, 13.3, -0.5]);
    add(new THREE.BoxGeometry(13.1, 0.6, 11.1), trimMat, [0, 16.8, -0.5]);

    // Helper for iconic fairy-tale turrets (cylinder shaft + corbel ring + royal-blue cone spire + gold finial)
    const addTower = (
      tx: number,
      tz: number,
      baseY: number,
      radius: number,
      shaftH: number,
      spireH: number,
      altBlue = false,
    ) => {
      add(new THREE.CylinderGeometry(radius * 0.94, radius, shaftH, 16), stoneMat, [tx, baseY + shaftH / 2, tz]);
      add(new THREE.CylinderGeometry(radius * 1.14, radius * 1.0, 0.75, 16), trimMat, [tx, baseY + shaftH, tz]);
      add(
        new THREE.ConeGeometry(radius * 1.24, spireH, 16),
        altBlue ? accentSpireMat : spireMat,
        [tx, baseY + shaftH + spireH / 2 + 0.25, tz],
      );
      add(new THREE.CylinderGeometry(0.05, 0.08, 1.4, 6), goldMat, [tx, baseY + shaftH + spireH + 0.85, tz]);
      add(new THREE.SphereGeometry(radius * 0.18 + 0.12, 8, 6), goldMat, [tx, baseY + shaftH + spireH + 0.35, tz]);

      // Warm arched windows around upper tower shaft
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2 + 0.35;
        add(
          new THREE.BoxGeometry(radius * 0.36, 1.35, 0.16),
          winMat,
          [tx + Math.sin(ang) * radius * 0.96, baseY + shaftH * 0.68, tz + Math.cos(ang) * radius * 0.96],
          ang,
        );
      }
    };

    // Central tallest fairy-tale spire (~29 m total!)
    addTower(0, -0.6, 16.8, 2.75, 6.2, 8.8, false);
    // Flanking upper keep spires (Galata / Topkapı inspired asymmetric cluster)
    addTower(-5.2, -4.6, 10.0, 1.75, 7.6, 6.6, true);
    addTower(5.4, -4.5, 10.0, 1.9, 8.4, 7.2, false);
    addTower(-5.0, 4.2, 10.0, 1.6, 6.5, 5.8, false);
    addTower(5.1, 4.4, 10.0, 1.7, 7.0, 6.2, true);

    // 4 Corner Bastion Towers
    addTower(-11.2, -8.6, 1.4, 2.35, 11.4, 6.8, false);
    addTower(11.2, -8.6, 1.4, 2.35, 11.4, 6.8, true);
    addTower(-11.2, 8.6, 1.4, 2.2, 10.2, 6.2, true);
    addTower(11.2, 8.6, 1.4, 2.2, 10.2, 6.2, false);

    // 6 Slender Outer Fairy-Tale Turrets
    addTower(-13.4, 0, 1.4, 1.35, 9.2, 5.4, false);
    addTower(13.4, 0, 1.4, 1.35, 9.8, 5.8, true);
    addTower(-4.5, -10.2, 1.4, 1.45, 9.6, 5.6, true);
    addTower(4.5, -10.2, 1.4, 1.45, 9.6, 5.6, false);
    addTower(-3.8, 9.8, 1.4, 1.3, 8.5, 4.8, false);
    addTower(3.8, 9.8, 1.4, 1.3, 8.5, 4.8, true);

    // Grand entrance gatehouse & arched oak portal
    add(new THREE.BoxGeometry(6.4, 6.8, 3.2), stoneMat, [0, 4.8, 9.2]);
    add(new THREE.ConeGeometry(4.4, 4.4, 4), spireMat, [0, 10.4, 9.2], Math.PI / 4);
    add(new THREE.BoxGeometry(2.8, 4.2, 0.4), gateMat, [0, 3.5, 10.75]);
    // Warm palace facade windows
    for (const wx of [-7.2, -3.6, 3.6, 7.2]) {
      add(new THREE.BoxGeometry(1.15, 2.2, 0.2), winMat, [wx, 6.2, 8.55]);
      add(new THREE.BoxGeometry(1.15, 2.2, 0.2), winMat, [wx, 6.2, -8.55]);
    }

    this.scene.add(group);
  }

  private buildTramStops(data: MapData) {
    const stops = (data.stops || []).slice(0, 40);
    if (!stops.length) return;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.4, metalness: 0.7 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe85a14, roughness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaad4e8,
      roughness: 0.1,
      transparent: true,
      opacity: 0.48,
      clearcoat: 1.0,
    });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x6f4a32, roughness: 0.8 });
    this.disposables.push(frameMat, orangeMat, glassMat, benchMat);

    const postGeo = new THREE.BoxGeometry(0.12, 2.75, 0.12);
    const roofGeo = new THREE.BoxGeometry(1.7, 0.14, 5.2);
    const backGeo = new THREE.BoxGeometry(0.06, 2.25, 4.9);
    const benchGeo = new THREE.BoxGeometry(0.45, 0.45, 3.2);
    const headerGeo = new THREE.BoxGeometry(0.16, 0.56, 3.4);
    const faceGeo = new THREE.PlaneGeometry(3.32, 0.52);
    this.disposables.push(postGeo, roofGeo, backGeo, benchGeo, headerGeo, faceGeo);

    for (const stop of stops) {
      // Align stop parallel to nearest tram track
      let yaw = 0;
      let best = Infinity;
      for (const t of data.trams) {
        const d = nearPath([stop.x, stop.z], t.points);
        if (d < best) {
          best = d;
          for (let i = 1; i < t.points.length; i++) {
            if (segmentDistance([stop.x, stop.z], t.points[i - 1], t.points[i]) <= d + 0.5) {
              yaw = Math.atan2(t.points[i][0] - t.points[i - 1][0], -(t.points[i][1] - t.points[i - 1][1]));
              break;
            }
          }
        }
      }
      const g = new THREE.Group();
      g.position.set(stop.x, 0.08+this.terrainHeight(stop.x,stop.z), stop.z);
      g.rotation.y = -yaw;

      for (const zz of [-2.4, 0, 2.4]) {
        const p = new THREE.Mesh(postGeo, frameMat);
        p.position.set(-0.7, 1.375, zz);
        p.castShadow = true;
        g.add(p);
      }
      const roof = new THREE.Mesh(roofGeo, frameMat);
      roof.position.set(0, 2.75, 0);
      roof.castShadow = true;
      g.add(roof);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 5.24), orangeMat);
      stripe.position.set(0, 2.86, 0);
      this.disposables.push(stripe.geometry);
      g.add(stripe);

      const back = new THREE.Mesh(backGeo, glassMat);
      back.position.set(-0.7, 1.35, 0);
      g.add(back);

      const bench = new THREE.Mesh(benchGeo, benchMat);
      bench.position.set(-0.35, 0.35, 0);
      g.add(bench);

      const tex = createTramStopTexture(stop.name);
      const signMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      });
      this.disposables.push(tex, signMat);

      const box = new THREE.Mesh(headerGeo, frameMat);
      box.position.set(0.75, 2.6, 0);
      g.add(box);

      const f1 = new THREE.Mesh(faceGeo, signMat);
      f1.position.set(0.84, 2.6, 0);
      f1.rotation.y = Math.PI / 2;
      g.add(f1);

      const f2 = new THREE.Mesh(faceGeo, signMat);
      f2.position.set(0.66, 2.6, 0);
      f2.rotation.y = -Math.PI / 2;
      g.add(f2);

      this.scene.add(g);
    }
  }

  private buildPorsukWaterfront(data: MapData) {

    const railMatrices: THREE.Matrix4[] = [];
    const postMatrices: THREE.Matrix4[] = [];
    const globeMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.6 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x8e242c, roughness: 0.8 });
    this.disposables.push(hullMat, trimMat, canopyMat);
    const hullGeo = new THREE.BoxGeometry(1.45, 0.48, 5.2);
    const cabinGeo = new THREE.BoxGeometry(1.15, 0.65, 2.4);
    this.disposables.push(hullGeo, cabinGeo);

    const kanlikavak = project(39.7693, 30.4958);
    for (const river of data.rivers) {
      const total = length(river.points);
      if (total < 20) continue;
      // Riverside wrought-iron railings & vintage globe lamps along Porsuk banks
      for (let d = 6; d < total - 6; d += 14) {
        const p = sample(river.points, d);
        if (sharedSpatial(data).roads.query(p.x,p.z,2.5).some(s=>s.road.bridge && segmentDistance([p.x,p.z],s.a,s.b)<s.road.width/2+2.5)) continue;
        const inKanlikavak = Math.hypot(p.x - kanlikavak[0], p.z - kanlikavak[1]) < 950;
        const off = river.width / 2 + (inKanlikavak ? 1.15 : 0.42);
        for (const side of [-1, 1]) {
          const lx = p.x + Math.cos(p.yaw) * off * side;
          const lz = p.z + Math.sin(p.yaw) * off * side;
          if(this.gondolaStops.some(station=>Math.hypot(lx-station.dock[0],lz-station.dock[1])<8))continue;
          if (this.blockedBuilding(lx, lz, 0.4, data.buildings)) continue;
          const groundY = this.terrainHeight(lx, lz);
          // Vintage Porsuk globe lamp pole
          dummy.position.set(lx, groundY + 1.85, lz);
          dummy.rotation.set(0, -p.yaw, 0);
          dummy.scale.set(0.09, 3.5, 0.09);
          dummy.updateMatrix();
          postMatrices.push(dummy.matrix.clone());

          dummy.position.set(lx, groundY + 3.72, lz);
          dummy.scale.set(0.32, 0.32, 0.32);
          dummy.updateMatrix();
          globeMatrices.push(dummy.matrix.clone());

          // Low railing bar only in urban center (Kanlıkavak has open natural green/snowy banks)
          if (!inKanlikavak) {
            dummy.position.set(lx, groundY + 0.92, lz);
            dummy.scale.set(0.06, 0.06, 6.2);
            dummy.updateMatrix();
            railMatrices.push(dummy.matrix.clone());
          }
        }

        // Moored Porsuk Gondola / Esbot sightseeing boats
        if (this.boats.length < 16 && d % 70 < 14 && river.width >= 10) {
          const bOff = (river.width / 2 - 2.2) * (this.boats.length % 2 ? 1 : -1);
          const bx = p.x + Math.cos(p.yaw) * bOff;
          const bz = p.z + Math.sin(p.yaw) * bOff;
          if(this.gondolaStops.some(station=>nearPath([bx,bz],station.route)<6))continue;
          const boat = new THREE.Group();
          boat.position.set(bx, -0.44, bz);
          boat.rotation.y = -p.yaw;
          const hull = new THREE.Mesh(hullGeo, hullMat);
          hull.castShadow = true;
          boat.add(hull);
          const cabin = new THREE.Mesh(cabinGeo, this.boats.length % 2 ? trimMat : canopyMat);
          cabin.position.y = 0.48;
          cabin.castShadow = true;
          boat.add(cabin);
          this.scene.add(boat);
          this.boats.push({ group: boat, baseY: -0.44, phase: this.boats.length * 1.3 });
        }
      }
    }

    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c2c34, roughness: 0.45, metalness: 0.72 });
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e2,
      emissive: 0xffd584,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    this.disposables.push(ironMat, globeMat);
    this.addInstancedBoxes(postMatrices, ironMat, true);
    this.addInstancedBoxes(railMatrices, ironMat, false);
    if (globeMatrices.length) {
      const sphereGeo = new THREE.SphereGeometry(0.5, 8, 6);
      const globes = new THREE.InstancedMesh(sphereGeo, globeMat, globeMatrices.length);
      for (let i = 0; i < globeMatrices.length; i++) globes.setMatrixAt(i, globeMatrices[i]);
      globes.instanceMatrix.needsUpdate = true;
      this.scene.add(globes);
      this.disposables.push(sphereGeo);
    }

    this.buildKanlikavakParkFeatures(data);
  }

  private buildKanlikavakParkFeatures(data: MapData) {
    // Authentic Kanlıkavak Parkı riverside landmarks: arched wooden pedestrian footbridges,
    // riverside timber benches facing Porsuk Çayı, and snow-dusted wooden park gazebos (kamelya).
    const kanlikavak = project(39.7693, 30.4958);
    const river = data.rivers.find(r => r.points.some(pt => Math.hypot(pt[0] - kanlikavak[0], pt[1] - kanlikavak[1]) < 450));
    if (!river) return;

    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c5335, roughness: 0.84 });
    const darkTimberMat = new THREE.MeshStandardMaterial({ color: 0x4a311f, roughness: 0.88 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x26343d, roughness: 0.45, metalness: 0.65 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf0f6fb, roughness: 0.88 });
    this.disposables.push(timberMat, darkTimberMat, steelMat, snowMat);

    const total = length(river.points);
    const bridgeTargetPositions: P[] = [
      [-1732, 608],
      [-1804, 764],
    ];

    // 1. Arched wooden-and-steel pedestrian footbridges spanning Porsuk Çayı in Kanlıkavak
    for (const [tx, tz] of bridgeTargetPositions) {
      let bestD = -1;
      let bestDist = Infinity;
      for (let d = 10; d < total - 10; d += 4) {
        const s = sample(river.points, d);
        const dist = Math.hypot(s.x - tx, s.z - tz);
        if (dist < bestDist) {
          bestDist = dist;
          bestD = d;
        }
      }
      if (bestD < 0 || bestDist > 60) continue;
      const p = sample(river.points, bestD);
      const span = river.width + 5.2;
      const width = 3.2;
      const archRise = 1.35;
      const baseY = this.terrainHeight(p.x, p.z) + 0.15;

      const bridge = new THREE.Group();
      bridge.position.set(p.x, baseY, p.z);
      // Local X crosses the river perpendicular to river tangent
      bridge.rotation.y = -p.yaw;

      const segs = 12;
      const segLen = span / segs;
      for (let i = 0; i < segs; i++) {
        const u0 = (i / segs) - 0.5;
        const u1 = ((i + 1) / segs) - 0.5;
        const um = (u0 + u1) / 2;
        const x = um * span;
        const y0 = Math.cos(u0 * Math.PI) * archRise;
        const y1 = Math.cos(u1 * Math.PI) * archRise;
        const ym = (y0 + y1) / 2;
        const slope = Math.atan2(y1 - y0, segLen);

        const plank = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 0.16, width), timberMat);
        plank.position.set(x, ym, 0);
        plank.rotation.z = slope;
        plank.castShadow = true;
        plank.receiveShadow = true;
        bridge.add(plank);

        const beam = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.1, 0.24, 0.18), steelMat);
        for (const side of [-1, 1]) {
          const b = beam.clone();
          b.position.set(x, ym - 0.16, side * (width / 2 - 0.2));
          b.rotation.z = slope;
          bridge.add(b);

          // Handrail top bar
          const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 0.08, 0.1), darkTimberMat);
          rail.position.set(x, ym + 1.02, side * (width / 2 - 0.08));
          rail.rotation.z = slope;
          bridge.add(rail);

          // Mid cable/bar
          const midRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 0.04, 0.04), steelMat);
          midRail.position.set(x, ym + 0.54, side * (width / 2 - 0.08));
          midRail.rotation.z = slope;
          bridge.add(midRail);
        }
      }
      // Vertical railing posts & bridge stone abutments
      for (let i = 0; i <= segs; i += 2) {
        const u = (i / segs) - 0.5;
        const x = u * span;
        const y = Math.cos(u * Math.PI) * archRise;
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), steelMat);
          post.position.set(x, y + 0.52, side * (width / 2 - 0.08));
          post.castShadow = true;
          bridge.add(post);
        }
      }
      for (const end of [-1, 1]) {
        const abutment = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, width + 0.4), darkTimberMat);
        abutment.position.set(end * (span / 2 + 0.2), -0.35, 0);
        bridge.add(abutment);
      }
      this.scene.add(bridge);
    }

    // 2. Wooden riverside benches & timber park gazebos (kamelyas) along Kanlıkavak banks
    let gazeboCount = 0;
    for (let d = 12; d < total - 12; d += 18) {
      const p = sample(river.points, d);
      if (Math.hypot(p.x - kanlikavak[0], p.z - kanlikavak[1]) > 700) continue;
      for (const side of [-1, 1]) {
        const bx = p.x + Math.cos(p.yaw) * (river.width / 2 + 3.4) * side;
        const bz = p.z + Math.sin(p.yaw) * (river.width / 2 + 3.4) * side;
        if (this.blockedBuilding(bx, bz, 1.4, data.buildings)) continue;
        if (sharedSpatial(data).roads.query(bx, bz, 1.8).some(s => segmentDistance([bx, bz], s.a, s.b) < s.road.width / 2 + 1.0)) continue;

        const by = this.terrainHeight(bx, bz);
        const bench = new THREE.Group();
        bench.position.set(bx, by, bz);
        // Face toward Porsuk river
        bench.rotation.y = Math.atan2(p.x - bx, p.z - bz);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.46), timberMat);
        seat.position.set(0, 0.46, 0);
        seat.castShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.42, 0.07), timberMat);
        back.position.set(0, 0.78, -0.22);
        back.rotation.x = -0.14;
        back.castShadow = true;
        bench.add(seat, back);
        for (const lx of [-0.68, 0.68]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.44), steelMat);
          leg.position.set(lx, 0.23, 0);
          bench.add(leg);
        }
        this.scene.add(bench);

        // Place a Kanlıkavak timber gazebo (kamelya) further back on the snowy lawn every ~90m
        if (d % 90 < 18 && side === 1 && gazeboCount < 8) {
          const gx = p.x + Math.cos(p.yaw) * (river.width / 2 + 13.5) * side;
          const gz = p.z + Math.sin(p.yaw) * (river.width / 2 + 13.5) * side;
          if (!this.blockedBuilding(gx, gz, 3.2, data.buildings) &&
              !sharedSpatial(data).roads.query(gx, gz, 3.0).some(s => segmentDistance([gx, gz], s.a, s.b) < s.road.width / 2 + 2.2)) {
            const gy = this.terrainHeight(gx, gz);
            const kamelya = new THREE.Group();
            kamelya.position.set(gx, gy, gz);
            kamelya.rotation.y = -p.yaw;
            const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 3.4), darkTimberMat);
            deck.position.y = 0.08;
            kamelya.add(deck);
            for (const cx of [-1.45, 1.45]) {
              for (const cz of [-1.45, 1.45]) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.14), darkTimberMat);
                post.position.set(cx, 1.35, cz);
                post.castShadow = true;
                kamelya.add(post);
              }
            }
            const roof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 1.25, 4), darkTimberMat);
            roof.position.y = 3.22;
            roof.rotation.y = Math.PI / 4;
            roof.castShadow = true;
            const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(2.62, 0.85, 4), snowMat);
            roofSnow.position.y = 3.44;
            roofSnow.rotation.y = Math.PI / 4;
            kamelya.add(roof, roofSnow);
            const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.9), timberMat);
            table.position.y = 0.52;
            kamelya.add(table);
            this.scene.add(kamelya);
            gazeboCount++;
          }
        }
      }
    }
  }

  private updateNearbySignage(px: number, pz: number) {
    if (Math.hypot(px - this.signRefreshPos[0], pz - this.signRefreshPos[1]) < 7) return;
    this.signRefreshPos = [px, pz];

    // 1. Closest 36 real OSM shops/cafes/landmarks within 175 m get crisp 512x128 illuminated 3D signboards
    const nearShops = this.shopMounts.query(px,pz,175)
      .map(m => ({ m, d: Math.hypot(m.x - px, m.z - pz) }))
      .filter(e => e.d < 175)
      .sort((a, b) => a.d - b.d)
      .slice(0, 36);
    const keepShopIds = new Set(nearShops.map(e => e.m.poi.id));

    for (const [id, group] of this.activeShopSigns) {
      group.visible = keepShopIds.has(id);
    }

    this.pendingShops=nearShops.map(e=>e.m).reverse();
    const nearStreets = this.streetMounts.query(px,pz,130)
      .map(m=>({m,d:Math.hypot(m.x-px,m.z-pz)}))
      .filter(e=>e.d<130).sort((a,b)=>a.d-b.d).slice(0,16);
    const keepStreetIds=new Set(nearStreets.map(e=>e.m.id));
    for(const [id,group] of this.activeStreetSigns) group.visible=keepStreetIds.has(id);
    this.pendingStreets=nearStreets.map(e=>e.m).reverse();
    this.evictSigns(this.activeShopSigns, keepShopIds, 72, px, pz);
    this.evictSigns(this.activeStreetSigns, keepStreetIds, 32, px, pz);
  }

  /** Keep a small cache of hidden signs and free the farthest ones beyond it. */
  private evictSigns<K>(signs: Map<K, THREE.Group>, keep: Set<K>, limit: number, px: number, pz: number) {
    if (signs.size <= limit) return;
    const far = [...signs].filter(([id]) => !keep.has(id))
      .sort(([, a], [, b]) => Math.hypot(b.position.x - px, b.position.z - pz) - Math.hypot(a.position.x - px, a.position.z - pz))
      .slice(0, signs.size - limit);
    for (const [id, group] of far) {
      signs.delete(id);
      this.disposeSign(group);
    }
  }

  private disposeSign(group: THREE.Group) {
    this.scene.remove(group);
    for (const resource of group.userData.resources as { dispose(): void }[]) resource.dispose();
    const { shopId, streetKey } = group.userData as { shopId?: number; streetKey?: string };
    if (shopId !== undefined) {
      this.shopSignTexCache.get(shopId)?.dispose();
      this.shopSignTexCache.delete(shopId);
    }
    // Street textures are shared by every post with the same name.
    if (streetKey !== undefined && ![...this.activeStreetSigns.values()].some(other => other !== group && other.userData.streetKey === streetKey)) {
      this.streetSignTexCache.get(streetKey)?.dispose();
      this.streetSignTexCache.delete(streetKey);
    }
  }

  // Limit new canvas textures and GPU uploads when entering a dense street.
  private streamSigns(){
    while(this.pendingShops.length){
      const m=this.pendingShops.pop()!;
      let group = this.activeShopSigns.get(m.poi.id);
      if (!group) {
        group = new THREE.Group();
        group.position.set(m.x, m.y+this.terrainHeight(m.x,m.z), m.z);
        group.rotation.y = m.yaw;

        let tex = this.shopSignTexCache.get(m.poi.id);
        if (!tex) {
          tex = createShopSignTexture(m.poi.name, m.poi.type);
          this.shopSignTexCache.set(m.poi.id, tex);
        }

        const style = turkishCategory(m.poi.type);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2329, roughness: 0.45, metalness: 0.6 });
        const faceMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.42,
          roughness: 0.32,
        });
        const frameGeo = new THREE.BoxGeometry(m.width + 0.14, m.height + 0.12, 0.18);
        const faceGeo = new THREE.PlaneGeometry(m.width, m.height);
        group.userData.shopId = m.poi.id;
        const resources: { dispose(): void }[] = [frameMat, faceMat, frameGeo, faceGeo];
        group.userData.resources = resources;

        const cabinet = new THREE.Mesh(frameGeo, frameMat);
        cabinet.castShadow = true;
        group.add(cabinet);

        const front = new THREE.Mesh(faceGeo, faceMat);
        front.position.z = 0.095;
        group.add(front);

        if (m.freestanding) {
          // Two-sided freestanding park/landmark totem
          const back = new THREE.Mesh(faceGeo, faceMat);
          back.position.z = -0.095;
          back.rotation.y = Math.PI;
          group.add(back);
          const legGeo = new THREE.BoxGeometry(0.12, m.y, 0.12);
          resources.push(legGeo);
          for (const sx of [-m.width * 0.36, m.width * 0.36]) {
            const leg = new THREE.Mesh(legGeo, frameMat);
            leg.position.set(sx, -m.y / 2, 0);
            leg.castShadow = true;
            group.add(leg);
          }
        } else {
          // Projecting colored shop awning below the signboard for street-level realism!
          const awningGeo = new THREE.BoxGeometry(m.width + 0.3, 0.12, 0.72);
          const awningMat = new THREE.MeshStandardMaterial({ color: style.bg, roughness: 0.82 });
          resources.push(awningGeo, awningMat);
          const awning = new THREE.Mesh(awningGeo, awningMat);
          awning.position.set(0, -m.height * 0.68, 0.28);
          awning.rotation.x = 0.22;
          awning.castShadow = true;
          group.add(awning);
        }

        this.scene.add(group);
        this.activeShopSigns.set(m.poi.id, group);
        break;
      }
      group.visible = true;
    }

    while(this.pendingStreets.length){
      const m=this.pendingStreets.pop()!;
      let group = this.activeStreetSigns.get(m.id);
      if (!group) {
        group = new THREE.Group();
        group.position.set(m.x, 0.06+this.terrainHeight(m.x,m.z), m.z);
        group.rotation.y = m.yaw;

        const texKey = `${m.isAvenue ? 'A' : 'S'}:${m.name}`;
        let tex = this.streetSignTexCache.get(texKey);
        if (!tex) {
          tex = createStreetSignTexture(m.name, m.isAvenue);
          this.streetSignTexCache.set(texKey, tex);
        }

        const postMat = new THREE.MeshStandardMaterial({ color: 0x263138, roughness: 0.45, metalness: 0.75 });
        const faceMat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.22,
          roughness: 0.4,
        });
        const postGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.95, 8);
        const plateGeo = new THREE.BoxGeometry(1.15, 0.34, 0.05);
        const faceGeo = new THREE.PlaneGeometry(1.12, 0.32);
        group.userData.streetKey = texKey;
        group.userData.resources = [postMat, faceMat, postGeo, plateGeo, faceGeo];

        const post = new THREE.Mesh(postGeo, postMat);
        post.position.y = 1.475;
        post.castShadow = true;
        group.add(post);

        const plate = new THREE.Mesh(plateGeo, postMat);
        plate.position.set(0.45, 2.75, 0);
        group.add(plate);

        const f1 = new THREE.Mesh(faceGeo, faceMat);
        f1.position.set(0.45, 2.75, 0.03);
        group.add(f1);

        const f2 = new THREE.Mesh(faceGeo, faceMat);
        f2.position.set(0.45, 2.75, -0.03);
        f2.rotation.y = Math.PI;
        group.add(f2);

        this.scene.add(group);
        this.activeStreetSigns.set(m.id, group);
        break;
      }
      group.visible = true;
    }
  }

  /** Projects real nearby Eskişehir landmarks, ESTRAM stops, parks, and shops onto screen coordinates. */
  projectLabels(px: number, pz: number): ProjectedLabel[] {
    const candidates: {
      key: string;
      name: string;
      badge: string;
      kind: ProjectedLabel['kind'];
      wx: number;
      wy: number;
      wz: number;
      distance: number;
      priority: number;
      poiId?: number;
      guideId?: string;
    }[] = [];

    // Famous Eskişehir Taste & Tourist Guide stops (high priority golden pins!)
    for (const placed of this.tasteStops?.placed || []) {
      const d = Math.hypot(placed.frontX - px, placed.frontZ - pz);
      if (d < (placed.stop.sight ? 150 : 460)) {
        candidates.push({
          key: 'taste-' + placed.stop.id,
          name: placed.stop.name,
          badge: '★ ' + placed.stop.category.toLocaleUpperCase('tr'),
          kind: 'taste',
          wx: placed.x,
          wy: 5.0,
          wz: placed.z,
          distance: Math.round(d),
          priority: 112 - d * 0.14,
          guideId: placed.stop.id,
        });
      }
    }

    // Major iconic Eskişehir landmarks (always visible within 650m so you know your orientation!)
    for (const lm of landmarks) {
      const [lx, lz] = project(lm.lat, lm.lon);
      const d = Math.hypot(lx - px, lz - pz);
      if (d < 700 && d > 12) {
        const wy = lm.id === 'sazova' ? 24 : 11;
        candidates.push({
          key: 'lm-' + lm.id,
          name: lm.name,
          badge: lm.id === 'sazova' ? 'SİMGE' : 'BÖLGE',
          kind: 'landmark',
          wx: lm.id === 'sazova' && this.castlePos ? this.castlePos[0] : lx,
          wy,
          wz: lm.id === 'sazova' && this.castlePos ? this.castlePos[1] : lz,
          distance: Math.round(d),
          priority: 100 - d * 0.05,
        });
      }
    }

    // Real OSM neighborhood/square names
    for (const pl of this.mapData.places || []) {
      const d = Math.hypot(pl.x - px, pl.z - pz);
      if (d < 450 && d > 15) {
        candidates.push({
          key: 'pl-' + pl.id,
          name: pl.name,
          badge: pl.type === 'square' ? 'MEYDAN' : 'MAHALLE',
          kind: 'landmark',
          wx: pl.x,
          wy: 13,
          wz: pl.z,
          distance: Math.round(d),
          priority: 72 - d * 0.08,
        });
      }
    }

    // Real OSM ESTRAM tram stops
    for (const st of this.mapData.stops || []) {
      const d = Math.hypot(st.x - px, st.z - pz);
      if (d < 220) {
        candidates.push({
          key: 'st-' + st.id,
          name: st.name,
          badge: 'ESTRAM',
          kind: 'stop',
          wx: st.x,
          wy: 4.5,
          wz: st.z,
          distance: Math.round(d),
          priority: 85 - d * 0.2,
        });
      }
    }

    // Dedicated models have their own signs, but still need selectable labels.
    for(const p of sharedSpatial(this.mapData).places.query(px,pz,240)){
      const height=p.id===6723756864?12:p.id===4937090319?3.5:p.id===207891035?13:0;
      if(!height)continue;
      const d=Math.hypot(p.x-px,p.z-pz);
      if(d<240)candidates.push({key:'poi-'+p.id,name:p.name,badge:p.type==='mall'?'AVM':'ANIT',
        kind:p.type==='mall'?'shop':'park',wx:p.x,wy:height,wz:p.z,distance:Math.round(d),
        priority:95-d*.25,poiId:p.id});
    }
    // Real nearby OSM shops, cafes, museums, parks (within 95m)
    for (const m of this.shopMounts.query(px,pz,240)) {
      const d = Math.hypot(m.x - px, m.z - pz);
      const maxD = m.poi.type === 'park' || m.poi.type === 'museum' || m.poi.type === 'attraction' ? 240 : 92;
      if (d < maxD) {
        const cat = turkishCategory(m.poi.type);
        candidates.push({
          key: 'poi-' + m.poi.id,
          name: m.poi.name,
          badge: cat.label,
          kind: m.poi.type === 'park' ? 'park' : 'shop',
          wx: m.x,
          wy: m.y + 1.15,
          wz: m.z,
          distance: Math.round(d),
          priority: (m.poi.type === 'park' ? 78 : 65) - d * 0.45,
          poiId: m.poi.id,
        });
      }
    }

    candidates.sort((a, b) => b.priority - a.priority);

    const out: ProjectedLabel[] = [];
    const vec = this.labelScratchVec;
    for (const c of candidates) {
      if (out.length >= 11) break;
      vec.set(c.wx, c.wy+this.terrainHeight(c.wx,c.wz), c.wz);
      vec.project(this.camera);
      // Behind camera or outside viewport margin
      if (vec.z >= 1 || vec.z < -1) continue;
      const sx = (vec.x * 0.5 + 0.5) * 100;
      const sy = (-vec.y * 0.5 + 0.5) * 100;
      if (sx < 8 || sx > 92 || sy < 12 || sy > 80) continue;
      // Prevent label overlaps on screen
      if (out.some(o => Math.abs(o.x - sx) < 13 && Math.abs(o.y - sy) < 6.5)) continue;
      const opacity =
        c.kind === 'shop'
          ? Math.max(0.45, 1 - c.distance / 110)
          : c.kind === 'taste'
            ? Math.max(0.7, 1 - c.distance / 520)
            : Math.max(0.55, 1 - c.distance / 780);
      out.push({
        key: c.key,
        name: c.name,
        badge: c.badge,
        kind: c.kind,
        distance: c.distance,
        x: Math.round(sx * 10) / 10,
        y: Math.round(sy * 10) / 10,
        opacity: Math.round(opacity * 100) / 100,
        poiId: c.poiId,
        guideId: c.guideId,
      });
    }
    return out;
  }

  private addInstancedBoxes(matrices: THREE.Matrix4[], mat: THREE.Material, castShadow: boolean) {
    if (!matrices.length) return;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) {
      const matrix=matrices[i];
      matrix.elements[13]+=this.terrainHeight(matrix.elements[12],matrix.elements[14]);
      inst.setMatrixAt(i,matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    this.scene.add(inst);
    this.disposables.push(geo);
  }

  private buildTrees(data: MapData) {
    // Two authentic Eskişehir winter tree species: snow-laden pines + tall Kanlıkavak poplars/planes ("kavak")!
    const pines: [number, number, number][] = [];
    const poplars: [number, number, number][] = [];
    const seen = new Set<string>();
    const hubs = landmarks.map(l => project(l.lat, l.lon));
    const kanlikavak = project(39.7693, 30.4958);
    const nearHub = (x: number, z: number) => Math.min(...hubs.map(([hx, hz]) => Math.hypot(x - hx, z - hz)));
    const hash = (x: number, z: number) => ((Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 43758.5453) % 1);
    const totalCount = () => pines.length + poplars.length;

    const tryAdd = (x: number, z: number, cellSize = 4.2, preferPoplar = false, maxTotal = 8000): boolean => {
      if (totalCount() >= maxTotal) return false;
      const cell = `${Math.round(x / cellSize)},${Math.round(z / cellSize)}`;
      if (seen.has(cell)) return false;
      if (this.blockedBuilding(x, z, 1.25, data.buildings)) return false;
      if (this.inWater(x, z, 0.9, data)) return false;
      if (sharedSpatial(data).roads.query(x,z,1.2).some(s => segmentDistance([x,z],s.a,s.b)<Math.max(s.road.width/2, 1.4)+0.8)) {
        return false;
      }
      seen.add(cell);
      const h = hash(x, z);
      const scale = 0.85 + h * 0.65;
      const isKanlikavak = Math.hypot(x - kanlikavak[0], z - kanlikavak[1]) < 950;
      const usePoplar = preferPoplar ? h < 0.74 : isKanlikavak ? h < 0.62 : h < 0.42;
      if (usePoplar) poplars.push([x, z, scale]);
      else pines.push([x, z, scale]);
      return true;
    };

    // 1. Dense Porsuk Riverbank poplar & pine corridor FIRST (never starved by city tree cap!)
    for (const river of data.rivers) {
      const len = length(river.points);
      for (let d = 4; d < len; d += 7.5) {
        const p = sample(river.points, d);
        const inKanlikavak = Math.hypot(p.x - kanlikavak[0], p.z - kanlikavak[1]) < 1050;
        const offsets = inKanlikavak
          ? [river.width / 2 + 2.6, river.width / 2 + 8.0, river.width / 2 + 15.0]
          : [river.width / 2 + 2.4];
        for (const off of offsets) {
          for (const side of [-1, 1]) {
            const tx = p.x + Math.cos(p.yaw) * off * side;
            const tz = p.z + Math.sin(p.yaw) * off * side;
            tryAdd(tx, tz, 4.0, true, 12000);
          }
        }
      }
    }

    // 2. Kanlıkavak & Sümer parks NEXT so Kanlıkavak is always lush with tall snow-laden poplars!
    const allParks = (data.parks || []).slice();
    const kanlikavakParks = allParks.filter(park => {
      const p0 = park[0];
      return p0 && Math.hypot(p0[0] - kanlikavak[0], p0[1] - kanlikavak[1]) < 1150;
    });
    const otherParks = allParks
      .filter(park => {
        const p0 = park[0];
        return p0 && Math.hypot(p0[0] - kanlikavak[0], p0[1] - kanlikavak[1]) >= 1150;
      })
      .sort((a, b) => nearHub(a[0][0], a[0][1]) - nearHub(b[0][0], b[0][1]))
      .slice(0, 110);

    const fillPoly = (poly: P[], step: number, cell: number, preferPoplar: boolean, perPolyCap: number, maxTotal: number, clearingChance: number) => {
      const ring = buildingOutline(poly);
      if (ring.length < 4) return;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const pt of ring) {
        minX = Math.min(minX, pt[0]);
        maxX = Math.max(maxX, pt[0]);
        minZ = Math.min(minZ, pt[1]);
        maxZ = Math.max(maxZ, pt[1]);
      }
      let added = 0;
      for (let x = minX + 3; x < maxX - 3 && added < perPolyCap; x += step) {
        for (let z = minZ + 3; z < maxZ - 3 && added < perPolyCap; z += step) {
          const jx = x + (hash(x, z) - 0.5) * (step * 0.52);
          const jz = z + (hash(z, x) - 0.5) * (step * 0.52);
          if (!inside([jx, jz], ring)) continue;
          if (clearingChance > 0 && hash(jx * 0.13, jz * 0.13) < clearingChance) continue;
          if (tryAdd(jx, jz, cell, preferPoplar, maxTotal)) added++;
        }
      }
    };

    for (const park of kanlikavakParks) {
      fillPoly(park, 7.6, 3.8, true, 360, 12000, 0.08);
    }

    // 3. ALL real OSM tree nodes & tree_row lines across the entire map (Kanlıkavak, Sazova, Merkez)
    for (const [x, z] of data.trees || []) {
      tryAdd(x, z, 3.2, false, 12000);
    }

    // 4. Other city parks (Sazova, Adalar, neighborhood parks)
    for (const park of otherParks) {
      fillPoly(park, 10.5, 4.5, false, 200, 12000, 0.24);
    }

    // 5. Real OSM woods / forests / groves (capped per polygon so no single forest starves the city)
    const sortedWoods = (data.woods || [])
      .slice()
      .sort((a, b) => nearHub(a[0][0], a[0][1]) - nearHub(b[0][0], b[0][1]));
    for (const wood of sortedWoods) {
      fillPoly(wood, 9.2, 4.2, false, 220, 12000, 0.05);
    }

    // 6. Boulevard & pedestrian promenade trees across all hubs
    const boulevards = data.roads
      .filter(r => r.name && length(r.points) > 45 && !r.bridge)
      .sort((a, p) => nearHub(a.points[0][0], a.points[0][1]) - nearHub(p.points[0][0], p.points[0][1]))
      .slice(0, 110);
    for (const road of boulevards) {
      const len = length(road.points);
      const off = road.width / 2 + 1.9;
      for (let d = 12; d < len; d += 22) {
        const p = sample(road.points, d);
        tryAdd(p.x + Math.cos(p.yaw) * off, p.z + Math.sin(p.yaw) * off, 5.0, false, 12000);
      }
    }

    const dummy = new THREE.Object3D();

    // Render Species A: Snow-laden Pines / Cedars
    if (pines.length) {
      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.7, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b30, roughness: 0.95 });
      const crownLowerGeo = new THREE.ConeGeometry(1.85, 3.3, 8);
      const crownUpperGeo = new THREE.ConeGeometry(1.32, 2.7, 8);
      const snowCapGeo = new THREE.ConeGeometry(1.36, 1.75, 8);
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d4637, roughness: 0.9 });
      const snowCrownMat = new THREE.MeshStandardMaterial({ color: 0xedf4fa, roughness: 0.86 });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);
      const lowers = new THREE.InstancedMesh(crownLowerGeo, foliageMat, pines.length);
      const uppers = new THREE.InstancedMesh(crownUpperGeo, foliageMat, pines.length);
      const caps = new THREE.InstancedMesh(snowCapGeo, snowCrownMat, pines.length);

      pines.forEach(([x, z, scale], i) => {
        const rot = (i * 1.618) % (Math.PI * 2);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.set(scale, scale, scale);

        dummy.position.set(x, this.terrainHeight(x,z)+1.35 * scale, z);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, this.terrainHeight(x,z)+3.4 * scale, z);
        dummy.updateMatrix();
        lowers.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, this.terrainHeight(x,z)+5.1 * scale, z);
        dummy.updateMatrix();
        uppers.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, this.terrainHeight(x,z)+5.85 * scale, z);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
      });

      for (const inst of [trunks, lowers, uppers, caps]) {
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = true;
        inst.receiveShadow = true;
        this.scene.add(inst);
      }
      this.disposables.push(trunkGeo, trunkMat, crownLowerGeo, crownUpperGeo, snowCapGeo, foliageMat, snowCrownMat);
    }

    // Render Species B: Tall Slender Eskişehir Poplars ("Kanlıkavak Kavakları") with pale silver bark & columnar winter crowns!
    if (poplars.length) {
      const pTrunkGeo = new THREE.CylinderGeometry(0.13, 0.28, 6.2, 7);
      const pTrunkMat = new THREE.MeshStandardMaterial({ color: 0x8e867c, roughness: 0.9 });
      const pCrownLowerGeo = new THREE.IcosahedronGeometry(1.45, 1);
      const pCrownUpperGeo = new THREE.IcosahedronGeometry(1.18, 1);
      const pSnowGeo = new THREE.IcosahedronGeometry(0.96, 1);
      const pCrownMat = new THREE.MeshStandardMaterial({ color: 0x4f634c, roughness: 0.92 });
      const pSnowMat = new THREE.MeshStandardMaterial({ color: 0xeef5fb, roughness: 0.85 });

      const pTrunks = new THREE.InstancedMesh(pTrunkGeo, pTrunkMat, poplars.length);
      const pLowerCrowns = new THREE.InstancedMesh(pCrownLowerGeo, pCrownMat, poplars.length);
      const pUpperCrowns = new THREE.InstancedMesh(pCrownUpperGeo, pCrownMat, poplars.length);
      const pSnows = new THREE.InstancedMesh(pSnowGeo, pSnowMat, poplars.length);

      poplars.forEach(([x, z, scale], i) => {
        const rot = (i * 2.399) % (Math.PI * 2);
        const tall = scale * 1.38;
        const baseY = this.terrainHeight(x, z);
        dummy.rotation.set(0, rot, 0);

        dummy.position.set(x, baseY + 3.1 * tall, z);
        dummy.scale.set(scale * 0.95, tall, scale * 0.95);
        dummy.updateMatrix();
        pTrunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 5.7 * tall, z);
        dummy.scale.set(scale * 0.88, tall * 1.65, scale * 0.88);
        dummy.updateMatrix();
        pLowerCrowns.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 7.9 * tall, z);
        dummy.scale.set(scale * 0.72, tall * 1.55, scale * 0.72);
        dummy.updateMatrix();
        pUpperCrowns.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 9.2 * tall, z);
        dummy.scale.set(scale * 0.66, tall * 0.82, scale * 0.66);
        dummy.updateMatrix();
        pSnows.setMatrixAt(i, dummy.matrix);
      });

      for (const inst of [pTrunks, pLowerCrowns, pUpperCrowns, pSnows]) {
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = true;
        inst.receiveShadow = true;
        this.scene.add(inst);
      }
      this.disposables.push(pTrunkGeo, pTrunkMat, pCrownLowerGeo, pCrownUpperGeo, pSnowGeo, pCrownMat, pSnowMat);
    }
  }

  private buildStreetFurniture(data: MapData) {
    const poles: THREE.Matrix4[] = [];
    const arms: THREE.Matrix4[] = [];
    const bulbs: THREE.Matrix4[] = [];
    const benches: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const hubs = landmarks.map(l => project(l.lat, l.lon));
    const nearHub = (x: number, z: number) => Math.min(...hubs.map(([hx, hz]) => Math.hypot(x - hx, z - hz)));
    const lampRoads = data.roads
      .filter(r => r.name && length(r.points) > 35 && !r.bridge)
      .sort((a, p) => nearHub(a.points[0][0], a.points[0][1]) - nearHub(p.points[0][0], p.points[0][1]))
      .slice(0, 140);
    for (const road of lampRoads) {
      const len = length(road.points);
      for (let d = 14; d < len; d += 38) {
        const p = sample(road.points, d);
        const off = road.width / 2 + 1.05;
        const x = p.x + Math.cos(p.yaw) * off;
        const z = p.z + Math.sin(p.yaw) * off;
        if (this.blockedBuilding(x, z, 0.35, data.buildings)) continue;
        if (this.inWater(x, z, 0.4, data)) continue;

        dummy.position.set(x, 3.3, z);
        dummy.rotation.set(0, -p.yaw, 0);
        dummy.scale.set(0.11, 6.6, 0.11);
        dummy.updateMatrix();
        poles.push(dummy.matrix.clone());

        // Arm extending inward over road
        const ax = x - Math.cos(p.yaw) * 0.55;
        const az = z - Math.sin(p.yaw) * 0.55;
        dummy.position.set(ax, 6.55, az);
        dummy.scale.set(1.2, 0.1, 0.14);
        dummy.updateMatrix();
        arms.push(dummy.matrix.clone());

        // Warm glowing lantern housing
        const bx = x - Math.cos(p.yaw) * 1.05;
        const bz = z - Math.sin(p.yaw) * 1.05;
        dummy.position.set(bx, 6.42, bz);
        dummy.scale.set(0.45, 0.12, 0.24);
        dummy.updateMatrix();
        bulbs.push(dummy.matrix.clone());

        if (road.type === 'pedestrian' && benches.length < 120) {
          dummy.position.set(x + Math.cos(p.yaw) * 0.5, 0.48, z + Math.sin(p.yaw) * 0.5);
          dummy.scale.set(0.55, 0.46, 1.65);
          dummy.updateMatrix();
          benches.push(dummy.matrix.clone());
        }
      }
    }

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x253038, roughness: 0.45, metalness: 0.7 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffc970,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x6b4730, roughness: 0.85 });
    this.disposables.push(poleMat, bulbMat, benchMat);
    this.addInstancedBoxes(poles, poleMat, true);
    this.addInstancedBoxes(arms, poleMat, false);
    this.addInstancedBoxes(bulbs, bulbMat, false);
    this.addInstancedBoxes(benches, benchMat, true);
  }

  private createContactShadow(w: number, d: number) {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.105;
    this.disposables.push(geo, mat);
    return mesh;
  }

  private getCarMeshData(color: V3, player: boolean) {
    const key = color.join(',') + '/' + player;
    const existing = this.carGeoCache.get(key);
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
        const wKey = (player && pivZ<0 ? Math.sign(px)+"/" : "") + `${pivZ.toFixed(2)}_${pivY.toFixed(2)}_${mat}`;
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
      // Orient mirrored panels and curved skins consistently with their outward normals.
      const indices:number[]=[];
      for(let i=0;i<p.length;i+=9){
        const a=new THREE.Vector3().fromArray(p,i), b=new THREE.Vector3().fromArray(p,i+3), d=new THREE.Vector3().fromArray(p,i+6);
        const reversed=b.sub(a).cross(d.sub(a)).dot(new THREE.Vector3().fromArray(n,i))<0;
        const j=i/3;
        indices.push(j,j+(reversed?2:1),j+(reversed?1:2));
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

    const packed = { body, wheels };
    this.carGeoCache.set(key, packed);
    return packed;
  }

  private carMaterial(matId: number): THREE.Material {
    if (matId === 2) {
      return new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.32,
        metalness: 0.28,
        envMapIntensity: .44,
        clearcoat: .55,
        clearcoatRoughness: 0.19,
        side: THREE.DoubleSide,
      });
    }
    if (matId === 3) {
      return new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.14,
        metalness: 0.28,
        envMapIntensity: .26,
        clearcoat: .38,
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
      return new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide});
    }
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: matId === 4 ? 0.88 : 0.65,
      side: THREE.DoubleSide,
    });
  }

  private getOrCreateCar(car: RenderCar): CarInstance {
    const existing = this.carPool.get(car.id);
    if (existing) return existing;

    if (car.player && car.model === 'tofas') {
      const tofas = buildTofasExterior();
      this.disposables.push(...tofas.disposables);
      const shadow = this.createContactShadow(2.7, 5.1);
      tofas.root.add(shadow);
      this.scene.add(tofas.root);
      const inst: CarInstance = { root: tofas.root, wheels: tofas.wheels, shadow, brake: tofas.brake };
      this.carPool.set(car.id, inst);
      return inst;
    }

    const data = this.getCarMeshData(car.color, car.player);
    const root = new THREE.Group();
    const wheels: THREE.Mesh[] = [];

    let brake:THREE.MeshBasicMaterial|undefined;
    for (const [matId, geo] of data.body) {
      const mat = this.carMaterial(matId);
      if(matId===7 && mat instanceof THREE.MeshBasicMaterial)brake=mat;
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
      if(car.player && w.pivot[0]<0){
        const cx=Math.sign(w.geo.getAttribute('position').getX(0))*.976;
        // Pivot the complete wheel at its own hub, independently of axle spin.
        if(!w.geo.userData.centered){w.geo.translate(-cx,0,0);w.geo.userData.centered=true;}
        mesh.position.x=cx;
        mesh.rotation.order='YXZ';
      }
      mesh.position.y=w.pivot[1];mesh.position.z=w.pivot[0];
      mesh.castShadow = true;
      root.add(mesh);
      wheels.push(mesh);
    }

    if(car.player){
      const c=document.createElement('canvas');c.width=384;c.height=86;
      const ctx=c.getContext('2d')!;
      ctx.fillStyle='#11191f';ctx.fillRect(0,0,384,86);
      ctx.fillStyle='#edf1ec';ctx.fillRect(5,5,374,76);
      ctx.fillStyle='#1647ac';ctx.fillRect(5,5,42,76);
      ctx.fillStyle='white';ctx.font='bold 22px Arial';ctx.fillText('TR',11,69);
      ctx.fillStyle='#09131d';ctx.font='bold 60px Arial';ctx.textAlign='center';ctx.fillText('26 ESK 77',212,65,309);
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
      const geo=new THREE.PlaneGeometry(.68,.152),mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
      const plate=new THREE.Mesh(geo,mat);plate.position.set(0,.564,2.285);root.add(plate);
      this.disposables.push(geo,mat,tex);
    }
    const shadow = this.createContactShadow(3.1, 5.4);
    root.add(shadow);
    let lod:THREE.LOD|undefined;
    if(!car.player){
      const detailed=new THREE.Group();while(root.children.length)detailed.add(root.children[0]);
      if(!this.npcSimpleBodyGeo){this.npcSimpleBodyGeo=new THREE.BoxGeometry(2.2,.7,4.4);this.npcSimpleCabGeo=new THREE.BoxGeometry(1.8,.55,2.2);this.npcSimpleGlassMat=new THREE.MeshLambertMaterial({color:0x233c4a});this.disposables.push(this.npcSimpleBodyGeo,this.npcSimpleCabGeo,this.npcSimpleGlassMat);}
      const simple=new THREE.Group(),bodyMat=new THREE.MeshLambertMaterial({color:new THREE.Color(...car.color)});
      const body=new THREE.Mesh(this.npcSimpleBodyGeo,bodyMat),cab=new THREE.Mesh(this.npcSimpleCabGeo!,this.npcSimpleGlassMat!);
      body.position.y=.7;cab.position.set(0,1.27,.1);simple.add(body,cab);lod=new THREE.LOD();lod.addLevel(detailed,0);lod.addLevel(simple,110);root.add(lod);this.disposables.push(bodyMat);
    }
    this.scene.add(root);

    const inst:CarInstance = { root, wheels, shadow, lod, brake };
    this.carPool.set(car.id, inst);
    return inst;
  }

  private buildTram() {
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xecf0f1, roughness: 0.28, clearcoat: 0.6 });
    const stripeMat = new THREE.MeshPhysicalMaterial({ color: 0xe85a14, roughness: 0.3, clearcoat: 0.5 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x102430, roughness: 0.08, metalness: 0.15, clearcoat: 1.0 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.85 });
    const bogieMat = new THREE.MeshStandardMaterial({ color: 0x1e2428, roughness: 0.85 });
    this.disposables.push(bodyMat, stripeMat, glassMat, roofMat, bogieMat);

    const bodyGeo = new THREE.BoxGeometry(2.3, 2.7, 5.25);
    const glassGeo = new THREE.BoxGeometry(2.34, 1.18, 5.12);
    const stripeGeo = new THREE.BoxGeometry(2.36, 0.46, 5.26);
    const roofGeo = new THREE.BoxGeometry(2.4, 0.22, 5.36);
    const pillarGeo = new THREE.BoxGeometry(2.38, 1.82, 0.15);
    const bogieGeo = new THREE.BoxGeometry(2.1, 0.45, 4.7);
    const lightGeo = new THREE.BoxGeometry(1.75, 0.18, 0.06);
    this.disposables.push(bodyGeo, glassGeo, stripeGeo, roofGeo, pillarGeo, bogieGeo, lightGeo);

    for (let j = 0; j < 5; j++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 1.55;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.y = 2.22;
      g.add(glass);

      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.y = 1.15;
      g.add(stripe);

      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = 3.01;
      g.add(roof);

      for (const zz of [-1.65, 1.65]) {
        const pil = new THREE.Mesh(pillarGeo, stripeMat);
        pil.position.set(0, 2.05, zz);
        g.add(pil);
      }

      const bogie = new THREE.Mesh(bogieGeo, bogieMat);
      bogie.position.y = 0.35;
      g.add(bogie);

      const frontLight = new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xffeaa0, emissiveIntensity: 1.5 });
      const backLight = new THREE.MeshStandardMaterial({ color: 0xd91c1c, emissive: 0xd91c1c, emissiveIntensity: 1.2 });
      this.disposables.push(frontLight, backLight);

      const fl = new THREE.Mesh(lightGeo, frontLight);
      fl.position.set(0, 1.45, -2.65);
      fl.visible = j === 4;
      g.add(fl);

      const bl = new THREE.Mesh(lightGeo, backLight);
      bl.position.set(0, 1.45, 2.65);
      bl.visible = j === 0;
      g.add(bl);

      g.add(this.createContactShadow(2.9, 5.6));
      this.tramGroup.add(g);
      this.tramCars.push({ group: g, frontLight, backLight });
    }
  }

  private buildGondolaModels() {
    const boat=new THREE.Group();
    const hull=new THREE.MeshStandardMaterial({color:0x262324,roughness:.46,metalness:.12});
    const timber=new THREE.MeshStandardMaterial({color:0x785035,roughness:.82});
    const cushion=new THREE.MeshStandardMaterial({color:0xa6283c,roughness:.9});
    const brass=new THREE.MeshStandardMaterial({color:0xc99844,roughness:.32,metalness:.64});
    const shape=new THREE.Shape();
    shape.moveTo(0,-2.65);
    shape.bezierCurveTo(.44,-2.15,.79,-1.34,.79,0);
    shape.bezierCurveTo(.79,1.45,.40,2.10,0,2.53);
    shape.bezierCurveTo(-.48,2.05,-.79,1.38,-.79,0);
    shape.bezierCurveTo(-.79,-1.34,-.44,-2.15,0,-2.65);
    const shell=new THREE.ExtrudeGeometry(shape,{depth:.32,bevelEnabled:true,bevelThickness:.065,bevelSize:.025,bevelSegments:1,curveSegments:4,steps:1});
    shell.rotateX(Math.PI/2);
    const body=new THREE.Mesh(shell,hull);
    body.position.y=.31;
    boat.add(body);
    const cube=new THREE.BoxGeometry(1,1,1);
    this.disposables.push(hull,timber,cushion,brass,shell,cube);
    const box=(parent:THREE.Group,mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>{
      const mesh=new THREE.Mesh(cube,mat);
      mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
      parent.add(mesh);
      return mesh;
    };
    box(boat,timber,0,.39,.03,1.20,.075,3.10);
    box(boat,cushion,0,.48,.20,1.03,.13,.56);
    box(boat,cushion,0,.69,.49,1.03,.40,.11);
    box(boat,timber,0,.50,-1.2,.98,.10,.21);
    box(boat,timber,0,.51,1.43,.95,.10,.25);
    for(const side of [-1,1]){
      box(boat,brass,side*.72,.39,0,.035,.035,2.15);
      box(boat,timber,side*.72,.46,.05,.09,.16,2.22);
    }
    box(boat,brass,0,.55,-2.15,.09,.46,.12).rotation.x=-.43;
    box(boat,timber,.89,.56,1.08,.06,.08,2.7).rotation.y=.20;

    for(const station of this.gondolaStops){
      const idle=gondolaPose(0,station), model=boat.clone();
      model.position.set(idle.x,.045,idle.z);
      model.rotation.y=-idle.yaw;
      const [x,z]=station.dock;
      const mooring=new THREE.Group();
      const angle=Math.atan2(idle.x-x,idle.z-z);
      const reach=Math.max(1.5,Math.hypot(idle.x-x,idle.z-z)-1.0);
      mooring.position.set(x,.025,z);
      mooring.rotation.y=angle;
      box(mooring,timber,0,.075,reach/2,1.8,.15,reach);
      for(let i=.25;i<reach;i+=.42)box(mooring,hull,0,.154,i,1.8,.012,.028);
      for(const side of [-.9,.9])box(mooring,hull,side,.25,reach-.28,.11,.56,.11);
      this.gondolaModels.set(station.id,{boat:model,pier:mooring});
      this.scene.add(model,mooring);
    }
  }

  private buildSled(): THREE.Group {
    const root = new THREE.Group();
    const timber = new THREE.MeshStandardMaterial({color:0x923528,roughness:.74});
    const seat = new THREE.MeshStandardMaterial({color:0xce7242,roughness:.68});
    const metal = new THREE.MeshStandardMaterial({color:0x3c5561,roughness:.3,metalness:.55});
    const cube = new THREE.BoxGeometry(1,1,1);
    this.disposables.push(cube,timber,seat,metal);
    const part=(mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>{
      const mesh=new THREE.Mesh(cube,mat);
      mesh.position.set(x,y,z);
      mesh.scale.set(w,h,d);
      mesh.rotation.x=angle;
      root.add(mesh);
    };
    for(const x of [-.34,.34]){
      part(metal,x,.068,.12,.10,.08,1.35);
      part(metal,x,.14,-.62,.10,.08,.31,.45);
      part(timber,x,.22,.14,.10,.25,1.16);
    }
    for(let i=0;i<5;i++)part(i%2?timber:seat,0,.34,.49-i*.21,.79,.085,.18);
    part(timber,0,.31,-.56,.84,.085,.12);
    const sprayGeo = new THREE.SphereGeometry(0.09, 6, 5);
    const sprayMat = new THREE.MeshBasicMaterial({ color: 0xf6fbff, transparent: true, opacity: 0.62, depthWrite: false });
    this.disposables.push(sprayGeo, sprayMat);
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(sprayGeo, sprayMat);
      puff.visible = false;
      root.add(puff);
      this.sledSpray.push(puff);
    }
    root.visible=false;
    return root;
  }

  private buildSledTracks(): THREE.InstancedMesh {
    const geo = new THREE.BoxGeometry(0.11, 0.022, 0.56);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xb7cadc,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.disposables.push(geo, mat);
    const inst = new THREE.InstancedMesh(geo, mat, 220);
    inst.count = 0;
    inst.frustumCulled = false;
    inst.receiveShadow = true;
    return inst;
  }

  private buildWoman(): WomanInstance {
    const root = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x6b223b, roughness: 0.78 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x222936, roughness: 0.85 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1a1618, roughness: 0.55 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd4b183, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99679, roughness: 0.68 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x26150c, roughness: 0.72 });
    this.disposables.push(coatMat, pantMat, bootMat, scarfMat, skinMat, hairMat);

    const sphere = new THREE.SphereGeometry(1, 14, 10);
    this.disposables.push(sphere);

    const addPart = (parent: THREE.Object3D, mat: THREE.Material, pos: V3, scale: V3) => {
      const m = new THREE.Mesh(sphere, mat);
      m.position.set(...pos);
      m.scale.set(...scale);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // Torso, flared winter coat & scarf
    addPart(root, coatMat, [0, 1.21, 0], [0.24, 0.24, 0.16]);
    addPart(root, coatMat, [0, 0.98, 0], [0.22, 0.28, 0.16]);
    addPart(root, coatMat, [0, 0.78, 0.015], [0.27, 0.17, 0.19]);
    addPart(root, scarfMat, [0, 1.4, 0], [0.13, 0.075, 0.13]);
    addPart(root, scarfMat, [0.06, 1.26, -0.15], [0.055, 0.17, 0.04]);

    // Head & layered hair
    addPart(root, skinMat, [0, 1.64, 0], [0.15, 0.19, 0.145]);
    addPart(root, hairMat, [0, 1.78, 0.025], [0.17, 0.1, 0.155]);
    addPart(root, hairMat, [0, 1.54, 0.11], [0.165, 0.24, 0.09]);
    addPart(root, hairMat, [-0.14, 1.58, 0.02], [0.045, 0.18, 0.095]);
    addPart(root, hairMat, [0.14, 1.58, 0.02], [0.045, 0.18, 0.095]);
    addPart(root, hairMat, [0, 1.51, 0.2], [0.065, 0.18, 0.07]);

    // Articulated legs
    const makeLeg = (sx: number) => {
      const g = new THREE.Group();
      g.position.set(sx * 0.11, 0.68, 0);
      addPart(g, pantMat, [0, -0.26, 0], [0.08, 0.3, 0.09]);
      addPart(g, bootMat, [0, -0.56, -0.04], [0.095, 0.11, 0.16]);
      root.add(g);
      return g;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    // Articulated arms
    const makeArm = (sx: number) => {
      const g = new THREE.Group();
      g.position.set(sx * 0.29, 1.32, 0);
      addPart(g, coatMat, [0, -0.23, 0], [0.072, 0.26, 0.08]);
      addPart(g, bootMat, [0, -0.49, 0], [0.06, 0.075, 0.065]);
      root.add(g);
      return g;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    const shadow = this.createContactShadow(0.95, 0.95);
    root.add(shadow);

    return { root, leftLeg, rightLeg, leftArm, rightArm, shadow };
  }

  private buildPedestrian(): PedInstance {
    const root = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x334d66, roughness: 0.85 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.88 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc29072, roughness: 0.7 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.88 });
    this.disposables.push(coatMat, legMat, skinMat, hatMat);

    const torsoGeo = new THREE.BoxGeometry(0.48, 0.65, 0.28);
    const limbGeo = new THREE.BoxGeometry(0.16, 0.62, 0.18);
    const headGeo = new THREE.SphereGeometry(0.16, 10, 8);
    this.disposables.push(torsoGeo, limbGeo, headGeo);

    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    root.add(torso);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.63;
    head.castShadow = true;
    root.add(head);

    const hat = new THREE.Mesh(headGeo, hatMat);
    hat.position.y = 1.74;
    hat.scale.set(1.06, 0.65, 1.06);
    root.add(hat);

    const leftLeg = new THREE.Mesh(limbGeo, legMat);
    leftLeg.position.set(-0.13, 0.36, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(limbGeo, legMat);
    rightLeg.position.set(0.13, 0.36, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);

    const leftArm = new THREE.Mesh(limbGeo, coatMat);
    leftArm.position.set(-0.34, 1.02, 0);
    leftArm.scale.set(0.85, 0.88, 0.85);
    root.add(leftArm);

    const rightArm = new THREE.Mesh(limbGeo, coatMat);
    rightArm.position.set(0.34, 1.02, 0);
    rightArm.scale.set(0.85, 0.88, 0.85);
    root.add(rightArm);

    const shadow = this.createContactShadow(0.85, 0.85);
    root.add(shadow);
    this.scene.add(root);

    return { root, leftLeg, rightLeg, leftArm, rightArm, coatMat, shadow };
  }

  private buildCat() {
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0xc96c24, roughness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x5eff96, emissive: 0x4ae880, emissiveIntensity: 0.8 });
    this.disposables.push(fur, eyeMat);

    const bodyGeo = new THREE.BoxGeometry(0.3, 0.36, 0.52);
    const headGeo = new THREE.BoxGeometry(0.32, 0.28, 0.3);
    const earGeo = new THREE.ConeGeometry(0.06, 0.14, 4);
    const tailGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.45, 6);
    const eyeGeo = new THREE.BoxGeometry(0.05, 0.05, 0.03);
    this.disposables.push(bodyGeo, headGeo, earGeo, tailGeo, eyeGeo);

    const body = new THREE.Mesh(bodyGeo, fur);
    body.position.set(0, 0.22, 0);
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(headGeo, fur);
    head.position.set(0, 0.48, -0.2);
    head.castShadow = true;
    g.add(head);

    for (const sx of [-0.1, 0.1]) {
      const ear = new THREE.Mesh(earGeo, fur);
      ear.position.set(sx, 0.67, -0.19);
      g.add(ear);
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx, 0.51, -0.35);
      g.add(eye);
    }

    const tail = new THREE.Mesh(tailGeo, fur);
    tail.position.set(0, 0.3, 0.36);
    tail.rotation.x = 0.65;
    g.add(tail);

    g.add(this.createContactShadow(0.65, 0.75));
    return g;
  }

  private buildBeacon(hex: number, scale: number) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const octGeo = new THREE.OctahedronGeometry(0.36 * scale);
    const ringGeo = new THREE.TorusGeometry(0.55 * scale, 0.05 * scale, 8, 24);
    this.disposables.push(mat, octGeo, ringGeo);

    const oct = new THREE.Mesh(octGeo, mat);
    g.add(oct);
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    return g;
  }

  private buildSnowLayer(count:number,span:number,height:number,size:number,opacity:number,fallSpeed:number,windX:number,windZ:number) {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * span;
      positions[i * 3 + 1] = Math.random() * height;
      positions[i * 3 + 2] = (Math.random() - 0.5) * span;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.snowflake,
      color: 0xffffff,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const volume={value:new THREE.Vector2(span,height)};
    const velocity={value:new THREE.Vector3(windX,-fallSpeed,windZ)};
    // Keep standard point sizing, texture blending and fog. Move only the particle positions on the GPU.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.snowClock=this.snowClock;
      shader.uniforms.snowVolume=volume;
      shader.uniforms.snowVelocity=velocity;
      shader.vertexShader=`
        uniform float snowClock;
        uniform vec2 snowVolume;
        uniform vec3 snowVelocity;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        float phase=float(gl_VertexID)*2.1;
        vec3 drift=position+snowClock*snowVelocity;
        drift.x+=sin(snowClock*1.15+phase)*1.1;
        drift.z+=cos(snowClock*.95+phase)*1.1;
        vec3 sizeOfVolume=snowVolume.xyx;
        vec3 volumeOrigin=cameraPosition-vec3(snowVolume.x*.5,4.0,snowVolume.x*.5);
        volumeOrigin.y=max(.15,volumeOrigin.y);
        vec3 transformed=volumeOrigin+mod(drift-volumeOrigin,sizeOfVolume);
      `);
    };
    this.disposables.push(geo, mat);
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return points;
  }

  private updateRouteMesh(points: P[] | null) {
    const key = points ? `${points.length}:${points[0]?.join(',')}:${points[points.length - 1]?.join(',')}` : '';
    if (key === this.routeKey) return;
    this.routeKey = key;
    if (this.routeLine) {
      this.scene.remove(this.routeLine);
      this.routeLine.geometry.dispose();
      (this.routeLine.material as THREE.Material).dispose();
      this.routeLine = null;
    }
    if (!points || points.length < 2) return;
    const b = new GeoBuilder();
    const line=this.mapData.terrain?points.flatMap((p,i)=>{
      const q=points[i+1];
      if(!q)return [p];
      const count=Math.max(1,Math.ceil(distance(p,q)/5));
      return Array.from({length:count},(_,j):P=>[p[0]+(q[0]-p[0])*j/count,p[1]+(q[1]-p[1])*j/count]);
    }):points;
    addRoadRibbon(b, line, 0.36, 0.3, 1, 2);
    const geo = b.toGeometry();
    if (!geo) return;
    if(this.mapData.terrain){
      const vertices=geo.getAttribute('position');
      for(let i=0;i<vertices.count;i++){
        vertices.setY(i,vertices.getY(i)+this.terrainHeight(vertices.getX(i),vertices.getZ(i)));
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0ec4cc,
      emissive: 0x09a8b0,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    this.routeLine = new THREE.Mesh(geo, mat);
    this.scene.add(this.routeLine);
  }

  private updateRaceGate(gate:RenderFrameState['raceGate']) {
    if(!gate){if(this.raceGate)this.raceGate.visible=false;return;}
    if(!this.raceGate){
      const group=new THREE.Group(),material=new THREE.MeshStandardMaterial({color:0xffce58,emissive:0xd88c13,emissiveIntensity:.55,metalness:.4,roughness:.3});
      const archGeo=new THREE.TorusGeometry(3.3,.1,8,48,Math.PI),postGeo=new THREE.CylinderGeometry(.1,.1,1.2,10);
      const arch=new THREE.Mesh(archGeo,material);arch.position.y=1.2;group.add(arch);
      for(const x of [-3.3,3.3]){const post=new THREE.Mesh(postGeo,material);post.position.set(x,.6,0);group.add(post);}
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;this.raceGateTexture=new THREE.CanvasTexture(canvas);this.raceGateTexture.colorSpace=THREE.SRGBColorSpace;
      const spriteMat=new THREE.SpriteMaterial({map:this.raceGateTexture,depthTest:false}),sprite=new THREE.Sprite(spriteMat);sprite.position.y=5.2;sprite.scale.set(3.1,1.16,1);group.add(sprite);
      this.disposables.push(material,archGeo,postGeo,this.raceGateTexture,spriteMat);this.scene.add(group);this.raceGate=group;
    }
    this.raceGate.visible=true;this.raceGate.position.set(gate.x,gate.y+.12,gate.z);this.raceGate.rotation.y=-gate.yaw;
    const key=gate.index+'/'+gate.total;if(key!==this.raceGateKey){this.raceGateKey=key;const canvas=this.raceGateTexture!.image as HTMLCanvasElement,g=canvas.getContext('2d')!;g.clearRect(0,0,256,96);g.fillStyle='#102336e8';g.fillRect(0,0,256,96);g.strokeStyle='#ffce58';g.lineWidth=5;g.strokeRect(3,3,250,90);g.fillStyle='#ffdf8d';g.textAlign='center';g.font='bold 51px Arial';g.fillText(key,128,66);this.raceGateTexture!.needsUpdate=true;}
  }

  private localWorldHidden = false;
  /** Photorealistic tiles replace the OSM scenery; drawing both makes them intersect. */
  private applyGoogleOverlay() {
    if (this.googleTiles?.group.visible) {
      this.localWorldHidden = true;
      for (const { object } of this.staticCells) object.visible = false;
      for (const group of this.activeShopSigns.values()) group.visible = false;
      for (const group of this.activeStreetSigns.values()) group.visible = false;
    } else if (this.localWorldHidden) {
      this.localWorldHidden = false;
      for (const cell of this.staticCells) cell.object.visible = cell.visible !== false;
      this.signRefreshPos = [1e9, 1e9];
    }
  }

  private updateJet(state: RenderFrameState) {
    const cycle=Math.floor(state.clock/52), elapsed=state.clock%52-8;
    this.jet.visible=elapsed>=0&&elapsed<14;
    if(this.jet.visible){
      if(this.jetPass?.cycle!==cycle){
        const {playerX,playerZ,playerYaw,eye}=state;
        const sin=Math.sin(playerYaw),cos=Math.cos(playerYaw),direction=cycle%2?-1:1;
        this.jetPass={cycle,x:playerX+sin*300,y:eye[1]+112,z:playerZ-cos*300,
          dx:cos*direction,dz:sin*direction};
      }
      const {x,y,z,dx,dz}=this.jetPass;
      const travel=(elapsed/14-.5)*1240;
      this.jet.position.set(x+dx*travel,y,z+dz*travel);
      this.jet.rotation.y=-Math.atan2(dz,dx);
    }
  }

  render(state: RenderFrameState) {
    const canvas = this.renderer.domElement;
    this.updateJet(state);
    const now=performance.now();if(this.frameAt){const sample=Math.min(100,Math.max(0,now-this.frameAt));this.frameMs=this.frameMs*.9+sample*.1;}this.frameAt=now;
    if(this.reelsCapture){this.resolutionScale=1.0;}
    else if(now-this.autoAt>650){if(this.frameMs>23)this.resolutionScale=Math.max(.56,this.resolutionScale-.075);else if(this.frameMs<17.5)this.resolutionScale=Math.min(.92,this.resolutionScale+.012);this.autoAt=now;}
    const mobile=this.mobileQuery.matches;
    const qualityDpr=this.reelsCapture?2.0:mobile?[.68,.82,.98][state.quality]||.82:[.72,.84,Math.min(1.15,window.devicePixelRatio||1)][state.quality]||.84;
    const dpr = qualityDpr*this.resolutionScale;
    const w = Math.max(1, canvas.clientWidth || 1280);
    const h = Math.max(1, canvas.clientHeight || 720);
    if (w!==this.viewportWidth || h!==this.viewportHeight || dpr!==this.viewportRatio) {
      this.viewportWidth=w;this.viewportHeight=h;this.viewportRatio=dpr;
      this.renderer.setDrawingBufferSize(w,h,dpr);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    if (state.quality !== this.lastQuality) {
      this.lastQuality = state.quality;
      const shadowSize = 1024;
      this.renderer.shadowMap.enabled=state.quality===2;this.sun.castShadow=state.quality===2;
      if (this.sun.shadow.mapSize.x !== shadowSize) {
        this.sun.shadow.mapSize.set(shadowSize, shadowSize);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
      this.snowNearPoints.visible = true;
      this.snowFarPoints.visible = true;
      this.snowNearPoints.geometry.setDrawRange(0,[240,440,840][state.quality]||440);
      this.snowFarPoints.geometry.setDrawRange(0,[310,560,1060][state.quality]||560);
      if(this.scene.fog instanceof THREE.FogExp2)this.scene.fog.density=[.0065,.0045,.0028][state.quality]||.0045;
      this.camera.far=1800;this.camera.updateProjectionMatrix();
      this.cullX=Infinity;
    }
    const clockMs = this.reelsCapture ? state.clock * 1000 : now;
    const baseCull=mobile?[275,340,420][state.quality]||340:[235,350,560][state.quality]||350;
    const cullRadius=state.evening?Math.min(baseCull,340):baseCull;
    const moved=Math.hypot(state.playerX-this.cullX,state.playerZ-this.cullZ);
    if(cullRadius!==this.cullRadius||moved>12||(moved>0&&clockMs-this.cullAt>160)){
      updateCellVisibility(this.staticCells,state.playerX,state.playerZ,cullRadius,this.scene);
      this.cullX=state.playerX;this.cullZ=state.playerZ;this.cullAt=clockMs;this.cullRadius=cullRadius;
    }

    // Camera
    this.camera.position.set(state.eye[0], state.eye[1], state.eye[2]);
    this.camera.lookAt(state.target[0], state.target[1], state.target[2]);
    if (this.googleTiles) this.updateGoogle(now,state.playerX,state.playerZ);

    const inTelescope = (state.telescopeZoom || 1) > 1.5;
    this.snowNearPoints.visible = !inTelescope;
    this.snowFarPoints.visible = !inTelescope;
    const targetFov = Math.max(2.2, Math.min(58, 58 / Math.max(1, state.telescopeZoom || 1)));
    if (Math.abs(targetFov - this.lastFov) > 0.02) {
      this.lastFov = targetFov;
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Keep sky dome centered on camera & advance sky cloud drift
    this.skyDome.position.copy(this.camera.position);
    this.nightSky?.update(this.camera.position, state.clock, Boolean(state.evening), state.telescopeZoom || 1);
    const skyUniforms = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
    skyUniforms.uTime.value = state.clock;
    const evening = Boolean(state.evening);
    if (evening !== this.lastEvening) {
      this.lastEvening = evening;
      skyUniforms.uEvening.value = evening ? 1.0 : 0.0;
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(evening ? 0x162033 : 0xcbdde9);
      else this.scene.background = new THREE.Color(evening ? 0x162033 : 0xcbdde9);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(evening ? 0x182336 : 0xd2e1ee);
      }
      this.hemi.color.setHex(evening ? 0x4c6896 : 0xc2dbf0);
      this.hemi.groundColor.setHex(evening ? 0x262634 : 0x6f7782);
      this.hemi.intensity = evening ? 0.56 : 0.85;
      this.sun.color.setHex(evening ? 0x8aaad8 : 0xfff0d9);
      this.sun.intensity = evening ? 0.68 : 2.35;
      this.scene.environmentIntensity = evening ? 0.36 : 0.78;
      this.renderer.toneMappingExposure = evening ? 1.18 : 1.06;
      for (const fm of this.eveningFacadeMats) fm.emissiveIntensity = evening ? 1.55 : 0.72;
      if (this.eveningShopMat) this.eveningShopMat.emissiveIntensity = evening ? 1.25 : 0.34;
    }

    // Animate Porsuk River water ripples & gently bobbing boats
    this.textures.waterNormal.offset.set(state.clock * 0.035, state.clock * 0.02);
    for (const b of this.boats) {
      b.group.position.y = b.baseY + Math.sin(state.clock * 1.8 + b.phase) * 0.035;
      b.group.rotation.z = Math.sin(state.clock * 1.4 + b.phase) * 0.03;
    }

    // Stream high-res street-facing 3D shop signboards, Turkish street signs & animated taste-stop crowds
    if (!state.fastMoving) {
      const moved=Math.hypot(state.playerX-this.signRefreshPos[0],state.playerZ-this.signRefreshPos[1]);
      if(moved>10)this.updateNearbySignage(state.playerX, state.playerZ);
      this.streamSigns();
    }
    if(this.reelsCapture||clockMs-this.tasteStopUpdateAt>120){
      this.tasteStops?.update(state.clock,state.playerX,state.playerZ);
      this.sumer78?.update(state.clock,state.playerX,state.playerZ,evening);
      this.kareKahve?.update(state.clock,evening);
      this.odunpazariLights?.update(state.clock,state.playerX,state.playerZ,evening);
      this.centerNewYearLights?.update(state.clock,state.playerX,state.playerZ,evening);
      this.tasteStopUpdateAt=clockMs;
    }

    // Texel-snapped directional sun shadow frustum following the player
    if(this.sun.castShadow){
      const camera=this.sun.shadow.camera;
      const texel=(camera.right-camera.left)/this.sun.shadow.mapSize.x;
      const target=this.sun.target.position.set(state.playerX,0,state.playerZ);
      for(const axis of [shadowRight,shadowUp]){
        const offset=target.dot(axis);
        target.addScaledVector(axis,Math.round(offset/texel)*texel-offset);
      }
      this.sun.position.copy(target).add(sunlightOffset);
    }

    // Update cars
    const activeCarIds = new Set<string>();
    let playerCar: RenderCar | undefined;
    let playerCarPitch = 0;
    for (const car of state.cars) {
      activeCarIds.add(car.id);
      const inst = this.getOrCreateCar(car);
      inst.root.visible = car.visible !== false;
      inst.root.position.set(car.x, car.y, car.z);
      inst.root.rotation.y = -car.yaw;
      let pitch = 0;
      if(this.mapData.terrain){
        const dx=Math.sin(car.yaw)*1.3,dz=-Math.cos(car.yaw)*1.3;
        const ahead=this.terrainHeight(car.x+dx,car.z+dz),behind=this.terrainHeight(car.x-dx,car.z-dz);
        inst.root.rotation.order='YXZ';
        pitch=Math.atan2(ahead-behind,2.6);
        inst.root.rotation.x=pitch;
      }
      if (car.player) {
        playerCar = car;
        playerCarPitch = pitch;
      }
      if(inst.brake)inst.brake.color.setScalar(car.braking?1:.34);
      if(inst.lod)inst.lod.levels[1].distance=[65,110,170][state.quality]||110;
      for (const w of inst.wheels) {
        w.rotation.x = car.spin;
        if(car.player && w.position.z<0)w.rotation.y+=(-(car.steering||0)*.34-w.rotation.y)*(1-Math.exp(-12*state.dt));
      }
    }
    if (playerCar && playerCar.model === 'tofas') {
      this.tofasCockpit.update(
        Boolean(state.cockpit),
        playerCar.x,
        playerCar.y,
        playerCar.z,
        playerCar.yaw,
        playerCarPitch,
        playerCar.steering || 0,
        state.speed || 0,
        state.dt,
        evening,
      );
    } else {
      this.tofasCockpit.root.visible = false;
    }
    for (const [id, inst] of this.carPool) {
      if (!activeCarIds.has(id)) inst.root.visible = false;
    }

    // Update ESTRAM tram
    this.tramGroup.visible = state.tram.length === 5&&state.tram.some(t=>Math.hypot(t.x-state.playerX,t.z-state.playerZ)<(mobile?[110,145,190][state.quality]||145:[135,190,310][state.quality]||190));
    for (let j = 0; j < state.tram.length && j < this.tramCars.length; j++) {
      const t = state.tram[j];
      const tc = this.tramCars[j];
      tc.group.position.set(t.x, this.terrainHeight(t.x,t.z), t.z);
      tc.group.rotation.y = -t.yaw;
      if (j === 4) {
        tc.frontLight.color.setHex(t.headlightFront ? 0xfff5c0 : 0xd91c1c);
        tc.frontLight.emissive.setHex(t.headlightFront ? 0xffeaa0 : 0xd91c1c);
      }
      if (j === 0) {
        tc.backLight.color.setHex(t.headlightBack ? 0xfff5c0 : 0xd91c1c);
        tc.backLight.emissive.setHex(t.headlightBack ? 0xffeaa0 : 0xd91c1c);
      }
    }

    // Update player woman avatar & downhill sled pitch / snow runner tracks
    let sledPitch = 0;
    this.sled.visible = !!state.sledding && state.showWoman;
    if (this.sled.visible){
      const sdx = Math.sin(state.actorYaw) * 0.75;
      const sdz = -Math.cos(state.actorYaw) * 0.75;
      if (this.mapData.terrain) {
        const aheadY = this.terrainHeight(state.playerX + sdx, state.playerZ + sdz);
        const behindY = this.terrainHeight(state.playerX - sdx, state.playerZ - sdz);
        sledPitch = Math.atan2(aheadY - behindY, 1.5);
      }
      this.sled.position.set(state.playerX,state.playerY,state.playerZ);
      this.sled.rotation.order = 'YXZ';
      this.sled.rotation.y = -state.actorYaw;
      this.sled.rotation.x = sledPitch;

      const movedTrack = Math.hypot(state.playerX - this.lastSledTrackPos[0], state.playerZ - this.lastSledTrackPos[1]);
      if (movedTrack > 0.42 && movedTrack < 18) {
        this.lastSledTrackPos = [state.playerX, state.playerZ];
        const dummy = new THREE.Object3D();
        dummy.rotation.order = 'YXZ';
        dummy.rotation.y = -state.actorYaw;
        dummy.rotation.x = sledPitch;
        const rx = Math.cos(state.actorYaw) * 0.34;
        const rz = Math.sin(state.actorYaw) * 0.34;
        for (const side of [-1, 1]) {
          const tx = state.playerX + rx * side;
          const tz = state.playerZ + rz * side;
          const ty = this.terrainHeight(tx, tz) + 0.026;
          dummy.position.set(tx, ty, tz);
          dummy.updateMatrix();
          const idx = this.sledTrackCursor % 220;
          this.sledTracks.setMatrixAt(idx, dummy.matrix);
          this.sledTrackCursor++;
          this.sledTrackCount = Math.min(220, this.sledTrackCount + 1);
        }
        this.sledTracks.count = this.sledTrackCount;
        this.sledTracks.instanceMatrix.needsUpdate = true;
      } else if (movedTrack >= 18) {
        this.lastSledTrackPos = [state.playerX, state.playerZ];
      }

      for (let i = 0; i < this.sledSpray.length; i++) {
        const puff = this.sledSpray[i];
        puff.visible = state.playerMoving;
        if (state.playerMoving) {
          const side = i % 2 === 0 ? -0.34 : 0.34;
          const cycle = ((state.clock * 3.4 + i * 0.31) % 1 + 1) % 1;
          puff.position.set(
            side + Math.sin(state.clock * 8 + i) * 0.05,
            0.08 + cycle * 0.42,
            0.65 + cycle * 0.85,
          );
          puff.scale.setScalar(0.55 + cycle * 1.15);
        }
      }
    } else {
      for (const puff of this.sledSpray) puff.visible = false;
    }
    let passengerHeight=0;
    for(const station of this.gondolaStops){
      const model=this.gondolaModels.get(station.id)!;
      const active=state.gondolaStationId===station.id;
      const visible=active||Math.hypot(state.playerX-station.dock[0],state.playerZ-station.dock[1])<190;
      model.boat.visible=model.pier.visible=visible;
      if(!visible)continue;
      const p=gondolaPose(active?state.gondolaTime:0,station);
      model.boat.position.set(p.x,.048+Math.sin(state.clock*1.7)*.026,p.z);
      model.boat.rotation.y=-p.yaw;
      if(active)passengerHeight=model.boat.position.y;
    }
    this.woman.root.visible = state.showWoman;
    if (state.showWoman) {
      const seated=state.sledding||state.onGondola;
      this.woman.root.position.set(state.playerX,state.onGondola?passengerHeight-.13:state.playerY-(state.sledding?.34:0),state.playerZ);
      this.woman.root.rotation.order = 'YXZ';
      this.woman.root.rotation.y = -state.actorYaw;
      this.woman.root.rotation.x = state.sledding ? sledPitch * 0.85 : 0;
      const swing = state.playerMoving ? Math.sin(state.clock * 7.5) * 0.45 : 0;
      this.woman.leftLeg.rotation.x = seated?1.44:swing;
      this.woman.rightLeg.rotation.x = seated?1.44:-swing;
      this.woman.leftArm.rotation.x = seated?.53:-swing*.7;
      this.woman.rightArm.rotation.x = seated?.53:swing*.7;
      this.woman.shadow.visible=!state.onGondola;
      this.woman.shadow.position.y = Math.max(this.terrainHeight(state.playerX,state.playerZ)-this.woman.root.position.y + .105, -2.5);
    }

    // Update cat companion
    this.cat.visible = state.showCat;
    if (state.showCat) {
      this.cat.position.set(state.catPos[0], state.catPos[1], state.catPos[2]);
      this.cat.rotation.y = -state.playerYaw;
    }

    // Update pedestrians
    while (this.pedPool.length < state.pedestrians.length) {
      this.pedPool.push(this.buildPedestrian());
    }
    for (let i = 0; i < this.pedPool.length; i++) {
      const pInst = this.pedPool[i];
      if (i >= state.pedestrians.length) {
        pInst.root.visible = false;
        continue;
      }
      const p = state.pedestrians[i];
      if(Math.hypot(p.x-state.playerX,p.z-state.playerZ)>([65,105,170][state.quality]||105)){pInst.root.visible=false;continue;}
      pInst.root.visible = true;
      pInst.root.position.set(p.x, p.y, p.z);
      pInst.root.rotation.y = -p.yaw;
      pInst.coatMat.color.setRGB(p.color[0], p.color[1], p.color[2]);
      const sw = Math.sin(p.phase * 6) * 0.25;
      pInst.leftLeg.rotation.x = sw;
      pInst.rightLeg.rotation.x = -sw;
      pInst.leftArm.rotation.x = -sw * 0.6;
      pInst.rightArm.rotation.x = sw * 0.6;
    }

    // Mission & destination beacons + street route
    if (state.missionPos) {
      this.missionBeacon.visible = true;
      this.missionBeacon.position.set(state.missionPos[0], this.terrainHeight(...state.missionPos)+4.8 + Math.sin(state.clock * 2.2) * 0.25, state.missionPos[1]);
      this.missionBeacon.rotation.y = state.clock * 1.4;
    } else {
      this.missionBeacon.visible = false;
    }

    this.updateRouteMesh(state.routePoints);
    if (state.destinationPoint) {
      this.destBeacon.visible = true;
      this.destBeacon.position.set(
        state.destinationPoint[0],
        3.0 + Math.sin(state.clock * 2.5) * 0.2,
        state.destinationPoint[1],
      );
      this.destBeacon.rotation.y = -state.clock * 1.6;
    } else {
      this.destBeacon.visible = false;
    }

    this.updateRaceGate(state.raceGate);

    this.snowClock.value=state.clock;

    if (this.googleTiles || this.localWorldHidden) this.applyGoogleOverlay();
    this.renderer.render(this.scene, this.camera);
    this.performanceStats={fps:Math.round(1000/Math.max(1,this.frameMs)),drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,pixelRatio:Number(dpr.toFixed(2))};
  }

  dispose() {
    this.updateRouteMesh(null);
    if (this.googleTiles) { this.scene.remove(this.googleTiles.group); this.googleTiles.dispose(); this.googleTiles = null; }
    this.googleCredits?.remove(); this.googleCredits = null;
    this.tasteStops?.dispose();
    this.sumer78?.dispose();
    this.kareKahve?.dispose();
    this.tofasCockpit.dispose();
    this.odunpazariLights?.dispose();
    this.centerNewYearLights?.dispose();
    this.nightSky?.dispose();
    for (const group of [...this.activeShopSigns.values(), ...this.activeStreetSigns.values()]) this.disposeSign(group);
    this.activeShopSigns.clear();
    this.activeStreetSigns.clear();
    this.textures.dispose();
    this.envRT.dispose();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
  }
}
