import { clamp } from '@/lib/asciiRamp';

export const SOUNDTRACK_PATH = '/audio/soundtrack.mp3';
export const SOUNDTRACK_TARGET_VOLUME = 0.55;
export const SOUNDTRACK_FADE_IN_MS = 1800;
export const SOUNDTRACK_START_SCROLL_THRESHOLD = 0.0002;

export type SoundtrackStatus = 'idle' | 'playing' | 'blocked';

export interface SoundtrackController {
  notifyScroll: (scrollY: number, progress: number) => void;
  getStatus: () => SoundtrackStatus;
  dispose: () => void;
}

/**
 * Returns true once the visitor has begun scrolling into the experience.
 */
export function shouldStartSoundtrack(scrollY: number, progress: number): boolean {
  return scrollY > 1 || progress > SOUNDTRACK_START_SCROLL_THRESHOLD;
}

/**
 * Computes eased fade-in volume so the soundtrack swells gently on first scroll.
 */
export function computeSoundtrackFadeVolume(
  elapsedMs: number,
  fadeDurationMs = SOUNDTRACK_FADE_IN_MS,
  targetVolume = SOUNDTRACK_TARGET_VOLUME
): number {
  if (fadeDurationMs <= 0) return clamp(targetVolume, 0, 1);
  const t = clamp(elapsedMs / fadeDurationMs, 0, 1);
  const eased = 1 - Math.pow(1 - t, 3);
  return clamp(targetVolume * eased, 0, 1);
}

/**
 * Manages a single looping soundtrack instance that restarts cleanly on every page load/refresh,
 * starts playing on the first scroll, handles browser autoplay restrictions silently, and cleans up on dispose.
 */
export function createSoundtrackController(
  onStatusChange?: (status: SoundtrackStatus) => void
): SoundtrackController {
  let audio: HTMLAudioElement | null =
    typeof Audio !== 'undefined' ? new Audio(SOUNDTRACK_PATH) : null;

  let status: SoundtrackStatus = 'idle';
  let hasScrollStarted = false;
  let isPlayInFlight = false;
  let isDisposed = false;
  let fadeRaf = 0;
  let fadeStartTime = 0;
  let unlockListenersAttached = false;

  const setStatus = (next: SoundtrackStatus) => {
    if (status === next) return;
    status = next;
    onStatusChange?.(next);
  };

  if (audio) {
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
  }

  const stopFade = () => {
    if (fadeRaf && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = 0;
    }
  };

  const runFadeIn = () => {
    if (!audio || isDisposed || fadeRaf) return;
    const startVolume = audio.volume;
    fadeStartTime = performance.now();

    const step = () => {
      if (!audio || isDisposed) {
        fadeRaf = 0;
        return;
      }
      const elapsed = Math.max(0, performance.now() - fadeStartTime);
      const targetAtElapsed = computeSoundtrackFadeVolume(elapsed);
      audio.volume = Math.max(startVolume, targetAtElapsed);
      if (elapsed < SOUNDTRACK_FADE_IN_MS) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = 0;
      }
    };

    fadeRaf = requestAnimationFrame(step);
  };

  const handleGestureUnlock = () => {
    if (!hasScrollStarted || isDisposed) return;
    attemptPlay();
  };

  const attachUnlockListeners = () => {
    if (unlockListenersAttached || typeof window === 'undefined') return;
    unlockListenersAttached = true;
    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
    window.addEventListener('touchstart', handleGestureUnlock, { passive: true });
    window.addEventListener('touchend', handleGestureUnlock, { passive: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true });
    window.addEventListener('wheel', handleGestureUnlock, { passive: true });
  };

  const detachUnlockListeners = () => {
    if (!unlockListenersAttached || typeof window === 'undefined') return;
    unlockListenersAttached = false;
    window.removeEventListener('pointerdown', handleGestureUnlock);
    window.removeEventListener('touchstart', handleGestureUnlock);
    window.removeEventListener('touchend', handleGestureUnlock);
    window.removeEventListener('keydown', handleGestureUnlock);
    window.removeEventListener('wheel', handleGestureUnlock);
  };

  const attemptPlay = () => {
    if (!audio || isDisposed || isPlayInFlight) return;
    if (!audio.paused) {
      detachUnlockListeners();
      setStatus('playing');
      return;
    }

    try {
      isPlayInFlight = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            isPlayInFlight = false;
            if (isDisposed || !audio) return;
            detachUnlockListeners();
            if (audio.volume < SOUNDTRACK_TARGET_VOLUME) {
              runFadeIn();
            }
            setStatus('playing');
          })
          .catch(() => {
            isPlayInFlight = false;
            if (isDisposed) return;
            attachUnlockListeners();
            setStatus('blocked');
          });
      } else {
        isPlayInFlight = false;
        detachUnlockListeners();
        runFadeIn();
        setStatus('playing');
      }
    } catch {
      isPlayInFlight = false;
      attachUnlockListeners();
      setStatus('blocked');
    }
  };

  const handleVisibilityChange = () => {
    if (!audio || isDisposed || !hasScrollStarted) return;
    if (document.visibilityState === 'hidden') {
      stopFade();
      if (!audio.paused) {
        audio.pause();
      }
    } else if (document.visibilityState === 'visible') {
      attemptPlay();
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return {
    notifyScroll(scrollY: number, progress: number) {
      if (isDisposed || !shouldStartSoundtrack(scrollY, progress)) return;
      if (!hasScrollStarted) {
        hasScrollStarted = true;
        if (audio) {
          audio.currentTime = 0;
        }
      }
      if (audio && audio.paused) {
        attemptPlay();
      }
    },
    getStatus() {
      return status;
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      stopFade();
      detachUnlockListeners();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        audio = null;
      }
    },
  };
}
