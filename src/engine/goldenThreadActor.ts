import * as THREE from 'three';

export type GoldenThreadUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  flipProgress: number;
  cardGroup: THREE.Group;
  cardWidth: number;
  cardDepth: number;
  turnDir: 1 | -1;
};

export type GoldenThreadActor = {
  group: THREE.Group;
  update: (params: GoldenThreadUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const easeInOutCubic = (t: number) => {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

function createBinduGlowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 252, 238, 1.0)');
    grad.addColorStop(0.14, 'rgba(252, 224, 150, 0.96)');
    grad.addColorStop(0.36, 'rgba(232, 180, 76, 0.55)');
    grad.addColorStop(0.68, 'rgba(196, 132, 38, 0.16)');
    grad.addColorStop(1.0, 'rgba(180, 112, 24, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle 4-point star flare across the bindu knot
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI * 0.5);
      const beam = ctx.createLinearGradient(-c * 0.72, 0, c * 0.72, 0);
      beam.addColorStop(0, 'rgba(255, 244, 210, 0)');
      beam.addColorStop(0.5, 'rgba(255, 244, 210, 0.52)');
      beam.addColorStop(1, 'rgba(255, 244, 210, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(-c * 0.72, -1.6, c * 1.44, 3.2);
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMoteTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 249, 226, 1.0)');
    grad.addColorStop(0.35, 'rgba(244, 206, 116, 0.75)');
    grad.addColorStop(1.0, 'rgba(218, 162, 58, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SEGMENTS = 56;
const MOTE_COUNT = 24;

/**
 * Dual champagne-gold bindu starlight points that enter from opposite sides,
 * draw a taut luminous sutra filament along Two Points' vertical spine axis,
 * spin the keepsake 180 degrees smoothly around that thread, and dissolve.
 */
export function createGoldenThreadActor(): GoldenThreadActor {
  const group = new THREE.Group();
  group.visible = false;

  const binduTex = createBinduGlowTexture(128);
  const moteTex = createMoteTexture(64);

  const coreVertCount = (SEGMENTS + 1) * 2;
  const corePositions = new Float32Array(coreVertCount * 3);
  const haloPositions = new Float32Array(coreVertCount * 3);
  const threadIndices: number[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    threadIndices.push(a, b, c, b, d, c);
  }

  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(corePositions, 3));
  coreGeo.setIndex(threadIndices);

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  haloGeo.setIndex(threadIndices);

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#fae3a2',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    color: '#d99b38',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.renderOrder = 21;
  haloMesh.frustumCulled = false;

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 22;
  coreMesh.frustumCulled = false;

  const topBinduMat = new THREE.SpriteMaterial({
    map: binduTex,
    color: '#fff5d8',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const bottomBinduMat = topBinduMat.clone();

  const topBindu = new THREE.Sprite(topBinduMat);
  const bottomBindu = new THREE.Sprite(bottomBinduMat);
  topBindu.renderOrder = 23;
  bottomBindu.renderOrder = 23;

  // Drifting golden silk dust released as the card pivots on the thread
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  const moteMeta = Array.from({ length: MOTE_COUNT }, (_, idx) => ({
    u: (idx + 0.5) / MOTE_COUNT,
    phase: idx * 1.618,
    radialSpeed: 0.04 + ((idx * 37) % 10) * 0.011,
    lift: (((idx * 23) % 10) - 4.5) * 0.025,
    side: idx % 2 === 0 ? 1 : -1,
  }));

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: '#f5d47a',
    size: 0.038,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 22;
  motes.frustumCulled = false;

  group.add(haloMesh, coreMesh, topBindu, bottomBindu, motes);

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const topAxisWorld = new THREE.Vector3();
  const bottomAxisWorld = new THREE.Vector3();
  const topPointPos = new THREE.Vector3();
  const bottomPointPos = new THREE.Vector3();
  const threadPoint = new THREE.Vector3();
  const threadRight = new THREE.Vector3();
  const threadDir = new THREE.Vector3();

  let smoothFlip = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      flipProgress,
      cardGroup,
      cardWidth,
      cardDepth,
      turnDir,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothFlip =
        flipProgress >= 0.9995 && smoothFlip > 0.996
          ? 1
          : flipProgress <= 0.0005 && smoothFlip < 0.002
            ? 0
            : smoothFlip +
              (flipProgress - smoothFlip) * (1 - Math.exp(-13 * clampedDt));

      if (smoothFlip <= 0.004 || smoothFlip >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

      // Anchor onto Two Points' vertical spine axis (local Z spans top..bottom of pamphlet)
      topAxisWorld
        .set(0, 0, -cardDepth * 0.49)
        .applyMatrix4(cardGroup.matrixWorld)
        .addScaledVector(camForward, -0.045);
      bottomAxisWorld
        .set(0, 0, cardDepth * 0.49)
        .applyMatrix4(cardGroup.matrixWorld)
        .addScaledVector(camForward, -0.045);

      const enterT = easeInOutCubic(smoothstep(0.0, 0.19, smoothFlip));
      const drawT = easeInOutCubic(smoothstep(0.09, 0.25, smoothFlip));
      const spinT = smoothstep(0.16, 0.84, smoothFlip);
      const releaseT = easeInOutCubic(smoothstep(0.84, 1.0, smoothFlip));

      const masterFade =
        smoothstep(0.0, 0.06, smoothFlip) *
        (1 - smoothstep(0.90, 1.0, smoothFlip));

      // Top point glides down from side-above; bottom point glides up from opposite side-below
      topPointPos
        .copy(topAxisWorld)
        .addScaledVector(camRight, -turnDir * cardWidth * 0.56 * (1 - enterT))
        .addScaledVector(camUp, 0.28 * (1 - enterT))
        .addScaledVector(camRight, turnDir * cardWidth * 0.28 * releaseT)
        .addScaledVector(camUp, 0.24 * releaseT);

      bottomPointPos
        .copy(bottomAxisWorld)
        .addScaledVector(camRight, turnDir * cardWidth * 0.56 * (1 - enterT))
        .addScaledVector(camUp, -0.28 * (1 - enterT))
        .addScaledVector(camRight, -turnDir * cardWidth * 0.28 * releaseT)
        .addScaledVector(camUp, -0.24 * releaseT);

      topBindu.position.copy(topPointPos);
      bottomBindu.position.copy(bottomPointPos);

      const knotPulse = 1 + 0.14 * Math.sin(elapsed * 7.5);
      const spinFlare = 1 + 0.28 * Math.sin(spinT * Math.PI);
      const knotScale = 0.24 * knotPulse * spinFlare * (1 - 0.35 * releaseT);
      topBindu.scale.set(knotScale, knotScale, 1);
      bottomBindu.scale.set(knotScale, knotScale, 1);
      topBinduMat.opacity = clamp(masterFade * 0.95, 0, 1);
      bottomBinduMat.opacity = clamp(masterFade * 0.95, 0, 1);

      // Update filament geometry along topPointPos <-> bottomPointPos
      threadDir.copy(bottomPointPos).sub(topPointPos);
      if (threadDir.lengthSq() < 1e-6) {
        threadDir.copy(camUp).negate();
      } else {
        threadDir.normalize();
      }
      threadRight.crossVectors(threadDir, camForward).normalize();

      // Standing-wave pluck harmonic peaks when spun and softly fades as card settles
      const harmonicEnv =
        Math.sin(spinT * Math.PI) * 0.016 +
        smoothstep(0.15, 0.28, smoothFlip) * (1 - smoothstep(0.75, 0.92, smoothFlip)) * 0.005;

      const coreAttr = coreGeo.getAttribute('position') as THREE.BufferAttribute;
      const haloAttr = haloGeo.getAttribute('position') as THREE.BufferAttribute;

      for (let i = 0; i <= SEGMENTS; i++) {
        const u = i / SEGMENTS;
        // Draw inward simultaneously from both top & bottom points toward center (symmetrical pull)
        const spanHalf = 0.5 * drawT;
        const sampleU =
          u <= 0.5 ? u * drawT : 1 - (1 - u) * drawT;

        threadPoint.lerpVectors(topPointPos, bottomPointPos, sampleU);

        // Gentle tension vibration along string normal
        const bow =
          Math.sin(u * Math.PI) *
          harmonicEnv *
          Math.sin(elapsed * 24 + u * 6.0);
        const bow2 =
          Math.sin(u * Math.PI * 2) *
          harmonicEnv *
          0.45 *
          Math.cos(elapsed * 18 - u * 4.0);

        threadPoint
          .addScaledVector(threadRight, turnDir * (bow + bow2))
          .addScaledVector(camForward, -0.004 * Math.sin(u * Math.PI));

        const profile = 0.45 + 0.55 * Math.sin(u * Math.PI);
        const seamFade = spanHalf > 0.01 ? 1 : 0;
        const coreHalfW = 0.0048 * profile * seamFade;
        const haloHalfW = 0.021 * profile * seamFade;

        const vIdx = i * 2;
        corePositions[vIdx * 3] = threadPoint.x - threadRight.x * coreHalfW;
        corePositions[vIdx * 3 + 1] = threadPoint.y - threadRight.y * coreHalfW;
        corePositions[vIdx * 3 + 2] = threadPoint.z - threadRight.z * coreHalfW;

        corePositions[(vIdx + 1) * 3] = threadPoint.x + threadRight.x * coreHalfW;
        corePositions[(vIdx + 1) * 3 + 1] = threadPoint.y + threadRight.y * coreHalfW;
        corePositions[(vIdx + 1) * 3 + 2] = threadPoint.z + threadRight.z * coreHalfW;

        haloPositions[vIdx * 3] = threadPoint.x - threadRight.x * haloHalfW;
        haloPositions[vIdx * 3 + 1] = threadPoint.y - threadRight.y * haloHalfW;
        haloPositions[vIdx * 3 + 2] = threadPoint.z - threadRight.z * haloHalfW;

        haloPositions[(vIdx + 1) * 3] = threadPoint.x + threadRight.x * haloHalfW;
        haloPositions[(vIdx + 1) * 3 + 1] = threadPoint.y + threadRight.y * haloHalfW;
        haloPositions[(vIdx + 1) * 3 + 2] = threadPoint.z + threadRight.z * haloHalfW;
      }

      coreAttr.needsUpdate = true;
      haloAttr.needsUpdate = true;

      const filamentVis = drawT * masterFade * (1 - releaseT * 0.85);
      coreMat.opacity = clamp(filamentVis * 0.94, 0, 1);
      haloMat.opacity = clamp(filamentVis * 0.42, 0, 1);

      // Update golden motes drifting away from the rotating axis
      const moteAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      const moteSpread = Math.sin(spinT * Math.PI);
      for (let i = 0; i < MOTE_COUNT; i++) {
        const meta = moteMeta[i];
        threadPoint.lerpVectors(topPointPos, bottomPointPos, meta.u);
        const orbitAngle = elapsed * 2.2 + meta.phase;
        const driftOut =
          (0.02 + meta.radialSpeed * 1.9 * moteSpread) *
          (0.65 + 0.35 * Math.sin(elapsed * 2.6 + meta.phase));
        motePositions[i * 3] =
          threadPoint.x +
          threadRight.x * (meta.side * driftOut * Math.cos(orbitAngle)) +
          camUp.x * (meta.lift * moteSpread);
        motePositions[i * 3 + 1] =
          threadPoint.y +
          threadRight.y * (meta.side * driftOut * Math.cos(orbitAngle)) +
          camUp.y * (meta.lift * moteSpread);
        motePositions[i * 3 + 2] =
          threadPoint.z +
          threadRight.z * (meta.side * driftOut * Math.cos(orbitAngle)) +
          camUp.z * (meta.lift * moteSpread) -
          camForward.z * 0.015;
      }
      moteAttr.needsUpdate = true;
      moteMat.opacity = clamp(filamentVis * (0.35 + 0.65 * moteSpread) * 0.82, 0, 1);
    },
    dispose: () => {
      coreGeo.dispose();
      haloGeo.dispose();
      coreMat.dispose();
      haloMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      topBinduMat.dispose();
      bottomBinduMat.dispose();
      binduTex.dispose();
      moteTex.dispose();
    },
  };
}
