import * as THREE from 'three';

export type EyeBlinkUpdateParams = {
  dt: number;
  elapsed: number;
  camera: THREE.Camera;
  blinkProgress: number;
  cardGroup: THREE.Group;
  cardWidth: number;
  cardDepth: number;
};

export type EyeBlinkActor = {
  group: THREE.Group;
  update: (params: EyeBlinkUpdateParams) => void;
  dispose: () => void;
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function createCatchlightTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 250, 236, 1.0)');
    grad.addColorStop(0.32, 'rgba(242, 214, 158, 0.72)');
    grad.addColorStop(1.0, 'rgba(204, 164, 96, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const RIM_SEGMENTS = 48;
const UPPER_LASH_COUNT = 26;
const LOWER_LASH_COUNT = 16;
const LASH_SUBSEGS = 4;
const MOTES_COUNT = 18;

/**
 * 3D curved charcoal eyelid rims, individually fanned upper/lower lashes,
 * and warm golden-ivory catchlight dust synchronized with createEyeBlinkMaterial:
 * sweeps smoothly shut across the face drawing, pauses briefly at the lash crease,
 * then parts open to reveal the 9-line poem on the reverse.
 */
export function createEyeBlinkActor(): EyeBlinkActor {
  const group = new THREE.Group();
  group.visible = false;

  const rimVertCount = (RIM_SEGMENTS + 1) * 2;
  const upperRimPos = new Float32Array(rimVertCount * 3);
  const lowerRimPos = new Float32Array(rimVertCount * 3);
  const rimIndices: number[] = [];
  for (let i = 0; i < RIM_SEGMENTS; i++) {
    const a = i * 2;
    rimIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }

  const upperRimGeo = new THREE.BufferGeometry();
  upperRimGeo.setAttribute('position', new THREE.BufferAttribute(upperRimPos, 3));
  upperRimGeo.setIndex(rimIndices);

  const lowerRimGeo = new THREE.BufferGeometry();
  lowerRimGeo.setAttribute('position', new THREE.BufferAttribute(lowerRimPos, 3));
  lowerRimGeo.setIndex(rimIndices);

  const lashLineMat = new THREE.MeshBasicMaterial({
    color: '#0e0d12',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const rimHighlightMat = new THREE.MeshBasicMaterial({
    color: '#e8cfa6',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });

  const upperRimMesh = new THREE.Mesh(upperRimGeo, lashLineMat);
  upperRimMesh.renderOrder = 23;
  upperRimMesh.frustumCulled = false;

  const lowerRimMesh = new THREE.Mesh(lowerRimGeo, lashLineMat);
  lowerRimMesh.renderOrder = 23;
  lowerRimMesh.frustumCulled = false;

  // Fine additive inner-rim highlight bands
  const upperGlowGeo = new THREE.BufferGeometry();
  const upperGlowPos = new Float32Array(rimVertCount * 3);
  upperGlowGeo.setAttribute('position', new THREE.BufferAttribute(upperGlowPos, 3));
  upperGlowGeo.setIndex(rimIndices);
  const upperGlowMesh = new THREE.Mesh(upperGlowGeo, rimHighlightMat);
  upperGlowMesh.renderOrder = 22;
  upperGlowMesh.frustumCulled = false;

  const lowerGlowGeo = new THREE.BufferGeometry();
  const lowerGlowPos = new Float32Array(rimVertCount * 3);
  lowerGlowGeo.setAttribute('position', new THREE.BufferAttribute(lowerGlowPos, 3));
  lowerGlowGeo.setIndex(rimIndices);
  const lowerGlowMesh = new THREE.Mesh(lowerGlowGeo, rimHighlightMat);
  lowerGlowMesh.renderOrder = 22;
  lowerGlowMesh.frustumCulled = false;

  // Individual curved fanned eyelashes along both lids
  const totalLashes = UPPER_LASH_COUNT + LOWER_LASH_COUNT;
  const lashVertsPerStrand = (LASH_SUBSEGS + 1) * 2;
  const lashPositions = new Float32Array(totalLashes * lashVertsPerStrand * 3);
  const lashIndices: number[] = [];
  for (let l = 0; l < totalLashes; l++) {
    const baseV = l * lashVertsPerStrand;
    for (let s = 0; s < LASH_SUBSEGS; s++) {
      const a = baseV + s * 2;
      lashIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const lashesGeo = new THREE.BufferGeometry();
  lashesGeo.setAttribute('position', new THREE.BufferAttribute(lashPositions, 3));
  lashesGeo.setIndex(lashIndices);
  const lashesMesh = new THREE.Mesh(lashesGeo, lashLineMat);
  lashesMesh.renderOrder = 24;
  lashesMesh.frustumCulled = false;

  const upperLashMeta = Array.from({ length: UPPER_LASH_COUNT }, (_, i) => {
    const f = i / Math.max(1, UPPER_LASH_COUNT - 1);
    const u = 0.08 + f * 0.84;
    const sweep = (f - 0.5) * 1.15;
    const len = 0.085 + 0.055 * Math.sin(f * Math.PI);
    return { u, sweep, len, bias: (i % 3) * 0.06 - 0.06 };
  });

  const lowerLashMeta = Array.from({ length: LOWER_LASH_COUNT }, (_, i) => {
    const f = i / Math.max(1, LOWER_LASH_COUNT - 1);
    const u = 0.14 + f * 0.72;
    const sweep = (f - 0.5) * 0.92;
    const len = 0.048 + 0.026 * Math.sin(f * Math.PI);
    return { u, sweep, len, bias: (i % 2) * 0.04 - 0.02 };
  });

  // Catchlight sparkles along the opening iris crease
  const catchTex = createCatchlightTexture(64);
  const motePositions = new Float32Array(MOTES_COUNT * 3);
  const moteMeta = Array.from({ length: MOTES_COUNT }, (_, idx) => ({
    u: 0.15 + ((idx + 0.5) / MOTES_COUNT) * 0.7,
    phase: idx * 1.27,
    onUpper: idx % 2 === 0,
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: catchTex,
    color: '#f8e6be',
    size: 0.032,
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

  group.add(
    upperGlowMesh,
    lowerGlowMesh,
    upperRimMesh,
    lowerRimMesh,
    lashesMesh,
    motes
  );

  const camForward = new THREE.Vector3();
  const cardRight = new THREE.Vector3();
  const cardUp = new THREE.Vector3();
  const cardNormal = new THREE.Vector3();
  const pTmp = new THREE.Vector3();
  const pRoot = new THREE.Vector3();
  const pStrand = new THREE.Vector3();
  const pPerp = new THREE.Vector3();

  let smoothBlink = 0;

  // Mirrors evalBlinkState() inside createEyeBlinkMaterial exactly
  const evalLidUvY = (u: number, blinkT: number) => {
    const dx = clamp(Math.abs(u - 0.5) / 0.56, 0, 1);
    const arch = Math.pow(Math.max(0, 1 - dx * dx), 0.68);
    const seamY = -0.05 * arch;
    const isOpening = blinkT >= 0.5;
    const closeU = smoothstep(0.0, 0.47, blinkT);
    const openU = smoothstep(0.52, 1.0, blinkT);

    const upperSpread = isOpening ? 0.72 * openU : 0.68 * (1 - closeU);
    const lowerSpread = isOpening ? 0.64 * openU : 0.6 * (1 - closeU);
    const cornerPad = isOpening ? 0.16 * openU : 0.14 * (1 - closeU);

    return {
      upperUvY: 0.52 + seamY + upperSpread * arch + cornerPad,
      lowerUvY: 0.52 + seamY - lowerSpread * arch - cornerPad,
      arch,
      isOpening,
      closeU,
      openU,
    };
  };

  return {
    group,
    update: ({
      dt,
      elapsed,
      camera,
      blinkProgress,
      cardGroup,
      cardWidth,
      cardDepth,
    }) => {
      const clampedDt = clamp(dt, 0, 0.05);
      smoothBlink =
        blinkProgress >= 0.9995 && smoothBlink > 0.996
          ? 1
          : blinkProgress <= 0.0005 && smoothBlink < 0.002
            ? 0
            : smoothBlink +
              (blinkProgress - smoothBlink) * (1 - Math.exp(-8.5 * clampedDt));

      if (smoothBlink <= 0.004 || smoothBlink >= 0.996) {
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

      // Keep eyelid curves right at card face height
      const blinkT = clamp((smoothBlink - 0.1) / 0.8, 0, 1);
      const fade =
        smoothstep(0.0, 0.08, smoothBlink) *
        (1 - smoothstep(0.88, 1.0, smoothBlink));

      // Subtle closed-lid micro-flutter at the moment both lids kiss
      const closedFlutter =
        smoothstep(0.38, 0.48, blinkT) *
        (1 - smoothstep(0.50, 0.62, blinkT)) *
        Math.sin(elapsed * 22.0) *
        0.008;

      const evalWorldPoint = (uX: number, uvY: number, yLocalOff: number, out: THREE.Vector3) => {
        const clampedU = clamp(uX, 0.0, 1.0);
        const clampedV = clamp(uvY, 0.0, 1.0);
        const lx = (clampedU - 0.5) * cardWidth;
        const lz = (0.5 - clampedV) * cardDepth;
        out
          .set(lx, yLocalOff, lz)
          .applyMatrix4(cardGroup.matrixWorld)
          .addScaledVector(camForward, -0.006);
      };

      // Update upper & lower rim bands + additive inner highlight rims
      const uPosAttr = upperRimGeo.getAttribute('position') as THREE.BufferAttribute;
      const lPosAttr = lowerRimGeo.getAttribute('position') as THREE.BufferAttribute;
      const ugPosAttr = upperGlowGeo.getAttribute('position') as THREE.BufferAttribute;
      const lgPosAttr = lowerGlowGeo.getAttribute('position') as THREE.BufferAttribute;

      for (let i = 0; i <= RIM_SEGMENTS; i++) {
        const u = i / RIM_SEGMENTS;
        const { upperUvY, lowerUvY, arch } = evalLidUvY(u, blinkT);
        const insideSpan = u >= 0.02 && u <= 0.98 ? 1 : 0;
        const onCardUpper = upperUvY > 0.01 && upperUvY < 0.99 ? insideSpan : 0;
        const onCardLower = lowerUvY > 0.01 && lowerUvY < 0.99 ? insideSpan : 0;

        const upperHalfT = onCardUpper * (0.003 + 0.006 * arch);
        const lowerHalfT = onCardLower * (0.002 + 0.0035 * arch);
        const glowHalfT = 0.009 * arch;

        evalWorldPoint(u, upperUvY + closedFlutter, 0.009, pTmp);
        const idx = i * 2;
        upperRimPos[idx * 3] = pTmp.x - cardUp.x * upperHalfT;
        upperRimPos[idx * 3 + 1] = pTmp.y - cardUp.y * upperHalfT;
        upperRimPos[idx * 3 + 2] = pTmp.z - cardUp.z * upperHalfT;
        upperRimPos[(idx + 1) * 3] = pTmp.x + cardUp.x * upperHalfT;
        upperRimPos[(idx + 1) * 3 + 1] = pTmp.y + cardUp.y * upperHalfT;
        upperRimPos[(idx + 1) * 3 + 2] = pTmp.z + cardUp.z * upperHalfT;

        upperGlowPos[idx * 3] = pTmp.x - cardUp.x * (onCardUpper * glowHalfT);
        upperGlowPos[idx * 3 + 1] = pTmp.y - cardUp.y * (onCardUpper * glowHalfT);
        upperGlowPos[idx * 3 + 2] = pTmp.z - cardUp.z * (onCardUpper * glowHalfT);
        upperGlowPos[(idx + 1) * 3] = pTmp.x + cardUp.x * (onCardUpper * glowHalfT);
        upperGlowPos[(idx + 1) * 3 + 1] = pTmp.y + cardUp.y * (onCardUpper * glowHalfT);
        upperGlowPos[(idx + 1) * 3 + 2] = pTmp.z + cardUp.z * (onCardUpper * glowHalfT);

        evalWorldPoint(u, lowerUvY + closedFlutter, 0.0085, pTmp);
        lowerRimPos[idx * 3] = pTmp.x - cardUp.x * lowerHalfT;
        lowerRimPos[idx * 3 + 1] = pTmp.y - cardUp.y * lowerHalfT;
        lowerRimPos[idx * 3 + 2] = pTmp.z - cardUp.z * lowerHalfT;
        lowerRimPos[(idx + 1) * 3] = pTmp.x + cardUp.x * lowerHalfT;
        lowerRimPos[(idx + 1) * 3 + 1] = pTmp.y + cardUp.y * lowerHalfT;
        lowerRimPos[(idx + 1) * 3 + 2] = pTmp.z + cardUp.z * lowerHalfT;

        lowerGlowPos[idx * 3] = pTmp.x - cardUp.x * (onCardLower * glowHalfT);
        lowerGlowPos[idx * 3 + 1] = pTmp.y - cardUp.y * (onCardLower * glowHalfT);
        lowerGlowPos[idx * 3 + 2] = pTmp.z - cardUp.z * (onCardLower * glowHalfT);
        lowerGlowPos[(idx + 1) * 3] = pTmp.x + cardUp.x * (onCardLower * glowHalfT);
        lowerGlowPos[(idx + 1) * 3 + 1] = pTmp.y + cardUp.y * (onCardLower * glowHalfT);
        lowerGlowPos[(idx + 1) * 3 + 2] = pTmp.z + cardUp.z * (onCardLower * glowHalfT);
      }

      uPosAttr.needsUpdate = true;
      lPosAttr.needsUpdate = true;
      ugPosAttr.needsUpdate = true;
      lgPosAttr.needsUpdate = true;

      const rimActive =
        smoothstep(0.03, 0.14, blinkT) * (1 - smoothstep(0.84, 0.98, blinkT));
      lashLineMat.opacity = clamp(fade * rimActive * 0.95, 0, 1);
      rimHighlightMat.opacity = clamp(
        fade * smoothstep(0.45, 0.62, blinkT) * (1 - smoothstep(0.84, 0.98, blinkT)) * 0.42,
        0,
        1
      );

      // Update curved upper & lower eyelashes
      const lashPosAttr = lashesGeo.getAttribute('position') as THREE.BufferAttribute;
      const writeLash = (
        lashIdx: number,
        rootU: number,
        rootUvY: number,
        isUpper: boolean,
        sweepX: number,
        lenWorld: number,
        visibleFactor: number
      ) => {
        evalWorldPoint(rootU, rootUvY + closedFlutter, 0.011, pRoot);
        // Upper lashes sweep down when closing, curl upward when parting open
        const dirYSign = isUpper
          ? THREE.MathUtils.lerp(-1.0, 0.85, smoothstep(0.48, 0.82, blinkT))
          : -1.0;

        for (let s = 0; s <= LASH_SUBSEGS; s++) {
          const frac = s / LASH_SUBSEGS;
          const curLen = lenWorld * frac * visibleFactor;
          const curveX = (sweepX * frac + Math.pow(frac, 1.7) * sweepX * 0.35) * curLen;
          const curveY = dirYSign * (frac - 0.12 * frac * frac) * curLen;
          const liftZ = Math.sin(frac * Math.PI * 0.7) * 0.016 * curLen;

          pStrand
            .copy(pRoot)
            .addScaledVector(cardRight, curveX)
            .addScaledVector(cardUp, curveY)
            .addScaledVector(cardNormal, liftZ);

          const halfW = (1 - frac * 0.88) * 0.0026 * visibleFactor;
          pPerp.copy(cardRight).addScaledVector(cardUp, -sweepX * 0.2).normalize();

          const vIdx = (lashIdx * lashVertsPerStrand + s * 2) * 3;
          lashPositions[vIdx] = pStrand.x - pPerp.x * halfW;
          lashPositions[vIdx + 1] = pStrand.y - pPerp.y * halfW;
          lashPositions[vIdx + 2] = pStrand.z - pPerp.z * halfW;

          lashPositions[vIdx + 3] = pStrand.x + pPerp.x * halfW;
          lashPositions[vIdx + 4] = pStrand.y + pPerp.y * halfW;
          lashPositions[vIdx + 5] = pStrand.z + pPerp.z * halfW;
        }
      };

      for (let i = 0; i < UPPER_LASH_COUNT; i++) {
        const m = upperLashMeta[i];
        const { upperUvY } = evalLidUvY(m.u, blinkT);
        const vis = upperUvY > 0.01 && upperUvY < 0.99 ? rimActive : 0;
        writeLash(i, m.u, upperUvY, true, m.sweep + m.bias, m.len, vis);
      }

      for (let i = 0; i < LOWER_LASH_COUNT; i++) {
        const m = lowerLashMeta[i];
        const { lowerUvY } = evalLidUvY(m.u, blinkT);
        const vis = lowerUvY > 0.01 && lowerUvY < 0.99 ? rimActive : 0;
        writeLash(
          UPPER_LASH_COUNT + i,
          m.u,
          lowerUvY,
          false,
          m.sweep + m.bias,
          m.len,
          vis
        );
      }
      lashPosAttr.needsUpdate = true;

      // Update warm iris catchlight motes gleaming as eyelids open to reveal the poem
      const moteAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < MOTES_COUNT; i++) {
        const m = moteMeta[i];
        const { upperUvY, lowerUvY } = evalLidUvY(m.u, blinkT);
        const targetUvY = m.onUpper ? upperUvY : lowerUvY;
        const clampedV = clamp(targetUvY, 0.04, 0.96);
        evalWorldPoint(m.u, clampedV, 0.018, pTmp);
        pTmp.addScaledVector(
          cardUp,
          Math.sin(elapsed * 3.1 + m.phase) * 0.012
        );
        motePositions[i * 3] = pTmp.x;
        motePositions[i * 3 + 1] = pTmp.y;
        motePositions[i * 3 + 2] = pTmp.z;
      }
      moteAttr.needsUpdate = true;
      moteMat.opacity = clamp(
        fade *
          smoothstep(0.48, 0.66, blinkT) *
          (1 - smoothstep(0.84, 0.97, blinkT)) *
          0.78,
        0,
        1
      );
    },
    dispose: () => {
      upperRimGeo.dispose();
      lowerRimGeo.dispose();
      upperGlowGeo.dispose();
      lowerGlowGeo.dispose();
      lashesGeo.dispose();
      moteGeo.dispose();
      lashLineMat.dispose();
      rimHighlightMat.dispose();
      moteMat.dispose();
      catchTex.dispose();
    },
  };
}
