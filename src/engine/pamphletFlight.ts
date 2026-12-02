import * as THREE from 'three';
import { createTimeline } from 'animejs';
import { clamp } from '@/lib/asciiRamp';
import type { ConstellationSlot } from '@/lib/constellationTour';
import { computeOpeningScatterSample } from '@/lib/openingBurst';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import { createSeededPrng } from '@/lib/trikalaPamphletData';

export interface PamphletFlyOffSpec {
  nudgeRightFrac: number;
  nudgeUpFrac: number;
  nudgeRoll: number;
  nudgeYaw: number;
  exitRightFrac: number;
  exitUpFrac: number;
  exitBackZ: number;
  exitRoll: number;
  exitPitch: number;
  exitYaw: number;
}

export interface PamphletFlightOptions {
  width: number;
  foldedDepth: number;
  unfoldedDepth: number;
  foldedWidthFitFraction?: number;
  foldedHeightFitFraction?: number;
  readWindowDepth?: number;
  widthFitFraction?: number;
  heightFitFraction?: number;
  flightDistance?: number;
  flutterX?: number;
  flutterRoll?: number;
  settledRoll?: number;
  flyOff?: Partial<PamphletFlyOffSpec>;
  constellationSlot?: ConstellationSlot;
  burstIndex?: number;
}

export interface PamphletFlightRig {
  updateTransform: (params: {
    object: THREE.Object3D;
    materials: readonly THREE.MeshStandardMaterial[];
    trayRestAnchor: THREE.Object3D;
    camera: THREE.PerspectiveCamera;
    liftProgress: number;
    unfoldProgress: number;
    readPanProgress?: number;
    flyOffProgress: number;
    flipAngle?: number;
    elapsed?: number;
    fadeOpacity?: number;
    stage?: ScrollStageState;
  }) => void;
  dispose: () => void;
}

const DEFAULT_FLY_OFF: PamphletFlyOffSpec = {
  nudgeRightFrac: 0.08,
  nudgeUpFrac: 0.06,
  nudgeRoll: -0.1,
  nudgeYaw: -0.08,
  exitRightFrac: 1.38,
  exitUpFrac: 1.42,
  exitBackZ: 0.65,
  exitRoll: -0.46,
  exitPitch: 0.28,
  exitYaw: -0.34,
};

export function installFoldedTextRevealMask(
  material: THREE.MeshStandardMaterial
): { setReveal: (t: number) => void } {
  const revealUniform = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTextReveal = revealUniform;
    shader.fragmentShader =
      `uniform float uTextReveal;\n${shader.fragmentShader}`
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          diffuseColor.rgb = mix(vec3(0.086, 0.086, 0.094), diffuseColor.rgb, uTextReveal);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance *= uTextReveal;`
        );
  };
  material.customProgramCacheKey = () => 'pamphlet-folded-text-reveal-v1';
  return {
    setReveal: (t: number) => {
      revealUniform.value = clamp(t, 0, 1);
    },
  };
}

/**
 * Shared Anime.js lift, dynamic folded->unfolded scale fit, camera-facing alignment,
 * and fly-off choreography.
 */
export function createPamphletFlightRig(
  options: PamphletFlightOptions
): PamphletFlightRig {
  const {
    width,
    foldedDepth,
    unfoldedDepth,
    foldedWidthFitFraction = 0.8,
    foldedHeightFitFraction = 0.72,
    readWindowDepth = unfoldedDepth,
    widthFitFraction = 0.88,
    heightFitFraction = 0.86,
    flightDistance = 2.45,
    flutterX = -0.14,
    flutterRoll = 0.14,
    settledRoll = -0.014,
    flyOff: flyOffOverride,
    constellationSlot,
    burstIndex,
  } = options;
  const flyOff: PamphletFlyOffSpec = { ...DEFAULT_FLY_OFF, ...flyOffOverride };

  const flightState = {
    flyMix: 0,
    orientMix: 0,
    flutterY: 0,
    flutterX: 0,
    flutterRoll: 0,
    flutterPitch: 0,
    scaleMix: 0,
  };

  const flightTimeline = createTimeline({
    autoplay: false,
    defaults: { ease: 'inOutQuad' },
  });

  flightTimeline
    .add(flightState, {
      flyMix: 0.18,
      orientMix: 0.24,
      flutterY: 0.72,
      flutterX,
      flutterRoll,
      flutterPitch: -0.2,
      scaleMix: 0.15,
      duration: 380,
    })
    .add(flightState, {
      flyMix: 1.0,
      orientMix: 1.0,
      flutterY: 0.0,
      flutterX: 0.0,
      flutterRoll: settledRoll,
      flutterPitch: 0.0,
      scaleMix: 1.0,
      duration: 620,
    });

  const flyOffState = {
    rightFrac: 0,
    upFrac: 0,
    backZ: 0,
    roll: 0,
    pitch: 0,
    yaw: 0,
    scaleMul: 1,
  };

  const flyOffTimeline = createTimeline({
    autoplay: false,
  });

  flyOffTimeline
    .add(flyOffState, {
      rightFrac: flyOff.nudgeRightFrac,
      upFrac: flyOff.nudgeUpFrac,
      backZ: 0.05,
      roll: flyOff.nudgeRoll,
      pitch: 0.06,
      yaw: flyOff.nudgeYaw,
      scaleMul: 0.97,
      duration: 240,
      ease: 'outQuad',
    })
    .add(flyOffState, {
      rightFrac: flyOff.exitRightFrac,
      upFrac: flyOff.exitUpFrac,
      backZ: flyOff.exitBackZ,
      roll: flyOff.exitRoll,
      pitch: flyOff.exitPitch,
      yaw: flyOff.exitYaw,
      scaleMul: 0.56,
      duration: 760,
      ease: 'inCubic',
    });

  const trayWorldPos = new THREE.Vector3();
  const trayWorldQuat = new THREE.Quaternion();
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const screenTargetPos = new THREE.Vector3();
  const faceCamOffset = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(Math.PI * 0.5, 0, 0)
  );
  const faceCamQuat = new THREE.Quaternion();
  const flutterEuler = new THREE.Euler();
  const flutterQuat = new THREE.Quaternion();
  const flyOffEuler = new THREE.Euler();
  const flyOffQuat = new THREE.Quaternion();
  const flipQuat = new THREE.Quaternion();
  const readingPos = new THREE.Vector3();
  const constellationPos = new THREE.Vector3();
  const readingQuat = new THREE.Quaternion();
  const constellationEuler = new THREE.Euler();
  const constellationQuat = new THREE.Quaternion();
  const burstEuler = new THREE.Euler();
  const burstQuat = new THREE.Quaternion();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);

  return {
    updateTransform: ({
      object,
      materials,
      trayRestAnchor,
      camera,
      liftProgress,
      unfoldProgress,
      readPanProgress = 0,
      flyOffProgress,
      flipAngle = 0,
      elapsed = 0,
      fadeOpacity = 1,
      stage,
    }) => {
      flightTimeline.seek(liftProgress * flightTimeline.duration);
      const orbitActive = Boolean(constellationSlot);
      flyOffTimeline.seek(
        (orbitActive ? 0 : flyOffProgress) * flyOffTimeline.duration
      );

      trayRestAnchor.getWorldPosition(trayWorldPos);
      trayRestAnchor.getWorldQuaternion(trayWorldQuat);

      camera.getWorldDirection(camForward);
      camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
      camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

      const visH =
        2 * flightDistance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visW = visH * camera.aspect;

      const isPortrait = camera.aspect < 0.85;
      const effectiveFoldedW = isPortrait
        ? Math.max(foldedWidthFitFraction, 0.76)
        : foldedWidthFitFraction;
      const effectiveFoldedH = isPortrait
        ? Math.max(foldedHeightFitFraction, 0.56)
        : foldedHeightFitFraction;
      const foldedScale = Math.min(
        (visW * effectiveFoldedW) / width,
        (visH * effectiveFoldedH) / foldedDepth
      );
      const unfoldedScale = Math.min(
        (visW * widthFitFraction) / width,
        (visH * heightFitFraction) / readWindowDepth
      );
      const arrivedScale = THREE.MathUtils.lerp(
        foldedScale,
        unfoldedScale,
        unfoldProgress
      );
      const readScale = 1 + (arrivedScale - 1) * flightState.scaleMix;
      const currentScale = readScale * (orbitActive ? 1 : flyOffState.scaleMul);

      // For tall unfolded pamphlets, zoom to a comfortable reading size:
      // immediately after unfolding frame the top-middle portion (top margin at +0.44 * visH),
      // then scroll smoothly downward as readPanProgress advances 0 -> 1.
      const unfoldedWorldH = unfoldedDepth * currentScale;
      const maxPanShift = Math.max(0, 0.5 * unfoldedWorldH - visH * 0.44);
      const panU = clamp(readPanProgress, 0, 1);
      const smoothPan = panU * panU * (3 - 2 * panU);
      const panOffsetUp =
        -maxPanShift * (1 - 2 * smoothPan) * unfoldProgress * flightState.flyMix;

      screenTargetPos
        .copy(camera.position)
        .addScaledVector(camForward, flightDistance);

      readingPos.lerpVectors(trayWorldPos, screenTargetPos, flightState.flyMix);
      readingPos.y += flightState.flutterY;
      readingPos.x += flightState.flutterX;

      readingPos
        .addScaledVector(camRight, orbitActive ? 0 : visW * flyOffState.rightFrac)
        .addScaledVector(
          camUp,
          panOffsetUp + (orbitActive ? 0 : visH * flyOffState.upFrac)
        )
        .addScaledVector(
          camForward,
          (orbitActive ? 0 : flyOffState.backZ) +
            Math.abs(Math.sin(flipAngle)) * 0.16
        );

      faceCamQuat.multiplyQuaternions(camera.quaternion, faceCamOffset);
      readingQuat.slerpQuaternions(
        trayWorldQuat,
        faceCamQuat,
        flightState.orientMix
      );
      flutterEuler.set(flightState.flutterPitch, 0, flightState.flutterRoll);
      flutterQuat.setFromEuler(flutterEuler);
      readingQuat.multiply(flutterQuat);

      if (Math.abs(flipAngle) > 1e-4) {
        flipQuat.setFromAxisAngle(Z_AXIS, flipAngle);
        readingQuat.multiply(flipQuat);
      }

      if (!orbitActive) {
        flyOffEuler.set(flyOffState.pitch, flyOffState.yaw, flyOffState.roll);
        flyOffQuat.setFromEuler(flyOffEuler);
        readingQuat.multiply(flyOffQuat);
      }

      let finalEmissive = 0.04 + flightState.orientMix * 0.14;

      if (constellationSlot && flyOffProgress > 0.001) {
        const f = clamp(flyOffProgress, 0, 1);
        const orbitMix = f * f * (3 - 2 * f);
        const aspectWidthScale = clamp(camera.aspect / 1.15, 0.5, 1.05);
        const idleBob =
          Math.sin(elapsed * 0.9 + constellationSlot.phase) * 0.055 * orbitMix;
        const arcLift = Math.sin(orbitMix * Math.PI) * 0.34;

        constellationPos.set(
          constellationSlot.x * aspectWidthScale,
          constellationSlot.y + idleBob,
          constellationSlot.z
        );
        object.position.lerpVectors(readingPos, constellationPos, orbitMix);
        object.position.y += arcLift;

        constellationEuler.set(
          Math.PI * 0.5 + constellationSlot.pitch,
          constellationSlot.yaw +
            Math.sin(elapsed * 0.5 + constellationSlot.phase) * 0.04 * orbitMix,
          constellationSlot.roll
        );
        constellationQuat.setFromEuler(constellationEuler);
        if (Math.abs(flipAngle) > 1e-4) {
          flipQuat.setFromAxisAngle(Z_AXIS, flipAngle);
          constellationQuat.multiply(flipQuat);
        }
        object.quaternion.slerpQuaternions(
          readingQuat,
          constellationQuat,
          orbitMix
        );

        const targetConstellationScale = unfoldedDepth > 2.0 ? 0.16 : 0.21;
        object.scale.setScalar(
          THREE.MathUtils.lerp(readScale, targetConstellationScale, orbitMix)
        );
        finalEmissive = THREE.MathUtils.lerp(finalEmissive, 0.048, orbitMix);
      } else {
        object.position.copy(readingPos);
        object.quaternion.copy(readingQuat);
        object.scale.setScalar(currentScale);

        if (burstIndex !== undefined && stage) {
          const scatter = computeOpeningScatterSample(
            burstIndex,
            stage,
            elapsed,
            camera.aspect
          );
          if (scatter.envelope > 0.001) {
            object.position.x += scatter.offsetX;
            object.position.y += scatter.offsetY;
            object.position.z += scatter.offsetZ;
            burstEuler.set(scatter.rotX, scatter.rotY, scatter.rotZ);
            burstQuat.setFromEuler(burstEuler);
            object.quaternion.multiply(burstQuat);
            object.scale.multiplyScalar(scatter.scaleBoost);
            finalEmissive += scatter.envelope * 0.16;
          }
        }
      }

      const targetAlpha = orbitActive ? clamp(fadeOpacity, 0, 1) : 1;
      const isFading = targetAlpha < 0.995;
      for (const mat of materials) {
        mat.emissiveIntensity = finalEmissive * targetAlpha;
        if (isFading) {
          if (!mat.transparent) {
            mat.transparent = true;
            mat.depthWrite = false;
            mat.needsUpdate = true;
          }
          mat.opacity = targetAlpha;
        } else {
          if (mat.transparent) {
            mat.transparent = false;
            mat.depthWrite = true;
            mat.needsUpdate = true;
          }
          mat.opacity = 1;
        }
      }
    },
    dispose: () => {
      flightTimeline.cancel();
      flyOffTimeline.cancel();
    },
  };
}

export interface CardSlabGeometryOptions {
  width: number;
  thickness: number;
  zStart: number;
  zEnd: number;
  yOffset?: number;
  cornerRadius?: number;
  roundTopCorners?: boolean;
  roundBottomCorners?: boolean;
  topUv: (px: number, pz: number) => [number, number];
  bottomUv: (px: number, pz: number) => [number, number];
}

/**
 * Builds a thin two-sided card slab spanning [zStart, zEnd] in Z with explicit
 * sorted material groups: 0 = inner/front (+Y), 1 = outer/back (-Y), 2 = edge rim.
 */
export function buildCardSlabGeometry({
  width,
  thickness,
  zStart,
  zEnd,
  yOffset = -thickness,
  cornerRadius = 0.012,
  roundTopCorners = true,
  roundBottomCorners = true,
  topUv,
  bottomUv,
}: CardSlabGeometryOptions): THREE.BufferGeometry {
  const depth = zEnd - zStart;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const rTop = roundTopCorners ? cornerRadius : 0;
  const rBot = roundBottomCorners ? cornerRadius : 0;

  // Shape coordinates (x, y) become (x, 0, -y) after rotateX(-PI/2)
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rBot, -hd);
  shape.lineTo(hw - rBot, -hd);
  if (rBot > 0) shape.quadraticCurveTo(hw, -hd, hw, -hd + rBot);
  shape.lineTo(hw, hd - rTop);
  if (rTop > 0) shape.quadraticCurveTo(hw, hd, hw - rTop, hd);
  shape.lineTo(-hw + rTop, hd);
  if (rTop > 0) shape.quadraticCurveTo(-hw, hd, -hw, hd - rTop);
  shape.lineTo(-hw, -hd + rBot);
  if (rBot > 0) shape.quadraticCurveTo(-hw, -hd, -hw + rBot, -hd);
  shape.closePath();

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 4,
  });
  extruded.rotateX(-Math.PI * 0.5);
  const nonIndexed = extruded.toNonIndexed();
  extruded.dispose();

  const srcPos = nonIndexed.getAttribute('position');
  const srcNorm = nonIndexed.getAttribute('normal');
  const zCenter = (zStart + zEnd) * 0.5;

  const bucketPos: [number[], number[], number[]] = [[], [], []];
  const bucketNorm: [number[], number[], number[]] = [[], [], []];
  const bucketUv: [number[], number[], number[]] = [[], [], []];

  for (let i = 0; i < srcPos.count; i += 3) {
    const ny =
      (srcNorm.getY(i) + srcNorm.getY(i + 1) + srcNorm.getY(i + 2)) / 3;
    const grp = ny > 0.5 ? 0 : ny < -0.5 ? 1 : 2;

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const px = srcPos.getX(idx);
      const py = srcPos.getY(idx) + yOffset;
      const pz = srcPos.getZ(idx) + zCenter;

      bucketPos[grp].push(px, py, pz);
      bucketNorm[grp].push(
        srcNorm.getX(idx),
        srcNorm.getY(idx),
        srcNorm.getZ(idx)
      );

      const [u, v] =
        grp === 0 ? topUv(px, pz) : grp === 1 ? bottomUv(px, pz) : [0.5, 0.5];
      bucketUv[grp].push(u, v);
    }
  }

  nonIndexed.dispose();

  const finalGeo = new THREE.BufferGeometry();
  const mergedPos = [...bucketPos[0], ...bucketPos[1], ...bucketPos[2]];
  const mergedNorm = [...bucketNorm[0], ...bucketNorm[1], ...bucketNorm[2]];
  const mergedUv = [...bucketUv[0], ...bucketUv[1], ...bucketUv[2]];

  finalGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(mergedPos, 3)
  );
  finalGeo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(mergedNorm, 3)
  );
  finalGeo.setAttribute('uv', new THREE.Float32BufferAttribute(mergedUv, 2));

  const count0 = bucketPos[0].length / 3;
  const count1 = bucketPos[1].length / 3;
  const count2 = bucketPos[2].length / 3;
  finalGeo.clearGroups();
  if (count0 > 0) finalGeo.addGroup(0, count0, 0);
  if (count1 > 0) finalGeo.addGroup(count0, count1, 1);
  if (count2 > 0) finalGeo.addGroup(count0 + count1, count2, 2);

  return finalGeo;
}

/**
 * Picks one of four diagonal angles along the card corner axes so the feather
 * wipe sweeps organically from a pseudo-random edge across the face.
 */
export function pickRandomWipeDirection(seedRand: number): THREE.Vector2 {
  const angles = [-0.34, 0.34, Math.PI - 0.34, Math.PI + 0.34];
  const idx = Math.floor(clamp(seedRand, 0, 0.999999) * angles.length);
  const angle = angles[idx];
  return new THREE.Vector2(Math.cos(angle), Math.sin(angle)).normalize();
}

/**
 * Subtle tactile cardstock fiber heightmap used purely as a Three.js bumpMap
 * so dark cards catch grazing light cleanly without visible speckle noise.
 */
export function paintCardBumpMap(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number = 941
): void {
  const rand = createSeededPrng(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4800; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.55 + rand() * 1.3;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(50,50,50,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export interface WipeMaterialHandle {
  material: THREE.MeshStandardMaterial;
  setWipeProgress: (t: number) => void;
}

/**
 * Builds a MeshStandardMaterial whose custom fragment shader wipes cleanly from
 * `frontMap` to `backMap` along `wipeDir`, accompanied by a warm gold-olive feather glint.
 */
export function createWipeMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  wipeDir: THREE.Vector2;
  edgeStyle?: 'feather' | 'pencil';
  emissiveIntensity?: number;
}): WipeMaterialHandle {
  const {
    frontMap,
    backMap,
    bumpMap,
    wipeDir,
    edgeStyle = 'feather',
    emissiveIntensity = 0.04,
  } = params;
  const rMax = 0.5 * (Math.abs(wipeDir.x) + Math.abs(wipeDir.y));
  const wipeUniforms = {
    uBackMap: { value: backMap },
    uWipeEdge: { value: -rMax - 0.12 },
    uPencilMode: { value: edgeStyle === 'pencil' ? 1.0 : 0.0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = wipeUniforms.uBackMap;
    shader.uniforms.uWipeEdge = wipeUniforms.uWipeEdge;
    shader.uniforms.uWipeDir = { value: wipeDir };
    shader.uniforms.uPencilMode = wipeUniforms.uPencilMode;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform float uWipeEdge;
        uniform vec2 uWipeDir;
        uniform float uPencilMode;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          float wipeProj = dot( vMapUv - 0.5, uWipeDir );
          float bandDist = wipeProj - uWipeEdge;
          float featherReveal = 1.0 - smoothstep( -0.10, 0.03, bandDist );
          float hatchPattern = sin( ( vMapUv.x * 165.0 + vMapUv.y * 125.0 ) * 1.4 ) * 0.5 + 0.5;
          float pencilReveal = 1.0 - smoothstep( -0.11 + hatchPattern * 0.024, 0.035, bandDist );
          float wipeReveal = mix( featherReveal, pencilReveal, uPencilMode );
          float bandPulse = exp( -pow( bandDist / 0.035, 2.0 ) ) * step( -0.9, wipeProj );
          vec3 glintColor = mix(
            vec3( 0.85, 0.72, 0.36 ) * 0.06,
            mix( vec3( 0.22, 0.20, 0.18 ), vec3( 0.78, 0.72, 0.62 ), hatchPattern ) * 0.09,
            uPencilMode
          );
          vec4 wipedColor = mix( frontSample, backSample, wipeReveal );
          wipedColor.rgb += glintColor * bandPulse;
          diffuseColor *= wipedColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emProj = dot( vMapUv - 0.5, uWipeDir );
            float emReveal = 1.0 - smoothstep( uWipeEdge - 0.10, uWipeEdge + 0.03, emProj );
            totalEmissiveRadiance *= mix( emFront.rgb, emBack.rgb, emReveal );
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => `wipe-${edgeStyle}-v1`;

  return {
    material,
    setWipeProgress: (t: number) => {
      const clampedT = clamp(t, 0, 1);
      wipeUniforms.uWipeEdge.value =
        -rMax - 0.12 + (2 * rMax + 0.26) * clampedT;
    },
  };
}

export type RadialApertureMaterialHandle = {
  material: THREE.MeshStandardMaterial;
  setApertureProgress: (t: number) => void;
  setCenterUv: (u: number, v: number) => void;
};

/**
 * Radial Kumkum-and-gold bindu iris shader revealing the poem outward from
 * the third-eye bindu point across a single card face.
 */
export function createRadialApertureMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  initialCenterUv?: THREE.Vector2;
  maxRadius?: number;
  emissiveIntensity?: number;
}): RadialApertureMaterialHandle {
  const {
    frontMap,
    backMap,
    bumpMap,
    initialCenterUv = new THREE.Vector2(0.67, 0.68),
    maxRadius = 1.25,
    emissiveIntensity = 0.04,
  } = params;

  const apertureUniforms = {
    uBackMap: { value: backMap },
    uCenterUv: { value: initialCenterUv.clone() },
    uApertureRadius: { value: -0.06 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = apertureUniforms.uBackMap;
    shader.uniforms.uCenterUv = apertureUniforms.uCenterUv;
    shader.uniforms.uApertureRadius = apertureUniforms.uApertureRadius;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform vec2 uCenterUv;
        uniform float uApertureRadius;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          vec2 delta = vMapUv - uCenterUv;
          float angle = atan( delta.y, delta.x );
          float lotusWave = cos( angle * 8.0 ) * 0.012;
          float dist = length( delta ) + lotusWave;
          float reveal = 1.0 - smoothstep( uApertureRadius - 0.048, uApertureRadius + 0.014, dist );
          float ringActive = smoothstep( -0.02, 0.03, uApertureRadius ) * ( 1.0 - smoothstep( 1.08, 1.24, uApertureRadius ) );
          float kumkumBand = exp( -pow( ( dist - uApertureRadius ) / 0.024, 2.0 ) ) * ringActive;
          float goldRim = exp( -pow( ( dist - ( uApertureRadius + 0.012 ) ) / 0.014, 2.0 ) ) * ringActive;
          vec4 apColor = mix( frontSample, backSample, reveal );
          apColor.rgb += vec3( 0.72, 0.11, 0.17 ) * kumkumBand * 0.42;
          apColor.rgb += vec3( 0.92, 0.72, 0.34 ) * goldRim * 0.28;
          diffuseColor *= apColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emDist = length( vMapUv - uCenterUv );
            float emReveal = 1.0 - smoothstep( uApertureRadius - 0.048, uApertureRadius + 0.014, emDist );
            float emRing = exp( -pow( ( emDist - uApertureRadius ) / 0.022, 2.0 ) )
              * smoothstep( -0.02, 0.03, uApertureRadius )
              * ( 1.0 - smoothstep( 1.08, 1.24, uApertureRadius ) );
            totalEmissiveRadiance *= mix( emFront.rgb, emBack.rgb, emReveal );
            totalEmissiveRadiance += vec3( 0.76, 0.16, 0.20 ) * emRing * 0.22;
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => 'bindu-radial-aperture-v1';

  return {
    material,
    setApertureProgress: (t: number) => {
      const clampedT = clamp(t, 0, 1);
      // Concave-ease so the lotus halo lingers gently around the bindu before sweeping out
      const curved = Math.pow(clampedT, 1.22);
      apertureUniforms.uApertureRadius.value = -0.05 + (maxRadius + 0.08) * curved;
    },
    setCenterUv: (u: number, v: number) => {
      apertureUniforms.uCenterUv.value.set(u, v);
    },
  };
}

export type DuskVeilMaterialHandle = {
  material: THREE.MeshStandardMaterial;
  setVeilProgress: (t: number, elapsed: number) => void;
};

/**
 * Rising sandstone-amber twilight veil shader sweeping smoothly from bottom
 * to top across the carved-form portrait ("lit like a temple wall at dusk").
 */
export function createDuskVeilMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  emissiveIntensity?: number;
}): DuskVeilMaterialHandle {
  const { frontMap, backMap, bumpMap, emissiveIntensity = 0.04 } = params;
  const veilUniforms = {
    uBackMap: { value: backMap },
    uVeilEdge: { value: -0.18 },
    uVeilTime: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = veilUniforms.uBackMap;
    shader.uniforms.uVeilEdge = veilUniforms.uVeilEdge;
    shader.uniforms.uVeilTime = veilUniforms.uVeilTime;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform float uVeilEdge;
        uniform float uVeilTime;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          float silkRipple = sin( vMapUv.x * 7.2 + uVeilTime * 2.1 ) * 0.026
            + cos( vMapUv.x * 3.6 - uVeilTime * 1.5 ) * 0.015;
          float waveCoord = vMapUv.y + silkRipple;
          float veilReveal = 1.0 - smoothstep( uVeilEdge - 0.085, uVeilEdge + 0.045, waveCoord );
          float crestActive = smoothstep( -0.04, 0.06, uVeilEdge ) * ( 1.0 - smoothstep( 1.02, 1.16, uVeilEdge ) );
          float duskCrest = exp( -pow( ( waveCoord - uVeilEdge ) / 0.042, 2.0 ) ) * crestActive;
          float sandstoneWarm = smoothstep( uVeilEdge - 0.02, uVeilEdge + 0.18, waveCoord )
            * ( 1.0 - smoothstep( uVeilEdge + 0.18, uVeilEdge + 0.42, waveCoord ) )
            * crestActive;
          vec4 warmFront = frontSample;
          warmFront.rgb = mix( warmFront.rgb, warmFront.rgb * vec3( 1.03, 0.91, 0.74 ), sandstoneWarm * 0.55 );
          vec4 veiledColor = mix( warmFront, backSample, veilReveal );
          veiledColor.rgb += vec3( 0.92, 0.58, 0.24 ) * duskCrest * 0.34;
          diffuseColor *= veiledColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emRipple = sin( vMapUv.x * 7.2 + uVeilTime * 2.1 ) * 0.026
              + cos( vMapUv.x * 3.6 - uVeilTime * 1.5 ) * 0.015;
            float emWave = vMapUv.y + emRipple;
            float emReveal = 1.0 - smoothstep( uVeilEdge - 0.085, uVeilEdge + 0.045, emWave );
            float emCrest = exp( -pow( ( emWave - uVeilEdge ) / 0.040, 2.0 ) )
              * smoothstep( -0.04, 0.06, uVeilEdge )
              * ( 1.0 - smoothstep( 1.02, 1.16, uVeilEdge ) );
            totalEmissiveRadiance *= mix( emFront.rgb, emBack.rgb, emReveal );
            totalEmissiveRadiance += vec3( 0.88, 0.48, 0.18 ) * emCrest * 0.20;
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => 'dusk-sandstone-veil-v1';

  return {
    material,
    setVeilProgress: (t: number, elapsed: number) => {
      const clampedT = clamp(t, 0, 1);
      veilUniforms.uVeilEdge.value = -0.14 + 1.32 * clampedT;
      veilUniforms.uVeilTime.value = elapsed;
    },
  };
}

export type EyeBlinkMaterialHandle = {
  material: THREE.MeshStandardMaterial;
  setBlinkProgress: (t: number) => void;
};

/**
 * Almond eyelid blink aperture shader: upper and lower curved lids sweep shut
 * over the front face drawing, meet cleanly along an arched lash crease,
 * then part open to reveal the black ruled grid and 9 white-ink poem lines.
 */
export function createEyeBlinkMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  emissiveIntensity?: number;
}): EyeBlinkMaterialHandle {
  const { frontMap, backMap, bumpMap, emissiveIntensity = 0.04 } = params;
  const blinkUniforms = {
    uBackMap: { value: backMap },
    uBlinkT: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = blinkUniforms.uBackMap;
    shader.uniforms.uBlinkT = blinkUniforms.uBlinkT;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform float uBlinkT;

        void evalBlinkState(
          vec2 uv,
          float blinkT,
          out float insideEye,
          out float showBack,
          out float rimHighlight,
          out float lidShadow
        ) {
          float dx = clamp( abs( uv.x - 0.50 ) / 0.56, 0.0, 1.0 );
          float arch = pow( max( 0.0, 1.0 - dx * dx ), 0.68 );
          float seamY = -0.05 * arch;
          float relY = uv.y - 0.52;

          float isOpening = step( 0.50, blinkT );
          float closeU = smoothstep( 0.0, 0.47, blinkT );
          float openU = smoothstep( 0.52, 1.0, blinkT );

          float upperSpread = mix( 0.68 * ( 1.0 - closeU ), 0.72 * openU, isOpening );
          float lowerSpread = mix( 0.60 * ( 1.0 - closeU ), 0.64 * openU, isOpening );
          float cornerPad = mix( 0.14 * ( 1.0 - closeU ), 0.16 * openU, isOpening );

          float upperBound = seamY + upperSpread * arch + cornerPad;
          float lowerBound = seamY - lowerSpread * arch - cornerPad;

          float dUpper = upperBound - relY;
          float dLower = relY - lowerBound;
          float soft = 0.015;
          insideEye = smoothstep( -soft, soft, dUpper ) * smoothstep( -soft, soft, dLower );
          // Keep full unobstructed front when blinkT == 0, full unobstructed back when blinkT == 1
          float edgeClear = step( blinkT, 0.002 ) + step( 0.998, blinkT );
          insideEye = clamp( insideEye + edgeClear, 0.0, 1.0 );

          showBack = isOpening;
          float blinkActive = smoothstep( 0.01, 0.08, blinkT ) * ( 1.0 - smoothstep( 0.92, 0.995, blinkT ) );
          float rimUpper = exp( -pow( dUpper / 0.018, 2.0 ) );
          float rimLower = exp( -pow( dLower / 0.018, 2.0 ) );
          rimHighlight = clamp( ( rimUpper + rimLower ) * blinkActive, 0.0, 1.0 );
          lidShadow = smoothstep( 0.0, 0.09, dUpper ) * 0.36 + 0.64;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          float insideEye;
          float showBack;
          float rimHighlight;
          float lidShadow;
          evalBlinkState( vMapUv, uBlinkT, insideEye, showBack, rimHighlight, lidShadow );

          vec4 eyeContent = mix( frontSample, backSample, showBack );
          // Soft cast shadow under upper descending eyelid over white cotton front
          eyeContent.rgb *= mix( mix( 1.0, lidShadow, smoothstep( 0.02, 0.14, uBlinkT ) * ( 1.0 - showBack ) ), 1.0, showBack );

          // Deep obsidian-velvet eyelid fold (matte dark charcoal matching card perimeter)
          float foldGrad = 0.86 + 0.15 * smoothstep( 0.0, 0.55, abs( vMapUv.y - 0.52 ) );
          vec4 lidSample = vec4( vec3( 0.011, 0.010, 0.013 ) * foldGrad, 1.0 );

          vec4 blinkColor = mix( lidSample, eyeContent, insideEye );
          blinkColor.rgb += mix( vec3( 0.44, 0.38, 0.32 ), vec3( 0.92, 0.78, 0.58 ), showBack ) * rimHighlight * 0.22;
          diffuseColor *= blinkColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emInside;
            float emShowBack;
            float emRim;
            float emShadow;
            evalBlinkState( vMapUv, uBlinkT, emInside, emShowBack, emRim, emShadow );
            vec3 emEye = mix( emFront.rgb, emBack.rgb, emShowBack );
            vec3 emLid = vec3( 0.006, 0.005, 0.007 );
            totalEmissiveRadiance *= mix( emLid, emEye, emInside );
            totalEmissiveRadiance += vec3( 0.82, 0.68, 0.48 ) * emRim * 0.10;
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => 'face-eye-blink-v1';

  return {
    material,
    setBlinkProgress: (t: number) => {
      blinkUniforms.uBlinkT.value = clamp(t, 0, 1);
    },
  };
}

export type MakeRoomMaterialHandle = {
  material: THREE.MeshStandardMaterial;
  setRoomProgress: (t: number, elapsed: number) => void;
};

/**
 * Center-outward diagonal parting curtain shader ("the world agreeing to make room"):
 * opens symmetrically from a flowing instep axis with warm alta-crimson and antique-gold
 * shimmer along the parting edges to reveal the ninth-line poem underneath.
 */
export function createMakeRoomMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  emissiveIntensity?: number;
}): MakeRoomMaterialHandle {
  const { frontMap, backMap, bumpMap, emissiveIntensity = 0.04 } = params;
  const roomUniforms = {
    uBackMap: { value: backMap },
    uRoomSplit: { value: -0.02 },
    uRoomTime: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = roomUniforms.uBackMap;
    shader.uniforms.uRoomSplit = roomUniforms.uRoomSplit;
    shader.uniforms.uRoomTime = roomUniforms.uRoomTime;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform float uRoomSplit;
        uniform float uRoomTime;`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          float swayWave = sin( vMapUv.y * 5.0 + uRoomTime * 1.8 ) * 0.022
            + cos( vMapUv.y * 2.6 - uRoomTime * 1.2 ) * 0.010;
          float axisDist = abs( ( vMapUv.x - 0.5 ) + ( vMapUv.y - 0.5 ) * 0.28 + swayWave );
          float revealRoom = 1.0 - smoothstep( uRoomSplit - 0.042, uRoomSplit + 0.020, axisDist );
          float roomGate = smoothstep( -0.01, 0.04, uRoomSplit ) * ( 1.0 - smoothstep( 0.62, 0.72, uRoomSplit ) );
          float altaCrest = exp( -pow( ( axisDist - uRoomSplit ) / 0.024, 2.0 ) ) * roomGate;
          float goldRim = exp( -pow( ( axisDist - ( uRoomSplit - 0.012 ) ) / 0.015, 2.0 ) ) * roomGate;
          vec4 roomColor = mix( frontSample, backSample, revealRoom );
          roomColor.rgb += vec3( 0.68, 0.16, 0.21 ) * altaCrest * 0.38;
          roomColor.rgb += vec3( 0.94, 0.78, 0.42 ) * goldRim * 0.28;
          diffuseColor *= roomColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emWave = sin( vMapUv.y * 5.0 + uRoomTime * 1.8 ) * 0.022
              + cos( vMapUv.y * 2.6 - uRoomTime * 1.2 ) * 0.010;
            float emDist = abs( ( vMapUv.x - 0.5 ) + ( vMapUv.y - 0.5 ) * 0.28 + emWave );
            float emReveal = 1.0 - smoothstep( uRoomSplit - 0.042, uRoomSplit + 0.020, emDist );
            float emCrest = exp( -pow( ( emDist - uRoomSplit ) / 0.022, 2.0 ) )
              * smoothstep( -0.01, 0.04, uRoomSplit )
              * ( 1.0 - smoothstep( 0.62, 0.72, uRoomSplit ) );
            totalEmissiveRadiance *= mix( emFront.rgb, emBack.rgb, emReveal );
            totalEmissiveRadiance += vec3( 0.84, 0.48, 0.26 ) * emCrest * 0.18;
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => 'leg-make-room-v1';

  return {
    material,
    setRoomProgress: (t: number, elapsed: number) => {
      const clampedT = clamp(t, 0, 1);
      roomUniforms.uRoomSplit.value = -0.02 + 0.74 * clampedT;
      roomUniforms.uRoomTime.value = elapsed;
    },
  };
}

export type LotusRipMaterialHandle = {
  material: THREE.MeshStandardMaterial;
  setRipProgress: (t: number) => void;
};

/**
 * Fibrous torn-paper rip shader starting from the opening lotus bud at top,
 * tearing smoothly downward along the slender stem seam and peeling left/right
 * with crisp deckle cotton pulp edges to reveal the 7-line poem beneath.
 */
export function createLotusRipMaterial(params: {
  frontMap: THREE.Texture;
  backMap: THREE.Texture;
  bumpMap: THREE.Texture;
  emissiveIntensity?: number;
}): LotusRipMaterialHandle {
  const { frontMap, backMap, bumpMap, emissiveIntensity = 0.04 } = params;
  const ripUniforms = {
    uBackMap: { value: backMap },
    uRipT: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    map: frontMap,
    bumpMap,
    bumpScale: 0.008,
    emissive: '#ffffff',
    emissiveMap: frontMap,
    emissiveIntensity,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackMap = ripUniforms.uBackMap;
    shader.uniforms.uRipT = ripUniforms.uRipT;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uBackMap;
        uniform float uRipT;

        void evalLotusRip(
          vec2 uv,
          float ripT,
          out float revealBack,
          out float pulpRim,
          out float ripShadow,
          out float bloomGlow
        ) {
          float activeMask = smoothstep( 0.002, 0.04, ripT ) * ( 1.0 - smoothstep( 0.90, 0.996, ripT ) );
          float seamU = 0.47 + sin( uv.y * 5.2 + 0.4 ) * 0.035;
          float jag = sin( uv.y * 54.0 ) * 0.009 + sin( uv.y * 126.0 + 1.3 ) * 0.0045;

          float tearDrop = smoothstep( 0.0, 0.72, ripT );
          float widePull = pow( smoothstep( 0.52, 1.0, ripT ), 1.35 ) * 0.62;
          float tearTipY = 1.02 - 1.12 * tearDrop;

          float openDelta = max( 0.0, uv.y - tearTipY );
          float halfWidth = openDelta * 0.34 + widePull;
          float distFromCenter = abs( uv.x - seamU ) + jag * activeMask;

          float mask = step( 0.001, halfWidth ) * ( 1.0 - smoothstep( halfWidth - 0.014, halfWidth + 0.008, distFromCenter ) );
          revealBack = clamp( mask + step( 0.996, ripT ), 0.0, 1.0 );
          revealBack *= step( 0.002, ripT );

          float edgeBand = exp( -pow( ( distFromCenter - halfWidth ) / 0.017, 2.0 ) );
          pulpRim = edgeBand * step( 0.001, halfWidth ) * activeMask;

          // Cast soft underside paper shadow onto newly exposed black cardstock near torn lip
          float innerShadowDist = max( 0.0, halfWidth - distFromCenter );
          ripShadow = mix( 0.56, 1.0, smoothstep( 0.0, 0.075, innerShadowDist ) );
          ripShadow = mix( 1.0, ripShadow, activeMask );

          // Subtle rose-gold lotus glow concentrated around the active descending rip tip
          float tipDist = length( vec2( ( uv.x - seamU ) * 0.85, uv.y - clamp( tearTipY, 0.0, 1.0 ) ) );
          bloomGlow = exp( -pow( tipDist / 0.14, 2.0 ) ) * activeMask;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 frontSample = texture2D( map, vMapUv );
          vec4 backSample = texture2D( uBackMap, vMapUv );
          float revealBack;
          float pulpRim;
          float ripShadow;
          float bloomGlow;
          evalLotusRip( vMapUv, uRipT, revealBack, pulpRim, ripShadow, bloomGlow );

          vec4 shadedBack = backSample;
          shadedBack.rgb *= ripShadow;
          vec4 rippedColor = mix( frontSample, shadedBack, revealBack );
          // Fuzzy ivory cotton-paper pulp rim along torn edges + faint lotus blush at rip point
          rippedColor.rgb = mix( rippedColor.rgb, vec3( 0.97, 0.95, 0.91 ), clamp( pulpRim * 0.85, 0.0, 1.0 ) );
          rippedColor.rgb += vec3( 0.86, 0.54, 0.62 ) * bloomGlow * 0.18;
          diffuseColor *= rippedColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_MAP
          #ifdef USE_EMISSIVEMAP
            vec4 emFront = texture2D( map, vMapUv );
            vec4 emBack = texture2D( uBackMap, vMapUv );
            float emReveal;
            float emRim;
            float emShadow;
            float emGlow;
            evalLotusRip( vMapUv, uRipT, emReveal, emRim, emShadow, emGlow );
            totalEmissiveRadiance *= mix( emFront.rgb, emBack.rgb * emShadow, emReveal );
            totalEmissiveRadiance += vec3( 0.92, 0.82, 0.78 ) * emRim * 0.16;
            totalEmissiveRadiance += vec3( 0.86, 0.52, 0.62 ) * emGlow * 0.12;
          #endif
        #endif`
      );
  };
  material.customProgramCacheKey = () => 'lotus-paper-rip-v1';

  return {
    material,
    setRipProgress: (t: number) => {
      ripUniforms.uRipT.value = clamp(t, 0, 1);
    },
  };
}

/**
 * Shared handwritten line renderer used across keepsake letters so
 * La Belle Aurore maintains consistent delicate white-ink nib weight and proportions.
 */
export function paintFittedHandwritingLine(params: {
  ctx: CanvasRenderingContext2D;
  text: string;
  x0: number;
  x1: number;
  y: number;
  size: number;
  fontFamily: string;
  strokeWeight?: number;
  minScale?: number;
  maxScale?: number;
  rotation?: number;
}): void {
  const {
    ctx,
    text,
    x0,
    x1,
    y,
    size,
    fontFamily,
    strokeWeight = 0,
    minScale = 0.45,
    maxScale = 1.35,
    rotation = 0,
  } = params;
  ctx.font = `${size}px ${fontFamily}`;
  const measuredW = ctx.measureText(text).width || 1;
  const scaleX = clamp((x1 - x0) / measuredW, minScale, maxScale);
  ctx.save();
  ctx.translate(x0, y);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.scale(scaleX, 1);
  ctx.fillText(text, 0, 0);
  if (strokeWeight > 0) {
    ctx.lineWidth = strokeWeight;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.strokeText(text, 0, 0);
  }
  ctx.restore();
}

export interface ExtractedGraphiteDrawing {
  canvas: HTMLCanvasElement;
  minX: number;
  minY: number;
  boxW: number;
  boxH: number;
}

/**
 * Strips the white paper scan background from a graphite pencil drawing,
 * returning tight ink bounds in dark-graphite RGBA over transparent pixels.
 */
export function extractGraphiteDrawingCanvas(
  img: HTMLImageElement
): ExtractedGraphiteDrawing | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w <= 0 || h <= 0) return null;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const luma =
        0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const inkStrength = clamp((236 - luma) / 140, 0, 1);
      if (inkStrength <= 0.02) {
        data[idx + 3] = 0;
        continue;
      }
      data[idx] = 44;
      data[idx + 1] = 44;
      data[idx + 2] = 48;
      data[idx + 3] = Math.round(Math.pow(inkStrength, 0.85) * 242);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (maxX < minX || maxY < minY) return null;
  return {
    canvas: off,
    minX,
    minY,
    boxW: maxX - minX + 1,
    boxH: maxY - minY + 1,
  };
}

/**
 * Fits and draws an extracted transparent graphite drawing centered inside a target rect.
 */
export function paintExtractedDrawingCentered(
  ctx: CanvasRenderingContext2D,
  drawing: ExtractedGraphiteDrawing,
  rect: { x: number; y: number; w: number; h: number }
): void {
  const fit = Math.min(rect.w / drawing.boxW, rect.h / drawing.boxH);
  const drawW = drawing.boxW * fit;
  const drawH = drawing.boxH * fit;
  const drawX = rect.x + (rect.w - drawW) * 0.5;
  const drawY = rect.y + (rect.h - drawH) * 0.5;
  ctx.drawImage(
    drawing.canvas,
    drawing.minX,
    drawing.minY,
    drawing.boxW,
    drawing.boxH,
    drawX,
    drawY,
    drawW,
    drawH
  );
}
