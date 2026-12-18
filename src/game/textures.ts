import * as THREE from 'three';

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function hash2d(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed = 1337): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4, seed = 1337): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 19);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStoneMasonry(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#3c434a';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const rowH = size / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 4;
    const offset = (row % 2) * (size / (cols * 2));
    const colW = size / cols;
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = row * rowH;
      const v = hash2d(col + 10, row + 20, 91);
      const baseL = 78 + Math.floor(v * 34);
      const warm = Math.floor(hash2d(col, row, 42) * 14);

      cCtx.fillStyle = `rgb(${baseL + warm}, ${baseL + 4}, ${baseL + 8})`;
      cCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      const bumpVal = 140 + Math.floor(v * 70);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      const roughVal = 175 + Math.floor(v * 55);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);
    }
  }

  // Stone grain & moss specks
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(hash2d(i, 1, 7) * size);
    const y = Math.floor(hash2d(i, 2, 7) * size);
    const n = hash2d(x, y, 13);
    cCtx.fillStyle = n > 0.88 ? 'rgba(65, 88, 56, 0.25)' : n > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.14)';
    cCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.18)';
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureTexture(colorCanvas, 2, 2, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 2, 2, false, maxAnisotropy),
    roughnessMap: configureTexture(roughCanvas, 2, 2, false, maxAnisotropy),
  };
}

function buildWoodPlanks(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const planks = 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const tone = hash2d(p, 5, 303);
    const r = 98 + Math.floor(tone * 32);
    const g = 66 + Math.floor(tone * 24);
    const b = 42 + Math.floor(tone * 16);
    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(0, y0, size, plankH - 2);

    cCtx.fillStyle = '#241810';
    cCtx.fillRect(0, y0 + plankH - 2, size, 2);

    bCtx.fillStyle = 'rgb(165,165,165)';
    bCtx.fillRect(0, y0, size, plankH - 2);
    bCtx.fillStyle = 'rgb(30,30,30)';
    bCtx.fillRect(0, y0 + plankH - 2, size, 2);

    rCtx.fillStyle = `rgb(${175 + Math.floor(tone * 40)},${175 + Math.floor(tone * 40)},${175 + Math.floor(tone * 40)})`;
    rCtx.fillRect(0, y0, size, plankH);

    // Wood grain streaks
    for (let s = 0; s < 18; s++) {
      const sy = y0 + 2 + hash2d(p, s, 88) * (plankH - 6);
      cCtx.fillStyle = s % 2 === 0 ? 'rgba(38, 22, 12, 0.24)' : 'rgba(185, 138, 95, 0.14)';
      cCtx.fillRect(0, sy, size, 1.5);
      bCtx.fillStyle = 'rgba(100,100,100,0.25)';
      bCtx.fillRect(0, sy, size, 1);
    }
  }

  return {
    map: configureTexture(colorCanvas, 2, 2, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 2, 2, false, maxAnisotropy),
    roughnessMap: configureTexture(roughCanvas, 2, 2, false, maxAnisotropy),
  };
}

function buildTerrainDetail(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm(x * 0.08, y * 0.08, 4, 511);
      const micro = hash2d(x, y, 77);
      const shade = 205 + Math.floor((n - 0.5) * 60 + (micro - 0.5) * 24);
      cImg.data[idx] = Math.max(0, Math.min(255, shade));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, shade));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, shade));
      cImg.data[idx + 3] = 255;

      const bv = Math.max(0, Math.min(255, Math.floor(n * 210 + micro * 45)));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.max(170, Math.min(248, Math.floor(205 + (1 - n) * 40)));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: configureTexture(colorCanvas, 28, 28, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 28, 28, false, maxAnisotropy),
    roughnessMap: configureTexture(roughCanvas, 28, 28, false, maxAnisotropy),
  };
}

function buildBrushedMetal(maxAnisotropy: number): MaterialTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#737d87';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const streak = hash2d(y, 1, 909);
    const alpha = 0.04 + streak * 0.1;
    cCtx.fillStyle = streak > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(15,20,25,${alpha})`;
    cCtx.fillRect(0, y, size, 1);

    const rv = 65 + Math.floor(streak * 65);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 1);
  }

  // Subtle panel rivets & seams
  cCtx.strokeStyle = 'rgba(20,25,30,0.55)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(4, 4, size - 8, size - 8);
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 2;
  bCtx.strokeRect(4, 4, size - 8, size - 8);

  return {
    map: configureTexture(colorCanvas, 1, 1, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 1, 1, false, maxAnisotropy),
    roughnessMap: configureTexture(roughCanvas, 1, 1, false, maxAnisotropy),
  };
}

function buildFabricWeave(maxAnisotropy: number): MaterialTextureSet {
  const size = 128;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#dcdcdc';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      cCtx.fillStyle = alt ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      cCtx.fillRect(x, y, 3, 3);
      bCtx.fillStyle = alt ? 'rgb(155,155,155)' : 'rgb(100,100,100)';
      bCtx.fillRect(x, y, 3, 3);
    }
  }

  return {
    map: configureTexture(colorCanvas, 4, 4, true, maxAnisotropy),
    bumpMap: configureTexture(bumpCanvas, 4, 4, false, maxAnisotropy),
    roughnessMap: configureTexture(roughCanvas, 4, 4, false, maxAnisotropy),
  };
}

export interface ProceduralTextures {
  stone: MaterialTextureSet;
  wood: MaterialTextureSet;
  terrain: MaterialTextureSet;
  metal: MaterialTextureSet;
  fabric: MaterialTextureSet;
  dispose: () => void;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const stone = buildStoneMasonry(maxAniso);
  const wood = buildWoodPlanks(maxAniso);
  const terrain = buildTerrainDetail(maxAniso);
  const metal = buildBrushedMetal(maxAniso);
  const fabric = buildFabricWeave(maxAniso);

  return {
    stone,
    wood,
    terrain,
    metal,
    fabric,
    dispose: () => {
      [stone, wood, terrain, metal, fabric].forEach((set) => {
        set.map.dispose();
        set.bumpMap.dispose();
        set.roughnessMap.dispose();
      });
    },
  };
}
