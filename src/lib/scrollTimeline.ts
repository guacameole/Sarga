import { clamp } from '@/lib/asciiRamp';

export interface ScrollStageState {
  scrollProgress: number;
  ribbonUnwrapProgress: number;
  boxOpenProgress: number;
  pamphletLiftProgress: number;
  ribbonGuideProgress: number;
  pamphletUnfoldProgress: number;
  pamphletReadPanProgress: number;
  pamphletFlyOffProgress: number;
  secondLiftProgress: number;
  secondFlipProgress: number;
  secondFlyOffProgress: number;
  thirdLiftProgress: number;
  thirdWipeProgress: number;
  thirdFlyOffProgress: number;
  fourthLiftProgress: number;
  fourthUnfoldProgress: number;
  fourthReadPanProgress: number;
  sargaRevealProgress: number;
  fourthFlyOffProgress: number;
  fifthCardLiftProgress: number;
  fifthCardFlipProgress: number;
  fifthCardFlyOffProgress: number;
  sixthCardLiftProgress: number;
  sixthCardWipeProgress: number;
  sixthCardFlyOffProgress: number;
  seventhCardLiftProgress: number;
  seventhCardVeilProgress: number;
  seventhCardFlyOffProgress: number;
  backdropDim: number;
  isReadingCover: boolean;
  isReadingLetter: boolean;
  isReadingSecondFront: boolean;
  isReadingSecondBack: boolean;
  isReadingThirdFront: boolean;
  isReadingThirdBack: boolean;
  isReadingFourthCover: boolean;
  isReadingFourthLetter: boolean;
  isReadingFifthFront: boolean;
  isReadingFifthBack: boolean;
  isReadingSixthFront: boolean;
  isReadingSixthBack: boolean;
  isReadingSeventhFront: boolean;
  isReadingSeventhBack: boolean;
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Maps normalized scroll progress [0, 1] across all seven keepsakes:
 * 1. Crimson ribbon unwraps, spirals bottom-to-top around box, and exits (0.005 -> 0.056)
 * 2. Kraft box lid untucks and opens backward revealing the stacked keepsakes (0.044 -> 0.090)
 * 3. 1st pamphlet (Trikala): lifts, unfolds with crimson clasp ribbon, pans to read, flies off (0.100 -> 0.246)
 * 4. 2nd pamphlet (Two Points): lifts, turns 180 deg via Golden Sutra Thread, flies off (0.246 -> 0.364)
 * 5. 3rd pamphlet (Flute): lifts, wipes front->back via peacock feather, flies off (0.364 -> 0.482)
 * 6. 4th pamphlet (Devi): lifts, unrolls 4 inward panels, reveals "Sarga" via Diya flame, flies off (0.482 -> 0.628)
 * 7. 5th pamphlet (Threshold / Bindi): lifts, opens Kumkum Bindu Lotus iris aperture, flies off (0.628 -> 0.746)
 * 8. 6th pamphlet (Face / Eye): lifts, cross-hatch shades via Artist Pencil + Parijat, flies off (0.746 -> 0.864)
 * 9. 7th pamphlet (Temple Dusk / Carved): lifts, unveils via dusk amber light-wash & silk veil, flies off (0.864 -> 0.995)
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const p = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;

  const ribbonUnwrapProgress = smoothstep((p - 0.005) / 0.051);
  const boxOpenProgress = smoothstep((p - 0.044) / 0.046);

  const pamphletLiftProgress = clamp((p - 0.1) / 0.028, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.138) / 0.056, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.146) / 0.034);
  const pamphletReadPanProgress = smoothstep((p - 0.184) / 0.034);
  const pamphletFlyOffProgress = clamp((p - 0.226) / 0.02, 0, 1);

  const secondLiftProgress = clamp((p - 0.246) / 0.028, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.292) / 0.032);
  const secondFlyOffProgress = clamp((p - 0.346) / 0.018, 0, 1);

  const thirdLiftProgress = clamp((p - 0.364) / 0.028, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.41) / 0.032);
  const thirdFlyOffProgress = clamp((p - 0.464) / 0.018, 0, 1);

  const fourthLiftProgress = clamp((p - 0.482) / 0.028, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.526) / 0.032);
  const fourthReadPanProgress = smoothstep((p - 0.562) / 0.022);
  const sargaRevealProgress = smoothstep((p - 0.586) / 0.02);
  const fourthFlyOffProgress = clamp((p - 0.61) / 0.018, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.628) / 0.028, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.674) / 0.032);
  const fifthCardFlyOffProgress = clamp((p - 0.728) / 0.018, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.746) / 0.028, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.792) / 0.032);
  const sixthCardFlyOffProgress = clamp((p - 0.846) / 0.018, 0, 1);

  const seventhCardLiftProgress = clamp((p - 0.864) / 0.03, 0, 1);
  const seventhCardVeilProgress = smoothstep((p - 0.916) / 0.034);
  const seventhCardFlyOffProgress = clamp((p - 0.976) / 0.019, 0, 1);

  const dimFirst =
    smoothstep((p - 0.11) / 0.02) * (1 - smoothstep((p - 0.222) / 0.02));
  const dimSecond =
    smoothstep((p - 0.256) / 0.02) * (1 - smoothstep((p - 0.342) / 0.018));
  const dimThird =
    smoothstep((p - 0.374) / 0.02) * (1 - smoothstep((p - 0.46) / 0.018));
  const dimFourth =
    smoothstep((p - 0.492) / 0.02) * (1 - smoothstep((p - 0.606) / 0.018));
  const dimFifth =
    smoothstep((p - 0.638) / 0.02) * (1 - smoothstep((p - 0.724) / 0.018));
  const dimSixth =
    smoothstep((p - 0.756) / 0.02) * (1 - smoothstep((p - 0.842) / 0.018));
  const dimSeventh =
    smoothstep((p - 0.874) / 0.02) * (1 - smoothstep((p - 0.972) / 0.018));

  const backdropDim =
    Math.max(
      dimFirst,
      dimSecond,
      dimThird,
      dimFourth,
      dimFifth,
      dimSixth,
      dimSeventh
    ) * 0.66;

  const isReadingCover = p >= 0.126 && p < 0.146;
  const isReadingLetter = p >= 0.182 && p < 0.226;
  const isReadingSecondFront = p >= 0.272 && p < 0.292;
  const isReadingSecondBack = p >= 0.324 && p < 0.346;
  const isReadingThirdFront = p >= 0.39 && p < 0.41;
  const isReadingThirdBack = p >= 0.442 && p < 0.464;
  const isReadingFourthCover = p >= 0.506 && p < 0.526;
  const isReadingFourthLetter = p >= 0.56 && p < 0.61;
  const isReadingFifthFront = p >= 0.654 && p < 0.674;
  const isReadingFifthBack = p >= 0.706 && p < 0.728;
  const isReadingSixthFront = p >= 0.772 && p < 0.792;
  const isReadingSixthBack = p >= 0.824 && p < 0.846;
  const isReadingSeventhFront = p >= 0.892 && p < 0.916;
  const isReadingSeventhBack = p >= 0.95 && p < 0.976;

  return {
    scrollProgress: p,
    ribbonUnwrapProgress,
    boxOpenProgress,
    pamphletLiftProgress,
    ribbonGuideProgress,
    pamphletUnfoldProgress,
    pamphletReadPanProgress,
    pamphletFlyOffProgress,
    secondLiftProgress,
    secondFlipProgress,
    secondFlyOffProgress,
    thirdLiftProgress,
    thirdWipeProgress,
    thirdFlyOffProgress,
    fourthLiftProgress,
    fourthUnfoldProgress,
    fourthReadPanProgress,
    sargaRevealProgress,
    fourthFlyOffProgress,
    fifthCardLiftProgress,
    fifthCardFlipProgress,
    fifthCardFlyOffProgress,
    sixthCardLiftProgress,
    sixthCardWipeProgress,
    sixthCardFlyOffProgress,
    seventhCardLiftProgress,
    seventhCardVeilProgress,
    seventhCardFlyOffProgress,
    backdropDim,
    isReadingCover,
    isReadingLetter,
    isReadingSecondFront,
    isReadingSecondBack,
    isReadingThirdFront,
    isReadingThirdBack,
    isReadingFourthCover,
    isReadingFourthLetter,
    isReadingFifthFront,
    isReadingFifthBack,
    isReadingSixthFront,
    isReadingSixthBack,
    isReadingSeventhFront,
    isReadingSeventhBack,
    isReading:
      isReadingCover ||
      isReadingLetter ||
      isReadingSecondFront ||
      isReadingSecondBack ||
      isReadingThirdFront ||
      isReadingThirdBack ||
      isReadingFourthCover ||
      isReadingFourthLetter ||
      isReadingFifthFront ||
      isReadingFifthBack ||
      isReadingSixthFront ||
      isReadingSixthBack ||
      isReadingSeventhFront ||
      isReadingSeventhBack,
    isFlownOff: p >= 0.992,
  };
}
