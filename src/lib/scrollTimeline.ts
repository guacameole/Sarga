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
  eighthCardLiftProgress: number;
  eighthCardPartProgress: number;
  eighthCardFlyOffProgress: number;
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
  isReadingEighthFront: boolean;
  isReadingEighthBack: boolean;
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Maps normalized scroll progress [0, 1] across all eight keepsakes:
 * 1. Crimson ribbon unwraps, spirals around box, exits (0.004 -> 0.048)
 * 2. Kraft box lid untucks and opens backward (0.038 -> 0.080)
 * 3. 1st (Trikala): lifts, unfolds with crimson ribbon, pans, flies off (0.090 -> 0.220)
 * 4. 2nd (Two Points): lifts, turns 180 deg via Golden Sutra Thread, flies off (0.220 -> 0.324)
 * 5. 3rd (Flute): lifts, wipes front->back via peacock feather, flies off (0.324 -> 0.428)
 * 6. 4th (Devi): lifts, unrolls 4 inward panels, reveals Sarga via Diya flame, flies off (0.428 -> 0.558)
 * 7. 5th (Threshold / Bindi): lifts, opens Kumkum Bindu Lotus iris aperture, flies off (0.558 -> 0.662)
 * 8. 6th (Face / Eye): lifts, slow almond eye blink into 9-line poem, flies off (0.662 -> 0.766)
 * 9. 7th (Temple Dusk): lifts, dusk amber silk veil light-wash into 8-line poem, flies off (0.766 -> 0.870)
 * 10. 8th (Leg / Gesture): lifts, ghungroo anklet + parting make-room veil into 9-line poem, clears (0.870 -> 0.995)
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const p = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;

  const ribbonUnwrapProgress = smoothstep((p - 0.004) / 0.044);
  const boxOpenProgress = smoothstep((p - 0.038) / 0.042);

  const pamphletLiftProgress = clamp((p - 0.09) / 0.024, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.124) / 0.048, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.13) / 0.03);
  const pamphletReadPanProgress = smoothstep((p - 0.164) / 0.03);
  const pamphletFlyOffProgress = clamp((p - 0.202) / 0.018, 0, 1);

  const secondLiftProgress = clamp((p - 0.22) / 0.024, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.26) / 0.028);
  const secondFlyOffProgress = clamp((p - 0.308) / 0.016, 0, 1);

  const thirdLiftProgress = clamp((p - 0.324) / 0.024, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.364) / 0.028);
  const thirdFlyOffProgress = clamp((p - 0.412) / 0.016, 0, 1);

  const fourthLiftProgress = clamp((p - 0.428) / 0.024, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.468) / 0.028);
  const fourthReadPanProgress = smoothstep((p - 0.5) / 0.018);
  const sargaRevealProgress = smoothstep((p - 0.52) / 0.018);
  const fourthFlyOffProgress = clamp((p - 0.542) / 0.016, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.558) / 0.024, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.598) / 0.028);
  const fifthCardFlyOffProgress = clamp((p - 0.646) / 0.016, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.662) / 0.024, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.702) / 0.028);
  const sixthCardFlyOffProgress = clamp((p - 0.75) / 0.016, 0, 1);

  const seventhCardLiftProgress = clamp((p - 0.766) / 0.024, 0, 1);
  const seventhCardVeilProgress = smoothstep((p - 0.806) / 0.028);
  const seventhCardFlyOffProgress = clamp((p - 0.854) / 0.016, 0, 1);

  const eighthCardLiftProgress = clamp((p - 0.87) / 0.026, 0, 1);
  const eighthCardPartProgress = smoothstep((p - 0.914) / 0.032);
  const eighthCardFlyOffProgress = clamp((p - 0.976) / 0.019, 0, 1);

  const dim1 =
    smoothstep((p - 0.098) / 0.016) * (1 - smoothstep((p - 0.198) / 0.016));
  const dim2 =
    smoothstep((p - 0.228) / 0.016) * (1 - smoothstep((p - 0.304) / 0.016));
  const dim3 =
    smoothstep((p - 0.332) / 0.016) * (1 - smoothstep((p - 0.408) / 0.016));
  const dim4 =
    smoothstep((p - 0.436) / 0.016) * (1 - smoothstep((p - 0.538) / 0.016));
  const dim5 =
    smoothstep((p - 0.566) / 0.016) * (1 - smoothstep((p - 0.642) / 0.016));
  const dim6 =
    smoothstep((p - 0.67) / 0.016) * (1 - smoothstep((p - 0.746) / 0.016));
  const dim7 =
    smoothstep((p - 0.774) / 0.016) * (1 - smoothstep((p - 0.85) / 0.016));
  const dim8 =
    smoothstep((p - 0.878) / 0.016) * (1 - smoothstep((p - 0.972) / 0.016));

  const backdropDim =
    Math.max(dim1, dim2, dim3, dim4, dim5, dim6, dim7, dim8) * 0.66;

  const isReadingCover = p >= 0.112 && p < 0.13;
  const isReadingLetter = p >= 0.162 && p < 0.202;
  const isReadingSecondFront = p >= 0.242 && p < 0.26;
  const isReadingSecondBack = p >= 0.288 && p < 0.308;
  const isReadingThirdFront = p >= 0.346 && p < 0.364;
  const isReadingThirdBack = p >= 0.392 && p < 0.412;
  const isReadingFourthCover = p >= 0.45 && p < 0.468;
  const isReadingFourthLetter = p >= 0.498 && p < 0.542;
  const isReadingFifthFront = p >= 0.58 && p < 0.598;
  const isReadingFifthBack = p >= 0.626 && p < 0.646;
  const isReadingSixthFront = p >= 0.684 && p < 0.702;
  const isReadingSixthBack = p >= 0.73 && p < 0.75;
  const isReadingSeventhFront = p >= 0.788 && p < 0.806;
  const isReadingSeventhBack = p >= 0.834 && p < 0.854;
  const isReadingEighthFront = p >= 0.894 && p < 0.914;
  const isReadingEighthBack = p >= 0.946 && p < 0.976;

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
    eighthCardLiftProgress,
    eighthCardPartProgress,
    eighthCardFlyOffProgress,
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
    isReadingEighthFront,
    isReadingEighthBack,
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
      isReadingSeventhBack ||
      isReadingEighthFront ||
      isReadingEighthBack,
    isFlownOff: p >= 0.992,
  };
}
