'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mountAsciiBoxScene, type BoxSceneController } from '@/engine/boxScene';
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
  | 'closed'
  | 'unwrapping'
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
  | 'eighthBack';

function resolveHint(beat: StageBeat): string {
  switch (beat) {
    case 'closed':
      return '[ scroll down to unwrap ]';
    case 'unwrapping':
      return '[ unwrapping... ]';
    case 'opening':
      return '[ opening... ]';
    case 'open':
      return '[ keep scrolling ]';
    case 'cover':
      return '[ scroll to unfold ]';
    case 'reading':
    case 'fourthLetter':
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
    case 'fourthCover':
      return '[ scroll to unroll ]';
    case 'secondBack':
    case 'thirdBack':
    case 'fifthBack':
    case 'sixthBack':
    case 'seventhBack':
    case 'eighthBack':
      return '[ keep scrolling ]';
    case 'flownOff':
      return '[ scroll up to return ]';
  }
}

export default function AsciiBoxStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<BoxSceneController | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const lastUiRef = useRef<{ beat: StageBeat; readingFocus: ReadingFocus }>({
    beat: 'closed',
    readingFocus: 'none',
  });

  const [beat, setBeat] = useState<StageBeat>('closed');
  const [readingFocus, setReadingFocus] = useState<ReadingFocus>('none');
  const [webglError, setWebglError] = useState(false);

  const syncScrollToController = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const progress = window.scrollY / maxScroll;
    controller.setScrollProgress(progress);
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

      let nextBeat: StageBeat = 'closed';
      if (stage.isFlownOff) {
        nextBeat = 'flownOff';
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
      } else if (stage.boxOpenProgress >= 0.92) {
        nextBeat = 'open';
      } else if (stage.boxOpenProgress > 0.04) {
        nextBeat = 'opening';
      } else if (stage.ribbonUnwrapProgress > 0.04) {
        nextBeat = 'unwrapping';
      }

      const nextFocus: ReadingFocus = stage.isReadingEighthBack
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
    };
  }, [syncScrollToController]);

  const scrollToNextBeat = useCallback(() => {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const current = window.scrollY / maxScroll;
    let targetRatio = 0.085;
    if (current >= 0.988) {
      targetRatio = 0;
    } else if (current >= 0.946) {
      targetRatio = 0.996;
    } else if (current >= 0.894) {
      targetRatio = 0.961;
    } else if (current >= 0.834) {
      targetRatio = 0.904;
    } else if (current >= 0.788) {
      targetRatio = 0.844;
    } else if (current >= 0.73) {
      targetRatio = 0.797;
    } else if (current >= 0.684) {
      targetRatio = 0.74;
    } else if (current >= 0.626) {
      targetRatio = 0.693;
    } else if (current >= 0.58) {
      targetRatio = 0.636;
    } else if (current >= 0.498) {
      targetRatio = 0.589;
    } else if (current >= 0.45) {
      targetRatio = 0.52;
    } else if (current >= 0.392) {
      targetRatio = 0.459;
    } else if (current >= 0.346) {
      targetRatio = 0.402;
    } else if (current >= 0.288) {
      targetRatio = 0.355;
    } else if (current >= 0.242) {
      targetRatio = 0.298;
    } else if (current >= 0.162) {
      targetRatio = 0.251;
    } else if (current >= 0.112) {
      targetRatio = 0.164;
    } else if (current >= 0.08) {
      targetRatio = 0.121;
    }
    window.scrollTo({
      top: Math.round(targetRatio * maxScroll),
      behavior: 'smooth',
    });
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
        <canvas ref={canvasRef} className={styles.canvas} />
        {readingFocus !== 'none' && (
          <p className={styles.srOnly}>
            {readingFocus === 'eighthBack'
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
        <div className={styles.progressTrack} aria-hidden="true">
          <div ref={progressBarRef} className={styles.progressFill} />
        </div>
      </main>
    </div>
  );
}
