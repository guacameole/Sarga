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

function createFlameTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const baseY = size * 0.82;
    const tipY = size * 0.14;

    // Outer saffron aura
    const aura = ctx.createRadialGradient(cx, size * 0.54, 4, cx, size * 0.54, size * 0.44);
    aura.addColorStop(0.0, 'rgba(255, 210, 110, 0.78)');
    aura.addColorStop(0.45, 'rgba(244, 132, 42, 0.36)');
    aura.addColorStop(1.0, 'rgba(180, 56, 12, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, size, size);

    // Teardrop main flame
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.bezierCurveTo(
      cx + size * 0.22,
      size * 0.44,
      cx + size * 0.18,
      size * 0.80,
      cx,
      baseY
    );
    ctx.bezierCurveTo(
      cx - size * 0.18,
      size * 0.80,
      cx - size * 0.22,
      size * 0.44,
      cx,
      tipY
    );
    const bodyGrad = ctx.createLinearGradient(cx, baseY, cx, tipY);
    bodyGrad.addColorStop(0.0, '#7cc6ff');
    bodyGrad.addColorStop(0.18, '#fff7dc');
    bodyGrad.addColorStop(0.55, '#ffc552');
    bodyGrad.addColorStop(0.88, '#f46a25');
    bodyGrad.addColorStop(1.0, 'rgba(224, 62, 16, 0.0)');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.restore();

    // Inner bright core
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, size * 0.38);
    ctx.bezierCurveTo(
      cx + size * 0.09,
      size * 0.58,
      cx + size * 0.08,
      size * 0.78,
      cx,
      size * 0.80
    );
    ctx.bezierCurveTo(
      cx - size * 0.08,
      size * 0.78,
      cx - size * 0.09,
      size * 0.58,
      cx,
      size * 0.38
    );
    ctx.fillStyle = 'rgba(255, 253, 240, 0.94)';
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEmberGlowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 240, 190, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 178, 72, 0.56)');
    grad.addColorStop(0.62, 'rgba(218, 92, 26, 0.18)');
    grad.addColorStop(1.0, 'rgba(150, 40, 8, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SPARK_COUNT = 30;
const SMOKE_SEGMENTS = 22;

/**
 * Brass temple diya bowl + flickering camphor flame + rising ember sparks that
 * sweep gently beneath Devi's "Sarga" signature to ignite it into gold/white ink.
 */
export function createDiyaFlameActor(): DiyaFlameActor {
  const group = new THREE.Group();
  group.visible = false;

  const vesselGroup = new THREE.Group();

  // Miniature hammered brass temple diya bowl
  const bowlProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.022, 0.002),
    new THREE.Vector2(0.044, 0.012),
    new THREE.Vector2(0.056, 0.024),
    new THREE.Vector2(0.051, 0.026),
    new THREE.Vector2(0.036, 0.014),
    new THREE.Vector2(0.0, 0.009),
  ];
  const bowlGeo = new THREE.LatheGeometry(bowlProfile, 28);
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c48b32',
    emissive: '#3d2204',
    emissiveIntensity: 0.25,
    metalness: 0.82,
    roughness: 0.28,
    transparent: true,
    opacity: 1,
  });
  const bowlMesh = new THREE.Mesh(bowlGeo, brassMat);
  bowlMesh.renderOrder = 22;

  // Pointed front wick spout accent
  const spoutGeo = new THREE.ConeGeometry(0.013, 0.028, 12);
  spoutGeo.rotateZ(-Math.PI * 0.5);
  spoutGeo.rotateY(Math.PI * 0.15);
  const spoutMesh = new THREE.Mesh(spoutGeo, brassMat);
  spoutMesh.position.set(0.052, 0.023, 0.012);
  spoutMesh.renderOrder = 22;

  // Warm golden ghee pool inside bowl
  const gheeGeo = new THREE.CircleGeometry(0.042, 24);
  gheeGeo.rotateX(-Math.PI * 0.5);
  const gheeMat = new THREE.MeshStandardMaterial({
    color: '#e8a435',
    emissive: '#8f470c',
    emissiveIntensity: 0.45,
    metalness: 0.12,
    roughness: 0.16,
    transparent: true,
    opacity: 0.94,
  });
  const gheeMesh = new THREE.Mesh(gheeGeo, gheeMat);
  gheeMesh.position.y = 0.017;
  gheeMesh.renderOrder = 22;

  // Cotton batti wick tucked at front spout
  const wickGeo = new THREE.CylinderGeometry(0.003, 0.005, 0.022, 8);
  wickGeo.rotateZ(-0.36);
  const wickMat = new THREE.MeshStandardMaterial({
    color: '#2e1e12',
    emissive: '#ff9030',
    emissiveIntensity: 0.65,
    roughness: 0.9,
    transparent: true,
    opacity: 1,
  });
  const wickMesh = new THREE.Mesh(wickGeo, wickMat);
  wickMesh.position.set(0.044, 0.024, 0.008);
  wickMesh.renderOrder = 23;

  vesselGroup.add(bowlMesh, spoutMesh, gheeMesh, wickMesh);
  vesselGroup.scale.setScalar(1.08);
  group.add(vesselGroup);

  const flameTex = createFlameTexture(128);
  const glowTex = createEmberGlowTexture(128);

  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: '#ffb852',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.renderOrder = 24;

  const flameMat = new THREE.SpriteMaterial({
    map: flameTex,
    color: '#fff6e0',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const flameSprite = new THREE.Sprite(flameMat);
  flameSprite.renderOrder = 25;

  group.add(haloSprite, flameSprite);

  // Delicate smoke-and-ember ribbon trailing the flame wake
  const smokeVertCount = (SMOKE_SEGMENTS + 1) * 2;
  const smokePositions = new Float32Array(smokeVertCount * 3);
  const smokeIndices: number[] = [];
  for (let i = 0; i < SMOKE_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    smokeIndices.push(a, b, c, b, d, c);
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  smokeGeo.setIndex(smokeIndices);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: '#ffcf86',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const smokeMesh = new THREE.Mesh(smokeGeo, smokeMat);
  smokeMesh.renderOrder = 23;
  smokeMesh.frustumCulled = false;
  group.add(smokeMesh);

  // Rising saffron ember sparks
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkMeta = Array.from({ length: SPARK_COUNT }, (_, idx) => ({
    phase: idx * 0.43,
    speed: 0.48 + (idx % 5) * 0.12,
    swirlAmp: 0.018 + (idx % 4) * 0.009,
    trailLag: (idx % 7) * 0.022,
  }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowTex,
    color: '#ffd47e',
    size: 0.032,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.renderOrder = 26;
  sparks.frustumCulled = false;
  group.add(sparks);

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const startWorld = new THREE.Vector3();
  const endWorld = new THREE.Vector3();
  const entryWorld = new THREE.Vector3();
  const exitWorld = new THREE.Vector3();
  const ctrlWorld = new THREE.Vector3();
  const tipWorld = new THREE.Vector3();
  const flameTipWorld = new THREE.Vector3();
  const prevTipWorld = new THREE.Vector3();
  const velDir = new THREE.Vector3(1, 0, 0);
  const perp = new THREE.Vector3();
  const pTmp = new THREE.Vector3();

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
              (sargaProgress - smoothSarga) * (1 - Math.exp(-8.5 * clampedDt));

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

      // Float slightly toward camera so the diya flame never intersects the paper
      startWorld.addScaledVector(camForward, -0.058);
      endWorld.addScaledVector(camForward, -0.058);

      const persp = camera as THREE.PerspectiveCamera;
      const fovRad = THREE.MathUtils.degToRad(persp.fov || 38);
      const dist = startWorld.distanceTo(camera.position);
      const halfH = Math.tan(fovRad * 0.5) * dist;
      const halfW = halfH * (persp.aspect || 1);

      entryWorld
        .copy(startWorld)
        .addScaledVector(camRight, halfW * entryXFrac)
        .addScaledVector(camUp, halfH * entryYFrac)
        .addScaledVector(camForward, -0.04);

      exitWorld
        .copy(endWorld)
        .addScaledVector(camRight, halfW * exitXFrac)
        .addScaledVector(camUp, halfH * exitYFrac)
        .addScaledVector(camForward, -0.04);

      prevTipWorld.copy(tipWorld);

      if (smoothSarga < 0.24) {
        const u = smoothstep(0.0, 0.24, smoothSarga);
        ctrlWorld
          .lerpVectors(entryWorld, startWorld, 0.5)
          .addScaledVector(camUp, halfH * 0.14);
        const inv = 1 - u;
        tipWorld
          .set(0, 0, 0)
          .addScaledVector(entryWorld, inv * inv)
          .addScaledVector(ctrlWorld, 2 * inv * u)
          .addScaledVector(startWorld, u * u);
      } else if (smoothSarga <= 0.72) {
        const u = clamp((smoothSarga - 0.24) / 0.48, 0, 1);
        const sweepEase = u * u * (3 - 2 * u);
        tipWorld.lerpVectors(startWorld, endWorld, sweepEase);
        // Subtle calligraphic wrist wave beneath Sarga
        tipWorld.addScaledVector(
          camUp,
          Math.sin(u * Math.PI * 3.0) * 0.012 - Math.sin(u * Math.PI) * 0.016
        );
      } else {
        const u = smoothstep(0.72, 1.0, smoothSarga);
        ctrlWorld
          .lerpVectors(endWorld, exitWorld, 0.5)
          .addScaledVector(camUp, halfH * 0.18);
        const inv = 1 - u;
        tipWorld
          .set(0, 0, 0)
          .addScaledVector(endWorld, inv * inv)
          .addScaledVector(ctrlWorld, 2 * inv * u)
          .addScaledVector(exitWorld, u * u);
      }

      if (prevTipWorld.distanceToSquared(tipWorld) > 1e-7) {
        velDir.copy(tipWorld).sub(prevTipWorld).normalize();
      } else {
        velDir.copy(endWorld).sub(startWorld).normalize();
      }

      const fade =
        smoothstep(0.0, 0.11, smoothSarga) *
        (1 - smoothstep(0.84, 1.0, smoothSarga));
      const writeIntensity =
        smoothstep(0.16, 0.30, smoothSarga) *
        (1 - smoothstep(0.70, 0.88, smoothSarga));

      // Place brass diya vessel slightly below-left of flame tip so the flame sits at wick tip
      vesselGroup.position
        .copy(tipWorld)
        .addScaledVector(camUp, -0.032)
        .addScaledVector(camRight, -0.042);

      // Aim vessel gently toward camera, tilted slightly downward to showcase golden ghee surface
      const lookMat = new THREE.Matrix4().makeBasis(camRight, camUp, camForward.clone().negate());
      vesselGroup.quaternion.setFromRotationMatrix(lookMat);
      vesselGroup.rotateX(0.32);
      vesselGroup.rotateZ(-0.08 + Math.sin(elapsed * 2.5) * 0.035);

      brassMat.opacity = fade;
      gheeMat.opacity = fade * 0.94;
      wickMat.opacity = fade;

      // Flame sits right on wick spout tip
      flameTipWorld
        .copy(vesselGroup.position)
        .addScaledVector(camRight, 0.048)
        .addScaledVector(camUp, 0.032)
        .addScaledVector(camForward, -0.018);

      const flicker =
        1 +
        0.10 * Math.sin(elapsed * 14.5) +
        0.06 * Math.cos(elapsed * 23.2);
      const leanX = -velDir.dot(camRight) * 0.008 + Math.sin(elapsed * 9.0) * 0.004;

      flameSprite.position
        .copy(flameTipWorld)
        .addScaledVector(camRight, leanX)
        .addScaledVector(camUp, 0.044 * flicker);
      flameSprite.scale.set(0.115 * (0.95 + 0.1 * Math.cos(elapsed * 17)), 0.185 * flicker, 1);
      flameMat.opacity = clamp(fade * 0.96, 0, 1);

      haloSprite.position.copy(flameTipWorld).addScaledVector(camUp, 0.038);
      const haloScale = (0.34 + 0.14 * writeIntensity) * flicker;
      haloSprite.scale.set(haloScale, haloScale, 1);
      haloMat.opacity = clamp(fade * (0.48 + 0.34 * writeIntensity), 0, 1);

      // Gossamer amber vapor ribbon rising backward behind moving flame
      const smokeAttr = smokeGeo.getAttribute('position') as THREE.BufferAttribute;
      perp.copy(camRight);
      for (let i = 0; i <= SMOKE_SEGMENTS; i++) {
        const u = i / SMOKE_SEGMENTS;
        pTmp
          .copy(flameSprite.position)
          .addScaledVector(camUp, u * 0.22)
          .addScaledVector(velDir, -u * 0.14)
          .addScaledVector(
            camRight,
            Math.sin(elapsed * 4.5 - u * 6.5) * 0.018 * u
          );
        const halfW = 0.016 * Math.sin(u * Math.PI) * (1 - u * 0.35);
        const idx = i * 2;
        smokePositions[idx * 3] = pTmp.x - perp.x * halfW;
        smokePositions[idx * 3 + 1] = pTmp.y - perp.y * halfW;
        smokePositions[idx * 3 + 2] = pTmp.z - perp.z * halfW;
        smokePositions[(idx + 1) * 3] = pTmp.x + perp.x * halfW;
        smokePositions[(idx + 1) * 3 + 1] = pTmp.y + perp.y * halfW;
        smokePositions[(idx + 1) * 3 + 2] = pTmp.z + perp.z * halfW;
      }
      smokeAttr.needsUpdate = true;
      smokeMat.opacity = clamp(fade * 0.22 * (0.5 + 0.5 * writeIntensity), 0, 1);

      // Rising ember sparks
      const sparkAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const m = sparkMeta[i];
        const age = (elapsed * m.speed + m.phase) % 1;
        const rise = age * 0.24;
        const sway = Math.sin(elapsed * 5.2 + m.phase * 4.0) * m.swirlAmp * age;
        pTmp
          .copy(flameSprite.position)
          .addScaledVector(camUp, rise)
          .addScaledVector(velDir, -m.trailLag - age * 0.07)
          .addScaledVector(camRight, sway);
        sparkPositions[i * 3] = pTmp.x;
        sparkPositions[i * 3 + 1] = pTmp.y;
        sparkPositions[i * 3 + 2] = pTmp.z;
      }
      sparkAttr.needsUpdate = true;
      sparkMat.opacity = clamp(fade * (0.45 + 0.45 * writeIntensity), 0, 1);
    },
    dispose: () => {
      bowlGeo.dispose();
      spoutGeo.dispose();
      gheeGeo.dispose();
      wickGeo.dispose();
      brassMat.dispose();
      gheeMat.dispose();
      wickMat.dispose();
      flameMat.dispose();
      haloMat.dispose();
      flameTex.dispose();
      glowTex.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}
