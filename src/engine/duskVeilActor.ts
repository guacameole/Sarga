import * as THREE from 'three';

export type DuskVeilUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  veilProgress: number;
  cardGroup: THREE.Group;
  cardWidth: number;
  cardDepth: number;
};

export type DuskVeilActor = {
  group: THREE.Group;
  update: (params: DuskVeilUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Generates a gossamer temple-dusk silk veil gradient texture:
 * warm terracotta-gold rim at top crest softening into translucent twilight amber mesh below.
 */
function createDuskSilkTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Vertical translucency: bright gold-amber crest fading out smoothly above & below
    const vGrad = ctx.createLinearGradient(0, 0, 0, size);
    vGrad.addColorStop(0.0, 'rgba(255, 198, 120, 0.0)');
    vGrad.addColorStop(0.28, 'rgba(246, 174, 88, 0.62)');
    vGrad.addColorStop(0.42, 'rgba(255, 224, 168, 0.88)');
    vGrad.addColorStop(0.58, 'rgba(218, 114, 52, 0.46)');
    vGrad.addColorStop(0.84, 'rgba(136, 54, 28, 0.16)');
    vGrad.addColorStop(1.0, 'rgba(42, 18, 14, 0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, size, size);

    // Horizontal vignette so chiffon veil edges dissolve gracefully beyond card frame
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, size, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    hGrad.addColorStop(0.14, 'rgba(255,255,255,0.9)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1.0)');
    hGrad.addColorStop(0.86, 'rgba(255,255,255,0.9)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, size, size);

    // Delicate woven gold-silk shimmer hairline along the crest
    ctx.globalCompositeOperation = 'source-over';
    for (let y = Math.floor(size * 0.34); y < Math.floor(size * 0.50); y += 5) {
      const alpha = 0.09 * (1 - Math.abs(y - size * 0.42) / (size * 0.09));
      ctx.fillStyle = `rgba(255, 240, 206, ${alpha.toFixed(3)})`;
      ctx.fillRect(size * 0.08, y, size * 0.84, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSunsetMoteTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 244, 214, 1.0)');
    grad.addColorStop(0.32, 'rgba(244, 168, 78, 0.78)');
    grad.addColorStop(0.7, 'rgba(196, 86, 36, 0.22)');
    grad.addColorStop(1.0, 'rgba(160, 56, 18, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SEG_X = 36;
const SEG_Y = 14;
const MOTE_COUNT = 36;

/**
 * Gossamer sunset-amber chiffon veil + twilight temple dust rising bottom-to-top
 * across Dusk ("lit like a temple wall at dusk") in sync with the dusk shader crest.
 */
export function createDuskVeilActor(): DuskVeilActor {
  const group = new THREE.Group();
  group.visible = false;

  const silkTex = createDuskSilkTexture(256);
  const moteTex = createSunsetMoteTexture(64);

  const veilGeo = new THREE.PlaneGeometry(1, 1, SEG_X, SEG_Y);
  const basePos = Float32Array.from(
    (veilGeo.getAttribute('position') as THREE.BufferAttribute).array as Float32Array
  );

  const veilMat = new THREE.MeshBasicMaterial({
    map: silkTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.renderOrder = 23;
  veilMesh.frustumCulled = false;

  // Crisp molten gold crest filament running horizontally along the undulating wave peak
  const ribbonSegments = SEG_X;
  const crestPositions = new Float32Array((ribbonSegments + 1) * 2 * 3);
  const crestIndices: number[] = [];
  for (let i = 0; i < ribbonSegments; i++) {
    const a = i * 2;
    crestIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const crestGeo = new THREE.BufferGeometry();
  crestGeo.setAttribute('position', new THREE.BufferAttribute(crestPositions, 3));
  crestGeo.setIndex(crestIndices);
  const crestMat = new THREE.MeshBasicMaterial({
    color: '#ffd188',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const crestMesh = new THREE.Mesh(crestGeo, crestMat);
  crestMesh.renderOrder = 24;
  crestMesh.frustumCulled = false;

  // Floating sunset-amber & sandstone dust specks
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  const moteMeta = Array.from({ length: MOTE_COUNT }, (_, idx) => ({
    u: ((idx * 37) % 100) / 100,
    yLead: (((idx * 23) % 10) - 3.5) * 0.036,
    phase: idx * 0.89,
    speed: 0.7 + (idx % 5) * 0.24,
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: '#ffc670',
    size: 0.036,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 25;
  motes.frustumCulled = false;

  group.add(veilMesh, crestMesh, motes);

  const camForward = new THREE.Vector3();
  const cardRight = new THREE.Vector3();
  const cardUp = new THREE.Vector3();
  const cardNormal = new THREE.Vector3();
  const centerWorld = new THREE.Vector3();
  const pTmp = new THREE.Vector3();

  let smoothVeil = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      veilProgress,
      cardGroup,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothVeil =
        veilProgress >= 0.9995 && smoothVeil > 0.996
          ? 1
          : veilProgress <= 0.0005 && smoothVeil < 0.002
            ? 0
            : smoothVeil +
              (veilProgress - smoothVeil) * (1 - Math.exp(-8.5 * clampedDt));

      if (smoothVeil <= 0.004 || smoothVeil >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      cardRight.set(1, 0, 0).transformDirection(cardGroup.matrixWorld).normalize();
      cardUp.set(0, 0, -1).transformDirection(cardGroup.matrixWorld).normalize();
      cardNormal.set(0, 1, 0).transformDirection(cardGroup.matrixWorld).normalize();
      cardGroup.getWorldPosition(centerWorld);

      const cardT = clamp((smoothVeil - 0.12) / 0.78, 0, 1);
      const uVeilEdge = -0.14 + 1.32 * cardT;
      // Convert shader UV wave v = 0..1 (bottom..top) into world displacement along cardUp
      const crestYOffset = (uVeilEdge - 0.5) * cardDepth;

      const fade =
        smoothstep(0.0, 0.11, smoothVeil) *
        (1 - smoothstep(0.84, 1.0, smoothVeil));
      const sweepActive =
        smoothstep(0.06, 0.20, smoothVeil) *
        (1 - smoothstep(0.82, 0.98, smoothVeil));

      const bandWidth = cardWidth * 1.34;
      const bandHeight = cardDepth * 0.48;

      // Deform billowing silk cloth surface in world space right above the card face
      const posAttr = veilGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let iy = 0; iy <= SEG_Y; iy++) {
        for (let ix = 0; ix <= SEG_X; ix++) {
          const idx = iy * (SEG_X + 1) + ix;
          const bx = basePos[idx * 3]; // -0.5 .. 0.5
          const by = basePos[idx * 3 + 1]; // -0.5 .. 0.5
          const uX = bx + 0.5;
          const rippleWave =
            (Math.sin(uX * 7.2 + elapsed * 2.1) * 0.026 +
              Math.cos(uX * 3.6 - elapsed * 1.5) * 0.015) *
            cardDepth;
          const zBillow =
            (Math.sin(uX * 6.0 + elapsed * 2.6 + by * 3.0) * 0.022 +
              Math.cos(uX * 3.2 - elapsed * 1.8) * 0.014) *
            (0.45 + 0.55 * sweepActive);

          pTmp
            .copy(centerWorld)
            .addScaledVector(cardRight, bx * bandWidth)
            .addScaledVector(cardUp, crestYOffset + by * bandHeight - rippleWave)
            .addScaledVector(cardNormal, 0.016 + zBillow)
            .addScaledVector(camForward, -0.014);

          posAttr.setXYZ(idx, pTmp.x, pTmp.y, pTmp.z);
        }
      }
      posAttr.needsUpdate = true;
      veilMat.opacity = clamp(fade * (0.58 + 0.34 * sweepActive), 0, 1);

      // Update narrow shimmering molten-gold crest thread riding at the veil peak
      const crestAttr = crestGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= ribbonSegments; i++) {
        const uX = i / ribbonSegments;
        const bx = uX - 0.5;
        const rippleWave =
          (Math.sin(uX * 7.2 + elapsed * 2.1) * 0.026 +
            Math.cos(uX * 3.6 - elapsed * 1.5) * 0.015) *
          cardDepth;
        const halfThick = 0.012 * Math.sin(uX * Math.PI);

        pTmp
          .copy(centerWorld)
          .addScaledVector(cardRight, bx * bandWidth * 0.92)
          .addScaledVector(cardUp, crestYOffset - rippleWave)
          .addScaledVector(cardNormal, 0.018)
          .addScaledVector(camForward, -0.016);

        const vIdx = i * 2;
        crestPositions[vIdx * 3] = pTmp.x - cardUp.x * halfThick;
        crestPositions[vIdx * 3 + 1] = pTmp.y - cardUp.y * halfThick;
        crestPositions[vIdx * 3 + 2] = pTmp.z - cardUp.z * halfThick;

        crestPositions[(vIdx + 1) * 3] = pTmp.x + cardUp.x * halfThick;
        crestPositions[(vIdx + 1) * 3 + 1] = pTmp.y + cardUp.y * halfThick;
        crestPositions[(vIdx + 1) * 3 + 2] = pTmp.z + cardUp.z * halfThick;
      }
      crestAttr.needsUpdate = true;
      crestMat.opacity = clamp(fade * sweepActive * 0.72, 0, 1);

      // Drifting twilight ember dust caught in the beam
      const moteAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < MOTE_COUNT; i++) {
        const m = moteMeta[i];
        const bx = m.u - 0.5;
        const rippleWave =
          (Math.sin(m.u * 7.2 + elapsed * 2.1) * 0.026 +
            Math.cos(m.u * 3.6 - elapsed * 1.5) * 0.015) *
          cardDepth;
        const floatY =
          m.yLead + ((elapsed * m.speed * 0.09 + m.phase) % 0.14);
        const swayX = Math.sin(elapsed * 2.1 + m.phase) * 0.036;

        pTmp
          .copy(centerWorld)
          .addScaledVector(cardRight, bx * cardWidth * 1.05 + swayX)
          .addScaledVector(cardUp, crestYOffset - rippleWave + floatY)
          .addScaledVector(cardNormal, 0.024)
          .addScaledVector(camForward, -0.02);

        motePositions[i * 3] = pTmp.x;
        motePositions[i * 3 + 1] = pTmp.y;
        motePositions[i * 3 + 2] = pTmp.z;
      }
      moteAttr.needsUpdate = true;
      moteMat.opacity = clamp(fade * (0.45 + 0.55 * sweepActive) * 0.85, 0, 1);
    },
    dispose: () => {
      veilGeo.dispose();
      veilMat.dispose();
      crestGeo.dispose();
      crestMat.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      silkTex.dispose();
      moteTex.dispose();
    },
  };
}
