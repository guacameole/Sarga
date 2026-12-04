import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';
import { BOX_DIMENSIONS } from '@/lib/boxKinematics';
import {
  samplePrologueLightPoint,
  type SpacePrologueFrame,
} from '@/lib/spacePrologue';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export interface SpacePrologueActor {
  group: THREE.Group;
  light: THREE.PointLight;
  update: (params: {
    elapsed: number;
    camera: THREE.Camera;
    frame: SpacePrologueFrame;
    boxPosition: THREE.Vector3;
    boxRotation: THREE.Euler;
  }) => void;
  dispose: () => void;
}

const ASCII_GLYPHS = [
  '@',
  '#',
  '%',
  '&',
  '*',
  '+',
  '=',
  ':',
  ';',
  '~',
  '-',
  'a',
  'l',
  'w',
  'y',
  's',
  '/',
  '\\',
  '|',
  '{',
  '}',
  '0',
  '1',
  'x',
  'o',
  'c',
  '<',
  '>',
  '^',
  '✦',
  '◊',
  '•',
] as const;

function createStarSeedTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.88);
    core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    core.addColorStop(0.14, 'rgba(255, 246, 222, 0.96)');
    core.addColorStop(0.4, 'rgba(255, 212, 138, 0.42)');
    core.addColorStop(1.0, 'rgba(255, 175, 100, 0.0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(c, c);
    for (const rot of [0, Math.PI * 0.5]) {
      ctx.save();
      ctx.rotate(rot);
      const ray = ctx.createLinearGradient(-c * 0.92, 0, c * 0.92, 0);
      ray.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      ray.addColorStop(0.45, 'rgba(255, 248, 224, 0.88)');
      ray.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
      ray.addColorStop(0.55, 'rgba(255, 248, 224, 0.88)');
      ray.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(-c * 0.92, 0);
      ctx.quadraticCurveTo(0, -3.2, c * 0.92, 0);
      ctx.quadraticCurveTo(0, 3.2, -c * 0.92, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHaloTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 246, 218, 0.95)');
    grad.addColorStop(0.32, 'rgba(255, 212, 138, 0.45)');
    grad.addColorStop(0.68, 'rgba(218, 166, 98, 0.12)');
    grad.addColorStop(1.0, 'rgba(180, 128, 72, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamGradientTexture(width = 256, height = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    const hGrad = ctx.createLinearGradient(0, 0, width, 0);
    hGrad.addColorStop(0.0, 'rgba(255, 240, 198, 0.0)');
    hGrad.addColorStop(0.22, 'rgba(255, 234, 184, 0.16)');
    hGrad.addColorStop(0.42, 'rgba(255, 246, 214, 0.68)');
    hGrad.addColorStop(0.5, 'rgba(255, 252, 236, 0.92)');
    hGrad.addColorStop(0.58, 'rgba(255, 246, 214, 0.68)');
    hGrad.addColorStop(0.78, 'rgba(255, 234, 184, 0.16)');
    hGrad.addColorStop(1.0, 'rgba(255, 240, 198, 0.0)');

    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, width, height);

    const vGrad = ctx.createLinearGradient(0, 0, 0, height);
    vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    vGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.34)');
    vGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.92)');
    vGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.98)');
    vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShockRingTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, size * 0.18, c, c, c * 0.96);
    grad.addColorStop(0.0, 'rgba(255, 236, 186, 0.0)');
    grad.addColorStop(0.65, 'rgba(255, 224, 152, 0.14)');
    grad.addColorStop(0.84, 'rgba(255, 246, 218, 0.92)');
    grad.addColorStop(0.93, 'rgba(255, 255, 242, 0.96)');
    grad.addColorStop(1.0, 'rgba(255, 220, 148, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAsciiGlyphAtlasTexture(): THREE.CanvasTexture {
  const cols = 8;
  const rows = 4;
  const cellSize = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cellSize;
  canvas.height = rows * cellSize;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 42px "JetBrains Mono", "SF Mono", Menlo, monospace';
    for (let i = 0; i < ASCII_GLYPHS.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = col * cellSize + cellSize * 0.5;
      const cy = row * cellSize + cellSize * 0.52;
      ctx.shadowColor = 'rgba(255, 240, 196, 0.72)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ASCII_GLYPHS[i], cx, cy);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const GALAXY_TILT_X = 0.32;
const GALAXY_TILT_Z = -0.14;
const COS_GALAXY_X = Math.cos(GALAXY_TILT_X);
const SIN_GALAXY_X = Math.sin(GALAXY_TILT_X);
const COS_GALAXY_Z = Math.cos(GALAXY_TILT_Z);
const SIN_GALAXY_Z = Math.sin(GALAXY_TILT_Z);

interface AsciiSwarmTarget {
  tx: number;
  ty: number;
  tz: number;
  orbitRadius: number;
  orbitPhase0: number;
  orbitSpeed: number;
  orbitDiskY: number;
  orbitWaveAmp: number;
  armIndex: number;
  swirlLift: number;
  stagger: number;
  glyphIndex: number;
  color: THREE.Color;
  baseScale: number;
  isRibbonBand: boolean;
}

interface AsciiConnectionEdge {
  a: number;
  b: number;
  stagger: number;
  isRibbon: boolean;
}

function buildAsciiBoxTargets(): {
  targets: AsciiSwarmTarget[];
  edges: AsciiConnectionEdge[];
} {
  const rnd = createSeededPrng(77341);
  const targets: AsciiSwarmTarget[] = [];
  const edges: AsciiConnectionEdge[] = [];
  const halfW = BOX_DIMENSIONS.width * 0.5;
  const halfH = BOX_DIMENSIONS.height * 0.5;
  const halfD = BOX_DIMENSIONS.depth * 0.5;

  const goldPalette = [
    new THREE.Color('#fff2d2'),
    new THREE.Color('#f0c888'),
    new THREE.Color('#d7a160'),
    new THREE.Color('#e6ba78'),
  ];
  const crimsonColor = new THREE.Color('#ff4b5c');

  const pushTarget = (tx: number, ty: number, tz: number, layerProgress: number): number => {
    const index = targets.length;
    // Stratified golden-ratio radius eliminates clumps and spaces glyphs cleanly like a wide spiral galaxy
    const radialU = (index * 0.618033988749895) % 1;
    const armIndex = index % 4;
    const armSpread = (rnd() - 0.5) * (0.14 + 0.24 * radialU);
    const orbitRadius = 1.45 + Math.sqrt(radialU) * 5.85;
    const orbitPhase0 = (armIndex * Math.PI) / 2 + radialU * 3.85 + armSpread;
    const orbitSpeed = 1.38 - radialU * 0.42;
    const diskThickness = 0.26 * (1 - 0.55 * radialU);
    const orbitDiskY = -0.14 + (rnd() - 0.5) * diskThickness;

    const isRibbonBand = Math.abs(tx) < 0.14;
    const color = isRibbonBand
      ? crimsonColor
      : goldPalette[Math.floor(rnd() * goldPalette.length)];
    targets.push({
      tx,
      ty,
      tz,
      orbitRadius,
      orbitPhase0,
      orbitSpeed,
      orbitDiskY,
      orbitWaveAmp: 0.06 + (1 - radialU) * 0.08,
      armIndex,
      swirlLift: 0.25 + rnd() * 0.45,
      stagger: clamp(layerProgress * 0.42 + rnd() * 0.14, 0, 0.56),
      glyphIndex: Math.floor(rnd() * ASCII_GLYPHS.length),
      color,
      baseScale: isRibbonBand ? 0.125 : 0.095 + (1 - radialU * 0.45) * 0.028,
      isRibbonBand,
    });
    return index;
  };

  const addGridEdges = (grid: number[][]) => {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        const a = grid[r][c];
        if (c + 1 < grid[r].length) {
          const b = grid[r][c + 1];
          edges.push({
            a,
            b,
            stagger: clamp((targets[a].stagger + targets[b].stagger) * 0.48, 0, 0.55),
            isRibbon: targets[a].isRibbonBand && targets[b].isRibbonBand,
          });
        }
        if (r + 1 < grid.length) {
          const b = grid[r + 1][c];
          edges.push({
            a,
            b,
            stagger: clamp((targets[a].stagger + targets[b].stagger) * 0.48, 0, 0.55),
            isRibbon: targets[a].isRibbonBand && targets[b].isRibbonBand,
          });
        }
      }
    }
  };

  // Top lid (+Y surface): 14 x 14 grid
  const topGrid: number[][] = [];
  for (let ix = 0; ix < 14; ix++) {
    const ux = (ix + 0.5) / 14;
    const x = -halfW + ux * BOX_DIMENSIONS.width;
    const row: number[] = [];
    for (let iz = 0; iz < 14; iz++) {
      const uz = (iz + 0.5) / 14;
      const z = -halfD + uz * BOX_DIMENSIONS.depth;
      row.push(pushTarget(x, halfH + 0.015, z, 0.72));
    }
    topGrid.push(row);
  }
  addGridEdges(topGrid);

  // Front wall (+Z): 13 x 4
  const frontGrid: number[][] = [];
  for (let ix = 0; ix < 13; ix++) {
    const x = -halfW + ((ix + 0.5) / 13) * BOX_DIMENSIONS.width;
    const row: number[] = [];
    for (let iy = 0; iy < 4; iy++) {
      const uy = (iy + 0.5) / 4;
      const y = -halfH + uy * BOX_DIMENSIONS.height;
      row.push(pushTarget(x, y, halfD + 0.015, uy * 0.65));
    }
    frontGrid.push(row);
  }
  addGridEdges(frontGrid);

  // Back wall (-Z): 11 x 4
  const backGrid: number[][] = [];
  for (let ix = 0; ix < 11; ix++) {
    const x = -halfW + ((ix + 0.5) / 11) * BOX_DIMENSIONS.width;
    const row: number[] = [];
    for (let iy = 0; iy < 4; iy++) {
      const uy = (iy + 0.5) / 4;
      const y = -halfH + uy * BOX_DIMENSIONS.height;
      row.push(pushTarget(x, y, -halfD - 0.015, uy * 0.65));
    }
    backGrid.push(row);
  }
  addGridEdges(backGrid);

  // Left & Right side walls (-X, +X): 11 x 4 each
  for (const side of [-1, 1] as const) {
    const sideGrid: number[][] = [];
    for (let iz = 0; iz < 11; iz++) {
      const z = -halfD + ((iz + 0.5) / 11) * BOX_DIMENSIONS.depth;
      const row: number[] = [];
      for (let iy = 0; iy < 4; iy++) {
        const uy = (iy + 0.5) / 4;
        const y = -halfH + uy * BOX_DIMENSIONS.height;
        row.push(pushTarget(side * (halfW + 0.015), y, z, uy * 0.65));
      }
      sideGrid.push(row);
    }
    addGridEdges(sideGrid);
  }

  // Bottom glowing foundation rim (-Y) built first right off ground star
  const rimIndices: number[] = [];
  for (let i = 0; i < 28; i++) {
    const t = i / 28;
    const perim = t * 4;
    let x = 0;
    let z = 0;
    if (perim < 1) {
      x = -halfW + perim * BOX_DIMENSIONS.width;
      z = halfD;
    } else if (perim < 2) {
      x = halfW;
      z = halfD - (perim - 1) * BOX_DIMENSIONS.depth;
    } else if (perim < 3) {
      x = halfW - (perim - 2) * BOX_DIMENSIONS.width;
      z = -halfD;
    } else {
      x = -halfW;
      z = -halfD + (perim - 3) * BOX_DIMENSIONS.depth;
    }
    rimIndices.push(pushTarget(x, -halfH, z, 0.0));
  }
  for (let i = 0; i < rimIndices.length; i++) {
    edges.push({
      a: rimIndices[i],
      b: rimIndices[(i + 1) % rimIndices.length],
      stagger: 0.02,
      isRibbon: false,
    });
  }

  // Tie top lid corners directly down to front/back top wall corners so the box reads as a seamless lattice
  const topCornerLinks: Array<[number, number]> = [
    [topGrid[0][13], frontGrid[0][3]],
    [topGrid[13][13], frontGrid[12][3]],
    [topGrid[0][0], backGrid[0][3]],
    [topGrid[13][0], backGrid[10][3]],
  ];
  for (const [a, b] of topCornerLinks) {
    edges.push({ a, b, stagger: 0.36, isRibbon: false });
  }

  return { targets, edges };
}

const TRAIL_SEGMENTS = 52;

/**
 * Empty Black Space Prologue Actor:
 * 1. Glowing star with a huge curved line tail traversing empty black space -> settles onto the ground.
 * 2. Diverse ASCII characters rush from every 3D direction to assemble the full 3D box & crimson ribbon.
 * 3. Golden light beam solidifies the ASCII structure into the wrapped kraft box.
 */
export function createSpacePrologueActor(): SpacePrologueActor {
  const group = new THREE.Group();
  group.visible = false;

  const starTex = createStarSeedTexture(128);
  const haloTex = createHaloTexture(128);
  const beamTex = createBeamGradientTexture(256, 256);
  const ringTex = createShockRingTexture(256);
  const glyphTex = createAsciiGlyphAtlasTexture();

  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: '#ffe2a6',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.renderOrder = 22;

  const starMat = new THREE.SpriteMaterial({
    map: starTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const starSprite = new THREE.Sprite(starMat);
  starSprite.renderOrder = 24;

  // Huge long curved tail line sampling back along the 3D star flight trajectory
  const trailVertCount = (TRAIL_SEGMENTS + 1) * 2;
  const trailPositions = new Float32Array(trailVertCount * 3);
  const trailColors = new Float32Array(trailVertCount * 3);
  const trailIndices: number[] = [];
  for (let i = 0; i < TRAIL_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    trailIndices.push(a, b, c, b, d, c);
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
  trailGeo.setIndex(trailIndices);
  const trailMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.renderOrder = 21;
  trailMesh.frustumCulled = false;

  // Ground pool glow right at (0, -0.36, 0) where the star lands before building begins
  const groundPoolGeo = new THREE.PlaneGeometry(3.8, 3.8);
  groundPoolGeo.rotateX(-Math.PI * 0.5);
  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: '#ffd98e',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const groundPoolMesh = new THREE.Mesh(groundPoolGeo, groundPoolMat);
  groundPoolMesh.position.set(0, -0.36, 0);
  groundPoolMesh.renderOrder = 18;

  // Feathered light beam rays descending onto (0, 0, 0) as ASCII solidifies into the kraft box
  const beamOuterGeo = new THREE.PlaneGeometry(5.8, 12.2);
  const beamOuterMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#ffd990',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const beamOuterMesh = new THREE.Mesh(beamOuterGeo, beamOuterMat);
  beamOuterMesh.position.set(0, 4.9, 0);
  beamOuterMesh.renderOrder = 19;

  const beamCoreGeo = new THREE.PlaneGeometry(2.6, 12.2);
  const beamCoreMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: '#fff6da',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const beamCoreMesh = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  beamCoreMesh.position.set(0, 4.9, 0);
  beamCoreMesh.renderOrder = 20;

  // Horizontal light shockwave ring expanding out from the ground star & solidification burst
  const ringGeo = new THREE.PlaneGeometry(1, 1);
  ringGeo.rotateX(-Math.PI * 0.5);
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: '#ffebb8',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.set(0, -0.34, 0);
  ringMesh.renderOrder = 19;

  const flashMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: '#fff4d4',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.position.set(0, 0.08, 0);
  flashSprite.renderOrder = 26;

  // Diverse 3D ASCII box swarm builder (432 glyphs orbiting in cosmic rings -> connecting into the box lattice)
  const { targets: asciiTargets, edges: asciiEdges } = buildAsciiBoxTargets();
  const asciiCount = asciiTargets.length;
  const livePos = new Float32Array(asciiCount * 3);
  const asciiQuadGeo = new THREE.PlaneGeometry(1, 1);
  const asciiCells = new Float32Array(asciiCount * 2);
  for (let i = 0; i < asciiCount; i++) {
    const idx = asciiTargets[i].glyphIndex;
    asciiCells[i * 2] = (idx % 8) / 8;
    // Canvas Y=0 is top row -> V=1-1/4
    asciiCells[i * 2 + 1] = 1 - (Math.floor(idx / 8) + 1) / 4;
  }
  const cellAttr = new THREE.InstancedBufferAttribute(asciiCells, 2);
  asciiQuadGeo.setAttribute('aAsciiCell', cellAttr);

  const asciiMat = new THREE.MeshBasicMaterial({
    map: glyphTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  asciiMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `attribute vec2 aAsciiCell;\n` +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n  vMapUv = aAsciiCell + uv * vec2(0.125, 0.25);'
      );
  };
  asciiMat.customProgramCacheKey = () => 'space-prologue-ascii-atlas-v1';

  const asciiMesh = new THREE.InstancedMesh(asciiQuadGeo, asciiMat, asciiCount);
  for (let i = 0; i < asciiCount; i++) {
    asciiMesh.setColorAt(i, asciiTargets[i].color);
  }
  if (asciiMesh.instanceColor) {
    asciiMesh.instanceColor.needsUpdate = true;
  }
  asciiMesh.renderOrder = 23;
  asciiMesh.frustumCulled = false;

  // Glowing lattice filaments connecting neighboring ASCII characters as they lock into the 3D box
  const edgePositions = new Float32Array(asciiEdges.length * 6);
  const edgeColors = new Float32Array(asciiEdges.length * 6);
  const connectionGeo = new THREE.BufferGeometry();
  connectionGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
  connectionGeo.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));
  const connectionMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const connectionLines = new THREE.LineSegments(connectionGeo, connectionMat);
  connectionLines.renderOrder = 22;
  connectionLines.frustumCulled = false;

  const asciiBoxGroup = new THREE.Group();
  asciiBoxGroup.add(connectionLines, asciiMesh);

  const light = new THREE.PointLight('#ffe2a6', 0, 18, 1.5);

  group.add(
    trailMesh,
    groundPoolMesh,
    beamOuterMesh,
    beamCoreMesh,
    ringMesh,
    asciiBoxGroup,
    flashSprite,
    haloSprite,
    starSprite
  );

  const seedPos = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const pSample = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const invBoxQuat = new THREE.Quaternion();

  return {
    group,
    light,
    update: ({ elapsed, camera, frame, boxPosition, boxRotation }) => {
      if (frame.prologueProgress >= 0.996) {
        group.visible = false;
        light.intensity = 0;
        return;
      }
      group.visible = true;

      seedPos.set(frame.lightX, frame.lightY, frame.lightZ);
      const shimmer = 1 + 0.07 * Math.sin(elapsed * 5.8);
      const starScale = (0.62 + frame.flashIntensity * 0.38) * shimmer;
      const haloScale = (1.45 + frame.flashIntensity * 1.1) * shimmer;

      starSprite.visible = frame.lightCoreIntensity > 0.004;
      haloSprite.visible = frame.lightCoreIntensity > 0.004;
      starSprite.position.copy(seedPos);
      haloSprite.position.copy(seedPos);
      starSprite.scale.set(starScale, starScale, 1);
      haloSprite.scale.set(haloScale, haloScale, 1);
      starMat.rotation = elapsed * 0.36;
      starMat.opacity = clamp(frame.lightCoreIntensity, 0, 1);
      haloMat.opacity = clamp(frame.lightCoreIntensity * 0.82, 0, 1);

      // Massive curved comet tail spanning up to 0.38 of the cosmic trajectory behind the flying star
      trailMesh.visible = frame.trailOpacity > 0.005;
      if (trailMesh.visible) {
        camera.getWorldDirection(camForward);
        const headU = clamp(frame.flightU, 0.004, 1);
        const tailT = clamp(headU / 0.25, 0, 1);
        const tailSpan = 0.48 * tailT * tailT * (3 - 2 * tailT);
        const tailStartU = Math.max(0, headU - tailSpan);

        const posAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
        const colAttr = trailGeo.getAttribute('color') as THREE.BufferAttribute;
        for (let i = 0; i <= TRAIL_SEGMENTS; i++) {
          const t = i / TRAIL_SEGMENTS;
          const u = tailStartU + (headU - tailStartU) * t;
          const pt = samplePrologueLightPoint(u);
          pSample.set(pt.x, pt.y, pt.z);
          const nextPt = samplePrologueLightPoint(Math.min(1, u + 0.012));
          pNext.set(nextPt.x, nextPt.y, nextPt.z);

          dirVec.subVectors(pNext, pSample);
          if (dirVec.lengthSq() < 1e-6) dirVec.set(0, -1, 1);
          dirVec.normalize();
          sideVec.crossVectors(dirVec, camForward).normalize();
          if (sideVec.lengthSq() < 1e-6) sideVec.set(1, 0, 0);

          const halfW = 0.056 * Math.pow(t, 0.85) * (1 - 0.18 * Math.pow(t, 4));
          const lum = Math.pow(t, 1.35);
          const idx = i * 2;
          trailPositions[idx * 3] = pSample.x - sideVec.x * halfW;
          trailPositions[idx * 3 + 1] = pSample.y - sideVec.y * halfW;
          trailPositions[idx * 3 + 2] = pSample.z - sideVec.z * halfW;
          trailPositions[(idx + 1) * 3] = pSample.x + sideVec.x * halfW;
          trailPositions[(idx + 1) * 3 + 1] = pSample.y + sideVec.y * halfW;
          trailPositions[(idx + 1) * 3 + 2] = pSample.z + sideVec.z * halfW;

          trailColors[idx * 3] = 1.0 * lum;
          trailColors[idx * 3 + 1] = (0.78 + 0.2 * lum) * lum;
          trailColors[idx * 3 + 2] = (0.44 + 0.48 * lum) * lum;
          trailColors[(idx + 1) * 3] = trailColors[idx * 3];
          trailColors[(idx + 1) * 3 + 1] = trailColors[idx * 3 + 1];
          trailColors[(idx + 1) * 3 + 2] = trailColors[idx * 3 + 2];
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        trailMat.opacity = clamp(frame.trailOpacity * 0.94, 0, 1);
      }

      // Ground light pool after star lands on floor at (0, -0.36, 0)
      groundPoolMesh.visible = frame.groundPoolOpacity > 0.004;
      groundPoolMesh.scale.setScalar(0.55 + frame.groundPoolOpacity * 0.95 + 0.04 * Math.sin(elapsed * 4.5));
      groundPoolMat.opacity = clamp(frame.groundPoolOpacity * 0.72, 0, 0.85);

      // Orbiting ASCII characters around ground star -> converging & connecting into the 3D box lattice
      asciiBoxGroup.visible = frame.asciiOpacity > 0.004;
      if (asciiBoxGroup.visible) {
        asciiBoxGroup.position.copy(boxPosition);
        asciiBoxGroup.rotation.copy(boxRotation);
        invBoxQuat.copy(asciiBoxGroup.quaternion).invert().multiply(camera.quaternion);
        const orbitP = frame.asciiOrbitProgress;
        const buildP = frame.asciiBuildProgress;
        const connectP = frame.asciiConnectProgress;

        for (let i = 0; i < asciiCount; i++) {
          const item = asciiTargets[i];
          const localU = clamp((buildP - item.stagger) / (1 - item.stagger), 0, 1);
          const easeU = localU * localU * (3 - 2 * localU);
          const arcBell = Math.sin(easeU * Math.PI);

          const angle = item.orbitPhase0 + orbitP * item.orbitSpeed * Math.PI * 2;
          const lx = Math.cos(angle) * item.orbitRadius;
          const ly = Math.sin(angle * 2 + item.armIndex) * item.orbitWaveAmp;
          const lz = Math.sin(angle) * item.orbitRadius;

          const y1 = ly * COS_GALAXY_X - lz * SIN_GALAXY_X;
          const oz = ly * SIN_GALAXY_X + lz * COS_GALAXY_X;
          const ox = lx * COS_GALAXY_Z - y1 * SIN_GALAXY_Z;
          const oy = lx * SIN_GALAXY_Z + y1 * COS_GALAXY_Z + item.orbitDiskY;

          const x = THREE.MathUtils.lerp(ox, item.tx, easeU);
          const y = THREE.MathUtils.lerp(oy, item.ty, easeU) + item.swirlLift * arcBell * (1 - easeU * 0.5);
          const z = THREE.MathUtils.lerp(oz, item.tz, easeU);

          livePos[i * 3] = x;
          livePos[i * 3 + 1] = y;
          livePos[i * 3 + 2] = z;

          dummy.position.set(x, y, z);
          dummy.quaternion.copy(invBoxQuat);
          // Crisp uniform cosmic scale during orbit, subtle brightness lock into box lattice
          const s = item.baseScale * (0.94 + 0.06 * easeU + 0.18 * arcBell);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          asciiMesh.setMatrixAt(i, dummy.matrix);

          // Gentle shimmer during spiral orbit, lock glyph cleanly on box arrival
          const glyphId =
            localU < 0.86
              ? (item.glyphIndex + Math.floor(elapsed * 5.2 + i)) % ASCII_GLYPHS.length
              : item.glyphIndex;
          asciiCells[i * 2] = (glyphId % 8) / 8;
          asciiCells[i * 2 + 1] = 1 - (Math.floor(glyphId / 8) + 1) / 4;
        }
        asciiMesh.instanceMatrix.needsUpdate = true;
        cellAttr.needsUpdate = true;
        asciiMat.opacity = clamp(frame.asciiOpacity * 0.96, 0, 1);

        connectionLines.visible = connectP > 0.005;
        if (connectionLines.visible) {
          const edgePosAttr = connectionGeo.getAttribute('position') as THREE.BufferAttribute;
          const edgeColAttr = connectionGeo.getAttribute('color') as THREE.BufferAttribute;
          for (let e = 0; e < asciiEdges.length; e++) {
            const edge = asciiEdges[e];
            const rawE = clamp((connectP - edge.stagger) / (1 - edge.stagger), 0, 1);
            const drawU = rawE * rawE * (3 - 2 * rawE);
            const i6 = e * 6;
            if (drawU <= 0.01) {
              edgePositions[i6] = 0;
              edgePositions[i6 + 1] = 0;
              edgePositions[i6 + 2] = 0;
              edgePositions[i6 + 3] = 0;
              edgePositions[i6 + 4] = 0;
              edgePositions[i6 + 5] = 0;
              edgeColors[i6] = 0;
              edgeColors[i6 + 1] = 0;
              edgeColors[i6 + 2] = 0;
              edgeColors[i6 + 3] = 0;
              edgeColors[i6 + 4] = 0;
              edgeColors[i6 + 5] = 0;
              continue;
            }
            const ax = livePos[edge.a * 3];
            const ay = livePos[edge.a * 3 + 1];
            const az = livePos[edge.a * 3 + 2];
            const bx = livePos[edge.b * 3];
            const by = livePos[edge.b * 3 + 1];
            const bz = livePos[edge.b * 3 + 2];

            edgePositions[i6] = ax;
            edgePositions[i6 + 1] = ay;
            edgePositions[i6 + 2] = az;
            edgePositions[i6 + 3] = ax + (bx - ax) * drawU;
            edgePositions[i6 + 4] = ay + (by - ay) * drawU;
            edgePositions[i6 + 5] = az + (bz - az) * drawU;

            const intensity = drawU;
            const r = edge.isRibbon ? 1.0 * intensity : 1.0 * intensity;
            const g = edge.isRibbon ? 0.34 * intensity : 0.85 * intensity;
            const b = edge.isRibbon ? 0.42 * intensity : 0.56 * intensity;
            edgeColors[i6] = r;
            edgeColors[i6 + 1] = g;
            edgeColors[i6 + 2] = b;
            edgeColors[i6 + 3] = r * 1.05;
            edgeColors[i6 + 4] = g * 1.05;
            edgeColors[i6 + 5] = b * 1.05;
          }
          edgePosAttr.needsUpdate = true;
          edgeColAttr.needsUpdate = true;
          connectionMat.opacity = clamp(frame.asciiOpacity * connectP * 0.86, 0, 0.9);
        }
      }

      // Feathered Light Beam & Box Solidification Flash
      beamOuterMesh.visible = frame.beamIntensity > 0.004;
      beamCoreMesh.visible = frame.beamIntensity > 0.004;
      const beamYaw = Math.atan2(camera.position.x, camera.position.z);
      const beamRadialPulse = 0.72 + 0.36 * frame.beamIntensity + 0.04 * Math.sin(elapsed * 7.2);
      beamOuterMesh.rotation.y = beamYaw;
      beamCoreMesh.rotation.y = beamYaw;
      beamOuterMesh.scale.set(beamRadialPulse, 1, 1);
      beamCoreMesh.scale.set(beamRadialPulse, 1, 1);
      beamOuterMat.opacity = clamp(frame.beamIntensity * 0.38, 0, 0.55);
      beamCoreMat.opacity = clamp(frame.beamIntensity * 0.42, 0, 0.62);

      const ringU = frame.ringProgress;
      const ringAlpha =
        clamp(ringU / 0.14, 0, 1) * (1 - clamp((ringU - 0.25) / 0.75, 0, 1));
      ringMesh.visible = ringAlpha > 0.004 && frame.ringProgress > 0.001;
      ringMesh.scale.setScalar(0.35 + ringU * 5.8);
      ringMat.opacity = clamp(ringAlpha * 0.72, 0, 0.85);

      flashSprite.visible = frame.flashIntensity > 0.004;
      flashSprite.scale.setScalar(1.2 + frame.flashIntensity * 4.4);
      flashMat.opacity = clamp(frame.flashIntensity * 0.82, 0, 0.92);

      light.position.copy(seedPos).add(new THREE.Vector3(0, 0.65, 0.4));
      light.intensity = clamp(
        frame.lightCoreIntensity * 2.2 +
          frame.groundPoolOpacity * 2.4 +
          frame.beamIntensity * 6.5 +
          frame.flashIntensity * 4.2,
        0,
        12
      );
    },
    dispose: () => {
      starTex.dispose();
      haloTex.dispose();
      beamTex.dispose();
      ringTex.dispose();
      glyphTex.dispose();
      haloMat.dispose();
      starMat.dispose();
      trailGeo.dispose();
      trailMat.dispose();
      groundPoolGeo.dispose();
      groundPoolMat.dispose();
      beamOuterGeo.dispose();
      beamOuterMat.dispose();
      beamCoreGeo.dispose();
      beamCoreMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      flashMat.dispose();
      asciiQuadGeo.dispose();
      asciiMat.dispose();
      asciiMesh.dispose();
      connectionGeo.dispose();
      connectionMat.dispose();
    },
  };
}
