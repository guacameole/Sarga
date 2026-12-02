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
  ninthCardLiftProgress: number;
  ninthCardRipProgress: number;
  ninthCardFlyOffProgress: number;
  tenthCardJourneyProgress: number;
  tenthRibbonTryProgress: number;
  tenthChakraProgress: number;
  tenthReadPanProgress: number;
  tenthFinaleSettleProgress: number;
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
  isReadingNinthFront: boolean;
  isReadingNinthBack: boolean;
  isReadingTenthCover: boolean;
  isTenthRibbonTrying: boolean;
  isTenthChakraOpening: boolean;
  isReadingTenthLetter: boolean;
  isReading: boolean;
  isFlownOff: boolean;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Maps normalized scroll progress [0, 1] across all ten keepsakes:
 * 1. Crimson ribbon unwraps, spirals around box, exits (0.004 -> 0.036)
 * 2. Kraft box lid untucks and opens backward (0.030 -> 0.062)
 * 3. 1st (Trikala): lifts, unfolds with crimson ribbon, pans, flies off (0.072 -> 0.168)
 * 4. 2nd (Two Points): lifts, turns 180 deg via Golden Sutra Thread, flies off (0.168 -> 0.248)
 * 5. 3rd (Flute): lifts, wipes front->back via peacock feather, flies off (0.248 -> 0.328)
 * 6. 4th (Devi): lifts, unfolds inward bi-fold + gate doors, reveals Sarga via Diya flame, flies off (0.328 -> 0.428)
 * 7. 5th (Threshold / Bindi): lifts, opens Kumkum Bindu Lotus iris aperture, flies off (0.428 -> 0.508)
 * 8. 6th (Face / Eye): lifts, slow almond eye blink into 9-line poem, flies off (0.508 -> 0.588)
 * 9. 7th (Temple Dusk): lifts, dusk amber silk veil light-wash into 8-line poem, flies off (0.588 -> 0.668)
 * 10. 8th (Leg): lifts, ghungroo anklet + parting make-room veil into 9-line poem, flies off (0.668 -> 0.748)
 * 11. 9th (Lotus): lifts, rips down the lotus stem peeling cotton edges into 7-line poem, flies off (0.748 -> 0.836)
 * 12. 10th Finale (Darshan): flies far out with camera following into starlight, crimson ribbon tries twice & fails,
 *     radiant Chakra descends & bursts open with golden light revealing the 4-panel promise letter (0.836 -> 1.000)
 */
export function computeScrollStage(rawProgress: number): ScrollStageState {
  const p = Number.isFinite(rawProgress) ? clamp(rawProgress, 0, 1) : 0;

  const ribbonUnwrapProgress = smoothstep((p - 0.004) / 0.032);
  const boxOpenProgress = smoothstep((p - 0.03) / 0.032);

  const pamphletLiftProgress = clamp((p - 0.072) / 0.018, 0, 1);
  const ribbonGuideProgress = clamp((p - 0.098) / 0.038, 0, 1);
  const pamphletUnfoldProgress = smoothstep((p - 0.104) / 0.022);
  const pamphletReadPanProgress = smoothstep((p - 0.13) / 0.02);
  const pamphletFlyOffProgress = clamp((p - 0.154) / 0.014, 0, 1);

  const secondLiftProgress = clamp((p - 0.168) / 0.018, 0, 1);
  const secondFlipProgress = smoothstep((p - 0.2) / 0.022);
  const secondFlyOffProgress = clamp((p - 0.236) / 0.012, 0, 1);

  const thirdLiftProgress = clamp((p - 0.248) / 0.018, 0, 1);
  const thirdWipeProgress = smoothstep((p - 0.28) / 0.022);
  const thirdFlyOffProgress = clamp((p - 0.316) / 0.012, 0, 1);

  const fourthLiftProgress = clamp((p - 0.328) / 0.018, 0, 1);
  const fourthUnfoldProgress = smoothstep((p - 0.36) / 0.022);
  const fourthReadPanProgress = smoothstep((p - 0.384) / 0.014);
  const sargaRevealProgress = smoothstep((p - 0.4) / 0.014);
  const fourthFlyOffProgress = clamp((p - 0.416) / 0.012, 0, 1);

  const fifthCardLiftProgress = clamp((p - 0.428) / 0.018, 0, 1);
  const fifthCardFlipProgress = smoothstep((p - 0.46) / 0.022);
  const fifthCardFlyOffProgress = clamp((p - 0.496) / 0.012, 0, 1);

  const sixthCardLiftProgress = clamp((p - 0.508) / 0.018, 0, 1);
  const sixthCardWipeProgress = smoothstep((p - 0.54) / 0.022);
  const sixthCardFlyOffProgress = clamp((p - 0.576) / 0.012, 0, 1);

  const seventhCardLiftProgress = clamp((p - 0.588) / 0.018, 0, 1);
  const seventhCardVeilProgress = smoothstep((p - 0.62) / 0.022);
  const seventhCardFlyOffProgress = clamp((p - 0.656) / 0.012, 0, 1);

  const eighthCardLiftProgress = clamp((p - 0.668) / 0.018, 0, 1);
  const eighthCardPartProgress = smoothstep((p - 0.7) / 0.022);
  const eighthCardFlyOffProgress = clamp((p - 0.736) / 0.012, 0, 1);

  const ninthCardLiftProgress = clamp((p - 0.748) / 0.02, 0, 1);
  const ninthCardRipProgress = smoothstep((p - 0.782) / 0.028);
  const ninthCardFlyOffProgress = clamp((p - 0.824) / 0.012, 0, 1);

  const tenthCardJourneyProgress = smoothstep((p - 0.836) / 0.044);
  const tenthRibbonTryProgress = clamp((p - 0.882) / 0.036, 0, 1);
  const tenthChakraProgress = smoothstep((p - 0.918) / 0.034);
  const tenthReadPanProgress = smoothstep((p - 0.954) / 0.03);
  const tenthFinaleSettleProgress = smoothstep((p - 0.986) / 0.014);

  const dim1 =
    smoothstep((p - 0.08) / 0.012) * (1 - smoothstep((p - 0.152) / 0.012));
  const dim2 =
    smoothstep((p - 0.176) / 0.012) * (1 - smoothstep((p - 0.232) / 0.012));
  const dim3 =
    smoothstep((p - 0.256) / 0.012) * (1 - smoothstep((p - 0.312) / 0.012));
  const dim4 =
    smoothstep((p - 0.336) / 0.012) * (1 - smoothstep((p - 0.412) / 0.012));
  const dim5 =
    smoothstep((p - 0.436) / 0.012) * (1 - smoothstep((p - 0.492) / 0.012));
  const dim6 =
    smoothstep((p - 0.516) / 0.012) * (1 - smoothstep((p - 0.572) / 0.012));
  const dim7 =
    smoothstep((p - 0.596) / 0.012) * (1 - smoothstep((p - 0.652) / 0.012));
  const dim8 =
    smoothstep((p - 0.676) / 0.012) * (1 - smoothstep((p - 0.732) / 0.012));
  const dim9 =
    smoothstep((p - 0.756) / 0.012) * (1 - smoothstep((p - 0.82) / 0.012));
  const dim10 =
    smoothstep((p - 0.948) / 0.01) * (1 - smoothstep((p - 0.984) / 0.01));

  const backdropDim = Math.max(
    Math.max(dim1, dim2, dim3, dim4, dim5, dim6, dim7, dim8, dim9) * 0.66,
    dim10 * 0.4
  );

  const isReadingCover = p >= 0.09 && p < 0.104;
  const isReadingLetter = p >= 0.128 && p < 0.154;
  const isReadingSecondFront = p >= 0.186 && p < 0.2;
  const isReadingSecondBack = p >= 0.222 && p < 0.236;
  const isReadingThirdFront = p >= 0.266 && p < 0.28;
  const isReadingThirdBack = p >= 0.302 && p < 0.316;
  const isReadingFourthCover = p >= 0.346 && p < 0.36;
  const isReadingFourthLetter = p >= 0.382 && p < 0.416;
  const isReadingFifthFront = p >= 0.446 && p < 0.46;
  const isReadingFifthBack = p >= 0.482 && p < 0.496;
  const isReadingSixthFront = p >= 0.526 && p < 0.54;
  const isReadingSixthBack = p >= 0.562 && p < 0.576;
  const isReadingSeventhFront = p >= 0.606 && p < 0.62;
  const isReadingSeventhBack = p >= 0.642 && p < 0.656;
  const isReadingEighthFront = p >= 0.686 && p < 0.7;
  const isReadingEighthBack = p >= 0.722 && p < 0.736;
  const isReadingNinthFront = p >= 0.768 && p < 0.782;
  const isReadingNinthBack = p >= 0.81 && p < 0.824;
  const isReadingTenthCover = p >= 0.874 && p < 0.882;
  const isTenthRibbonTrying = p >= 0.882 && p < 0.918;
  const isTenthChakraOpening = p >= 0.918 && p < 0.952;
  const isReadingTenthLetter = p >= 0.952 && p < 0.994;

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
    ninthCardLiftProgress,
    ninthCardRipProgress,
    ninthCardFlyOffProgress,
    tenthCardJourneyProgress,
    tenthRibbonTryProgress,
    tenthChakraProgress,
    tenthReadPanProgress,
    tenthFinaleSettleProgress,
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
    isReadingNinthFront,
    isReadingNinthBack,
    isReadingTenthCover,
    isTenthRibbonTrying,
    isTenthChakraOpening,
    isReadingTenthLetter,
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
      isReadingEighthBack ||
      isReadingNinthFront ||
      isReadingNinthBack ||
      isReadingTenthCover ||
      isReadingTenthLetter,
    isFlownOff: p >= 0.994,
  };
}
