import * as THREE from 'three';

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
  facades: FacadePack[];
  contactShadow: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  dispose(): void;
}

function buildAsphalt(anisotropy: number) {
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
  for (const laneX of [size * 0.25, size * 0.75]) {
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

  // Dashed center lane marking & subtle edge lines
  g.fillStyle = 'rgba(232,235,228,0.78)';
  g.fillRect(size * 0.5 - 4, 40, 8, 170);
  g.fillRect(size * 0.5 - 4, 296, 8, 170);
  g.fillStyle = 'rgba(220,224,218,0.38)';
  g.fillRect(22, 0, 5, size);
  g.fillRect(size - 27, 0, 5, size);

  return {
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
  g.fillStyle = '#cbd4da';
  g.fillRect(0, 0, size, size);
  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const v = 198 + Math.floor(rand() * 20);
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

  // Frosted winter park ground (muted winter grass peeking through snow)
  pg.fillStyle = '#73826d';
  pg.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const gcol = 92 + Math.floor(rand() * 38);
    pg.fillStyle = `rgba(${gcol - 14},${gcol + 6},${gcol - 22},0.55)`;
    pg.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
  }
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 48;
    const gr = pg.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(228,238,245,0.68)');
    gr.addColorStop(1, 'rgba(228,238,245,0)');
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
  const h = 256;
  const [c, g] = makeCanvas(w, h);
  const [ec, eg] = makeCanvas(w, h);
  const [rc, rg] = makeCanvas(w, h);

  // Dark stone/slate commercial ground-floor base
  g.fillStyle = '#3b4248';
  g.fillRect(0, 0, w, h);
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, w, h);
  rg.fillStyle = '#d2d2d2';
  rg.fillRect(0, 0, w, h);

  // Fascia header band
  g.fillStyle = '#252e35';
  g.fillRect(0, 0, w, 46);
  // Subtle awning stripes along top of vitrines
  for (let x = 22; x < w - 22; x += 24) {
    g.fillStyle = ((x / 24) | 0) % 2 ? '#8e3b30' : '#dfd6c7';
    g.fillRect(x, 44, 24, 18);
  }
  g.fillStyle = 'rgba(10,14,18,0.4)';
  g.fillRect(18, 62, w - 36, 10);

  // Two large vitrine windows + recessed shop door
  const panes = [
    [26, 66, 180, 166],
    [224, 66, 84, 186], // entrance door
    [326, 66, 160, 166],
  ];
  for (const [x, y, pw, ph] of panes) {
    g.fillStyle = '#1b232a';
    g.fillRect(x - 4, y - 4, pw + 8, ph + 8);
    const grad = g.createLinearGradient(x, y, x, y + ph);
    grad.addColorStop(0, '#5a4a3a');
    grad.addColorStop(0.55, '#d5a86b');
    grad.addColorStop(1, '#4c3e32');
    g.fillStyle = grad;
    g.fillRect(x, y, pw, ph);

    const egrad = eg.createLinearGradient(x, y, x, y + ph);
    egrad.addColorStop(0, '#5a3e1c');
    egrad.addColorStop(0.6, '#c6924a');
    egrad.addColorStop(1, '#463015');
    eg.fillStyle = egrad;
    eg.fillRect(x, y, pw, ph);

    rg.fillStyle = '#141414';
    rg.fillRect(x, y, pw, ph);
  }
  // Stone plinth at very bottom
  g.fillStyle = '#5c6266';
  g.fillRect(0, h - 22, w, 22);
  eg.fillStyle = '#000000';
  eg.fillRect(0, h - 22, w, 22);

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

export function createCityTextures(anisotropy = 8): CityTextures {
  const asphalt = buildAsphalt(anisotropy);
  const paving = buildPaving(anisotropy);
  const sidewalkMap = buildSidewalk(anisotropy);
  const ground = buildSnowAndPark(anisotropy);
  const quay = buildStoneQuay(anisotropy);
  const roof = buildRoofTiles(anisotropy);
  const waterNormal = buildWaterNormal(anisotropy);
  const shopfront = buildShopfront(anisotropy);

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
    contactShadow,
    snowflake,
    ...facades.flatMap(f => [f.map, f.roughnessMap, f.bumpMap, f.emissiveMap]),
  ];

  return {
    ...asphalt,
    ...paving,
    sidewalkMap,
    ...ground,
    ...quay,
    ...roof,
    waterNormal,
    ...shopfront,
    facades,
    contactShadow,
    snowflake,
    dispose() {
      for (const tex of all) tex.dispose();
    },
  };
}
