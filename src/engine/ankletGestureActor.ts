import * as THREE from 'three';

export type AnkletGestureUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  partProgress: number;
  cardGroup: THREE.Group;
  cardWidth: number;
  cardDepth: number;
};

export type AnkletGestureActor = {
  group: THREE.Group;
  update: (params: AnkletGestureUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function createChimeGlowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 246, 224, 1.0)');
    grad.addColorStop(0.24, 'rgba(234, 180, 88, 0.78)');
    grad.addColorStop(0.55, 'rgba(176, 46, 62, 0.34)');
    grad.addColorStop(1.0, 'rgba(140, 24, 38, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CHIME_SPARK_COUNT = 32;
const CORD_SEGMENTS = 36;

/**
 * Paired antique-brass ghungroo anklet bells + alta-crimson/gold silk ribbons
 * gliding symmetrically outward as the paper parts ("the world agreeing to make room").
 */
export function createAnkletGestureActor(): AnkletGestureActor {
  const group = new THREE.Group();
  group.visible = false;

  const glowTex = createChimeGlowTexture(128);

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d8a64c',
    emissive: '#4d2b06',
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.24,
    transparent: true,
    opacity: 1,
  });

  const silkMat = new THREE.MeshBasicMaterial({
    color: '#a82834',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const rimGoldMat = new THREE.MeshBasicMaterial({
    color: '#f4cd7c',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  // Helper building a tiny brass ghungroo cluster (2 sculpted spherical bells + collar bead)
  const buildGhungrooCluster = () => {
    const cluster = new THREE.Group();
    const bellGeo = new THREE.SphereGeometry(0.022, 16, 12);
    const bell1 = new THREE.Mesh(bellGeo, brassMat);
    bell1.position.set(-0.015, 0.012, 0);
    const bell2 = new THREE.Mesh(bellGeo, brassMat);
    bell2.scale.setScalar(0.84);
    bell2.position.set(0.016, -0.014, 0.004);
    const ringGeo = new THREE.TorusGeometry(0.024, 0.004, 8, 18);
    const ring = new THREE.Mesh(ringGeo, brassMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(-0.015, 0.012, 0);
    cluster.add(bell1, bell2, ring);
    [bell1, bell2, ring].forEach((m) => {
      m.renderOrder = 25;
    });
    return { cluster, geometries: [bellGeo, ringGeo] };
  };

  const leftBells = buildGhungrooCluster();
  const rightBells = buildGhungrooCluster();
  group.add(leftBells.cluster, rightBells.cluster);

  // Two parting crimson/gold silk cord ribbons lining the left & right opening margins
  const cordVertCount = (CORD_SEGMENTS + 1) * 2;
  const leftCordPos = new Float32Array(cordVertCount * 3);
  const rightCordPos = new Float32Array(cordVertCount * 3);
  const leftGoldPos = new Float32Array(cordVertCount * 3);
  const rightGoldPos = new Float32Array(cordVertCount * 3);
  const cordIndices: number[] = [];
  for (let i = 0; i < CORD_SEGMENTS; i++) {
    const a = i * 2;
    cordIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }

  const makeRibbonGeo = (arr: Float32Array) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    geo.setIndex(cordIndices);
    return geo;
  };

  const leftCordGeo = makeRibbonGeo(leftCordPos);
  const rightCordGeo = makeRibbonGeo(rightCordPos);
  const leftGoldGeo = makeRibbonGeo(leftGoldPos);
  const rightGoldGeo = makeRibbonGeo(rightGoldPos);

  const leftCordMesh = new THREE.Mesh(leftCordGeo, silkMat);
  const rightCordMesh = new THREE.Mesh(rightCordGeo, silkMat);
  const leftGoldMesh = new THREE.Mesh(leftGoldGeo, rimGoldMat);
  const rightGoldMesh = new THREE.Mesh(rightGoldGeo, rimGoldMat);
  [leftCordMesh, rightCordMesh].forEach((m) => {
    m.renderOrder = 23;
    m.frustumCulled = false;
  });
  [leftGoldMesh, rightGoldMesh].forEach((m) => {
    m.renderOrder = 24;
    m.frustumCulled = false;
  });

  // Shimmering alta-gold chime sparkles drifting along both parting edges
  const sparkPositions = new Float32Array(CHIME_SPARK_COUNT * 3);
  const sparkMeta = Array.from({ length: CHIME_SPARK_COUNT }, (_, idx) => ({
    uvY: 0.08 + ((idx + 0.5) / CHIME_SPARK_COUNT) * 0.84,
    side: idx % 2 === 0 ? 1 : -1,
    phase: idx * 0.91,
    driftAmp: 0.015 + (idx % 4) * 0.008,
  }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowTex,
    color: '#ffe09c',
    size: 0.036,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.renderOrder = 25;
  sparks.frustumCulled = false;

  group.add(
    leftCordMesh,
    rightCordMesh,
    leftGoldMesh,
    rightGoldMesh,
    sparks
  );

  const camForward = new THREE.Vector3();
  const cardRight = new THREE.Vector3();
  const cardUp = new THREE.Vector3();
  const pTmp = new THREE.Vector3();
  const qTmp = new THREE.Quaternion();
  const cardWorldPos = new THREE.Vector3();

  let smoothPart = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      partProgress,
      cardGroup,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothPart =
        partProgress >= 0.9995 && smoothPart > 0.996
          ? 1
          : partProgress <= 0.0005 && smoothPart < 0.002
            ? 0
            : smoothPart +
              (partProgress - smoothPart) * (1 - Math.exp(-8.5 * clampedDt));

      if (smoothPart <= 0.004 || smoothPart >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      cardRight.set(1, 0, 0).transformDirection(cardGroup.matrixWorld).normalize();
      cardUp.set(0, 0, -1).transformDirection(cardGroup.matrixWorld).normalize();
      cardGroup.getWorldPosition(cardWorldPos);

      const cardT = clamp((smoothPart - 0.1) / 0.8, 0, 1);
      const uRoomSplit = -0.02 + 0.72 * cardT;

      const fade =
        smoothstep(0.0, 0.1, smoothPart) *
        (1 - smoothstep(0.86, 1.0, smoothPart));
      const active =
        smoothstep(0.05, 0.18, smoothPart) *
        (1 - smoothstep(0.82, 0.96, smoothPart));

      const evalAxisUvX = (uvY: number, side: 1 | -1) => {
        const wave =
          Math.sin(uvY * 5.0 + elapsed * 1.8) * 0.022 +
          Math.cos(uvY * 2.6 - elapsed * 1.2) * 0.01;
        const centerLineU = 0.5 - (uvY - 0.5) * 0.28 - wave;
        return centerLineU + side * Math.max(0.0, uRoomSplit);
      };

      const writeCord = (
        arrSilk: Float32Array,
        arrGold: Float32Array,
        side: 1 | -1
      ) => {
        for (let i = 0; i <= CORD_SEGMENTS; i++) {
          const uvY = i / CORD_SEGMENTS;
          const uvX = evalAxisUvX(uvY, side);
          const onCard = uvX >= 0.0 && uvX <= 1.0 ? 1 : 0;
          const clampedU = clamp(uvX, 0.0, 1.0);
          const lx = (clampedU - 0.5) * cardWidth;
          const lz = (0.5 - uvY) * cardDepth;

          pTmp
            .set(lx, 0.008, lz)
            .applyMatrix4(cardGroup.matrixWorld)
            .addScaledVector(camForward, -0.008);

          const silkHalf = onCard * 0.009 * Math.sin(uvY * Math.PI * 0.92 + 0.12);
          const goldHalf = onCard * 0.014 * Math.sin(uvY * Math.PI);

          const vIdx = i * 2;
          arrSilk[vIdx * 3] = pTmp.x - cardRight.x * silkHalf;
          arrSilk[vIdx * 3 + 1] = pTmp.y - cardRight.y * silkHalf;
          arrSilk[vIdx * 3 + 2] = pTmp.z - cardRight.z * silkHalf;
          arrSilk[(vIdx + 1) * 3] = pTmp.x + cardRight.x * silkHalf;
          arrSilk[(vIdx + 1) * 3 + 1] = pTmp.y + cardRight.y * silkHalf;
          arrSilk[(vIdx + 1) * 3 + 2] = pTmp.z + cardRight.z * silkHalf;

          arrGold[vIdx * 3] = pTmp.x - cardRight.x * goldHalf;
          arrGold[vIdx * 3 + 1] = pTmp.y - cardRight.y * goldHalf;
          arrGold[vIdx * 3 + 2] = pTmp.z - cardRight.z * goldHalf;
          arrGold[(vIdx + 1) * 3] = pTmp.x + cardRight.x * goldHalf;
          arrGold[(vIdx + 1) * 3 + 1] = pTmp.y + cardRight.y * goldHalf;
          arrGold[(vIdx + 1) * 3 + 2] = pTmp.z + cardRight.z * goldHalf;
        }
      };

      writeCord(leftCordPos, leftGoldPos, -1);
      writeCord(rightCordPos, rightGoldPos, 1);
      (leftCordGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (rightCordGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (leftGoldGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (rightGoldGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      silkMat.opacity = clamp(fade * active * 0.88, 0, 1);
      rimGoldMat.opacity = clamp(fade * active * 0.62, 0, 1);

      // Glide ghungroo bells downward along upper-to-lower parting arcs
      const bellUvY = clamp(0.76 - cardT * 0.48, 0.22, 0.84);
      const sway = Math.sin(elapsed * 9.0) * 0.18 * active;
      cardGroup.getWorldQuaternion(qTmp);

      const leftU = clamp(evalAxisUvX(bellUvY, -1), 0.02, 0.98);
      leftBells.cluster.position
        .set((leftU - 0.5) * cardWidth, 0.018, (0.5 - bellUvY) * cardDepth)
        .applyMatrix4(cardGroup.matrixWorld)
        .addScaledVector(camForward, -0.02);
      leftBells.cluster.quaternion.copy(qTmp);
      leftBells.cluster.rotateX(Math.PI * 0.5);
      leftBells.cluster.rotateZ(0.25 + sway);

      const rightU = clamp(evalAxisUvX(1.0 - bellUvY, 1), 0.02, 0.98);
      rightBells.cluster.position
        .set(
          (rightU - 0.5) * cardWidth,
          0.018,
          (0.5 - (1.0 - bellUvY)) * cardDepth
        )
        .applyMatrix4(cardGroup.matrixWorld)
        .addScaledVector(camForward, -0.02);
      rightBells.cluster.quaternion.copy(qTmp);
      rightBells.cluster.rotateX(Math.PI * 0.5);
      rightBells.cluster.rotateZ(-0.25 - sway);

      brassMat.opacity = clamp(fade * (0.65 + 0.35 * active), 0, 1);

      // Update alta-gold chime motes along both parting curtains
      const sparkAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < CHIME_SPARK_COUNT; i++) {
        const m = sparkMeta[i];
        const uvX = clamp(evalAxisUvX(m.uvY, m.side as 1 | -1), 0.01, 0.99);
        const lx = (uvX - 0.5) * cardWidth;
        const lz = (0.5 - m.uvY) * cardDepth;
        pTmp
          .set(lx, 0.016, lz)
          .applyMatrix4(cardGroup.matrixWorld)
          .addScaledVector(
            cardRight,
            m.side * Math.sin(elapsed * 4.0 + m.phase) * m.driftAmp
          )
          .addScaledVector(cardUp, Math.cos(elapsed * 2.8 + m.phase) * 0.015)
          .addScaledVector(camForward, -0.014);
        sparkPositions[i * 3] = pTmp.x;
        sparkPositions[i * 3 + 1] = pTmp.y;
        sparkPositions[i * 3 + 2] = pTmp.z;
      }
      sparkAttr.needsUpdate = true;
      sparkMat.opacity = clamp(fade * active * 0.84, 0, 1);
    },
    dispose: () => {
      leftBells.geometries.forEach((g) => g.dispose());
      rightBells.geometries.forEach((g) => g.dispose());
      leftCordGeo.dispose();
      rightCordGeo.dispose();
      leftGoldGeo.dispose();
      rightGoldGeo.dispose();
      sparkGeo.dispose();
      brassMat.dispose();
      silkMat.dispose();
      rimGoldMat.dispose();
      sparkMat.dispose();
      glowTex.dispose();
    },
  };
}
