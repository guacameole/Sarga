import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SOUNDTRACK_FADE_IN_MS,
  SOUNDTRACK_PATH,
  SOUNDTRACK_TARGET_VOLUME,
  computeSoundtrackFadeVolume,
  createSoundtrackController,
  shouldStartSoundtrack,
} from '@/lib/soundtrack';

describe('soundtrack', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ships the audio asset inside Next.js public/audio directory', () => {
    const assetPath = resolve(process.cwd(), 'public', SOUNDTRACK_PATH.replace(/^\//, ''));
    expect(existsSync(assetPath)).toBe(true);
    expect(statSync(assetPath).size).toBeGreaterThan(1024 * 1024);
  });

  it('waits until first scroll before triggering playback', () => {
    expect(shouldStartSoundtrack(0, 0)).toBe(false);
    expect(shouldStartSoundtrack(1, 0.0001)).toBe(false);
    expect(shouldStartSoundtrack(3, 0.0001)).toBe(true);
    expect(shouldStartSoundtrack(0, 0.001)).toBe(true);
  });

  it('computes smooth eased fade-in volume curves', () => {
    expect(computeSoundtrackFadeVolume(-50)).toBe(0);
    expect(computeSoundtrackFadeVolume(0)).toBe(0);
    const half = computeSoundtrackFadeVolume(SOUNDTRACK_FADE_IN_MS * 0.5);
    expect(half).toBeGreaterThan(SOUNDTRACK_TARGET_VOLUME * 0.5);
    expect(half).toBeLessThan(SOUNDTRACK_TARGET_VOLUME);
    expect(computeSoundtrackFadeVolume(SOUNDTRACK_FADE_IN_MS)).toBeCloseTo(
      SOUNDTRACK_TARGET_VOLUME,
      6
    );
    expect(computeSoundtrackFadeVolume(SOUNDTRACK_FADE_IN_MS * 2)).toBeCloseTo(
      SOUNDTRACK_TARGET_VOLUME,
      6
    );
  });

  it('starts on first scroll, loops continuously, respects manual pause on further scrolls, and cleans up', async () => {
    const playSpy = vi.fn().mockResolvedValue(undefined);
    const pauseSpy = vi.fn();
    const loadSpy = vi.fn();
    const removeAttributeSpy = vi.fn();
    const audioState = {
      paused: true,
      loop: false,
      preload: '',
      volume: 0,
    };

    class MockAudio {
      src: string;
      loop = false;
      preload = '';
      volume = 0;
      get paused() {
        return audioState.paused;
      }
      constructor(src: string) {
        this.src = src;
      }
      play() {
        audioState.paused = false;
        audioState.loop = this.loop;
        audioState.preload = this.preload;
        return playSpy();
      }
      pause() {
        audioState.paused = true;
        pauseSpy();
      }
      removeAttribute(attr: string) {
        removeAttributeSpy(attr);
      }
      load() {
        loadSpy();
      }
    }

    vi.stubGlobal('Audio', MockAudio);
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => { });

    const controller = createSoundtrackController();

    // Paused before scrolling
    controller.notifyScroll(0, 0);
    expect(playSpy).not.toHaveBeenCalled();
    expect(controller.getStatus()).toBe('paused');

    // Starts on first scroll and configures looping
    controller.notifyScroll(18, 0.002);
    await Promise.resolve();
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(audioState.loop).toBe(true);
    expect(audioState.preload).toBe('auto');
    expect(controller.getStatus()).toBe('playing');

    // Pause and verify subsequent scroll does not override manual pause
    controller.togglePlay();
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    expect(controller.getStatus()).toBe('paused');

    controller.notifyScroll(140, 0.04);
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(controller.getStatus()).toBe('paused');

    // Manual resume via logo
    controller.togglePlay();
    await Promise.resolve();
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(controller.getStatus()).toBe('playing');

    controller.dispose();
    expect(removeAttributeSpy).toHaveBeenCalledWith('src');
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('stays paused cleanly when browser autoplay denies initial scroll play', async () => {
    const playSpy = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    class BlockedAudio {
      loop = false;
      preload = '';
      volume = 0;
      paused = true;
      play() {
        return playSpy();
      }
      pause() { }
      removeAttribute() { }
      load() { }
    }

    vi.stubGlobal('Audio', BlockedAudio);
    const controller = createSoundtrackController();
    controller.notifyScroll(25, 0.003);
    await Promise.resolve();
    await Promise.resolve();
    expect(controller.getStatus()).toBe('paused');
    controller.dispose();
  });
});
