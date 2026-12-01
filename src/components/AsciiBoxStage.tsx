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
  | 'seventhBack';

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
      return '[ scroll to shade ]';
    case 'seventhFront':
      return '[ scroll to unveil ]';
    case 'fourthCover':
      return '[ scroll to unroll ]';
    case 'secondBack':
    case 'thirdBack':
    case 'fifthBack':
    case 'sixthBack':
    case 'seventhBack':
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

      const nextFocus: ReadingFocus = stage.isReadingSeventhBack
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
    let targetRatio = 0.095;
    if (current >= 0.988) {
      targetRatio = 0;
    } else if (current >= 0.95) {
      targetRatio = 0.996;
    } else if (current >= 0.892) {
      targetRatio = 0.963;
    } else if (current >= 0.824) {
      targetRatio = 0.904;
    } else if (current >= 0.772) {
      targetRatio = 0.835;
    } else if (current >= 0.706) {
      targetRatio = 0.782;
    } else if (current >= 0.654) {
      targetRatio = 0.717;
    } else if (current >= 0.56) {
      targetRatio = 0.664;
    } else if (current >= 0.506) {
      targetRatio = 0.585;
    } else if (current >= 0.442) {
      targetRatio = 0.516;
    } else if (current >= 0.39) {
      targetRatio = 0.453;
    } else if (current >= 0.324) {
      targetRatio = 0.4;
    } else if (current >= 0.272) {
      targetRatio = 0.335;
    } else if (current >= 0.182) {
      targetRatio = 0.282;
    } else if (current >= 0.126) {
      targetRatio = 0.184;
    } else if (current >= 0.09) {
      targetRatio = 0.136;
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
            {readingFocus === 'seventhBack'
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
