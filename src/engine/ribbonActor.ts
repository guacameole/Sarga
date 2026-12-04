import * as THREE from 'three';
import { clamp, damp } from '@/lib/asciiRamp';
import {
  buildBoxAndSpiralTrackPoints,
  pickRibbonEdgeExit,
  sampleEpilogueCometPoint,
  type RibbonEdgeExit,
} from '@/lib/ribbonKinematics';
import type { ScrollStageState } from '@/lib/scrollTimeline';

export interface RibbonActor {
  boxAttachAnchor: THREE.Group;
  group: THREE.Group;
  update: (params: {
    dt: number;
    elapsed: number;
    stage: ScrollStageState;
    camera: THREE.PerspectiveCamera;
    unfoldTarget?: {
      lipAnchor: THREE.Object3D;
      creaseAnchor: THREE.Object3D;
    };
    turnTarget?: {
      id?: string;
      cardGroup: THREE.Object3D;
      turnAnchor: THREE.Object3D;
      turnDir: 1 | -1;
      progress: number;
      entryXFrac: number;
      entryYFrac: number;
      exitXFrac: number;
      exitYFrac: number;
    };
    deviUnrollTarget?: {
      cardGroup: THREE.Object3D;
      topCoverAnchor: THREE.Object3D;
      scrollTipAnchor: THREE.Object3D;
      progress: number;
    };
    sargaTarget?: {
      startAnchor: THREE.Object3D;
      endAnchor: THREE.Object3D;
      entryXFrac: number;
      entryYFrac: number;
      exitXFrac: number;
      exitYFrac: number;
      progress: number;
    };
    darshanTryTarget?: {
      cardGroup: THREE.Object3D;
      lipAnchor: THREE.Object3D;
      progress: number;
    };
    epilogueTarget?: {
      darshanAnchor: THREE.Object3D;
      centerObj: THREE.Object3D;
      sigStartAnchor: THREE.Object3D;
      sigEndAnchor: THREE.Object3D;
      progress: number;
    };
    openingGatherTarget?: {
      boxAnchor: THREE.Object3D;
      burstOutProgress: number;
      gatherProgress: number;
    };
  }) => void;
  dispose: () => void;
}

const SPINE_SEGMENTS = 144;
const RIBBON_WRAPPED_WIDTH = 0.24;
const RIBBON_FLIGHT_WIDTH = 0.155;

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

interface RibbonFabricTextures {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function createFabricTextures(): RibbonFabricTextures {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (cCtx) {
    const grad = cCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#5a070d');
    grad.addColorStop(0.055, '#8c0c15');
    grad.addColorStop(0.24, '#ad141f');
    grad.addColorStop(0.5, '#c21a26');
    grad.addColorStop(0.76, '#ad141f');
    grad.addColorStop(0.945, '#8c0c15');
    grad.addColorStop(1, '#5a070d');
    cCtx.fillStyle = grad;
    cCtx.fillRect(0, 0, size, size);

    cCtx.fillStyle = 'rgba(255, 170, 178, 0.12)';
    cCtx.fillRect(Math.round(size * 0.05), 0, 2, size);
    cCtx.fillRect(Math.round(size * 0.95) - 2, 0, 2, size);

    for (let y = 0; y < size; y += 3) {
      cCtx.fillStyle = y % 6 === 0 ? 'rgba(255, 150, 158, 0.04)' : 'rgba(28, 0, 3, 0.07)';
      cCtx.fillRect(0, y, size, 1.5);
    }
  }

  if (bCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      bCtx.fillStyle = y % 6 === 0 ? '#9e9e9e' : '#646464';
      bCtx.fillRect(0, y, size, 1.5);
    }
    bCtx.fillStyle = '#a8a8a8';
    bCtx.fillRect(0, 0, Math.round(size * 0.055), size);
    bCtx.fillRect(Math.round(size * 0.945), 0, Math.round(size * 0.055), size);
  }

  if (rCtx) {
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      rCtx.fillStyle = y % 6 === 0 ? '#c8c8c8' : '#e0e0e0';
      rCtx.fillRect(0, y, size, 1.5);
    }
    rCtx.fillStyle = '#ededed';
    rCtx.fillRect(0, 0, Math.round(size * 0.055), size);
    rCtx.fillRect(Math.round(size * 0.945), 0, Math.round(size * 0.055), size);
  }

  const makeTex = (canvas: HTMLCanvasElement, colorSpace: THREE.ColorSpace) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.colorSpace = colorSpace;
    tex.anisotropy = 8;
    return tex;
  };

  const colorMap = makeTex(colorCanvas, THREE.SRGBColorSpace);
  const bumpMap = makeTex(bumpCanvas, THREE.NoColorSpace);
  const roughnessMap = makeTex(roughCanvas, THREE.NoColorSpace);

  return {
    colorMap,
    bumpMap,
    roughnessMap,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function createDynamicBandGeometry(): THREE.BufferGeometry {
  const cols = 3;
  const vertCount = (SPINE_SEGMENTS + 1) * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= SPINE_SEGMENTS; i++) {
    const t = i / SPINE_SEGMENTS;
    for (let c = 0; c < cols; c++) {
      const idx = i * cols + c;
      uvs[idx * 2] = c / (cols - 1);
      uvs[idx * 2 + 1] = t * 12.0;
    }
    if (i < SPINE_SEGMENTS) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        const b = a + 1;
        const d = (i + 1) * cols + c;
        const e = d + 1;
        // Outward-facing CCW winding: (d-a) x (b-a) = tangent x sideVec
        indices.push(a, d, b, b, d, e);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Deep cohesive module owning the flat crimson satin ribbon:
 * - Single continuous arc-length-parameterized Catmull-Rom track (`wrap -> bottom-to-top
 *   spiral strictly outside box walls -> wide screen swoop -> random edge exit`)
 * - Zero box intersection, zero bow-knot clutter, butter-smooth continuous unwrapping.
 */
export function createRibbonActor(
  randA: number = Math.random(),
  randB: number = Math.random(),
  edgeExit: RibbonEdgeExit = pickRibbonEdgeExit(randA, randB)
): RibbonActor {
  const boxAttachAnchor = new THREE.Group();
  const group = new THREE.Group();
  const mirrorDir: 1 | -1 = randA < 0.5 ? 1 : -1;

  const fabricTextures = createFabricTextures();
  const epBirthGlowColor = new THREE.Color('#ffdf9e');
  const epCrimsonGlowColor = new THREE.Color('#5a0814');

  const satinMat = new THREE.MeshPhysicalMaterial({
    map: fabricTextures.colorMap,
    bumpMap: fabricTextures.bumpMap,
    bumpScale: 0.008,
    roughnessMap: fabricTextures.roughnessMap,
    roughness: 0.68,
    metalness: 0.0,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
    specularIntensity: 0.24,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#da2834'),
    envMapIntensity: 0.14,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const bandGeo = createDynamicBandGeometry();
  const bandMesh = new THREE.Mesh(bandGeo, satinMat);
  bandMesh.castShadow = true;
  bandMesh.receiveShadow = true;
  bandMesh.renderOrder = 14;
  bandMesh.frustumCulled = false;
  group.add(bandMesh);

  const { points: boxSpiralPts } = buildBoxAndSpiralTrackPoints(mirrorDir);
  const localSpiralCurve = new THREE.CatmullRomCurve3(
    boxSpiralPts.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    false,
    'centripetal',
    0.25
  );

  // Measure exact arc-length fraction where the wrapped loop ends (bottom center front)
  const localWrapLen =
    2.216 + 0.676 * 2 + 2.216 * 0.92; // exact perimeter of wrapped control points
  const spiralTotalLen = localSpiralCurve.getLength();
  const wrapArcFrac = clamp(localWrapLen / Math.max(0.01, spiralTotalLen), 0.1, 0.9);

  // Reusable world-space curve points (box spiral -> screen exit arc appended live per camera/box frame)
  const worldCtrlPts: THREE.Vector3[] = Array.from(
    { length: boxSpiralPts.length + 3 },
    () => new THREE.Vector3()
  );
  const worldCurve = new THREE.CatmullRomCurve3(
    worldCtrlPts,
    false,
    'centripetal',
    0.35
  );

  // Reusable world-space curve points for guiding open the folded Trikala pamphlet
  const guideCtrlPts: THREE.Vector3[] = Array.from(
    { length: 7 },
    () => new THREE.Vector3()
  );
  const guideCurve = new THREE.CatmullRomCurve3(
    guideCtrlPts,
    false,
    'centripetal',
    0.5
  );

  // Reusable 7-station pull curve for clasping the card edge and rotating it 180 deg
  const turnCtrlPts: THREE.Vector3[] = Array.from(
    { length: 7 },
    () => new THREE.Vector3()
  );
  const turnCurve = new THREE.CatmullRomCurve3(
    turnCtrlPts,
    false,
    'centripetal',
    0.5
  );

  // Reusable 8-station vertical S-cascade curve: lifts top cover first,
  // then sweeps down to pull the scroll tip outward into a readable strip.
  const deviCtrlPts: THREE.Vector3[] = Array.from(
    { length: 8 },
    () => new THREE.Vector3()
  );
  const deviCurve = new THREE.CatmullRomCurve3(
    deviCtrlPts,
    false,
    'centripetal',
    0.5
  );

  // Reusable 6-station sweep curve for revealing "Sarga" from a random entry corner
  const sargaCtrlPts: THREE.Vector3[] = Array.from(
    { length: 6 },
    () => new THREE.Vector3()
  );
  const sargaCurve = new THREE.CatmullRomCurve3(
    sargaCtrlPts,
    false,
    'centripetal',
    0.5
  );

  const darshanCtrlPts: THREE.Vector3[] = Array.from(
    { length: 6 },
    () => new THREE.Vector3()
  );
  const darshanCurve = new THREE.CatmullRomCurve3(
    darshanCtrlPts,
    false,
    'centripetal',
    0.5
  );

  // Reusable 22-station Epilogue comet spline: rises from Chakra heart across horizon arc, then sweeps open "Ahammed Yusuf B"
  const epilogueCtrlPts: THREE.Vector3[] = Array.from(
    { length: 22 },
    () => new THREE.Vector3()
  );
  const epilogueCurve = new THREE.CatmullRomCurve3(
    epilogueCtrlPts,
    false,
    'centripetal',
    0.5
  );

  // Epilogue Ribbon Tip Star: luminous 4-point star + warm champagne halo rising out of
  // Darshan's converged light and gliding at the ribbon tip to reveal "Ahammed Yusuf B".
  const epStarCanvas = document.createElement('canvas');
  epStarCanvas.width = 128;
  epStarCanvas.height = 128;
  const esCtx = epStarCanvas.getContext('2d');
  if (esCtx) {
    const c = 64;
    esCtx.clearRect(0, 0, 128, 128);
    const coreGrad = esCtx.createRadialGradient(c, c, 0, c, c, 54);
    coreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    coreGrad.addColorStop(0.16, 'rgba(255, 244, 210, 0.95)');
    coreGrad.addColorStop(0.42, 'rgba(255, 210, 136, 0.42)');
    coreGrad.addColorStop(1.0, 'rgba(255, 175, 105, 0.0)');
    esCtx.fillStyle = coreGrad;
    esCtx.fillRect(0, 0, 128, 128);

    // Primary crisp 4-point diamond star rays
    esCtx.save();
    esCtx.translate(c, c);
    for (const rot of [0, Math.PI * 0.5]) {
      esCtx.save();
      esCtx.rotate(rot);
      const rayGrad = esCtx.createLinearGradient(-60, 0, 60, 0);
      rayGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      rayGrad.addColorStop(0.45, 'rgba(255, 248, 224, 0.85)');
      rayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
      rayGrad.addColorStop(0.55, 'rgba(255, 248, 224, 0.85)');
      rayGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      esCtx.fillStyle = rayGrad;
      esCtx.beginPath();
      esCtx.moveTo(-60, 0);
      esCtx.quadraticCurveTo(0, -3.4, 60, 0);
      esCtx.quadraticCurveTo(0, 3.4, -60, 0);
      esCtx.fill();
      esCtx.restore();
    }
    // Delicate diagonal accents
    for (const rot of [Math.PI * 0.25, -Math.PI * 0.25]) {
      esCtx.save();
      esCtx.rotate(rot);
      const diagGrad = esCtx.createLinearGradient(-34, 0, 34, 0);
      diagGrad.addColorStop(0.0, 'rgba(255, 240, 200, 0)');
      diagGrad.addColorStop(0.5, 'rgba(255, 240, 200, 0.45)');
      diagGrad.addColorStop(1.0, 'rgba(255, 240, 200, 0)');
      esCtx.fillStyle = diagGrad;
      esCtx.beginPath();
      esCtx.moveTo(-34, 0);
      esCtx.quadraticCurveTo(0, -1.8, 34, 0);
      esCtx.quadraticCurveTo(0, 1.8, -34, 0);
      esCtx.fill();
      esCtx.restore();
    }
    esCtx.restore();
  }
  const epStarTex = new THREE.CanvasTexture(epStarCanvas);
  epStarTex.colorSpace = THREE.SRGBColorSpace;

  const epHaloCanvas = document.createElement('canvas');
  epHaloCanvas.width = 64;
  epHaloCanvas.height = 64;
  const ehCtx = epHaloCanvas.getContext('2d');
  if (ehCtx) {
    const grad = ehCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0.0, 'rgba(255, 236, 188, 0.85)');
    grad.addColorStop(0.38, 'rgba(255, 198, 128, 0.34)');
    grad.addColorStop(1.0, 'rgba(255, 160, 100, 0)');
    ehCtx.fillStyle = grad;
    ehCtx.fillRect(0, 0, 64, 64);
  }
  const epHaloTex = new THREE.CanvasTexture(epHaloCanvas);
  epHaloTex.colorSpace = THREE.SRGBColorSpace;

  const _epTipPos = new THREE.Vector3();
  const epTipHaloMat = new THREE.SpriteMaterial({
    map: epHaloTex,
    color: '#ffe4ad',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const epilogueTipHalo = new THREE.Sprite(epTipHaloMat);
  epilogueTipHalo.renderOrder = 15;
  epilogueTipHalo.visible = false;

  const epTipStarMat = new THREE.SpriteMaterial({
    map: epStarTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const epilogueTipStar = new THREE.Sprite(epTipStarMat);
  epilogueTipStar.renderOrder = 16;
  epilogueTipStar.visible = false;
  group.add(epilogueTipHalo, epilogueTipStar);

  // Reusable 10-station lasso corral sweeping wide around the hovering keepsake cloud back down to the box
  const gatherCtrlPts: THREE.Vector3[] = Array.from(
    { length: 10 },
    () => new THREE.Vector3()
  );
  const gatherCurve = new THREE.CatmullRomCurve3(
    gatherCtrlPts,
    false,
    'centripetal',
    0.5
  );

  const epDarshanPos = new THREE.Vector3();
  const epCenterPos = new THREE.Vector3();
  const epSigStartPos = new THREE.Vector3();
  const epSigEndPos = new THREE.Vector3();
  const epSigMidPos = new THREE.Vector3();

  const worldSpine: THREE.Vector3[] = Array.from(
    { length: SPINE_SEGMENTS + 1 },
    () => new THREE.Vector3()
  );
  const tangents: THREE.Vector3[] = Array.from(
    { length: SPINE_SEGMENTS + 1 },
    () => new THREE.Vector3()
  );

  let smoothUnwrap = 0;
  let smoothGuide = 0;
  let smoothTurn = 0;
  let lastTurnId = '';
  let smoothDevi = 0;
  let smoothSarga = 0;
  let smoothDarshanTry = 0;
  let smoothGather = 0;

  const anchorWorldPos = new THREE.Vector3();
  const anchorWorldQuat = new THREE.Quaternion();
  const boxRightAxis = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const lastSpiralEnd = new THREE.Vector3();
  const radialOut = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const prevSideVec = new THREE.Vector3();
  const normVec = new THREE.Vector3();
  const desiredNorm = new THREE.Vector3();
  const negCamForward = new THREE.Vector3();
  const lipWorldPos = new THREE.Vector3();
  const creaseWorldPos = new THREE.Vector3();
  const turnCardPos = new THREE.Vector3();
  const turnEdgePos = new THREE.Vector3();
  const deviCardPos = new THREE.Vector3();
  const deviTopPos = new THREE.Vector3();
  const deviTipPos = new THREE.Vector3();
  const sargaStartPos = new THREE.Vector3();
  const sargaEndPos = new THREE.Vector3();
  const sargaMidPos = new THREE.Vector3();

  // Initialize static wrapped pose cleanly on mount
  const initWrappedStatic = () => {
    const posAttr = bandGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = bandGeo.getAttribute('normal') as THREE.BufferAttribute;
    const offsets = [-0.5, 0, 0.5];
    const tmpP = new THREE.Vector3();
    const tmpT = new THREE.Vector3();
    const rightX = new THREE.Vector3(1, 0, 0);
    const tmpN = new THREE.Vector3();

    for (let i = 0; i <= SPINE_SEGMENTS; i++) {
      const u = i / SPINE_SEGMENTS;
      const tCurve = u * wrapArcFrac;
      localSpiralCurve.getPointAt(tCurve, tmpP);
      localSpiralCurve.getTangentAt(tCurve, tmpT).normalize();
      tmpN.crossVectors(tmpT, rightX).normalize();

      for (let c = 0; c < 3; c++) {
        const idx = i * 3 + c;
        const off = offsets[c] * RIBBON_WRAPPED_WIDTH;
        const crown = c === 1 ? 0.0025 : 0;
        posAttr.setXYZ(
          idx,
          tmpP.x + off + tmpN.x * crown,
          tmpP.y + tmpN.y * crown,
          tmpP.z + tmpN.z * crown
        );
        normAttr.setXYZ(idx, tmpN.x, tmpN.y, tmpN.z);
      }
    }
    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    bandGeo.computeBoundingSphere();
  };

  initWrappedStatic();

  const extrudeCameraStreamer = (
    curve: THREE.CatmullRomCurve3,
    tailPos: number,
    headPos: number,
    wavePhase: number,
    widthFn: (u: number) => number,
    alignUp: boolean = false
  ) => {
    const span = Math.max(0.01, headPos - tailPos);
    for (let i = 0; i <= SPINE_SEGMENTS; i++) {
      const u = i / SPINE_SEGMENTS;
      const tCurve = clamp(tailPos + u * span, 0, 1);
      curve.getPointAt(tCurve, worldSpine[i]);
      curve.getTangentAt(tCurve, tangents[i]).normalize();

      const waveEnv = Math.sin(u * Math.PI);
      const wave = Math.sin(u * 6.0 - wavePhase) * 0.01 * waveEnv;
      worldSpine[i].addScaledVector(negCamForward, wave * 0.45);
      worldSpine[i].addScaledVector(camUp, wave * 0.65);
    }

    const posAttr = bandGeo.getAttribute('position') as THREE.BufferAttribute;
    const normAttr = bandGeo.getAttribute('normal') as THREE.BufferAttribute;
    const offsets = [-0.5, 0, 0.5];

    for (let i = 0; i <= SPINE_SEGMENTS; i++) {
      const u = i / SPINE_SEGMENTS;
      const tangent = tangents[i];

      if (alignUp) {
        // Minimal-twist Bishop frame seeded to camUp for horizontal flip arcs
        if (i === 0) {
          sideVec
            .copy(camUp)
            .addScaledVector(tangent, -camUp.dot(tangent));
          if (sideVec.lengthSq() < 1e-4) sideVec.set(0, 1, 0);
          sideVec.normalize();
        } else {
          sideVec
            .copy(prevSideVec)
            .addScaledVector(tangent, -prevSideVec.dot(tangent));
          if (sideVec.lengthSq() < 1e-4) sideVec.copy(prevSideVec);
          sideVec.normalize();
        }
        prevSideVec.copy(sideVec);
        normVec.crossVectors(tangent, sideVec).normalize();
      } else {
        // Stable camera-facing ribbon frame: tangent runs in [camRight, camUp] plane
        // so cross(tangent, negCamForward) never hits a vertical gimbal singularity
        desiredNorm.copy(negCamForward).normalize();

        sideVec.crossVectors(tangent, desiredNorm);
        if (sideVec.lengthSq() < 1e-4) {
          sideVec.copy(camRight);
        } else {
          sideVec.normalize();
        }
        if (i > 0 && sideVec.dot(prevSideVec) < 0) {
          sideVec.negate();
        }
        prevSideVec.copy(sideVec);
        normVec.crossVectors(tangent, sideVec).normalize();
        if (normVec.dot(desiredNorm) < 0) {
          normVec.negate();
        }
      }

      const liveWidth = widthFn(u);
      for (let c = 0; c < 3; c++) {
        const idx = i * 3 + c;
        const off = offsets[c] * liveWidth;
        const crown = c === 1 ? 0.0022 : 0;
        posAttr.setXYZ(
          idx,
          worldSpine[i].x + sideVec.x * off + normVec.x * crown,
          worldSpine[i].y + sideVec.y * off + normVec.y * crown,
          worldSpine[i].z + sideVec.z * off + normVec.z * crown
        );
        normAttr.setXYZ(idx, normVec.x, normVec.y, normVec.z);
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    bandGeo.computeBoundingSphere();
  };

  return {
    boxAttachAnchor,
    group,
    update: ({
      dt,
      elapsed,
      stage,
      camera,
      unfoldTarget,
      turnTarget,
      deviUnrollTarget,
      sargaTarget,
      darshanTryTarget,
      epilogueTarget,
      openingGatherTarget,
    }) => {
      const targetUnwrap = stage.ribbonUnwrapProgress;
      smoothUnwrap =
        targetUnwrap >= 0.9995 && smoothUnwrap > 0.985
          ? 1
          : targetUnwrap <= 0.0005 && smoothUnwrap < 0.002
            ? 0
            : damp(smoothUnwrap, targetUnwrap, 11.5, dt);

      const targetGuide = stage.ribbonGuideProgress;
      smoothGuide =
        targetGuide >= 0.9995 && smoothGuide > 0.996
          ? 1
          : targetGuide <= 0.0005 && smoothGuide < 0.002
            ? 0
            : damp(smoothGuide, targetGuide, 7.2, dt);

      const nextTurnId = turnTarget?.id ?? '';
      const targetTurn = turnTarget ? turnTarget.progress : 0;
      if (nextTurnId !== lastTurnId) {
        lastTurnId = nextTurnId;
        smoothTurn = targetTurn;
      } else {
        smoothTurn =
          targetTurn >= 0.9995 && smoothTurn > 0.996
            ? 1
            : targetTurn <= 0.0005 && smoothTurn < 0.002
              ? 0
              : damp(smoothTurn, targetTurn, 7.2, dt);
      }

      const targetDevi = deviUnrollTarget ? deviUnrollTarget.progress : 0;
      smoothDevi =
        targetDevi >= 0.9995 && smoothDevi > 0.996
          ? 1
          : targetDevi <= 0.0005 && smoothDevi < 0.002
            ? 0
            : damp(smoothDevi, targetDevi, 7.2, dt);

      const targetSarga = sargaTarget ? sargaTarget.progress : 0;
      smoothSarga =
        targetSarga >= 0.9995 && smoothSarga > 0.996
          ? 1
          : targetSarga <= 0.0005 && smoothSarga < 0.002
            ? 0
            : damp(smoothSarga, targetSarga, 7.5, dt);

      const targetDarshanTry = darshanTryTarget ? darshanTryTarget.progress : 0;
      smoothDarshanTry =
        targetDarshanTry >= 0.9995 && smoothDarshanTry > 0.996
          ? 1
          : targetDarshanTry <= 0.0005 && smoothDarshanTry < 0.002
            ? 0
            : damp(smoothDarshanTry, targetDarshanTry, 9.0, dt);

      const targetGather = openingGatherTarget
        ? clamp((openingGatherTarget.burstOutProgress - 0.8) / 0.2, 0, 1) *
        0.12 +
        openingGatherTarget.gatherProgress * 0.88
        : 0;
      smoothGather =
        targetGather >= 0.9995 && smoothGather > 0.996
          ? 1
          : targetGather <= 0.0005 && smoothGather < 0.002
            ? 0
            : damp(smoothGather, targetGather, 16.0, dt);

      const boxRibbonActive = smoothUnwrap < 0.995;
      const gatherActive =
        !boxRibbonActive &&
        Boolean(openingGatherTarget) &&
        smoothGather > 0.002 &&
        smoothGather < 0.996;
      const unfoldGuideActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(unfoldTarget) &&
        smoothGuide > 0.002 &&
        smoothGuide < 0.996;
      const turnActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(turnTarget) &&
        smoothTurn > 0.002 &&
        smoothTurn < 0.996;
      const deviActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(deviUnrollTarget) &&
        smoothDevi > 0.002 &&
        smoothDevi < 0.996;
      const sargaActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(sargaTarget) &&
        smoothSarga > 0.002 &&
        smoothSarga < 0.996;
      const darshanTryActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(darshanTryTarget) &&
        smoothDarshanTry > 0.002 &&
        smoothDarshanTry < 0.996;
      const epilogueP = epilogueTarget ? epilogueTarget.progress : 0;
      const epilogueActive =
        !boxRibbonActive &&
        !gatherActive &&
        Boolean(epilogueTarget) &&
        epilogueP > 0.002 &&
        epilogueP < 0.996;

      group.visible =
        boxRibbonActive ||
        gatherActive ||
        unfoldGuideActive ||
        turnActive ||
        deviActive ||
        sargaActive ||
        darshanTryActive ||
        epilogueActive;
      if (!group.visible) {
        return;
      }

      const boxFade = clamp(stage.boxRevealProgress, 0, 1);
      const boxGlow =
        boxFade < 0.995 ? Math.sin(boxFade * Math.PI) * 0.95 : 0;
      satinMat.opacity = boxFade;
      satinMat.depthWrite = boxFade > 0.72;
      if (boxGlow > 0.002) {
        satinMat.emissive.copy(epBirthGlowColor);
        satinMat.emissiveIntensity = boxGlow;
      } else {
        satinMat.emissiveIntensity = 0;
      }
      const inBoxRegion = stage.tenthCardJourneyProgress < 0.05;
      bandMesh.receiveShadow = inBoxRegion;
      bandMesh.castShadow = inBoxRegion;

      if (gatherActive && openingGatherTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        openingGatherTarget.boxAnchor.getWorldPosition(anchorWorldPos);
        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const planeDist = Math.max(
          2.0,
          anchorWorldPos.distanceTo(camera.position)
        );
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;
        const orbitX = Math.max(2.22, visW * 0.5);
        const pullDown = smoothstep(openingGatherTarget.gatherProgress);

        // Graceful calligraphic spiral lasso sweeping diagonally over & around the sky amphitheater
        gatherCtrlPts[0]
          .copy(anchorWorldPos)
          .addScaledVector(camRight, -visW * 1.15)
          .addScaledVector(camUp, 3.85)
          .addScaledVector(negCamForward, 1.0);
        gatherCtrlPts[1]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(-orbitX * 1.12, 3.55, -0.35));
        gatherCtrlPts[2]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(0.35 * orbitX, 3.72 * (1 - 0.14 * pullDown), -0.95));
        gatherCtrlPts[3]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(orbitX * 1.18, 2.75, 0.28));
        gatherCtrlPts[4]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(orbitX * 0.92, 1.05, 1.48));
        gatherCtrlPts[5]
          .copy(anchorWorldPos)
          .add(
            new THREE.Vector3(
              -0.28 * orbitX,
              0.78 * (1 - 0.28 * pullDown) + 0.18,
              1.68
            )
          );
        gatherCtrlPts[6]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(-orbitX * 1.15, 1.38, 1.18));
        gatherCtrlPts[7]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(-orbitX * 0.82, 2.85, 0.85));
        gatherCtrlPts[8]
          .copy(anchorWorldPos)
          .add(new THREE.Vector3(0.48 * orbitX, 3.38, 1.12));
        gatherCtrlPts[9]
          .copy(anchorWorldPos)
          .addScaledVector(camRight, visW * 1.25)
          .addScaledVector(camUp, 4.15)
          .addScaledVector(negCamForward, 0.85);

        gatherCurve.arcLengthDivisions = 240;
        gatherCurve.updateArcLengths();

        const lead = smoothstep(smoothGather);
        const headRaw = 0.08 + lead * 1.24;
        const headPos = clamp(headRaw, 0.04, 1);
        const tailPos = clamp(headRaw - 0.32, 0, 0.995);
        satinMat.opacity = 1 - smoothstep((lead - 0.88) / 0.11);

        extrudeCameraStreamer(
          gatherCurve,
          tailPos,
          headPos,
          smoothGather * 9.0 + elapsed * 4.0,
          (u) => 0.075 * (1 - 0.15 * u),
          false
        );
        return;
      }

      if (epilogueActive && epilogueTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        epilogueTarget.darshanAnchor.getWorldPosition(epDarshanPos);
        epilogueTarget.centerObj.getWorldPosition(epCenterPos);
        epilogueTarget.sigStartAnchor.getWorldPosition(epSigStartPos);
        epilogueTarget.sigEndAnchor.getWorldPosition(epSigEndPos);
        epSigMidPos.lerpVectors(epSigStartPos, epSigEndPos, 0.5);

        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const rawDist = Math.max(2.0, epCenterPos.distanceTo(camera.position));
        const targetEpDist =
          camera.aspect < 0.85 ? clamp(3.3 / camera.aspect, 3.8, 6.2) : 4.2;
        const planeDist = Math.min(rawDist, targetEpDist + 1.2);
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;

        // 1. Single celestial comet arc rising from Chakra heart over horizon to lower-left of signature (indices 0..16)
        for (let i = 0; i <= 16; i++) {
          const pt = sampleEpilogueCometPoint(i / 16, epDarshanPos, epCenterPos);
          epilogueCtrlPts[i].set(pt.x, pt.y, pt.z);
        }
        // 2. Curve cleanly up-right into "Ahammed Yusuf B" underline, then clear upper-right exit (indices 17..21)
        epilogueCtrlPts[17]
          .copy(epSigStartPos)
          .addScaledVector(camRight, -0.24)
          .addScaledVector(camUp, -0.22)
          .addScaledVector(negCamForward, 0.19);
        epilogueCtrlPts[18]
          .copy(epSigStartPos)
          .addScaledVector(negCamForward, 0.16);
        epilogueCtrlPts[19]
          .copy(epSigMidPos)
          .addScaledVector(camUp, 0.015)
          .addScaledVector(negCamForward, 0.17);
        epilogueCtrlPts[20]
          .copy(epSigEndPos)
          .addScaledVector(negCamForward, 0.16);
        epilogueCtrlPts[21]
          .copy(epCenterPos)
          .addScaledVector(camRight, visW * 1.35)
          .addScaledVector(camUp, visH * 0.72)
          .addScaledVector(negCamForward, 0.12);

        epilogueCurve.arcLengthDivisions = 360;
        epilogueCurve.updateArcLengths();

        // Sync comet ascent (0.00..0.62), signature underline sweep lockstep with signatureRevealProgress (0.62..0.96), and exit (0.90..1.00)
        const ascendLead = smoothstep(clamp(epilogueP / 0.62, 0, 1));
        const sweepSig = smoothstep(clamp((epilogueP - 0.62) / 0.34, 0, 1));
        const exitSky = smoothstep(clamp((epilogueP - 0.9) / 0.1, 0, 1));

        const birthFade = smoothstep(clamp(epilogueP / 0.24, 0, 1));
        const birthWarmth = 1 - smoothstep(clamp(epilogueP / 0.36, 0, 1));
        const exitFade = 1 - smoothstep(clamp((epilogueP - 0.9) / 0.09, 0, 1));

        const headRaw = 0.66 * ascendLead + 0.15 * sweepSig + 0.24 * exitSky;
        const tailPos = clamp(headRaw - 0.19, 0, 0.992);
        const headClamped = clamp(headRaw, tailPos + 0.004, 1);

        satinMat.opacity = birthFade * exitFade;
        satinMat.depthWrite = birthFade > 0.85;
        satinMat.emissive.lerpColors(epCrimsonGlowColor, epBirthGlowColor, birthWarmth);
        satinMat.emissiveIntensity = THREE.MathUtils.lerp(0.06, 1.55, birthWarmth);

        const birthWidth = THREE.MathUtils.lerp(0.14, 1.0, smoothstep(clamp(epilogueP / 0.28, 0, 1)));
        extrudeCameraStreamer(
          epilogueCurve,
          tailPos,
          headClamped,
          epilogueP * 7.5 + elapsed * 3.2,
          (u) => 0.062 * birthWidth * Math.pow(Math.sin(u * Math.PI), 0.72),
          false
        );

        // Glowing Star of Light riding smoothly at the ribbon's leading tip
        epilogueCurve.getPointAt(headClamped, _epTipPos);
        const starGate =
          smoothstep(clamp(epilogueP / 0.12, 0, 1)) *
          (1 - smoothstep(clamp((epilogueP - 0.88) / 0.1, 0, 1)));
        const birthStarBoost = 1 - smoothstep(clamp(epilogueP / 0.32, 0, 1));
        const starPulse = 1 + 0.08 * Math.sin(elapsed * 5.2);
        const starScale = (0.38 + 0.24 * birthStarBoost) * starPulse;
        const haloScale = (0.58 + 0.34 * birthStarBoost) * starPulse;

        epilogueTipStar.visible = starGate > 0.004;
        epilogueTipHalo.visible = starGate > 0.004;
        epilogueTipStar.position.copy(_epTipPos);
        epilogueTipHalo.position.copy(_epTipPos);
        epilogueTipStar.scale.set(starScale, starScale, 1);
        epilogueTipHalo.scale.set(haloScale, haloScale, 1);
        epTipStarMat.rotation = elapsed * 0.45;
        epTipStarMat.opacity = clamp(starGate * 0.96, 0, 1);
        epTipHaloMat.opacity = clamp(starGate * (0.62 + 0.32 * birthStarBoost), 0, 1);
        return;
      }
      epilogueTipStar.visible = false;
      epilogueTipHalo.visible = false;

      if (darshanTryActive && darshanTryTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        darshanTryTarget.cardGroup.getWorldPosition(deviCardPos);
        darshanTryTarget.lipAnchor.getWorldPosition(lipWorldPos);

        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const planeDist = Math.max(2.0, deviCardPos.distanceTo(camera.position));
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;

        const pull1 =
          Math.sin(
            smoothstep(clamp((smoothDarshanTry - 0.12) / 0.34, 0, 1)) * Math.PI
          ) * 0.72;
        const pull2 = Math.sin(
          smoothstep(clamp((smoothDarshanTry - 0.46) / 0.38, 0, 1)) * Math.PI
        );
        const pullStretch = Math.max(pull1, pull2);
        const jitter =
          pullStretch > 0.1
            ? Math.sin(elapsed * 36.0) * 0.018 * pullStretch
            : 0;

        darshanCtrlPts[0]
          .copy(deviCardPos)
          .addScaledVector(camRight, -visW * 0.9)
          .addScaledVector(camUp, -visH * 0.18)
          .addScaledVector(negCamForward, 0.22);
        darshanCtrlPts[1]
          .copy(lipWorldPos)
          .addScaledVector(camRight, -0.44)
          .addScaledVector(camUp, 0.14)
          .addScaledVector(negCamForward, 0.18);
        darshanCtrlPts[2]
          .copy(lipWorldPos)
          .addScaledVector(camUp, 0.015 + jitter)
          .addScaledVector(negCamForward, 0.09);
        darshanCtrlPts[3]
          .copy(lipWorldPos)
          .addScaledVector(camRight, 0.34 + pullStretch * 0.16)
          .addScaledVector(camUp, 0.24 + pullStretch * 0.22 + jitter)
          .addScaledVector(negCamForward, 0.15 + pullStretch * 0.18);
        darshanCtrlPts[4]
          .copy(deviCardPos)
          .addScaledVector(camRight, visW * 0.46)
          .addScaledVector(camUp, 0.24)
          .addScaledVector(negCamForward, 0.22);
        darshanCtrlPts[5]
          .copy(deviCardPos)
          .addScaledVector(camRight, visW * 0.96)
          .addScaledVector(camUp, visH * 0.72)
          .addScaledVector(negCamForward, 0.12);

        darshanCurve.arcLengthDivisions = 200;
        darshanCurve.updateArcLengths();

        const approach = smoothstep(smoothDarshanTry / 0.18);
        const exitFlow = smoothstep((smoothDarshanTry - 0.78) / 0.22);
        const tugSurge = pullStretch * 0.08;

        const headPos =
          0.1 + 0.5 * approach + tugSurge + 0.72 * exitFlow;
        const tailPos = clamp(headPos - 0.34, 0, 1);
        const headClamped = clamp(headPos, 0.02, 1);

        extrudeCameraStreamer(
          darshanCurve,
          tailPos,
          headClamped,
          smoothDarshanTry * 8.0 + elapsed * 3.6,
          (u) => 0.068 * (1 - 0.22 * u),
          false
        );
        return;
      }

      if (sargaActive && sargaTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        sargaTarget.startAnchor.getWorldPosition(sargaStartPos);
        sargaTarget.endAnchor.getWorldPosition(sargaEndPos);
        sargaMidPos.lerpVectors(sargaStartPos, sargaEndPos, 0.5);

        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const planeDist = Math.max(2.0, sargaMidPos.distanceTo(camera.position));
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;
        const signEntryY = sargaTarget.entryYFrac >= 0 ? 1 : -1;
        const signExitY = sargaTarget.exitYFrac >= 0 ? 1 : -1;

        sargaCtrlPts[0]
          .copy(sargaMidPos)
          .addScaledVector(camRight, sargaTarget.entryXFrac * visW * 0.92)
          .addScaledVector(camUp, sargaTarget.entryYFrac * visH * 0.85)
          .addScaledVector(negCamForward, 0.14);
        sargaCtrlPts[1]
          .copy(sargaStartPos)
          .addScaledVector(camRight, -0.34)
          .addScaledVector(camUp, signEntryY * 0.24)
          .addScaledVector(negCamForward, 0.16);
        sargaCtrlPts[2]
          .copy(sargaStartPos)
          .addScaledVector(negCamForward, 0.09);
        sargaCtrlPts[3]
          .copy(sargaEndPos)
          .addScaledVector(negCamForward, 0.09);
        sargaCtrlPts[4]
          .copy(sargaEndPos)
          .addScaledVector(camRight, 0.34)
          .addScaledVector(camUp, signExitY * 0.24)
          .addScaledVector(negCamForward, 0.16);
        sargaCtrlPts[5]
          .copy(sargaMidPos)
          .addScaledVector(camRight, sargaTarget.exitXFrac * visW * 0.96)
          .addScaledVector(camUp, sargaTarget.exitYFrac * visH * 0.88)
          .addScaledVector(negCamForward, 0.1);

        sargaCurve.arcLengthDivisions = 200;
        sargaCurve.updateArcLengths();

        const approach = smoothstep(smoothSarga / 0.28);
        const sweep = smoothstep((smoothSarga - 0.24) / 0.48);
        const exit = smoothstep((smoothSarga - 0.72) / 0.28);

        const headPos = 0.12 + 0.32 * approach + 0.26 * sweep + 0.64 * exit;
        const tailPos = clamp(headPos - 0.32, 0, 1);
        const headClamped = clamp(headPos, 0.02, 1);

        extrudeCameraStreamer(
          sargaCurve,
          tailPos,
          headClamped,
          smoothSarga * 9.0 + elapsed * 4.2,
          (u) => 0.062 * (1 - 0.24 * u),
          true
        );
        return;
      }

      if (deviActive && deviUnrollTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        deviUnrollTarget.cardGroup.getWorldPosition(deviCardPos);
        deviUnrollTarget.topCoverAnchor.getWorldPosition(deviTopPos);
        deviUnrollTarget.scrollTipAnchor.getWorldPosition(deviTipPos);

        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const planeDist = Math.max(2.0, deviCardPos.distanceTo(camera.position));
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;

        const topFwd = Math.max(
          0,
          deviTopPos.dot(negCamForward) - deviCardPos.dot(negCamForward)
        );
        const tipFwd = Math.max(
          0,
          deviTipPos.dot(negCamForward) - deviCardPos.dot(negCamForward)
        );
        const maxFwd = Math.max(topFwd, tipFwd);
        const rightClear = Math.min(0.98, Math.max(0.44, visW * 0.42));

        deviCtrlPts[0]
          .copy(deviCardPos)
          .addScaledVector(camRight, -visW * 0.85)
          .addScaledVector(camUp, visH * 0.58)
          .addScaledVector(negCamForward, maxFwd + 0.14);
        deviCtrlPts[1]
          .copy(deviCardPos)
          .addScaledVector(camRight, -visW * 0.32)
          .addScaledVector(camUp, visH * 0.36)
          .addScaledVector(negCamForward, maxFwd + 0.18);
        deviCtrlPts[2]
          .copy(deviTopPos)
          .addScaledVector(camRight, -0.34)
          .addScaledVector(camUp, 0.22)
          .addScaledVector(negCamForward, 0.14 + maxFwd * 0.35);
        deviCtrlPts[3]
          .copy(deviTopPos)
          .addScaledVector(negCamForward, 0.1);
        deviCtrlPts[4]
          .copy(deviCardPos)
          .addScaledVector(camRight, rightClear)
          .addScaledVector(camUp, 0.04)
          .addScaledVector(negCamForward, maxFwd + 0.22);
        deviCtrlPts[5]
          .copy(deviTipPos)
          .addScaledVector(camUp, -0.02)
          .addScaledVector(negCamForward, 0.1);
        deviCtrlPts[6]
          .copy(deviTipPos)
          .addScaledVector(camRight, 0.38)
          .addScaledVector(camUp, -0.26)
          .addScaledVector(negCamForward, 0.16 + maxFwd * 0.4);
        deviCtrlPts[7]
          .copy(deviCardPos)
          .addScaledVector(camRight, visW * 0.96)
          .addScaledVector(camUp, -visH * 0.88)
          .addScaledVector(negCamForward, 0.08);

        deviCurve.arcLengthDivisions = 240;
        deviCurve.updateArcLengths();

        const approach = smoothstep(smoothDevi / 0.22);
        const phase1Pull = smoothstep((smoothDevi - 0.18) / 0.32);
        const phase2Pull = smoothstep((smoothDevi - 0.44) / 0.34);
        const exitFlow = smoothstep((smoothDevi - 0.76) / 0.24);

        const headPos =
          0.12 +
          0.34 * approach +
          0.22 * phase1Pull +
          0.28 * phase2Pull +
          0.4 * exitFlow;
        const tailPos = clamp(headPos - 0.34, 0, 1);
        const headClamped = clamp(headPos, 0.02, 1);

        extrudeCameraStreamer(
          deviCurve,
          tailPos,
          headClamped,
          smoothDevi * 9.0 + elapsed * 4.2,
          (u) => 0.068 * (1 - 0.22 * u),
          true
        );
        return;
      }

      if (turnActive && turnTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        turnTarget.cardGroup.getWorldPosition(turnCardPos);
        turnTarget.turnAnchor.getWorldPosition(turnEdgePos);
        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const planeDist = Math.max(2.0, turnCardPos.distanceTo(camera.position));
        const visH =
          2 * planeDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;

        const uTurn = clamp((smoothTurn - 0.24) / 0.52, 0, 1);
        const turnMix = uTurn * uTurn * (3 - 2 * uTurn);
        const arcLift = Math.sin(turnMix * Math.PI);
        const signY = turnTarget.entryYFrac >= 0 ? 1 : -1;
        const edgeFwd = Math.max(
          0,
          turnEdgePos.dot(negCamForward) - turnCardPos.dot(negCamForward)
        );

        // Monotonic 7-station arc curving cleanly along the turning outer edge (zero S-kink / paper clip)
        turnCtrlPts[0]
          .copy(turnCardPos)
          .addScaledVector(camRight, turnTarget.entryXFrac * visW * 0.95)
          .addScaledVector(camUp, turnTarget.entryYFrac * visH * 0.85)
          .addScaledVector(negCamForward, 0.16);
        turnCtrlPts[1]
          .copy(turnCardPos)
          .addScaledVector(camRight, turnTarget.turnDir * visW * 0.42)
          .addScaledVector(camUp, turnTarget.entryYFrac * visH * 0.4)
          .addScaledVector(negCamForward, 0.2 + edgeFwd * 0.5);
        turnCtrlPts[2]
          .copy(turnEdgePos)
          .addScaledVector(camRight, turnTarget.turnDir * 0.34)
          .addScaledVector(camUp, signY * 0.16)
          .addScaledVector(negCamForward, 0.14 + arcLift * 0.1);
        turnCtrlPts[3]
          .copy(turnEdgePos)
          .addScaledVector(negCamForward, 0.095);
        turnCtrlPts[4]
          .copy(turnEdgePos)
          .addScaledVector(camRight, -turnTarget.turnDir * 0.34)
          .addScaledVector(camUp, -signY * 0.16)
          .addScaledVector(negCamForward, 0.14 + arcLift * 0.1);
        turnCtrlPts[5]
          .copy(turnCardPos)
          .addScaledVector(camRight, -turnTarget.turnDir * visW * 0.42)
          .addScaledVector(camUp, turnTarget.exitYFrac * visH * 0.4)
          .addScaledVector(negCamForward, 0.2 + edgeFwd * 0.5);
        turnCtrlPts[6]
          .copy(turnCardPos)
          .addScaledVector(camRight, turnTarget.exitXFrac * visW * 1.02)
          .addScaledVector(camUp, turnTarget.exitYFrac * visH * 0.92)
          .addScaledVector(negCamForward, 0.1);

        turnCurve.arcLengthDivisions = 240;
        turnCurve.updateArcLengths();

        const approach = smoothstep(smoothTurn / 0.26);
        const rotatePull = smoothstep((smoothTurn - 0.22) / 0.54);
        const exitFlow = smoothstep((smoothTurn - 0.74) / 0.26);

        const headPos =
          0.12 + 0.42 * approach + 0.14 * rotatePull + 0.68 * exitFlow;
        const tailPos = clamp(headPos - 0.34, 0, 1);
        const headClamped = clamp(headPos, 0.02, 1);

        extrudeCameraStreamer(
          turnCurve,
          tailPos,
          headClamped,
          smoothTurn * 9.0 + elapsed * 4.2,
          (u) => 0.068 * (1 - 0.22 * u),
          true
        );
        return;
      }

      if (!boxRibbonActive && unfoldGuideActive && unfoldTarget) {
        group.position.set(0, 0, 0);
        group.quaternion.identity();

        unfoldTarget.lipAnchor.getWorldPosition(lipWorldPos);
        unfoldTarget.creaseAnchor.getWorldPosition(creaseWorldPos);

        camera.getWorldDirection(camForward);
        negCamForward.copy(camForward).negate();
        camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

        const guidePlaneDist = Math.max(
          2.0,
          creaseWorldPos.distanceTo(camera.position)
        );
        const visH =
          2 * guidePlaneDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visW = visH * camera.aspect;
        const uMix = stage.pamphletUnfoldProgress;
        const lipFwd = Math.max(
          0,
          lipWorldPos.dot(negCamForward) - creaseWorldPos.dot(negCamForward)
        );

        // Wide evenly spaced control stations staying strictly ahead of the swinging flap
        guideCtrlPts[0]
          .copy(creaseWorldPos)
          .addScaledVector(camRight, -visW * 0.85)
          .addScaledVector(camUp, -visH * 0.72)
          .addScaledVector(negCamForward, 0.14 + lipFwd * 0.35);
        guideCtrlPts[1]
          .copy(creaseWorldPos)
          .addScaledVector(camRight, -visW * 0.34)
          .addScaledVector(camUp, -visH * 0.42)
          .addScaledVector(negCamForward, 0.2 + lipFwd * 0.6);
        guideCtrlPts[2]
          .copy(lipWorldPos)
          .addScaledVector(camRight, -0.38)
          .addScaledVector(camUp, -0.16 * (1 - uMix) + 0.04 * uMix)
          .addScaledVector(negCamForward, 0.16);
        guideCtrlPts[3]
          .copy(lipWorldPos)
          .addScaledVector(camUp, 0.012)
          .addScaledVector(negCamForward, 0.09);
        guideCtrlPts[4]
          .copy(lipWorldPos)
          .addScaledVector(camRight, 0.38)
          .addScaledVector(camUp, 0.27)
          .addScaledVector(
            negCamForward,
            0.16 + 0.06 * Math.sin(uMix * Math.PI)
          );
        guideCtrlPts[5]
          .copy(creaseWorldPos)
          .addScaledVector(camRight, visW * 0.36)
          .addScaledVector(camUp, visH * 0.5)
          .addScaledVector(negCamForward, 0.2 + lipFwd * 0.6);
        guideCtrlPts[6]
          .copy(creaseWorldPos)
          .addScaledVector(camRight, visW * 0.94)
          .addScaledVector(camUp, visH * 0.92)
          .addScaledVector(negCamForward, 0.08 + lipFwd * 0.2);

        guideCurve.arcLengthDivisions = 240;
        guideCurve.updateArcLengths();

        const approachMix = smoothstep(smoothGuide / 0.25);
        const pullMix = smoothstep((smoothGuide - 0.25) / 0.55);
        const exitMix = smoothstep((smoothGuide - 0.78) / 0.22);

        const headPos =
          0.14 + 0.4 * approachMix + 0.28 * pullMix + 0.5 * exitMix;
        const tailPos = clamp(headPos - 0.32, 0, 1);
        const headClamped = clamp(headPos, 0.02, 1);

        extrudeCameraStreamer(
          guideCurve,
          tailPos,
          headClamped,
          smoothGuide * 9.0 + elapsed * 4.2,
          (u) => 0.064 * (1 - 0.25 * u)
        );
        return;
      }

      if (smoothUnwrap <= 0.001) {
        boxAttachAnchor.getWorldPosition(group.position);
        boxAttachAnchor.getWorldQuaternion(group.quaternion);
        initWrappedStatic();
        return;
      }

      group.position.set(0, 0, 0);
      group.quaternion.identity();

      boxAttachAnchor.getWorldPosition(anchorWorldPos);
      boxAttachAnchor.getWorldQuaternion(anchorWorldQuat);
      boxRightAxis.set(1, 0, 0).applyQuaternion(anchorWorldQuat).normalize();

      camera.getWorldDirection(camForward);
      negCamForward.copy(camForward).negate();
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      const flightPlaneDist = Math.max(2.6, anchorWorldPos.distanceTo(camera.position));
      const visH =
        2 * flightPlaneDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visW = visH * camera.aspect;

      // Populate full world curve: [box wrap + bottom-to-top spiral] + [3 screen exit sweep points]
      const slackGrow = smoothstep(smoothUnwrap / 0.14) * 0.032;
      for (let j = 0; j < boxSpiralPts.length; j++) {
        const bp = boxSpiralPts[j];
        worldCtrlPts[j]
          .set(
            bp.x * (bp.isWrappedPart ? 1 : 1),
            bp.y + (bp.isWrappedPart ? Math.sign(bp.y || 1) * slackGrow : 0),
            bp.z + (bp.isWrappedPart ? Math.sign(bp.z) * slackGrow : 0)
          )
          .applyMatrix4(boxAttachAnchor.matrixWorld);
      }

      lastSpiralEnd.copy(worldCtrlPts[boxSpiralPts.length - 1]);
      // Swoop wide across screen opposite side then dart cleanly off random edgeExit
      worldCtrlPts[boxSpiralPts.length]
        .copy(anchorWorldPos)
        .addScaledVector(camRight, -mirrorDir * visW * 0.34)
        .addScaledVector(camUp, visH * 0.24)
        .addScaledVector(camForward, 0.3);
      worldCtrlPts[boxSpiralPts.length + 1]
        .copy(anchorWorldPos)
        .addScaledVector(camRight, edgeExit.xFrac * visW * 0.48)
        .addScaledVector(camUp, edgeExit.yFrac * visH * 0.42)
        .addScaledVector(camForward, 0.1);
      worldCtrlPts[boxSpiralPts.length + 2]
        .copy(anchorWorldPos)
        .addScaledVector(camRight, edgeExit.xFrac * visW * 1.48)
        .addScaledVector(camUp, edgeExit.yFrac * visH * 1.38)
        .addScaledVector(camForward, -0.15);

      worldCurve.arcLengthDivisions = 240;
      worldCurve.updateArcLengths();

      const totalCurveLen = worldCurve.getLength();
      // Fraction of full world curve occupied by the box-wrapped loop (`u_tail=0..u_head=wrapSpan`)
      const ribbonFracLen = clamp(localWrapLen / Math.max(0.1, totalCurveLen), 0.12, 0.45);
      // Translate the full ribbon segment offscreen with zero t=1 vertex clamping and fade tail smoothly
      const glideWidthFactor = 1 + smoothstep((smoothUnwrap - 0.06) / 0.45) * 0.62;
      const activeSpan = ribbonFracLen * glideWidthFactor;
      const tailStart = smoothUnwrap * (1 - activeSpan);
      satinMat.opacity = 1 - smoothstep((smoothUnwrap - 0.84) / 0.14);

      const wavePhase = smoothUnwrap * 12.0 + elapsed * 4.5;
      const flutterEnv = smoothstep((smoothUnwrap - 0.12) / 0.28);

      for (let i = 0; i <= SPINE_SEGMENTS; i++) {
        const u = i / SPINE_SEGMENTS;
        const tCurve = clamp(tailStart + u * activeSpan, 0, 1);
        worldCurve.getPointAt(tCurve, worldSpine[i]);
        worldCurve.getTangentAt(tCurve, tangents[i]).normalize();

        // Subtle living silk ripple along the airborne/spiraling portion
        const airMask = smoothstep((tCurve - ribbonFracLen * 0.72) / 0.15) * flutterEnv;
        const flutter = Math.sin(u * 9.0 - wavePhase) * 0.045 * airMask;
        worldSpine[i].addScaledVector(camUp, flutter);
      }

      const posAttr = bandGeo.getAttribute('position') as THREE.BufferAttribute;
      const normAttr = bandGeo.getAttribute('normal') as THREE.BufferAttribute;
      const offsets = [-0.5, 0, 0.5];
      const stringMix = smoothstep((smoothUnwrap - 0.08) / 0.35);

      for (let i = 0; i <= SPINE_SEGMENTS; i++) {
        const u = i / SPINE_SEGMENTS;
        const tCurve = clamp(tailStart + u * activeSpan, 0, 1);
        const tangent = tangents[i];

        // While a vertex is still wrapping on the box, align width strictly to boxRightAxis;
        // once rotating around the box / flying off, blend smoothly to outward-radial + camera normal
        const spiralWeight = smoothstep((tCurve - ribbonFracLen * 0.78) / 0.12);
        const screenWeight = smoothstep((tCurve - 0.58) / 0.22);

        radialOut.subVectors(worldSpine[i], anchorWorldPos);
        radialOut.y *= 0.35;
        if (radialOut.lengthSq() < 1e-4) radialOut.set(0, 1, 0);
        radialOut.normalize();

        desiredNorm
          .copy(radialOut)
          .lerp(negCamForward, screenWeight * 0.85)
          .normalize();

        sideVec.crossVectors(tangent, desiredNorm);
        if (sideVec.lengthSq() < 1e-4) {
          sideVec.copy(boxRightAxis);
        } else {
          sideVec.normalize();
        }
        // Keep side axis aligned continuously with boxRightAxis on the wrapped transition
        if (sideVec.dot(boxRightAxis) < 0 && spiralWeight < 0.4) {
          sideVec.negate();
        }
        sideVec.lerp(boxRightAxis, 1 - spiralWeight).normalize();
        normVec.crossVectors(tangent, sideVec).normalize();

        const liveWidth =
          RIBBON_WRAPPED_WIDTH + (RIBBON_FLIGHT_WIDTH - RIBBON_WRAPPED_WIDTH) * stringMix;

        for (let c = 0; c < 3; c++) {
          const idx = i * 3 + c;
          const off = offsets[c] * liveWidth;
          const crown = c === 1 ? 0.0025 : 0;

          posAttr.setXYZ(
            idx,
            worldSpine[i].x + sideVec.x * off + normVec.x * crown,
            worldSpine[i].y + sideVec.y * off + normVec.y * crown,
            worldSpine[i].z + sideVec.z * off + normVec.z * crown
          );
          normAttr.setXYZ(idx, normVec.x, normVec.y, normVec.z);
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      bandGeo.computeBoundingSphere();
    },
    dispose: () => {
      bandGeo.dispose();
      satinMat.dispose();
      fabricTextures.dispose();
      epStarTex.dispose();
      epHaloTex.dispose();
      epTipStarMat.dispose();
      epTipHaloMat.dispose();
    },
  };
}
