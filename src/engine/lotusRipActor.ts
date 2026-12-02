import * as THREE from 'three';

export type LotusRipUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  ripProgress: number;
  cardGroup: THREE.Group;
  cardWidth: number;
  cardDepth: number;
};

export type LotusRipActor = {
  group: THREE.Group;
  update: (params: LotusRipUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Generates a delicate fibrous torn cotton-paper curl texture:
 * crisp deckled cotton edge fading smoothly into shadowed charcoal-ivory curl interior.
 */
function createTornCurlTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);

    // Horizontally (`u = 0` at inner ripped edge -> `u = 1` at outer rolled curl crest)
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, 'rgba(248, 244, 236, 0.96)');
    grad.addColorStop(0.16, 'rgba(232, 224, 212, 0.92)');
    grad.addColorStop(0.55, 'rgba(182, 174, 162, 0.65)');
    grad.addColorStop(0.88, 'rgba(84, 78, 74, 0.22)');
    grad.addColorStop(1.0, 'rgba(32, 30, 32, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle fibrous cotton highlights running near torn edge
    for (let y = 4; y < size - 4; y += 6) {
      const len = 10 + ((y * 37) % 18);
      ctx.fillStyle = 'rgba(255, 252, 246, 0.38)';
      ctx.fillRect(0, y, len, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a pale blush-ivory lotus petal texture softly glowing from center base to pointed tip.
 */
function createLotusPetalTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(c, c);

    // Teardrop lotus petal silhouette
    ctx.beginPath();
    ctx.moveTo(0, size * 0.38);
    ctx.bezierCurveTo(
      size * 0.26,
      size * 0.16,
      size * 0.22,
      -size * 0.18,
      0,
      -size * 0.42
    );
    ctx.bezierCurveTo(
      -size * 0.22,
      -size * 0.18,
      -size * 0.26,
      size * 0.16,
      0,
      size * 0.38
    );
    const pg = ctx.createLinearGradient(0, size * 0.38, 0, -size * 0.42);
    pg.addColorStop(0.0, 'rgba(255, 246, 240, 0.94)');
    pg.addColorStop(0.45, 'rgba(246, 212, 218, 0.92)');
    pg.addColorStop(0.85, 'rgba(218, 128, 152, 0.88)');
    pg.addColorStop(1.0, 'rgba(196, 98, 128, 0.65)');
    ctx.fillStyle = pg;
    ctx.fill();

    // Fine delicate petal vein line
    ctx.strokeStyle = 'rgba(255, 248, 244, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.32);
    ctx.lineTo(0, -size * 0.3);
    ctx.stroke();

    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CURL_SEG_U = 12;
const CURL_SEG_V = 40;
const PETAL_COUNT = 16;

/**
 * 3D curling torn cotton-paper flaps peeling left and right off Lotus's descending
 * stem rip seam, releasing fluttering pale rose-ivory lotus petals as the final
 * handwritten card emerges cleanly underneath.
 */
export function createLotusRipActor(): LotusRipActor {
  const group = new THREE.Group();
  group.visible = false;

  const curlTex = createTornCurlTexture(256);
  const petalTex = createLotusPetalTexture(128);

  const buildCurlGeo = () => {
    const geo = new THREE.PlaneGeometry(1, 1, CURL_SEG_U, CURL_SEG_V);
    return geo;
  };

  const leftCurlGeo = buildCurlGeo();
  const rightCurlGeo = buildCurlGeo();

  const curlMat = new THREE.MeshBasicMaterial({
    map: curlTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const leftCurlMesh = new THREE.Mesh(leftCurlGeo, curlMat);
  const rightCurlMesh = new THREE.Mesh(rightCurlGeo, curlMat);
  leftCurlMesh.renderOrder = 23;
  rightCurlMesh.renderOrder = 23;
  leftCurlMesh.frustumCulled = false;
  rightCurlMesh.frustumCulled = false;

  // Rose-gold seam lotus petals rising off active stem tear point
  const petalPositions = new Float32Array(PETAL_COUNT * 3);
  const petalMeta = Array.from({ length: PETAL_COUNT }, (_, idx) => ({
    side: idx % 2 === 0 ? 1 : -1,
    speed: 0.35 + (idx % 5) * 0.12,
    spreadX: 0.08 + ((idx * 31) % 10) * 0.042,
    liftY: (((idx * 19) % 10) - 2.5) * 0.055,
    phase: idx * 0.97,
  }));
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMat = new THREE.PointsMaterial({
    map: petalTex,
    color: '#ffffff',
    size: 0.072,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  petals.renderOrder = 25;
  petals.frustumCulled = false;

  group.add(leftCurlMesh, rightCurlMesh, petals);

  const camForward = new THREE.Vector3();
  const cardRight = new THREE.Vector3();
  const cardUp = new THREE.Vector3();
  const pTmp = new THREE.Vector3();

  let smoothRip = 0;

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      ripProgress,
      cardGroup,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothRip =
        ripProgress >= 0.9995 && smoothRip > 0.996
          ? 1
          : ripProgress <= 0.0005 && smoothRip < 0.002
            ? 0
            : smoothRip +
              (ripProgress - smoothRip) * (1 - Math.exp(-8.5 * clampedDt));

      if (smoothRip <= 0.004 || smoothRip >= 0.996) {
        group.visible = false;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      cardGroup.updateMatrixWorld();

      camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      cardRight.set(1, 0, 0).transformDirection(cardGroup.matrixWorld).normalize();
      cardUp.set(0, 0, -1).transformDirection(cardGroup.matrixWorld).normalize();

      // Match evalLotusRip() shader parameters identically
      const ripT = clamp((smoothRip - 0.1) / 0.8, 0, 1);
      const tearDrop = smoothstep(0.0, 0.72, ripT);
      const widePull = Math.pow(smoothstep(0.52, 1.0, ripT), 1.35) * 0.62;
      const tearTipY = 1.02 - 1.12 * tearDrop;

      const fade =
        smoothstep(0.0, 0.08, smoothRip) *
        (1 - smoothstep(0.86, 1.0, smoothRip));
      const activeMask =
        smoothstep(0.002, 0.04, ripT) *
        (1 - smoothstep(0.9, 0.996, ripT));

      const evalSeamU = (uvY: number) =>
        0.47 + Math.sin(uvY * 5.2 + 0.4) * 0.035;
      const evalJag = (uvY: number) =>
        Math.sin(uvY * 54.0) * 0.009 + Math.sin(uvY * 126.0 + 1.3) * 0.0045;

      const updateFlap = (geo: THREE.PlaneGeometry, side: 1 | -1) => {
        const attr = geo.getAttribute('position') as THREE.BufferAttribute;
        for (let iv = 0; iv <= CURL_SEG_V; iv++) {
          const uvY = iv / CURL_SEG_V;
          const seamU = evalSeamU(uvY);
          const jag = evalJag(uvY) * activeMask;
          const openDelta = Math.max(0.0, uvY - tearTipY);
          const halfWidth = openDelta * 0.34 + widePull;

          // Edge UV location matches shader's torn crest
          const edgeUvX = seamU + side * Math.max(0.0, halfWidth - jag);
          const clampEdgeX = clamp(edgeUvX, 0.0, 1.0);
          const edgeVis =
            halfWidth > 0.004
              ? smoothstep(-0.04, 0.05, edgeUvX) *
                (1 - smoothstep(0.95, 1.04, edgeUvX))
              : 0;

          // Curl flap extends from torn edge slightly outward & lifting upward off paper
          const curlStripW = edgeVis * Math.min(0.14, 0.035 + openDelta * 0.14) * cardWidth;

          for (let iu = 0; iu <= CURL_SEG_U; iu++) {
            const uFrac = iu / CURL_SEG_U; // 0 = torn rim -> 1 = rolled curl crest
            const rollTheta = uFrac * Math.PI * 0.82;
            const outOffset = Math.sin(rollTheta) * curlStripW * side;
            const forwardCurl =
              (0.004 + (1 - Math.cos(rollTheta)) * 0.042 * edgeVis) *
              activeMask;

            const lx = (clampEdgeX - 0.5) * cardWidth;
            const lz = (0.5 - uvY) * cardDepth;

            pTmp
              .set(lx, 0.006, lz)
              .applyMatrix4(cardGroup.matrixWorld)
              .addScaledVector(cardRight, outOffset)
              .addScaledVector(camForward, -forwardCurl);

            const vIdx = iv * (CURL_SEG_U + 1) + iu;
            attr.setXYZ(vIdx, pTmp.x, pTmp.y, pTmp.z);
          }
        }
        attr.needsUpdate = true;
      };

      updateFlap(leftCurlGeo, -1);
      updateFlap(rightCurlGeo, 1);
      curlMat.opacity = clamp(fade * activeMask * 0.86, 0, 1);

      // Fluttering pale rose-ivory lotus petals rising from active tearing stem point
      const tipUvY = clamp(tearTipY, 0.06, 0.94);
      const tipSeamU = evalSeamU(tipUvY);
      const petalAttr = petalGeo.getAttribute('position') as THREE.BufferAttribute;

      for (let i = 0; i < PETAL_COUNT; i++) {
        const m = petalMeta[i];
        const age = clamp((ripT * 1.15 - (i / PETAL_COUNT) * 0.45), 0, 1);
        const swirl = Math.sin(elapsed * 2.8 + m.phase) * 0.032 * age;
        const pUvX = clamp(tipSeamU + m.side * m.spreadX * age, 0.02, 0.98);
        const pUvY = clamp(tipUvY + m.liftY * age + 0.08 * age, 0.02, 0.98);

        pTmp
          .set((pUvX - 0.5) * cardWidth, 0.024, (0.5 - pUvY) * cardDepth)
          .applyMatrix4(cardGroup.matrixWorld)
          .addScaledVector(cardRight, swirl)
          .addScaledVector(camForward, -0.025 - age * 0.045);

        petalPositions[i * 3] = pTmp.x;
        petalPositions[i * 3 + 1] = pTmp.y;
        petalPositions[i * 3 + 2] = pTmp.z;
      }
      petalAttr.needsUpdate = true;
      petalMat.opacity = clamp(fade * activeMask * 0.92, 0, 1);
    },
    dispose: () => {
      leftCurlGeo.dispose();
      rightCurlGeo.dispose();
      curlMat.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      curlTex.dispose();
      petalTex.dispose();
    },
  };
}
