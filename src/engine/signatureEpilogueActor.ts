import * as THREE from 'three';
import { clamp } from '@/lib/asciiRamp';

export const EPILOGUE_CENTER = new THREE.Vector3(6.2, 15.0, -26.0);

export interface SignatureEpilogueActor {
  group: THREE.Group;
  sigStartAnchor: THREE.Object3D;
  sigEndAnchor: THREE.Object3D;
  setSignatureFont: (fontFamily: string) => void;
  update: (params: {
    elapsed: number;
    camera: THREE.PerspectiveCamera;
    revealProgress: number;
    epilogueCameraProgress: number;
  }) => void;
  dispose: () => void;
}

const SIG_W = 1440;
const SIG_H = 440;

/**
 * Paints the bespoke cursive signature "Ahammed Yusuf B" with an heirloom
 * fountain-pen underline flourish and subtle champagne starlight bloom.
 */
function paintSignatureCanvas(
  ctx: CanvasRenderingContext2D,
  signatureFont: string
): void {
  ctx.clearRect(0, 0, SIG_W, SIG_H);
  ctx.save();

  const label = 'Ahammed Yusuf B';
  let fontSize = 148;
  ctx.font = `${fontSize}px ${signatureFont}`;
  const measuredW = ctx.measureText(label).width;
  const maxAllowedW = SIG_W * 0.78;
  if (measuredW > maxAllowedW) {
    fontSize = Math.floor(fontSize * (maxAllowedW / Math.max(1, measuredW)));
  }

  const centerX = SIG_W * 0.5;
  const baseY = SIG_H * 0.56;

  // Soft cosmic champagne aura behind strokes
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${fontSize}px ${signatureFont}`;
  ctx.shadowColor = 'rgba(255, 214, 136, 0.72)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(255, 240, 206, 0.92)';
  ctx.fillText(label, centerX, baseY);

  // Crisp luminous pearl-ivory fountain-pen core pass
  ctx.shadowColor = 'rgba(255, 250, 236, 0.45)';
  ctx.shadowBlur = 3;
  ctx.fillStyle = '#fff9ee';
  ctx.fillText(label, centerX, baseY);

  // Subtle hand-signed sweeping pen flourish beneath "Ahammed Yusuf B"
  const finalW = Math.min(maxAllowedW, ctx.measureText(label).width);
  const tailX0 = centerX - finalW * 0.38;
  const tailX1 = centerX + finalW * 0.52;
  const tailY = baseY + 38;

  ctx.strokeStyle = 'rgba(255, 232, 182, 0.88)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 210, 128, 0.6)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(tailX0, tailY + 12);
  ctx.quadraticCurveTo(
    centerX + finalW * 0.08,
    tailY + 28,
    tailX1,
    tailY - 22
  );
  ctx.stroke();

  ctx.restore();
}

/**
 * Epilogue 3D floating cursive signature ("Ahammed Yusuf B"):
 * Rests weightlessly in the distant starry sky reached after Darshan and is unveiled
 * left-to-right by the flying crimson satin ribbon with a warm gold trailing gleam.
 */
export function createSignatureEpilogueActor(
  initialSignatureFont: string
): SignatureEpilogueActor {
  let activeFont = initialSignatureFont;
  let disposed = false;

  const canvas = document.createElement('canvas');
  canvas.width = SIG_W;
  canvas.height = SIG_H;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintSignatureCanvas(ctx, activeFont);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const revealUniform = { value: 0 };

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSigReveal = revealUniform;
    shader.vertexShader = `varying vec2 vSigUv;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vSigUv = uv;'
    );
    shader.fragmentShader =
      `uniform float uSigReveal;\nvarying vec2 vSigUv;\n${shader.fragmentShader}`.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float edgeFront = mix(0.06, 0.96, clamp(uSigReveal, 0.0, 1.0));
        float gate = smoothstep(0.0, 0.025, uSigReveal);
        float revealMask = 1.0 - smoothstep(edgeFront - 0.12, edgeFront + 0.015, vSigUv.x);
        float goldEdge = exp(-pow((vSigUv.x - (edgeFront - 0.03)) / 0.06, 2.0))
          * smoothstep(0.02, 0.14, uSigReveal)
          * (1.0 - smoothstep(0.88, 1.0, uSigReveal));
        float shimmerWave = exp(-pow((vSigUv.x - mix(-0.15, 1.15, clamp((uSigReveal - 0.72) / 0.28, 0.0, 1.0))) / 0.09, 2.0))
          * smoothstep(0.72, 0.82, uSigReveal)
          * (1.0 - smoothstep(0.92, 1.0, uSigReveal));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.84, 0.46), goldEdge * 0.72 + shimmerWave * 0.55);
        diffuseColor.a *= gate * revealMask;`
      );
  };
  mat.customProgramCacheKey = () => 'epilogue-signature-reveal-v1';

  const PLANE_W = 3.2;
  const PLANE_H = PLANE_W * (SIG_H / SIG_W);
  const geo = new THREE.PlaneGeometry(PLANE_W, PLANE_H);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 12;

  const group = new THREE.Group();
  group.position.copy(EPILOGUE_CENTER);
  group.add(mesh);

  const sigStartAnchor = new THREE.Object3D();
  sigStartAnchor.position.set(-PLANE_W * 0.43, -0.18, 0.02);
  const sigEndAnchor = new THREE.Object3D();
  sigEndAnchor.position.set(PLANE_W * 0.43, -0.1, 0.02);
  group.add(sigStartAnchor, sigEndAnchor);

  return {
    group,
    sigStartAnchor,
    sigEndAnchor,
    setSignatureFont: (fontFamily) => {
      if (disposed) return;
      activeFont = fontFamily;
      if (ctx) {
        paintSignatureCanvas(ctx, activeFont);
        tex.needsUpdate = true;
      }
    },
    update: ({
      elapsed,
      camera,
      revealProgress,
      epilogueCameraProgress,
    }) => {
      const active = epilogueCameraProgress > 0.02 && revealProgress > 0.002;
      group.visible = active;

      const camDist = Math.max(2.0, camera.position.distanceTo(EPILOGUE_CENTER));
      const visH =
        2 * camDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const visW = visH * camera.aspect;

      // Adapt plane scale so "Ahammed Yusuf B" fits gracefully across both desktop and 390px mobile
      const targetScale = clamp(Math.min((visW * 0.84) / PLANE_W, (visH * 0.36) / PLANE_H), 0.55, 1.35);
      const floatY = Math.sin(elapsed * 0.85) * 0.022;

      group.position.set(EPILOGUE_CENTER.x, EPILOGUE_CENTER.y + floatY, EPILOGUE_CENTER.z);
      group.quaternion.copy(camera.quaternion);
      group.scale.setScalar(targetScale);

      revealUniform.value = clamp(revealProgress, 0, 1);
    },
    dispose: () => {
      disposed = true;
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
