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
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Maps normalized scroll progress [0, 1] across all six keepsakes:
 * 1. Crimson ribbon unwraps, spirals bottom-to-top around box, and exits (0.006 -> 0.066)
 * 2. Kraft box lid untucks and opens backward revealing the stacked keepsakes (0.052 -> 0.104)
 * 3. 1st pamphlet (Trikala): lifts, unfolds with crimson clasp ribbon, pans to read, flies off (0.115 -> 0.285)
 * 4. 2nd pamphlet (Two Points): lifts, turns 180 deg via crimson ribbon, flies off (0.285 -> 0.420)
 * 5. 3rd pamphlet (Flute): lifts, wipes front->back via peacock feather, flies off (0.420 -> 0.555)
 * 6. 4th pamphlet (Devi): lifts, unrolls 4 inward panels, reveals "Sarga" via ribbon sweep, flies off (0.555 -> 0.725)
 * 7. 5th pamphlet (Threshold / Bindi): lifts, turns 180 deg via crimson ribbon, flies off (0.725 -> 0.860)
 * 8. 6th pamphlet (Face / Eye): lifts, wipes front->back via peacock feather, flies off (0.860 -> 0.996)
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const p = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;

  const ribbonUnwrapProgress = smoothstep((p - 0.006) / 0.06);
  const boxOpenProgress = smoothstep((p - 0.052) / 0.052);

  const pamphletLiftProgress = clamp((p - 0.115) / 0.033, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.158) / 0.064, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.168) / 0.04);
  const pamphletReadPanProgress = smoothstep((p - 0.214) / 0.038);
  const pamphletFlyOffProgress = clamp((p - 0.262) / 0.023, 0, 1);

  const secondLiftProgress = clamp((p - 0.285) / 0.033, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.338) / 0.038);
  const secondFlyOffProgress = clamp((p - 0.4) / 0.02, 0, 1);

  const thirdLiftProgress = clamp((p - 0.42) / 0.033, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.473) / 0.038);
  const thirdFlyOffProgress = clamp((p - 0.535) / 0.02, 0, 1);

  const fourthLiftProgress = clamp((p - 0.555) / 0.032, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.605) / 0.038);
  const fourthReadPanProgress = smoothstep((p - 0.648) / 0.026);
  const sargaRevealProgress = smoothstep((p - 0.674) / 0.024);
  const fourthFlyOffProgress = clamp((p - 0.704) / 0.021, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.725) / 0.033, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.778) / 0.038);
  const fifthCardFlyOffProgress = clamp((p - 0.84) / 0.02, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.86) / 0.034, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.914) / 0.038);
  const sixthCardFlyOffProgress = clamp((p - 0.978) / 0.018, 0, 1);

  const dimFirst =
    smoothstep((p - 0.125) / 0.024) * (1 - smoothstep((p - 0.258) / 0.024));
  const dimSecond =
    smoothstep((p - 0.295) / 0.024) * (1 - smoothstep((p - 0.396) / 0.022));
  const dimThird =
    smoothstep((p - 0.43) / 0.024) * (1 - smoothstep((p - 0.531) / 0.022));
  const dimFourth =
    smoothstep((p - 0.565) / 0.024) * (1 - smoothstep((p - 0.7) / 0.022));
  const dimFifth =
    smoothstep((p - 0.735) / 0.024) * (1 - smoothstep((p - 0.836) / 0.022));
  const dimSixth =
    smoothstep((p - 0.87) / 0.024) * (1 - smoothstep((p - 0.974) / 0.02));

  const backdropDim =
    Math.max(dimFirst, dimSecond, dimThird, dimFourth, dimFifth, dimSixth) *
    0.66;

  const isReadingCover = p >= 0.144 && p < 0.168;
  const isReadingLetter = p >= 0.21 && p < 0.262;
  const isReadingSecondFront = p >= 0.314 && p < 0.338;
  const isReadingSecondBack = p >= 0.372 && p < 0.4;
  const isReadingThirdFront = p >= 0.449 && p < 0.473;
  const isReadingThirdBack = p >= 0.507 && p < 0.535;
  const isReadingFourthCover = p >= 0.583 && p < 0.605;
  const isReadingFourthLetter = p >= 0.645 && p < 0.704;
  const isReadingFifthFront = p >= 0.754 && p < 0.778;
  const isReadingFifthBack = p >= 0.812 && p < 0.84;
  const isReadingSixthFront = p >= 0.89 && p < 0.914;
  const isReadingSixthBack = p >= 0.948 && p < 0.978;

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
      isReadingSixthBack,
    isFlownOff: p >= 0.992,
  };
}
