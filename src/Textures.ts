import * as THREE from 'three';
import {residentialTiles} from './ResidentialFacade';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seeded(seed: number) {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function finishTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface FacadePack {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface CityTextures {
  asphaltMap: THREE.CanvasTexture;
  threeLaneAsphaltMap: THREE.CanvasTexture;
  localAsphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  pavingMap: THREE.CanvasTexture;
  pavingBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  parkMap: THREE.CanvasTexture;
  stoneQuayMap: THREE.CanvasTexture;
  stoneQuayBump: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  shopfrontMap: THREE.CanvasTexture;
  shopfrontEmissive: THREE.CanvasTexture;
  shopfrontRoughness: THREE.CanvasTexture;
  residentialFacade: THREE.CanvasTexture;
  facades: FacadePack[];
  contactShadow: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  dispose(): void;
}

function buildAsphalt(anisotropy: number, lanes=2) {
  const size = 512;
  const [c, g] = makeCanvas(size, size);
  const [rc, rg] = makeCanvas(size, size);
  const [bc, bg] = makeCanvas(size, size);
  const rand = seeded(42);

  g.fillStyle = '#333940';
  g.fillRect(0, 0, size, size);
  rg.fillStyle = '#c8c8c8';
  rg.fillRect(0, 0, size, size);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);

  // Subtle aggregate & winter grit
  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 38 + Math.floor(rand() * 34);
    const sz = 1 + rand() * 2;
    g.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    g.fillRect(x, y, sz, sz);
    const bv = 100 + Math.floor(rand() * 65);
    bg.fillStyle = `rgb(${bv},${bv},${bv})`;
    bg.fillRect(x, y, sz, sz);
  }

  // Wet/polished tire tracks along lanes
  for (let lane=0;lane<lanes;lane++) {
    const laneX=size*(lane+.5)/lanes;
    const grad = rg.createLinearGradient(laneX - 58, 0, laneX + 58, 0);
    grad.addColorStop(0, 'rgba(70,70,70,0)');
    grad.addColorStop(0.5, 'rgba(65,65,65,0.72)');
    grad.addColorStop(1, 'rgba(70,70,70,0)');
    rg.fillStyle = grad;
    rg.fillRect(laneX - 58, 0, 116, size);

    const cgrad = g.createLinearGradient(laneX - 52, 0, laneX + 52, 0);
    cgrad.addColorStop(0, 'rgba(20,24,29,0)');
    cgrad.addColorStop(0.5, 'rgba(22,26,31,0.34)');
    cgrad.addColorStop(1, 'rgba(20,24,29,0)');
    g.fillStyle = cgrad;
    g.fillRect(laneX - 52, 0, 104, size);
  }

  // Light frost/salt slush near road edges
  for (const [x0, x1] of [[0, 44], [size, size - 44]]) {
    const edge = g.createLinearGradient(x0, 0, x1, 0);
    edge.addColorStop(0, 'rgba(220,230,238,0.52)');
    edge.addColorStop(1, 'rgba(220,230,238,0)');
    g.fillStyle = edge;
    g.fillRect(Math.min(x0, x1), 0, 44, size);
  }

  // Broad patches of repaired tarmac break up the uniform tyre bands.
  for(let n=0;n<85;n++){
    const x=rand()*size,y=rand()*size,r=15+rand()*54;
    const patch=g.createRadialGradient(x,y,0,x,y,r);
    patch.addColorStop(0,n%2?'rgba(160,155,146,.085)':'rgba(4,7,13,.13)');
    patch.addColorStop(1,'rgba(60,61,65,0)');
    g.fillStyle=patch;
    g.fillRect(x-r,y-r,2*r,2*r);
  }
  for(const start of [12,500]){
    let x=start,y=65+rand()*310;
    for(let i=0;i<17;i++){
      const u=x+(start===12?1:-1)*rand()*7,v=y+rand()*15-6;
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);
      g.strokeStyle='rgba(18,22,25,.48)';g.lineWidth=.5+rand()*1.35;g.stroke();
      x=u;y=v;
    }
  }
  // Meltwater, salt and grit collect against the gutter. Keep the centre clean.
  for(const side of [0,1]){
    const edge=side*size, direction=side?-1:1;
    const shade=g.createLinearGradient(edge,0,edge+direction*46,0);
    shade.addColorStop(0,'rgba(16,20,23,.65)');
    shade.addColorStop(.44,'rgba(28,34,39,.24)');
    shade.addColorStop(1,'rgba(28,34,39,0)');
    g.fillStyle=shade;
    g.fillRect(edge,0,direction*46,size);
    rg.fillStyle='#777';
    rg.fillRect(edge,0,direction*12,size);
    for(let i=0;i<780;i++){
      const x=edge+direction*rand()**3*38,y=rand()*size;
      g.fillStyle=rand()>.28?'rgba(196,193,179,.27)':'rgba(11,15,18,.4)';
      g.fillRect(x,y,rand()*2.4+.4,rand()*3+.5);
    }
  }
  // Copy before applying lane paint. Local streets share the same bump and wetness maps.
  let localAsphaltMap:THREE.CanvasTexture|undefined;
  if(lanes===2){
    const [local,ctx]=makeCanvas(size,size);
    ctx.drawImage(c,0,0);
    localAsphaltMap=finishTexture(local,1,1,true,anisotropy);
  }
  // Dashed center lane marking & subtle edge lines
  g.fillStyle = 'rgba(232,235,228,0.78)';
  for(let lane=1;lane<lanes;lane++){
    const x=size*lane/lanes-4;
    g.fillRect(x,40,8,170);
    g.fillRect(x,296,8,170);
  }
  g.fillStyle = 'rgba(220,224,218,0.38)';
  g.fillRect(22, 0, 5, size);
  g.fillRect(size - 27, 0, 5, size);

  return {
    localAsphaltMap,
    asphaltMap: finishTexture(c, 1, 1, true, anisotropy),
    asphaltRoughness: finishTexture(rc, 1, 1, false, anisotropy),
    asphaltBump: finishTexture(bc, 1, 1, false, anisotropy),
  };
}

function buildPaving(anisotropy: number) {
  const size = 256;
  const [c, g] = makeCanvas(size, size);
  const [bc, bg] = makeCanvas(size, size);
  const rand = seeded(91);

  g.fillStyle = '#aeb6bc';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#404040';
  bg.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + offset;
      const y = r * rh;
      const tone = 152 + Math.floor(rand() * 30);
      const warm = Math.floor(rand() * 10);
      g.fillStyle = `rgb(${tone + warm},${tone + 2},${tone - 2})`;
      g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
      bg.fillStyle = '#d4d4d4';
      bg.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
      if (rand() < 0.18) {
        g.fillStyle = 'rgba(240,247,252,0.45)';
        g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
      }
    }
  }
  return {
    pavingMap: finishTexture(c, 1, 1, true, anisotropy),
    pavingBump: finishTexture(bc, 1, 1, false, anisotropy),
  };
}

function buildSidewalk(anisotropy: number) {
  const size = 256;
  const [c, g] = makeCanvas(size, size);
  const rand = seeded(137);
  g.fillStyle = '#707880';
  g.fillRect(0, 0, size, size);
  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const v = 156 + Math.floor(rand() * 27);
      g.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
      g.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  for (let i = 0; i < 2000; i++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(130,145,155,0.14)';
    g.fillRect(rand() * size, rand() * size, 2, 2);
  }
  return finishTexture(c, 1, 1, true, anisotropy);
}

function buildSnowAndPark(anisotropy: number) {
  const size = 512;
  const [sc, sg] = makeCanvas(size, size);
  const [pc, pg] = makeCanvas(size, size);
  const rand = seeded(211);

  sg.fillStyle = '#dce6ef';
  sg.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 44;
    const gr = sg.createRadialGradient(x, y, 0, x, y, r);
    const cool = rand() > 0.48;
    gr.addColorStop(0, cool ? 'rgba(198,215,229,0.22)' : 'rgba(248,252,255,0.34)');
    gr.addColorStop(1, 'rgba(220,230,239,0)');
    sg.fillStyle = gr;
    sg.beginPath();
    sg.arc(x, y, r, 0, Math.PI * 2);
    sg.fill();
  }

  // Vibrant winter park turf (rich evergreen grass with light frost dusting so parks stand out)
  pg.fillStyle = '#3f6c47';
  pg.fillRect(0, 0, size, size);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const gcol = 86 + Math.floor(rand() * 44);
    pg.fillStyle = `rgba(${gcol - 26},${gcol + 22},${gcol - 20},0.62)`;
    pg.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 32;
    const gr = pg.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(228,240,245,0.34)');
    gr.addColorStop(1, 'rgba(228,240,245,0)');
    pg.fillStyle = gr;
    pg.beginPath();
    pg.arc(x, y, r, 0, Math.PI * 2);
    pg.fill();
  }

  return {
    snowMap: finishTexture(sc, 60, 60, true, anisotropy),
    parkMap: finishTexture(pc, 1, 1, true, anisotropy),
  };
}

function buildStoneQuay(anisotropy: number) {
  const size = 256;
  const [c, g] = makeCanvas(size, size);
  const [bc, bg] = makeCanvas(size, size);
  const rand = seeded(303);

  g.fillStyle = '#5a5f63';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#303030';
  bg.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    const wet = r > 5 ? 0.68 : r > 4 ? 0.85 : 1;
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off;
      const y = r * rh;
      const base = (128 + Math.floor(rand() * 32)) * wet;
      g.fillStyle = `rgb(${Math.round(base + 4)},${Math.round(base + 2)},${Math.round(base - 4)})`;
      g.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      bg.fillStyle = '#d8d8d8';
      bg.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }
  return {
    stoneQuayMap: finishTexture(c, 1, 1, true, anisotropy),
    stoneQuayBump: finishTexture(bc, 1, 1, false, anisotropy),
  };
}

function buildRoofTiles(anisotropy: number) {
  const size = 256;
  const [c, g] = makeCanvas(size, size);
  const [bc, bg] = makeCanvas(size, size);
  const rand = seeded(409);

  g.fillStyle = '#8b4938';
  g.fillRect(0, 0, size, size);
  bg.fillStyle = '#707070';
  bg.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off;
      const y = r * rh;
      const red = 132 + Math.floor(rand() * 32);
      const grn = 62 + Math.floor(rand() * 20);
      const blu = 46 + Math.floor(rand() * 14);
      g.fillStyle = `rgb(${red},${grn},${blu})`;
      g.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      // Horizontal shadow lip
      g.fillStyle = 'rgba(42,18,12,0.35)';
      g.fillRect(x, y + rh - 3, cw, 3);
      bg.fillStyle = '#cccccc';
      bg.fillRect(x + 1, y + 1, cw - 2, rh - 4);
    }
  }
  // Winter frost/snow dusting on upper tile ridges
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(235,243,249,0.72)');
    gr.addColorStop(1, 'rgba(235,243,249,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return {
    roofMap: finishTexture(c, 1, 1, true, anisotropy),
    roofBump: finishTexture(bc, 1, 1, false, anisotropy),
  };
}

function buildWaterNormal(anisotropy: number) {
  const size = 256;
  const [c, g] = makeCanvas(size, size);
  const img = g.createImageData(size, size);
  const d = img.data;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      heights[y * size + x] =
        Math.sin(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 3 - v * 5) * 0.25 +
        Math.sin(u * 9 + v * 7) * 0.14 +
        Math.cos(u * 13 - v * 11) * 0.08;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * 1.4;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * 1.4;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return finishTexture(c, 1, 1, false, anisotropy);
}

function buildFacadePack(
  baseHex: string,
  trimHex: string,
  frameHex: string,
  seed: number,
  anisotropy: number,
): FacadePack {
  const size = 512;
  const [c, g] = makeCanvas(size, size);
  const [rc, rg] = makeCanvas(size, size);
  const [bc, bg] = makeCanvas(size, size);
  const [ec, eg] = makeCanvas(size, size);
  const rand = seeded(seed);

  // Wall base stucco
  g.fillStyle = baseHex;
  g.fillRect(0, 0, size, size);
  rg.fillStyle = '#e2e2e2'; // matte plaster
  rg.fillRect(0, 0, size, size);
  bg.fillStyle = '#909090';
  bg.fillRect(0, 0, size, size);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, size, size);

  // Subtle plaster grain & vertical weathering
  for (let i = 0; i < 6000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const light = rand() > 0.5;
    g.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(20,25,30,0.05)';
    g.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 4);
    bg.fillStyle = light ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    bg.fillRect(x, y, 2, 2);
  }

  // 2 floors × 2 bays per tile (maps to 6.4m wide × 6.2m tall)
  const floors = 2;
  const bays = 2;
  const fh = size / floors;
  const bw = size / bays;

  for (let f = 0; f < floors; f++) {
    const fy = f * fh;
    // Floor slab belt line + soft underside shadow (baked AO)
    g.fillStyle = trimHex;
    g.fillRect(0, fy, size, 11);
    const ao = g.createLinearGradient(0, fy + 11, 0, fy + 26);
    ao.addColorStop(0, 'rgba(20,26,34,0.22)');
    ao.addColorStop(1, 'rgba(20,26,34,0)');
    g.fillStyle = ao;
    g.fillRect(0, fy + 11, size, 15);
    bg.fillStyle = '#d4d4d4';
    bg.fillRect(0, fy, size, 11);

    for (let b = 0; b < bays; b++) {
      const wx = b * bw + 44;
      const wy = fy + 44;
      const ww = bw - 88;
      const wh = fh - 84;

      // Recessed window surround & shadow
      g.fillStyle = 'rgba(18,22,28,0.28)';
      g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      g.fillStyle = frameHex;
      g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      bg.fillStyle = '#404040';
      bg.fillRect(wx, wy, ww, wh);

      // Glossy glass roughness
      rg.fillStyle = '#181818';
      rg.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

      // Interior room feel: warm lit window (~34%) or deep reflective winter glass
      const lit = rand() < 0.34;
      if (lit) {
        const wgrad = g.createLinearGradient(wx, wy, wx, wy + wh);
        wgrad.addColorStop(0, '#c89b62');
        wgrad.addColorStop(0.55, '#f2c982');
        wgrad.addColorStop(1, '#9e6c3b');
        g.fillStyle = wgrad;
        g.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

        // Emissive warm glow
        const egrad = eg.createLinearGradient(wx, wy, wx, wy + wh);
        egrad.addColorStop(0, '#7c5528');
        egrad.addColorStop(0.6, '#d9a45c');
        egrad.addColorStop(1, '#684520');
        eg.fillStyle = egrad;
        eg.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);
      } else {
        const ggrad = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
        ggrad.addColorStop(0, '#2a4152');
        ggrad.addColorStop(0.45, '#46677d');
        ggrad.addColorStop(1, '#1d2d39');
        g.fillStyle = ggrad;
        g.fillRect(wx + 4, wy + 4, ww - 8, wh - 8);

        // Subtle interior curtain hint
        g.fillStyle = 'rgba(225,232,238,0.16)';
        g.fillRect(wx + 6, wy + 5, ww * 0.24, wh - 10);
        g.fillRect(wx + ww - 6 - ww * 0.24, wy + 5, ww * 0.24, wh - 10);
      }

      // Glass catches a cool reflection of the opposite roofline, with blinds behind it.
      g.save();
      g.beginPath();g.rect(wx+4,wy+4,ww-8,wh-8);g.clip();
      for(let i=0;i<6;i++){
        const h=wh*(.16+.33*rand());
        g.fillStyle=lit?'#56362730':'#17253655';
        g.fillRect(wx+i*ww/6,wy+wh-h,ww/6+1,h);
      }
      const blindHeight=rand()>.55?wh*(.14+rand()*.45):0;
      for(let y=wy+4;y<wy+blindHeight;y+=6){
        g.fillStyle=lit?'#60493985':'#afbfca66';g.fillRect(wx+4,y,ww-8,4);
        eg.fillStyle='#171513';eg.fillRect(wx+4,y,ww-8,4);
      }
      const lintel=g.createLinearGradient(0,wy,0,wy+30);
      lintel.addColorStop(0,'rgba(4,10,17,.65)');lintel.addColorStop(1,'rgba(9,17,23,0)');
      g.fillStyle=lintel;g.fillRect(wx,wy,ww,30);
      g.restore();
      // Mullion + transom bars
      g.fillStyle = frameHex;
      g.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      g.fillRect(wx, wy + wh * 0.34, ww, 5);
      eg.fillStyle = '#000000';
      eg.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      eg.fillRect(wx, wy + wh * 0.34, ww, 5);
      rg.fillStyle = '#b0b0b0';
      rg.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
      rg.fillRect(wx, wy + wh * 0.34, ww, 5);

      // Snow-dusted sill + underside shadow
      g.fillStyle = '#e7eff4';
      g.fillRect(wx - 10, wy + wh + 2, ww + 20, 10);
      g.fillStyle = 'rgba(20,28,36,0.28)';
      g.fillRect(wx - 8, wy + wh + 12, ww + 16, 7);
      bg.fillStyle = '#ececec';
      bg.fillRect(wx - 10, wy + wh + 2, ww + 20, 10);
    }
  }

  return {
    map: finishTexture(c, 1, 1, true, anisotropy),
    roughnessMap: finishTexture(rc, 1, 1, false, anisotropy),
    bumpMap: finishTexture(bc, 1, 1, false, anisotropy),
    emissiveMap: finishTexture(ec, 1, 1, true, anisotropy),
  };
}

function buildShopfront(anisotropy: number) {
  const w = 512;
  const h = 1024;
  const [c, g] = makeCanvas(w, h);
  const [ec, eg] = makeCanvas(w, h);
  const [rc, rg] = makeCanvas(w, h);


  const rand=seeded(1117);
  const palettes=['#23534b','#792d31','#273447','#926035'];
  for(let row=0;row<4;row++){
    const color=palettes[row];
    for(const ctx of [g,eg,rg]){ctx.save();ctx.translate(0,row*256);}
    const rect=(x:number,y:number,b:number,d:number,fill:string)=>{g.fillStyle=fill;g.fillRect(x,y,b,d)};
    rect(0,0,w,256,'#383632');
    eg.fillStyle='#000';eg.fillRect(0,0,w,256);
    rg.fillStyle='#ccc';rg.fillRect(0,0,w,256);
    // A transom casts a deep shadow below the fascia.
    rect(0,0,w,52,color);rect(0,48,w,3,'#e2bd86');
    for(let x=0;x<w;x+=16)rect(x,0,2,46,'#10192320');
    if(row===1)for(let x=0;x<w;x+=20)rect(x,38,20,20,x%40?color:'#f6e8cc');
    for(const [x,b] of [[14,182],[205,102],[316,182]]){
      const door=b===102;
      const glass=g.createLinearGradient(0,60,0,235);
      glass.addColorStop(0,'#182431');glass.addColorStop(.54,row===2?'#869ca2':'#bd8653');glass.addColorStop(1,'#261e20');
      g.fillStyle=glass;g.fillRect(x,60,b,door?190:169);
      rg.fillStyle='#333';rg.fillRect(x,60,b,169);
      for(let u=x+24;u<x+b;u+=65){
        rect(u,60,2,24,'#1d252b');rect(u-10,83,22,5,'#fff1bc');
        eg.fillStyle='#ffe2a3';eg.fillRect(u-10,83,22,5);
      }
      if(door){
        rect(x,99,b,5,'#202c30');rect(x+9,145,4,39,'#e7d8bc');rect(x+6,218,b-12,6,color);
      }else if(row===0||row===3){
        for(let y=136;y<220;y+=36){
          for(let u=x+6;u<x+b-12;u+=11){
            const tall=10+rand()*19;
            rect(u,y-tall,8,tall,['#dbc19c','#81413a','#3f525b','#a07642','#493a2c'][Math.floor(rand()*5)]);
            rect(u,y-9,8,4,'#ffecba90');
          }
          rect(x,y,b,6,'#332727');rect(x,y,b,1,'#e4bf92');
        }
      }else if(row===1){
        for(let u=x+17;u<x+b-14;u+=60){
          rect(u,162,6,61,'#302326');rect(u-14,159,35,6,'#612e25');rect(u-13,137,24,19,'#813528');rect(u-12,166,3,55,'#403333');
        }
        rect(x,179,b,8,'#382b22');
      }else{
        for(let u=x+31;u<x+b;u+=60){
          g.fillStyle='#ecd3ae';g.beginPath();g.arc(u,123,9,0,Math.PI*2);g.fill();
          rect(u-7,170,4,48,'#28212d');rect(u+4,170,4,48,'#27222d');
          rect(u-16,135,32,49,u%3?color:'#ac5c41');rect(u-20,138,40,9,'#434551');
        }
      }
      const shade=g.createLinearGradient(0,60,0,112);
      shade.addColorStop(0,'#080f1bc4');shade.addColorStop(1,'#14223300');
      g.fillStyle=shade;g.fillRect(x,60,b,52);
      g.fillStyle='#a5c7df1e';g.beginPath();g.moveTo(x,60);g.lineTo(x+b*.72,60);g.lineTo(x,210);g.fill();
      if(!door)rect(x+b*.56,60,4,170,'#242124');
      rect(x,60,b,4,'#100e0e');
    }
    for(const x of [0,198,309,499])rect(x,56,7,190,'#ffffff26');
    for(const ctx of [g,eg,rg])ctx.restore();
  }
  return {
    shopfrontMap: finishTexture(c, 1, 1, true, anisotropy),
    shopfrontEmissive: finishTexture(ec, 1, 1, true, anisotropy),
    shopfrontRoughness: finishTexture(rc, 1, 1, false, anisotropy),
  };
}

function buildRadialBlob(size: number, innerColor: string, outerColor: string) {
  const [c, g] = makeCanvas(size, size);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.55, innerColor);
  grad.addColorStop(1, outerColor);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildResidentialFacade(anisotropy:number){
  const tileSize=256;
  const [canvas,g]=makeCanvas(4*tileSize,2*tileSize);
  for(const [kind,index] of Object.entries(residentialTiles)){
    g.save();
    g.translate((index%4)*tileSize,Math.floor(index/4)*tileSize);
    g.fillStyle=kind==='timber'?'#754d36':kind==='base'?'#98968a':'#e5ddca';
    g.fillRect(0,0,tileSize,tileSize);
    if(kind==='base'||kind==='door'){
      const ground=kind==='base'?0:220;
      g.fillStyle='#a5a092';
      g.fillRect(0,ground,tileSize,tileSize-ground);
      g.strokeStyle='#837e73';
      for(let y=ground+3;y<tileSize;y+=24){
        g.beginPath();
        g.moveTo(0,y);g.lineTo(tileSize,y);
        for(let x=(Math.floor(y/24)%2)*27;x<tileSize;x+=54){g.moveTo(x,y);g.lineTo(x,Math.min(y+24,tileSize));}
        g.stroke();
      }
    }
    if(kind==='window'||kind==='apartment'||kind==='door'){
      const modern=kind==='apartment';
      g.fillStyle=modern?'#a89e8a':'#735840';
      g.fillRect(0,0,tileSize,modern?7:15);
      if(kind==='door'){
        g.fillStyle='#5d3d29';g.fillRect(69,54,118,202);
        g.fillStyle='#8a5e41';g.fillRect(79,66,98,190);
        g.fillStyle='#755033';g.fillRect(89,82,78,76);g.fillRect(89,170,78,68);
        g.fillStyle='#c5a367';g.fillRect(151,156,7,7);
      }else{
        const left=modern?42:65,top=modern?56:45,right=tileSize-left,bottom=modern?177:181;
        g.fillStyle=modern?'#87796b':'#624430';g.fillRect(left-8,top-8,right-left+16,bottom-top+16);
        const reflection=g.createLinearGradient(0,top,0,bottom);
        reflection.addColorStop(0,'#75929c');reflection.addColorStop(.48,'#546b73');reflection.addColorStop(1,'#283c44');
        g.fillStyle=reflection;g.fillRect(left,top,right-left,bottom-top);
        g.fillStyle=modern?'#b8afa3':'#754f34';
        g.fillRect(124,top,8,bottom-top);g.fillRect(left,top+49,right-left,7);
        g.fillRect(left-16,bottom+5,right-left+32,10);
      }
    }
    g.restore();
  }
  const texture=finishTexture(canvas,1,1,true,anisotropy);
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  return texture;
}

export function createCityTextures(anisotropy = 8): CityTextures {
  const asphalt = buildAsphalt(anisotropy);
  const threeLaneAsphalt = buildAsphalt(anisotropy,3);
  threeLaneAsphalt.asphaltRoughness.dispose();
  threeLaneAsphalt.asphaltBump.dispose();
  const paving = buildPaving(anisotropy);
  const sidewalkMap = buildSidewalk(anisotropy);
  const ground = buildSnowAndPark(anisotropy);
  const quay = buildStoneQuay(anisotropy);
  const roof = buildRoofTiles(anisotropy);
  const waterNormal = buildWaterNormal(anisotropy);
  const shopfront = buildShopfront(anisotropy);
  const residentialFacade=buildResidentialFacade(anisotropy);

  const facades: FacadePack[] = [
    buildFacadePack('#ded4c3', '#c8beab', '#3a4046', 501, anisotropy),
    buildFacadePack('#cf9e7e', '#bfa38d', '#47362c', 607, anisotropy),
    buildFacadePack('#cfd5d8', '#b7c0c4', '#2c353d', 719, anisotropy),
    buildFacadePack('#c8d1c4', '#b4bfb0', '#3d4540', 823, anisotropy),
  ];

  const contactShadow = buildRadialBlob(128, 'rgba(10,16,24,0.62)', 'rgba(10,16,24,0)');
  const snowflake = buildRadialBlob(64, 'rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');

  const all: THREE.Texture[] = [
    asphalt.asphaltMap,
    asphalt.localAsphaltMap!,
    threeLaneAsphalt.asphaltMap,
    asphalt.asphaltRoughness,
    asphalt.asphaltBump,
    paving.pavingMap,
    paving.pavingBump,
    sidewalkMap,
    ground.snowMap,
    ground.parkMap,
    quay.stoneQuayMap,
    quay.stoneQuayBump,
    roof.roofMap,
    roof.roofBump,
    waterNormal,
    shopfront.shopfrontMap,
    shopfront.shopfrontEmissive,
    shopfront.shopfrontRoughness,
    residentialFacade,
    contactShadow,
    snowflake,
    ...facades.flatMap(f => [f.map, f.roughnessMap, f.bumpMap, f.emissiveMap]),
  ];

  return {
    ...asphalt,
    localAsphaltMap:asphalt.localAsphaltMap!,
    threeLaneAsphaltMap:threeLaneAsphalt.asphaltMap,
    ...paving,
    sidewalkMap,
    ...ground,
    ...quay,
    ...roof,
    waterNormal,
    ...shopfront,
    residentialFacade,
    facades,
    contactShadow,
    snowflake,
    dispose() {
      for (const tex of all) tex.dispose();
    },
  };
}
