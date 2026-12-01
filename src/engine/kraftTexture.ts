import * as THREE from 'three';

export interface KraftTextureSet {
  outerMap: THREE.CanvasTexture;
  innerMap: THREE.CanvasTexture;
  tapeMap: THREE.CanvasTexture;
  edgeMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  edgeBumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

interface PaperSurfacePalette {
  baseA: string;
  baseB: string;
  fiberLight: string;
  fiberDark: string;
  speckDark: string;
  aoEdgeAlpha: number;
  speckCount: number;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(
  width: number,
  height = width
): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function createTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  wrapS: THREE.Wrapping = THREE.RepeatWrapping,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = wrapS;
  texture.wrapT = wrapT;
  texture.colorSpace = colorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Adds fast deterministic pixel-level cardstock tooth grain across the entire sheet.
 */
function applyPixelPaperGrain(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  amplitude: number
): void {
  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  let state = seed | 0;

  for (let i = 0; i < data.length; i += 4) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const u = (t ^ (t >>> 14)) >>> 0;
    const fine = (u / 4294967295 - 0.5) * 2 * amplitude;
    const speckBias = (u >>> 24) < 12 ? -amplitude * 1.15 : 0;
    const delta = fine + speckBias;
    data[i] = Math.max(0, Math.min(255, data[i] + delta));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + delta));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + delta * 0.92));
  }

  ctx.putImageData(img, 0, 0);
}

/**
 * Paints rich matte grey-taupe recycled kraft cardstock matching the reference photos:
 * isotropic organic pulp mottling, peppered recycled specks, and tactile pixel tooth grain
 * with zero straight stripes or line artifacts.
 */
function paintPaperSurface(
  ctx: CanvasRenderingContext2D,
  size: number,
  palette: PaperSurfacePalette,
  seed: number
): void {
  const rand = createSeededRandom(seed);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, palette.baseA);
  grad.addColorStop(0.5, palette.baseB);
  grad.addColorStop(1, palette.baseA);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine organic pulp clouds (small soft circles only, zero straight lines)
  for (let i = 0; i < 80; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const radius = 18 + rand() * 38;
    const blotch = ctx.createRadialGradient(cx, cy, 3, cx, cy, radius);
    const tone = rand() > 0.5 ? palette.fiberLight : palette.fiberDark;
    blotch.addColorStop(0, tone);
    blotch.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.018 + rand() * 0.018;
    ctx.fillStyle = blotch;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Peppered recycled kraft specks & tiny organic cellulose flecks
  for (let i = 0; i < palette.speckCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.4 + rand() * 1.25;
    ctx.fillStyle =
      rand() > 0.62
        ? palette.speckDark
        : rand() > 0.34
          ? palette.fiberDark
          : palette.fiberLight;
    ctx.globalAlpha = 0.14 + rand() * 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (palette.aoEdgeAlpha > 0) {
    const aoDepth = size * 0.04;
    const drawEdgeAo = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      rx: number,
      ry: number,
      rw: number,
      rh: number
    ) => {
      const ao = ctx.createLinearGradient(x0, y0, x1, y1);
      ao.addColorStop(0, `rgba(24, 18, 12, ${palette.aoEdgeAlpha})`);
      ao.addColorStop(1, 'rgba(24, 18, 12, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = ao;
      ctx.fillRect(rx, ry, rw, rh);
    };
    drawEdgeAo(0, 0, 0, aoDepth, 0, 0, size, aoDepth);
    drawEdgeAo(0, size, 0, size - aoDepth, 0, size - aoDepth, size, aoDepth);
    drawEdgeAo(0, 0, aoDepth, 0, 0, 0, aoDepth, size);
    drawEdgeAo(size, 0, size - aoDepth, 0, size - aoDepth, 0, aoDepth, size);
  }

  ctx.globalAlpha = 1;
  applyPixelPaperGrain(ctx, size, seed ^ 0x9e3779b9, 16);
}

/**
 * Paints muted warm stone-cream semi-matte masking corner tape with subtle
 * isotropic tape grain and zero stripe lines.
 */
function paintTapeSurface(ctx: CanvasRenderingContext2D, size: number, seed: number): void {
  const rand = createSeededRandom(seed);

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#afa799');
  grad.addColorStop(0.47, '#bab2a4');
  grad.addColorStop(0.5, '#a69e90');
  grad.addColorStop(0.53, '#b8b0a2');
  grad.addColorStop(1, '#ada597');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.4 + rand() * 0.9;
    ctx.fillStyle = rand() > 0.5 ? '#ded8cc' : '#9c9486';
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = '#978e80';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.globalAlpha = 1;
  applyPixelPaperGrain(ctx, size, seed ^ 0x4b1d2f11, 7);
}

/**
 * Paints the thin solid cut edge matching the neutral grey-taupe cardstock.
 */
function paintPaperEdgeSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
): void {
  const rand = createSeededRandom(seed);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#6a5b4a');
  grad.addColorStop(0.5, '#786856');
  grad.addColorStop(1, '#6a5b4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 900; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 0.5 + rand() * 1.1;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,210,196,0.16)' : 'rgba(40,32,24,0.18)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintPaperEdgeBump(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number
): void {
  const rand = createSeededRandom(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.18)' : 'rgba(42,42,42,0.18)';
    ctx.beginPath();
    ctx.arc(rand() * width, rand() * height, 0.5 + rand() * 1.0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintBumpSurface(ctx: CanvasRenderingContext2D, size: number, seed: number): void {
  const rand = createSeededRandom(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.45 + rand() * 1.25;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(218,218,218,0.16)' : 'rgba(38,38,38,0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  applyPixelPaperGrain(ctx, size, seed ^ 0x517cc1b7, 28);
}

function paintRoughnessSurface(ctx: CanvasRenderingContext2D, size: number, seed: number): void {
  const rand = createSeededRandom(seed);
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.5 + rand() * 1.6;
    ctx.fillStyle = rand() > 0.5 ? '#f4f4f4' : '#d2d2d2';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Generates darker grainy grey-taupe recycled kraft cardstock textures matching
 * the uploaded box photos, with matte stone-cream corner tape, cut edges, bump,
 * and matte paper roughness maps (free of straight line streaks).
 */
export function createKraftTextures(): KraftTextureSet {
  const size = 1024;

  const chipboardPalette: Omit<PaperSurfacePalette, 'aoEdgeAlpha'> = {
    baseA: '#655645',
    baseB: '#6f5f4d',
    fiberLight: '#8e7f6c',
    fiberDark: '#44382b',
    speckDark: '#2b2219',
    speckCount: 4400,
  };

  const [outerCanvas, outerCtx] = createCanvas(size);
  if (outerCtx) {
    paintPaperSurface(outerCtx, size, { ...chipboardPalette, aoEdgeAlpha: 0 }, 104729);
  }

  const [innerCanvas, innerCtx] = createCanvas(size);
  if (innerCtx) {
    paintPaperSurface(
      innerCtx,
      size,
      { ...chipboardPalette, aoEdgeAlpha: 0.1 },
      224737
    );
  }

  const [tapeCanvas, tapeCtx] = createCanvas(512);
  if (tapeCtx) {
    paintTapeSurface(tapeCtx, 512, 314159);
  }

  const [edgeCanvas, edgeCtx] = createCanvas(512, 64);
  if (edgeCtx) {
    paintPaperEdgeSurface(edgeCtx, 512, 64, 412991);
  }

  const [edgeBumpCanvas, edgeBumpCtx] = createCanvas(512, 64);
  if (edgeBumpCtx) {
    paintPaperEdgeBump(edgeBumpCtx, 512, 64, 412991);
  }

  const [bumpCanvas, bumpCtx] = createCanvas(size);
  if (bumpCtx) {
    paintBumpSurface(bumpCtx, size, 350377);
  }

  const [roughCanvas, roughCtx] = createCanvas(512);
  if (roughCtx) {
    paintRoughnessSurface(roughCtx, 512, 519283);
  }

  const outerMap = createTexture(outerCanvas, THREE.SRGBColorSpace);
  const innerMap = createTexture(innerCanvas, THREE.SRGBColorSpace);
  const tapeMap = createTexture(
    tapeCanvas,
    THREE.SRGBColorSpace,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  );
  const edgeMap = createTexture(
    edgeCanvas,
    THREE.SRGBColorSpace,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
  edgeMap.repeat.set(2, 1);

  const bumpMap = createTexture(bumpCanvas, THREE.NoColorSpace);
  const edgeBumpMap = createTexture(
    edgeBumpCanvas,
    THREE.NoColorSpace,
    THREE.RepeatWrapping,
    THREE.ClampToEdgeWrapping
  );
  edgeBumpMap.repeat.set(2, 1);

  const roughnessMap = createTexture(roughCanvas, THREE.NoColorSpace);

  return {
    outerMap,
    innerMap,
    tapeMap,
    edgeMap,
    bumpMap,
    edgeBumpMap,
    roughnessMap,
    dispose: () => {
      outerMap.dispose();
      innerMap.dispose();
      tapeMap.dispose();
      edgeMap.dispose();
      bumpMap.dispose();
      edgeBumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}
