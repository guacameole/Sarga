/**
 * Luminance-ordered classic ASCII density ramp tuned for smooth 3D surface
 * shading without harsh character-boiling during continuous rotation.
 */
export const CLASSIC_ASCII_RAMP = ' .,:;~-=+*co#%&$@';

export const DEFAULT_LUMA_CUTOFF = 0.022;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Maps normalized scene luminance [0, 1] to an integer index in the ASCII ramp.
 * Index 0 corresponds to an empty space rendered as pure black (#000000).
 */
export function luminanceToGlyphIndex(
  luminance: number,
  glyphCount: number = CLASSIC_ASCII_RAMP.length,
  cutoff: number = DEFAULT_LUMA_CUTOFF
): number {
  if (glyphCount <= 1) {
    return 0;
  }

  const luma = clamp(luminance, 0, 1);
  if (luma < cutoff) {
    return 0;
  }

  const normalized = (luma - cutoff) / Math.max(1e-5, 1 - cutoff);
  const perceptual = Math.pow(clamp(normalized, 0, 1), 0.78);
  const rawIndex = 1 + Math.floor(perceptual * (glyphCount - 1));
  return clamp(rawIndex, 1, glyphCount - 1);
}

/**
 * Frame-rate-independent exponential smoothing for silky 60/120fps motion.
 */
export function damp(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  if (dt <= 0) {
    return current;
  }
  const factor = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * factor;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Finds the nearest angular target equivalent (mod 2π) to avoid multi-turn
 * unwind jumps when settling a spinning box into an open viewing angle.
 */
export function nearestAngleTarget(current: number, targetMod: number): number {
  const twoPi = Math.PI * 2;
  const delta = ((((targetMod - current) % twoPi) + twoPi + Math.PI) % twoPi) - Math.PI;
  return current + delta;
}
