import * as THREE from 'three';

export type BinduApertureUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  apertureProgress: number;
  cardGroup: THREE.Group;
  binduCenterUv: THREE.Vector2;
  cardWidth: number;
  cardDepth: number;
};

export type BinduApertureActor = {
  group: THREE.Group;
  update: (params: BinduApertureUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function createMandalaTexture(
  size = 512,
  petalCount = 8,
  variant: 'outer' | 'inner' = 'outer'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    const outerR = size * 0.455;
    const innerR = size * 0.29;

    // Soft glowing kumkum + antique gold ring halo
    const ringGrad = ctx.createRadialGradient(c * 0, c * 0, outerR * 0.72, 0, 0, outerR * 1.08);
    if (variant === 'outer') {
      ringGrad.addColorStop(0.0, 'rgba(184, 29, 44, 0.0)');
      ringGrad.addColorStop(0.68, 'rgba(196, 36, 48, 0.34)');
      ringGrad.addColorStop(0.84, 'rgba(234, 182, 88, 0.76)');
      ringGrad.addColorStop(0.95, 'rgba(184, 29, 44, 0.25)');
      ringGrad.addColorStop(1.0, 'rgba(184, 29, 44, 0.0)');
    } else {
      ringGrad.addColorStop(0.0, 'rgba(234, 182, 88, 0.0)');
      ringGrad.addColorStop(0.7, 'rgba(234, 182, 88, 0.25)');
      ringGrad.addColorStop(0.86, 'rgba(210, 48, 56, 0.68)');
      ringGrad.addColorStop(1.0, 'rgba(184, 29, 44, 0.0)');
    }
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Sacred geometry lotus petals
    ctx.lineWidth = variant === 'outer' ? 2.4 : 1.8;
    ctx.strokeStyle = variant === 'outer' ? 'rgba(246, 206, 120, 0.88)' : 'rgba(220, 62, 68, 0.84)';
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -innerR);
      ctx.quadraticCurveTo(size * 0.056, -(innerR + outerR) * 0.5, 0, -outerR);
      ctx.quadraticCurveTo(-size * 0.056, -(innerR + outerR) * 0.5, 0, -innerR);
      ctx.stroke();

      // Tiny gold dot accent at each lotus petal tip
      ctx.beginPath();
      ctx.arc(0, -outerR - 4, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = variant === 'outer' ? 'rgba(255, 232, 174, 0.92)' : 'rgba(234, 96, 86, 0.86)';
      ctx.fill();
      ctx.restore();
    }

    // Crisp concentric geometric gold ring
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.94, 0, Math.PI * 2);
    ctx.lineWidth = variant === 'outer' ? 1.8 : 1.4;
    ctx.strokeStyle = variant === 'outer' ? 'rgba(255, 226, 154, 0.72)' : 'rgba(234, 182, 88, 0.65)';
    ctx.stroke();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createKumkumCoreTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 214, 150, 1.0)');
    grad.addColorStop(0.18, 'rgba(198, 28, 42, 0.96)');
    grad.addColorStop(0.45, 'rgba(176, 20, 36, 0.52)');
    grad.addColorStop(0.75, 'rgba(234, 174, 78, 0.18)');
    grad.addColorStop(1.0, 'rgba(180, 24, 38, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const PETAL_SPARK_COUNT = 28;

/**
 * Kumkum-and-gold bindu iris awakening directly over Threshold's third-eye mark,
 * rotating sacred-geometry 8-petal lotus rings outward in sync with the radial shader.
 */
export function createBinduApertureActor(): BinduApertureActor {
  const group = new THREE.Group();
  group.visible = false;

  const outerTex = createMandalaTexture(512, 8, 'outer');
  const innerTex = createMandalaTexture(512, 16, 'inner');
  const kumkumTex = createKumkumCoreTexture(128);

  const ringGeo = new THREE.PlaneGeometry(1, 1);

  const outerMat = new THREE.MeshBasicMaterial({
    map: outerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const outerRing = new THREE.Mesh(ringGeo, outerMat);
  outerRing.renderOrder = 22;

  const innerMat = new THREE.MeshBasicMaterial({
    map: innerTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const innerRing = new THREE.Mesh(ringGeo, innerMat);
  innerRing.renderOrder = 23;

  const coreMat = new THREE.SpriteMaterial({
    map: kumkumTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const coreSprite = new THREE.Sprite(coreMat);
  coreSprite.renderOrder = 24;

  // Powder motes expanding along cardinal lotus spokes
  const dustPositions = new Float32Array(PETAL_SPARK_COUNT * 3);
  const dustMeta = Array.from({ length: PETAL_SPARK_COUNT }, (_, idx) => ({
    angle: (idx / PETAL_SPARK_COUNT) * Math.PI * 2 + (idx % 2) * 0.12,
    speedBias: 0.85 + ((idx * 17) % 10) * 0.032,
    phase: idx * 0.71,
  }));
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: kumkumTex,
    color: '#ffcf76',
    size: 0.028,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.renderOrder = 24;
  dustPoints.frustumCulled = false;

  group.add(outerRing, innerRing, coreSprite, dustPoints);

  const localBindu = new THREE.Vector3();
  const worldBindu = new THREE.Vector3();
  const cardRight = new THREE.Vector3();
  const cardNormal = new THREE.Vector3();
  const cardUp = new THREE.Vector3();
  const camForward = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();
  const qRot = new THREE.Quaternion();
  const qSpin = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();

  let smoothAperture = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      apertureProgress,
      cardGroup,
      binduCenterUv,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothAperture =
        apertureProgress >= 0.9995 && smoothAperture > 0.996
          ? 1
          : apertureProgress <= 0.0005 && smoothAperture < 0.002
            ? 0
            : smoothAperture +
              (apertureProgress - smoothAperture) * (1 - Math.exp(-9.0 * clampedDt));

      if (smoothAperture <= 0.004 || smoothAperture >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

      // Convert topUv (u = x/width + 0.5, v = 1 - (z/depth + 0.5)) back into cardGroup local coords
      const localX = (binduCenterUv.x - 0.5) * cardWidth;
      const localZ = (0.5 - binduCenterUv.y) * cardDepth;
      localBindu.set(localX, 0.006, localZ);
      worldBindu
        .copy(localBindu)
        .applyMatrix4(cardGroup.matrixWorld)
        .addScaledVector(camForward, -0.012);

      // Build basis aligned to the card's top face (local +X right, local -Z up, local +Y outward normal)
      cardRight.set(1, 0, 0).transformDirection(cardGroup.matrixWorld).normalize();
      cardUp.set(0, 0, -1).transformDirection(cardGroup.matrixWorld).normalize();
      cardNormal.set(0, 1, 0).transformDirection(cardGroup.matrixWorld).normalize();
      basisMat.makeBasis(cardRight, cardUp, cardNormal);
      qRot.setFromRotationMatrix(basisMat);

      const corePulseT = smoothstep(0.0, 0.24, smoothAperture);
      const radialT = clamp((smoothAperture - 0.12) / 0.78, 0, 1);
      const curvedRadial = Math.pow(radialT, 1.22);
      const worldDiag = Math.hypot(cardWidth, cardDepth) * 1.15;
      const worldDiameter = Math.max(0.08, (-0.05 + 1.33 * curvedRadial) * 2.0 * Math.max(cardWidth, cardDepth));

      const masterFade =
        smoothstep(0.0, 0.08, smoothAperture) *
        (1 - smoothstep(0.86, 1.0, smoothAperture));

      // Awakening kumkum-gold dot before iris opens
      const coreFade =
        corePulseT * (1 - smoothstep(0.24, 0.58, smoothAperture)) * masterFade;
      const coreScale = 0.09 + 0.16 * Math.sin(corePulseT * Math.PI * 0.5) + 0.015 * Math.sin(elapsed * 9.0);
      coreSprite.position.copy(worldBindu).addScaledVector(cardNormal, 0.006);
      coreSprite.scale.set(coreScale, coreScale, 1);
      coreMat.opacity = clamp(coreFade * 0.92, 0, 1);

      // Outer 8-petal kumkum-gold mandala ring tracks the shader reveal boundary
      outerRing.position.copy(worldBindu).addScaledVector(cardNormal, 0.004);
      qSpin.setFromAxisAngle(cardNormal, elapsed * 0.45 + radialT * 1.1);
      outerRing.quaternion.copy(qSpin).multiply(qRot);
      outerRing.scale.set(worldDiameter, worldDiameter, 1);
      outerMat.opacity = clamp(
        smoothstep(0.04, 0.22, smoothAperture) *
          (1 - smoothstep(0.76, 0.98, smoothAperture)) *
          0.78,
        0,
        1
      );

      // Inner counter-rotating 16-ray lotus lace ring
      const innerDiam = worldDiameter * 0.78;
      innerRing.position.copy(worldBindu).addScaledVector(cardNormal, 0.007);
      qSpin.setFromAxisAngle(cardNormal, -elapsed * 0.62 - radialT * 0.85);
      innerRing.quaternion.copy(qSpin).multiply(qRot);
      innerRing.scale.set(innerDiam, innerDiam, 1);
      innerMat.opacity = clamp(
        smoothstep(0.08, 0.28, smoothAperture) *
          (1 - smoothstep(0.72, 0.95, smoothAperture)) *
          0.56,
        0,
        1
      );

      // Radiating kumkum & gold dust motes
      const dustAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      const spokeRadius = clamp(worldDiameter * 0.46, 0.04, worldDiag * 0.72);
      for (let i = 0; i < PETAL_SPARK_COUNT; i++) {
        const m = dustMeta[i];
        const theta = m.angle + elapsed * 0.35 + radialT * 0.65;
        const r = spokeRadius * (0.86 + 0.14 * Math.sin(elapsed * 3.5 + m.phase)) * m.speedBias;
        tmpPos
          .copy(worldBindu)
          .addScaledVector(cardRight, Math.cos(theta) * r)
          .addScaledVector(cardUp, Math.sin(theta) * r)
          .addScaledVector(cardNormal, 0.01);
        dustPositions[i * 3] = tmpPos.x;
        dustPositions[i * 3 + 1] = tmpPos.y;
        dustPositions[i * 3 + 2] = tmpPos.z;
      }
      dustAttr.needsUpdate = true;
      dustMat.opacity = clamp(
        smoothstep(0.10, 0.28, smoothAperture) *
          (1 - smoothstep(0.78, 0.98, smoothAperture)) *
          0.72,
        0,
        1
      );
    },
    dispose: () => {
      ringGeo.dispose();
      outerMat.dispose();
      innerMat.dispose();
      coreMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      outerTex.dispose();
      innerTex.dispose();
      kumkumTex.dispose();
    },
  };
}
