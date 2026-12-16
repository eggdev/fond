import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const swipeActionSlotSchema = Schema.Literals([
  'leadingPrimary',
  'leadingSecondary',
  'trailingPrimary',
  'trailingSecondary',
]);
export type SwipeActionSlot = typeof swipeActionSlotSchema.Type;

export const swipeVisualStageSchema = Schema.Literals([
  'idle',
  'previewLeading',
  'previewTrailing',
  'leadingPrimary',
  'leadingSecondary',
  'trailingPrimary',
  'trailingSecondary',
]);
export type SwipeVisualStage = typeof swipeVisualStageSchema.Type;

export type SwipeActionTone = 'accent' | 'success' | 'warning' | 'danger';

export type SwipeRowCapabilities = {
  readonly hasLeadingPrimary: boolean;
  readonly hasLeadingSecondary: boolean;
  readonly hasTrailingPrimary: boolean;
  readonly hasTrailingSecondary: boolean;
};

/** Horizontal movement (pt) before Pan locks the row. */
export const swipePanThreshold = 8;
/** Horizontal-to-vertical ratio required so diagonal scrolling never hijacks a row. */
export const swipeHorizontalRatio = 1.45;
/** Left screen-edge zone (pt) reserved for iOS interactive swipe-back. */
export const swipeEdgeGuard = 24;
/** Distance (pt) to arm Stage 1 (short swipe). */
export const swipeShortThreshold = 68;
/** Distance (pt) to arm Stage 2 (long swipe). */
export const swipeLongThreshold = 148;
/** Pull-back buffer (pt) below a threshold before an armed stage disarms. */
export const swipeHysteresis = 8;
/** Minimum distance (pt) for a high-velocity flick to trigger Stage 1. */
export const swipeFlickDistance = 32;
/** Forward velocity (pt/ms) required for a brisk flick to commit Stage 1. */
export const swipeFlickVelocity = 0.55;
/** Backward velocity (pt/ms) toward rest that triggers cancel projection. */
export const swipeCancelVelocity = 0.35;

/** Soft damping start and asymptotic extra travel for active edges. */
const softLimit = 168;
const extraTravel = 44;
const extraScale = 64;
/** Asymptotic resistance cap for dragging back onto a disabled opposite edge. */
const disabledCap = 18;
const disabledScale = 120;
/** Max initial spring velocity (pt/s) handed off to React Native's native driver. */
const maxSpringVelocity = 1200;

export const swipeRowMessage = UiSchema.TaggedEnum({
  Started: { stage: swipeVisualStageSchema },
  StageChanged: { stage: swipeVisualStageSchema },
  Released: {
    slot: Schema.NullOr(swipeActionSlotSchema),
    needsSettle: Schema.Boolean,
  },
  Cancelled: { needsSettle: Schema.Boolean },
  Settled: {},
});

export const swipeRowEvents = UiSchema.TaggedEnum({
  Triggered: { slot: swipeActionSlotSchema },
});

export const swipeRowSpec = {
  name: 'SwipeRow',
  props: Schema.Struct({
    hasLeadingPrimary: Schema.Boolean,
    hasLeadingSecondary: Schema.Boolean,
    hasTrailingPrimary: Schema.Boolean,
    hasTrailingSecondary: Schema.Boolean,
  }),
  model: Schema.Struct({
    scope: Schema.Number,
    stage: swipeVisualStageSchema,
    settling: Schema.Boolean,
  }),
  message: swipeRowMessage,
  events: swipeRowEvents,
} as const;

export type SwipeRowModel = typeof swipeRowSpec.model.Type;

export function initialSwipeRowModel(scope: number): SwipeRowModel {
  return { scope, stage: 'idle', settling: false };
}

/** Returns true only for an intentional horizontal swipe toward an enabled edge outside iOS back-edge. */
export function shouldClaimSwipeStart(
  dx: number,
  dy: number,
  x0: number,
  caps: SwipeRowCapabilities,
): boolean {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < swipePanThreshold || absX <= absY * swipeHorizontalRatio) {
    return false;
  }
  if (dx > 0) {
    return caps.hasLeadingPrimary && x0 >= swipeEdgeGuard;
  }
  if (dx < 0) {
    return caps.hasTrailingPrimary;
  }
  return false;
}

/** Applies 1:1 tracking up to softLimit and smooth hyperbolic rubber-banding past max travel or on disabled edges. */
export function applySwipeResistance(effectiveDx: number, caps: SwipeRowCapabilities): number {
  if (effectiveDx === 0) {
    return 0;
  }
  const sign = effectiveDx > 0 ? 1 : -1;
  const enabled = effectiveDx > 0 ? caps.hasLeadingPrimary : caps.hasTrailingPrimary;
  const abs = Math.abs(effectiveDx);
  if (!enabled) {
    return sign * disabledCap * (1 - 1 / (1 + abs / disabledScale));
  }
  if (abs <= softLimit) {
    return effectiveDx;
  }
  const overshoot = abs - softLimit;
  return sign * (softLimit + extraTravel * (1 - 1 / (1 + overshoot / extraScale)));
}

/** Resolves which dual-threshold stage is armed for a damped drag offset (with optional hysteresis from current stage). */
export function resolveArmedSwipeSlot(
  dragX: number,
  caps: SwipeRowCapabilities,
  currentStage: SwipeVisualStage = 'idle',
): SwipeActionSlot | null {
  if (dragX > 0) {
    const longMin =
      currentStage === 'leadingSecondary'
        ? swipeLongThreshold - swipeHysteresis
        : swipeLongThreshold;
    if (caps.hasLeadingSecondary && dragX >= longMin) {
      return 'leadingSecondary';
    }
    const shortMin =
      currentStage === 'leadingPrimary' || currentStage === 'leadingSecondary'
        ? swipeShortThreshold - swipeHysteresis
        : swipeShortThreshold;
    return caps.hasLeadingPrimary && dragX >= shortMin ? 'leadingPrimary' : null;
  }
  if (dragX < 0) {
    const longMin =
      currentStage === 'trailingSecondary'
        ? swipeLongThreshold - swipeHysteresis
        : swipeLongThreshold;
    if (caps.hasTrailingSecondary && dragX <= -longMin) {
      return 'trailingSecondary';
    }
    const shortMin =
      currentStage === 'trailingPrimary' || currentStage === 'trailingSecondary'
        ? swipeShortThreshold - swipeHysteresis
        : swipeShortThreshold;
    return caps.hasTrailingPrimary && dragX <= -shortMin ? 'trailingPrimary' : null;
  }
  return null;
}

/** Resolves the discrete visual stage shown in the tray; only changes when crossing zero or a threshold. */
export function resolveVisualStage(
  dragX: number,
  currentStage: SwipeVisualStage,
  caps: SwipeRowCapabilities,
): SwipeVisualStage {
  const armed = resolveArmedSwipeSlot(dragX, caps, currentStage);
  if (armed !== null) {
    return armed;
  }
  if (dragX > 0 && caps.hasLeadingPrimary) {
    return 'previewLeading';
  }
  if (dragX < 0 && caps.hasTrailingPrimary) {
    return 'previewTrailing';
  }
  return 'idle';
}

export function isArmedStage(stage: SwipeVisualStage): stage is SwipeActionSlot {
  return (
    stage === 'leadingPrimary' ||
    stage === 'leadingSecondary' ||
    stage === 'trailingPrimary' ||
    stage === 'trailingSecondary'
  );
}

/** Resolves which action commits on release, honoring reverse-flick cancellation, distance thresholds, and brisk forward flicks. */
export function resolveSwipeRelease(
  effectiveDx: number,
  vx: number,
  caps: SwipeRowCapabilities,
): SwipeActionSlot | null {
  const damped = applySwipeResistance(effectiveDx, caps);
  if (damped > 0 && vx <= -swipeCancelVelocity && damped + vx * 90 < swipeShortThreshold) {
    return null;
  }
  if (damped < 0 && vx >= swipeCancelVelocity && damped + vx * 90 > -swipeShortThreshold) {
    return null;
  }
  const byDistance = resolveArmedSwipeSlot(damped, caps);
  if (byDistance !== null) {
    return byDistance;
  }
  if (caps.hasLeadingPrimary && effectiveDx >= swipeFlickDistance && vx >= swipeFlickVelocity) {
    return 'leadingPrimary';
  }
  if (caps.hasTrailingPrimary && effectiveDx <= -swipeFlickDistance && vx <= -swipeFlickVelocity) {
    return 'trailingPrimary';
  }
  return null;
}

/** Smooth opacity/scale reveal curve for the tray icon before Stage 1 arms. */
export function trayRevealProgress(dragX: number): {
  readonly opacity: number;
  readonly scale: number;
} {
  const progress = Math.min(1, Math.max(0, Math.abs(dragX) / swipeShortThreshold));
  return {
    opacity: 0.3 + progress * 0.7,
    scale: 0.84 + progress * 0.16,
  };
}

/** Converts Pan gesture velocity (pt/ms) into clamped native-driver spring velocity (pt/s). */
export function clampSpringVelocity(vxPtPerMs: number): number {
  const ptPerSec = vxPtPerMs * 1000;
  return Math.max(-maxSpringVelocity, Math.min(maxSpringVelocity, ptPerSec));
}
