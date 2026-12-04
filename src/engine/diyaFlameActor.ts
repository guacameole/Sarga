import * as THREE from 'three';

export type DiyaFlameUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  sargaProgress: number;
  sargaStartAnchor: THREE.Object3D;
  sargaEndAnchor: THREE.Object3D;
  entryXFrac: number;
  entryYFrac: number;
  exitXFrac: number;
  exitYFrac: number;
};

export type DiyaFlameActor = {
  group: THREE.Group;
  update: (params: DiyaFlameUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function createStarGlintTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    const radial = ctx.createRadialGradient(c, c, 0, c, c, c * 0.88);
    radial.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    radial.addColorStop(0.18, 'rgba(235, 245, 255, 0.92)');
    radial.addColorStop(0.45, 'rgba(182, 214, 255, 0.34)');
    radial.addColorStop(1.0, 'rgba(130, 175, 240, 0.0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, size, size);

    // Subtle four-point starlight glint at tip
    ctx.save();
    ctx.translate(c, c);
    for (const rot of [0, Math.PI * 0.5]) {
      ctx.save();
      ctx.rotate(rot);
      const flare = ctx.createLinearGradient(-c * 0.85, 0, c * 0.85, 0);
      flare.addColorStop(0, 'rgba(255, 255, 255, 0)');
      flare.addColorStop(0.5, 'rgba(255, 255, 255, 0.88)');
      flare.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(-c * 0.85, -1.6, c * 1.7, 3.2);
      ctx.restore();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STREAK_SEGMENTS = 34;
const SPARK_COUNT = 28;

/**
 * Flowing White-Platinum Light Ribbon & Starlight Glint for Devi's "Sarga" reveal:
 * sweeps smoothly below "Sarga" (never intersecting the letters, and with no flat underline bar)
 * as the handwritten signature ignites left-to-right.
 */
export function createDiyaFlameActor(): DiyaFlameActor {
  const group = new THREE.Group();
  group.visible = false;

  const glintTex = createStarGlintTexture(128);

  // Tapered flowing white-platinum light ribbon
  const streakVertCount = (STREAK_SEGMENTS + 1) * 2;
  const streakPositions = new Float32Array(streakVertCount * 3);
  const streakColors = new Float32Array(streakVertCount * 3);
  const streakIndices: number[] = [];
  for (let i = 0; i < STREAK_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    streakIndices.push(a, b, c, b, d, c);
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
  streakGeo.setAttribute('color', new THREE.BufferAttribute(streakColors, 3));
  streakGeo.setIndex(streakIndices);
  const streakMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const streakMesh = new THREE.Mesh(streakGeo, streakMat);
  streakMesh.renderOrder = 25;
  streakMesh.frustumCulled = false;
  group.add(streakMesh);

  // Pinpoint white-platinum starlight glint riding at the ribbon tip
  const glintMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const glintSprite = new THREE.Sprite(glintMat);
  glintSprite.renderOrder = 26;
  group.add(glintSprite);

  // Fine drifting moonlight-silver sparks trailing along the ribbon wake
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkMeta = Array.from({ length: SPARK_COUNT }, (_, idx) => ({
    phase: idx * 0.39,
    speed: 0.55 + (idx % 5) * 0.14,
    spread: ((idx % 7) - 3) * 0.008,
    trailLag: (idx % 9) * 0.032,
  }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glintTex,
    color: '#e6f0ff',
    size: 0.028,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.renderOrder = 27;
  sparks.frustumCulled = false;
  group.add(sparks);

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const startWorld = new THREE.Vector3();
  const endWorld = new THREE.Vector3();
  const entryWorld = new THREE.Vector3();
  const exitWorld = new THREE.Vector3();
  const pathCtrlPts = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const pathCurve = new THREE.CatmullRomCurve3(
    pathCtrlPts,
    false,
    'centripetal',
    0.5
  );
  const paperQuat = new THREE.Quaternion();
  const paperNormal = new THREE.Vector3();
  const paperAxisDown = new THREE.Vector3();
  const tipPos = new THREE.Vector3();
  const pSample = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const midWorld = new THREE.Vector3();
  const sparkPos = new THREE.Vector3();

  let smoothSarga = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      sargaProgress,
      sargaStartAnchor,
      sargaEndAnchor,
      entryXFrac,
      entryYFrac,
      exitXFrac,
      exitYFrac,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothSarga =
        sargaProgress >= 0.9995 && smoothSarga > 0.996
          ? 1
          : sargaProgress <= 0.0005 && smoothSarga < 0.002
            ? 0
            : smoothSarga +
              (sargaProgress - smoothSarga) * (1 - Math.exp(-7.5 * clampedDt));

      if (smoothSarga <= 0.004 || smoothSarga >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      sargaStartAnchor.updateMatrixWorld();
      sargaEndAnchor.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

      sargaStartAnchor.getWorldPosition(startWorld);
      sargaEndAnchor.getWorldPosition(endWorld);
      sargaStartAnchor.getWorldQuaternion(paperQuat);

      paperNormal.set(0, 1, 0).applyQuaternion(paperQuat).normalize();
      paperAxisDown.set(0, 0, 1).applyQuaternion(paperQuat).normalize();

      // Route ribbon cleanly beneath "Sarga"'s descenders so letters remain crisp & unobstructed
      startWorld
        .addScaledVector(paperAxisDown, 0.055)
        .addScaledVector(paperNormal, 0.022);
      endWorld
        .addScaledVector(paperAxisDown, 0.048)
        .addScaledVector(paperNormal, 0.022);
      midWorld.lerpVectors(startWorld, endWorld, 0.52);

      const persp = camera as THREE.PerspectiveCamera;
      const fovRad = THREE.MathUtils.degToRad(persp.fov || 38);
      const dist = midWorld.distanceTo(camera.position);
      const halfH = Math.tan(fovRad * 0.5) * dist;
      const halfW = halfH * (persp.aspect || 1);

      entryWorld
        .copy(startWorld)
        .addScaledVector(camRight, -Math.abs(entryXFrac) * halfW * 0.95)
        .addScaledVector(camUp, entryYFrac * halfH * 0.55)
        .addScaledVector(camForward, -0.05);

      exitWorld
        .copy(endWorld)
        .addScaledVector(camRight, Math.abs(exitXFrac) * halfW * 0.95)
        .addScaledVector(camUp, Math.abs(exitYFrac) * halfH * 0.65)
        .addScaledVector(camForward, -0.06);

      pathCtrlPts[0].copy(entryWorld);
      pathCtrlPts[1]
        .copy(startWorld)
        .addScaledVector(camRight, -0.18)
        .addScaledVector(paperAxisDown, 0.01)
        .addScaledVector(paperNormal, 0.024);
      pathCtrlPts[2].copy(midWorld).addScaledVector(paperAxisDown, 0.015);
      pathCtrlPts[3]
        .copy(endWorld)
        .addScaledVector(camRight, 0.14)
        .addScaledVector(camUp, 0.03)
        .addScaledVector(paperNormal, 0.024);
      pathCtrlPts[4].copy(exitWorld);

      pathCurve.arcLengthDivisions = 180;
      pathCurve.updateArcLengths();

      const headU = clamp(smoothSarga, 0.01, 1);
      const tailU = clamp(headU - 0.24, 0, headU - 0.008);
      pathCurve.getPointAt(headU, tipPos);

      const fadeEnv =
        smoothstep(0.0, 0.12, smoothSarga) *
        (1 - smoothstep(0.84, 1.0, smoothSarga));
      const ignition =
        smoothstep(0.18, 0.30, smoothSarga) *
        (1 - smoothstep(0.70, 0.88, smoothSarga));

      // Extrude tapered white-platinum silk ribbon along active spline window
      const posAttr = streakGeo.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = streakGeo.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i <= STREAK_SEGMENTS; i++) {
        const localT = i / STREAK_SEGMENTS;
        const curveU = tailU + (headU - tailU) * localT;
        pathCurve.getPointAt(curveU, pSample);
        pathCurve.getTangentAt(curveU, tangent).normalize();
        sideVec.crossVectors(tangent, camForward).normalize();
        if (sideVec.lengthSq() < 1e-6) sideVec.copy(camUp);

        const halfWidth = 0.015 * Math.sin(localT * Math.PI) * (0.45 + 0.55 * localT);
        const lum = Math.pow(localT, 0.72);
        const rCol = (0.78 + 0.22 * lum) * lum;
        const gCol = (0.87 + 0.13 * lum) * lum;
        const bCol = (0.98 + 0.02 * lum) * lum;

        const idx = i * 2;
        streakPositions[idx * 3] = pSample.x - sideVec.x * halfWidth;
        streakPositions[idx * 3 + 1] = pSample.y - sideVec.y * halfWidth;
        streakPositions[idx * 3 + 2] = pSample.z - sideVec.z * halfWidth;
        streakPositions[(idx + 1) * 3] = pSample.x + sideVec.x * halfWidth;
        streakPositions[(idx + 1) * 3 + 1] = pSample.y + sideVec.y * halfWidth;
        streakPositions[(idx + 1) * 3 + 2] = pSample.z + sideVec.z * halfWidth;

        streakColors[idx * 3] = rCol;
        streakColors[idx * 3 + 1] = gCol;
        streakColors[idx * 3 + 2] = bCol;
        streakColors[(idx + 1) * 3] = rCol;
        streakColors[(idx + 1) * 3 + 1] = gCol;
        streakColors[(idx + 1) * 3 + 2] = bCol;
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      streakMat.opacity = clamp(fadeEnv * 0.94, 0, 1);

      const glintPulse = 1 + 0.08 * Math.sin(elapsed * 11.0);
      glintSprite.position.copy(tipPos);
      const gScale = (0.068 + 0.04 * ignition) * glintPulse;
      glintSprite.scale.set(gScale, gScale, 1);
      glintMat.opacity = clamp(fadeEnv * (0.72 + 0.28 * ignition), 0, 1);

      const sparkAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const m = sparkMeta[i];
        const age = (elapsed * m.speed + m.phase) % 1;
        const wakeU = clamp(headU - m.trailLag * (0.35 + age * 0.65), 0, headU);
        pathCurve.getPointAt(wakeU, sparkPos);
        sparkPos
          .addScaledVector(camUp, age * 0.14)
          .addScaledVector(camRight, m.spread * (1 + age))
          .addScaledVector(paperNormal, age * 0.03);
        sparkPositions[i * 3] = sparkPos.x;
        sparkPositions[i * 3 + 1] = sparkPos.y;
        sparkPositions[i * 3 + 2] = sparkPos.z;
      }
      sparkAttr.needsUpdate = true;
      sparkMat.opacity = clamp(fadeEnv * (0.48 + 0.42 * ignition), 0, 1);
    },
    dispose: () => {
      glintTex.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      glintMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}
