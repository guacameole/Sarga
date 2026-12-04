'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mountAsciiBoxScene, type BoxSceneController } from '@/engine/boxScene';
import {
  createSoundtrackController,
  type SoundtrackController,
  type SoundtrackStatus,
} from '@/lib/soundtrack';
import {
  DARSHAN_COVER_DESCRIPTION,
  DARSHAN_LETTER_DESCRIPTION,
} from '@/lib/darshanPamphletData';
import {
  DEVI_COVER_DESCRIPTION,
  DEVI_LETTER_DESCRIPTION,
} from '@/lib/deviPamphletData';
import {
  DUSK_BACK_DESCRIPTION,
  DUSK_FRONT_DESCRIPTION,
} from '@/lib/duskPamphletData';
import {
  FACE_BACK_DESCRIPTION,
  FACE_FRONT_DESCRIPTION,
} from '@/lib/facePamphletData';
import {
  FLUTE_BACK_DESCRIPTION,
  FLUTE_FRONT_DESCRIPTION,
} from '@/lib/flutePamphletData';
import {
  LEG_BACK_DESCRIPTION,
  LEG_FRONT_DESCRIPTION,
} from '@/lib/legPamphletData';
import {
  LOTUS_BACK_DESCRIPTION,
  LOTUS_FRONT_DESCRIPTION,
} from '@/lib/lotusPamphletData';
import {
  THRESHOLD_BACK_DESCRIPTION,
  THRESHOLD_FRONT_DESCRIPTION,
} from '@/lib/thresholdPamphletData';
import { TRIKALA_ACCESSIBLE_TEXT } from '@/lib/trikalaPamphletData';
import {
  TWO_POINTS_BACK_DESCRIPTION,
  TWO_POINTS_FRONT_DESCRIPTION,
} from '@/lib/twoPointsPamphletData';
import type { ScrollStageState } from '@/lib/scrollTimeline';
import styles from './AsciiBoxStage.module.css';

type StageBeat =
  | 'prologue'
  | 'prologueBurst'
  | 'closed'
  | 'unwrapping'
  | 'openingGlow'
  | 'bursting'
  | 'gathering'
  | 'opening'
  | 'open'
  | 'cover'
  | 'reading'
  | 'secondFront'
  | 'secondBack'
  | 'thirdFront'
  | 'thirdBack'
  | 'fourthCover'
  | 'fourthLetter'
  | 'fifthFront'
  | 'fifthBack'
  | 'sixthFront'
  | 'sixthBack'
  | 'seventhFront'
  | 'seventhBack'
  | 'eighthFront'
  | 'eighthBack'
  | 'ninthFront'
  | 'ninthBack'
  | 'tenthJourney'
  | 'tenthCover'
  | 'tenthStruggle'
  | 'tenthChakra'
  | 'tenthLetter'
  | 'epilogueFlying'
  | 'signature'
  | 'flownOff';

type ReadingFocus =
  | 'none'
  | 'trikala'
  | 'secondFront'
  | 'secondBack'
  | 'thirdFront'
  | 'thirdBack'
  | 'fourthCover'
  | 'fourthLetter'
  | 'fifthFront'
  | 'fifthBack'
  | 'sixthFront'
  | 'sixthBack'
  | 'seventhFront'
  | 'seventhBack'
  | 'eighthFront'
  | 'eighthBack'
  | 'ninthFront'
  | 'ninthBack'
  | 'tenthCover'
  | 'tenthLetter'
  | 'signature';

function resolveHint(beat: StageBeat): string {
  switch (beat) {
    case 'prologue':
      return '[ scroll down ]';
    case 'prologueBurst':
      return '[ a light awakens... ]';
    case 'closed':
      return '[ scroll down to unwrap ]';
    case 'unwrapping':
      return '[ unwrapping... ]';
    case 'openingGlow':
      return '[ a warm light gathers... ]';
    case 'bursting':
      return '[ oh — hold on! ]';
    case 'gathering':
      return '[ gathering them back... ]';
    case 'opening':
      return '[ opening... ]';
    case 'open':
      return '[ keep scrolling ]';
    case 'cover':
      return '[ scroll to unfold ]';
    case 'reading':
    case 'fourthLetter':
    case 'tenthLetter':
      return '[ scroll down to read ]';
    case 'secondFront':
      return '[ scroll to turn ]';
    case 'fifthFront':
      return '[ scroll to cross ]';
    case 'thirdFront':
      return '[ scroll to wipe ]';
    case 'sixthFront':
      return '[ scroll to blink ]';
    case 'seventhFront':
      return '[ scroll to unveil ]';
    case 'eighthFront':
      return '[ scroll to make room ]';
    case 'ninthFront':
      return '[ scroll to bloom ]';
    case 'fourthCover':
      return '[ scroll to unroll ]';
    case 'tenthJourney':
      return '[ follow the light... ]';
    case 'tenthCover':
      return '[ scroll to open the final seal ]';
    case 'tenthStruggle':
      return "[ sealed — won't open ]";
    case 'tenthChakra':
      return '[ light awakens ]';
    case 'epilogueFlying':
      return '[ follow the ribbon... ]';
    case 'signature':
      return '[ always yours ]';
    case 'secondBack':
    case 'thirdBack':
    case 'fifthBack':
    case 'sixthBack':
    case 'seventhBack':
    case 'eighthBack':
    case 'ninthBack':
      return '[ keep scrolling ]';
    case 'flownOff':
      return '[ always yours · scroll up to return ]';
  }
}

export default function AsciiBoxStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cosmosRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BoxSceneController | null>(null);
  const soundtrackRef = useRef<SoundtrackController | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const lastUiRef = useRef<{ beat: StageBeat; readingFocus: ReadingFocus }>({
    beat: 'prologue',
    readingFocus: 'none',
  });

  const [beat, setBeat] = useState<StageBeat>('prologue');
  const [readingFocus, setReadingFocus] = useState<ReadingFocus>('none');
  const [soundStatus, setSoundStatus] = useState<SoundtrackStatus>('paused');
  const [webglError, setWebglError] = useState(false);

  const syncScrollToController = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const scrollY = window.scrollY;
    const progress = scrollY / maxScroll;
    controller.setScrollProgress(progress);
    soundtrackRef.current?.notifyScroll(scrollY, progress);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let controller: BoxSceneController | null = null;
    let errorRaf = 0;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError(true);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);

    const handleStageChange = (stage: ScrollStageState) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${stage.scrollProgress.toFixed(4)})`;
      }
      if (cosmosRef.current) {
        cosmosRef.current.style.opacity = stage.spaceRevealProgress.toFixed(4);
      }

      let nextBeat: StageBeat = 'closed';
      if (stage.isFlownOff) {
        nextBeat = 'flownOff';
      } else if (stage.isReadingSignature) {
        nextBeat = 'signature';
      } else if (stage.isEpilogueFlying || stage.epilogueCameraProgress > 0.02) {
        nextBeat = 'epilogueFlying';
      } else if (stage.isReadingTenthLetter) {
        nextBeat = 'tenthLetter';
      } else if (stage.isTenthChakraOpening || stage.tenthChakraProgress > 0.02) {
        nextBeat = 'tenthChakra';
      } else if (stage.isTenthRibbonTrying || stage.tenthRibbonTryProgress > 0.02) {
        nextBeat = 'tenthStruggle';
      } else if (stage.isReadingTenthCover) {
        nextBeat = 'tenthCover';
      } else if (stage.tenthCardJourneyProgress > 0.02) {
        nextBeat = 'tenthJourney';
      } else if (stage.ninthCardFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingNinthBack || stage.ninthCardRipProgress > 0.4) {
        nextBeat = 'ninthBack';
      } else if (stage.isReadingNinthFront || stage.ninthCardLiftProgress > 0.25) {
        nextBeat = 'ninthFront';
      } else if (stage.eighthCardFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingEighthBack || stage.eighthCardPartProgress > 0.4) {
        nextBeat = 'eighthBack';
      } else if (stage.isReadingEighthFront || stage.eighthCardLiftProgress > 0.25) {
        nextBeat = 'eighthFront';
      } else if (stage.seventhCardFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingSeventhBack || stage.seventhCardVeilProgress > 0.4) {
        nextBeat = 'seventhBack';
      } else if (stage.isReadingSeventhFront || stage.seventhCardLiftProgress > 0.25) {
        nextBeat = 'seventhFront';
      } else if (stage.sixthCardFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingSixthBack || stage.sixthCardWipeProgress > 0.4) {
        nextBeat = 'sixthBack';
      } else if (stage.isReadingSixthFront || stage.sixthCardLiftProgress > 0.25) {
        nextBeat = 'sixthFront';
      } else if (stage.fifthCardFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingFifthBack || stage.fifthCardFlipProgress > 0.4) {
        nextBeat = 'fifthBack';
      } else if (stage.isReadingFifthFront || stage.fifthCardLiftProgress > 0.25) {
        nextBeat = 'fifthFront';
      } else if (stage.fourthFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingFourthLetter || stage.fourthUnfoldProgress > 0.35) {
        nextBeat = 'fourthLetter';
      } else if (stage.isReadingFourthCover || stage.fourthLiftProgress > 0.25) {
        nextBeat = 'fourthCover';
      } else if (stage.thirdFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingThirdBack || stage.thirdWipeProgress > 0.4) {
        nextBeat = 'thirdBack';
      } else if (stage.isReadingThirdFront || stage.thirdLiftProgress > 0.25) {
        nextBeat = 'thirdFront';
      } else if (stage.secondFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingSecondBack || stage.secondFlipProgress > 0.4) {
        nextBeat = 'secondBack';
      } else if (stage.isReadingSecondFront || stage.secondLiftProgress > 0.25) {
        nextBeat = 'secondFront';
      } else if (stage.pamphletFlyOffProgress > 0.65) {
        nextBeat = 'open';
      } else if (stage.isReadingLetter || stage.pamphletUnfoldProgress > 0.35) {
        nextBeat = 'reading';
      } else if (stage.isReadingCover || stage.pamphletLiftProgress > 0.15) {
        nextBeat = 'cover';
      } else if (stage.boxOpenProgress >= 0.98 && stage.ribbonGatherProgress >= 0.99) {
        nextBeat = 'open';
      } else if (stage.isRibbonGathering || stage.ribbonGatherProgress > 0.02) {
        nextBeat = 'gathering';
      } else if (stage.isOpeningBursting || stage.burstOutProgress > 0.04) {
        nextBeat = 'bursting';
      } else if (stage.boxGlowProgress > 0.04 || stage.boxOpenProgress > 0.04) {
        nextBeat = 'openingGlow';
      } else if (stage.ribbonUnwrapProgress > 0.04) {
        nextBeat = 'unwrapping';
      } else if (stage.prologueProgress < 0.52) {
        nextBeat = 'prologue';
      } else if (stage.boxRevealProgress < 0.96) {
        nextBeat = 'prologueBurst';
      }

      const nextFocus: ReadingFocus = stage.isReadingSignature
        ? 'signature'
        : stage.isReadingTenthLetter
          ? 'tenthLetter'
          : stage.isReadingTenthCover
            ? 'tenthCover'
            : stage.isReadingNinthBack
              ? 'ninthBack'
              : stage.isReadingNinthFront
                ? 'ninthFront'
                : stage.isReadingEighthBack
                  ? 'eighthBack'
                  : stage.isReadingEighthFront
                    ? 'eighthFront'
                    : stage.isReadingSeventhBack
                      ? 'seventhBack'
                      : stage.isReadingSeventhFront
                        ? 'seventhFront'
                        : stage.isReadingSixthBack
                          ? 'sixthBack'
                          : stage.isReadingSixthFront
                            ? 'sixthFront'
                            : stage.isReadingFifthBack
                              ? 'fifthBack'
                              : stage.isReadingFifthFront
                                ? 'fifthFront'
                                : stage.isReadingFourthLetter
                                  ? 'fourthLetter'
                                  : stage.isReadingFourthCover
                                    ? 'fourthCover'
                                    : stage.isReadingThirdBack
                                      ? 'thirdBack'
                                      : stage.isReadingThirdFront
                                        ? 'thirdFront'
                                        : stage.isReadingSecondBack
                                          ? 'secondBack'
                                          : stage.isReadingSecondFront
                                            ? 'secondFront'
                                            : stage.isReadingCover || stage.isReadingLetter
                                              ? 'trikala'
                                              : 'none';

      const prev = lastUiRef.current;
      if (prev.beat !== nextBeat) {
        prev.beat = nextBeat;
        setBeat(nextBeat);
      }
      if (prev.readingFocus !== nextFocus) {
        prev.readingFocus = nextFocus;
        setReadingFocus(nextFocus);
      }
    };

    const soundtrack = createSoundtrackController((nextStatus) => {
      setSoundStatus(nextStatus);
    });
    soundtrackRef.current = soundtrack;

    try {
      controller = mountAsciiBoxScene(canvas, handleStageChange);
      controllerRef.current = controller;
      syncScrollToController();
    } catch {
      errorRaf = requestAnimationFrame(() => setWebglError(true));
    }

    const handleScroll = () => syncScrollToController();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      cancelAnimationFrame(errorRaf);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      controllerRef.current = null;
      controller?.dispose();
      soundtrackRef.current = null;
      soundtrack.dispose();
    };
  }, [syncScrollToController]);

  const scrollToNextBeat = useCallback(() => {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const current = window.scrollY / maxScroll;
    let targetRatio = 0.082;
    if (current >= 0.992) {
      targetRatio = 0;
    } else if (current >= 0.974) {
      targetRatio = 0.997;
    } else if (current >= 0.895) {
      targetRatio = 0.985;
    } else if (current >= 0.839) {
      targetRatio = 0.959;
    } else if (current >= 0.797) {
      targetRatio = 0.865;
    } else if (current >= 0.755) {
      targetRatio = 0.818;
    } else if (current >= 0.745) {
      targetRatio = 0.776;
    } else if (current >= 0.662) {
      targetRatio = 0.752;
    } else if (current >= 0.626) {
      targetRatio = 0.666;
    } else if (current >= 0.587) {
      targetRatio = 0.632;
    } else if (current >= 0.558) {
      targetRatio = 0.593;
    } else if (current >= 0.521) {
      targetRatio = 0.563;
    } else if (current >= 0.492) {
      targetRatio = 0.527;
    } else if (current >= 0.455) {
      targetRatio = 0.497;
    } else if (current >= 0.426) {
      targetRatio = 0.461;
    } else if (current >= 0.389) {
      targetRatio = 0.431;
    } else if (current >= 0.36) {
      targetRatio = 0.395;
    } else if (current >= 0.308) {
      targetRatio = 0.365;
    } else if (current >= 0.278) {
      targetRatio = 0.328;
    } else if (current >= 0.241) {
      targetRatio = 0.284;
    } else if (current >= 0.212) {
      targetRatio = 0.247;
    } else if (current >= 0.175) {
      targetRatio = 0.217;
    } else if (current >= 0.146) {
      targetRatio = 0.181;
    } else if (current >= 0.1) {
      targetRatio = 0.151;
    } else if (current >= 0.082) {
      targetRatio = 0.167;
    }
    window.scrollTo({
      top: Math.round(targetRatio * maxScroll),
      behavior: 'smooth',
    });
    soundtrackRef.current?.notifyScroll(Math.max(2, window.scrollY), Math.max(targetRatio, current));
  }, []);

  const handleSoundToggle = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    soundtrackRef.current?.togglePlay();
  }, []);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const controller = controllerRef.current;
    if (!controller) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    controller.setPointerNormalized(nx, ny);
  }, []);

  const handlePointerLeave = useCallback(() => {
    controllerRef.current?.resetPointer();
  }, []);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        scrollToNextBeat();
      }
    },
    [scrollToNextBeat]
  );

  if (webglError) {
    return (
      <main className={styles.stickyStage}>
        <div className={styles.fallback}>
          WebGL is required to view this 3D paper box.
        </div>
      </main>
    );
  }

  return (
    <div className={styles.scrollTrack}>
      <main
        className={styles.stickyStage}
        role="region"
        tabIndex={0}
        aria-label="Scrollable brown kraft paper box surprise"
        onClick={scrollToNextBeat}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onKeyDown={handleKeyDown}
      >
        <div ref={cosmosRef} className={styles.cosmosBackdrop} aria-hidden="true" />
        <canvas ref={canvasRef} className={styles.canvas} />
        {readingFocus !== 'none' && (
          <p className={styles.srOnly}>
            {readingFocus === 'signature'
              ? 'Signed in cursive: Ahammed Yusuf B.'
              : readingFocus === 'tenthLetter'
                ? DARSHAN_LETTER_DESCRIPTION
                : readingFocus === 'tenthCover'
                  ? DARSHAN_COVER_DESCRIPTION
                  : readingFocus === 'ninthBack'
                    ? LOTUS_BACK_DESCRIPTION
                    : readingFocus === 'ninthFront'
                      ? LOTUS_FRONT_DESCRIPTION
                      : readingFocus === 'eighthBack'
                        ? LEG_BACK_DESCRIPTION
                        : readingFocus === 'eighthFront'
                          ? LEG_FRONT_DESCRIPTION
                          : readingFocus === 'seventhBack'
                            ? DUSK_BACK_DESCRIPTION
                            : readingFocus === 'seventhFront'
                              ? DUSK_FRONT_DESCRIPTION
                              : readingFocus === 'sixthBack'
                                ? FACE_BACK_DESCRIPTION
                                : readingFocus === 'sixthFront'
                                  ? FACE_FRONT_DESCRIPTION
                                  : readingFocus === 'fifthBack'
                                    ? THRESHOLD_BACK_DESCRIPTION
                                    : readingFocus === 'fifthFront'
                                      ? THRESHOLD_FRONT_DESCRIPTION
                                      : readingFocus === 'fourthLetter'
                                        ? DEVI_LETTER_DESCRIPTION
                                        : readingFocus === 'fourthCover'
                                          ? DEVI_COVER_DESCRIPTION
                                          : readingFocus === 'thirdBack'
                                            ? FLUTE_BACK_DESCRIPTION
                                            : readingFocus === 'thirdFront'
                                              ? FLUTE_FRONT_DESCRIPTION
                                              : readingFocus === 'secondBack'
                                                ? TWO_POINTS_BACK_DESCRIPTION
                                                : readingFocus === 'secondFront'
                                                  ? TWO_POINTS_FRONT_DESCRIPTION
                                                  : TRIKALA_ACCESSIBLE_TEXT}
          </p>
        )}
        <p className={styles.hint} aria-hidden="true">
          {resolveHint(beat)}
        </p>
        <button
          type="button"
          className={`${styles.soundToggle} ${
            soundStatus === 'playing' ? styles.soundTogglePlaying : ''
          }`}
          onClick={handleSoundToggle}
          aria-label={soundStatus === 'playing' ? 'Pause music' : 'Play music'}
          aria-pressed={soundStatus === 'playing'}
          title={soundStatus === 'playing' ? 'Pause music' : 'Play music'}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
            {soundStatus === 'paused' && <line x1="3" y1="3" x2="21" y2="21" />}
          </svg>
        </button>
        <div className={styles.progressTrack} aria-hidden="true">
          <div ref={progressBarRef} className={styles.progressFill} />
        </div>
      </main>
    </div>
  );
}
