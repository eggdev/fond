import type { Gesture } from '@effect/ui-native/kit';
import { Animation, LayoutAnimation, Pan } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import type * as View from 'effect/ui/View';

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const WORKOUT_ROLL_TRANSITION = 'fond-workout-roll';

/**
 * Registers the shared spring layout transition used when rolling between
 * an overview surface and an active full-screen focus mode.
 */
export function registerWorkoutRollTransition(): void {
  LayoutAnimation.define(WORKOUT_ROLL_TRANSITION, {
    duration: 360,
    create: { type: 'spring', property: 'opacity', springDamping: 0.86 },
    update: { type: 'spring', springDamping: 0.86 },
    delete: { type: 'easeOut', property: 'opacity', duration: 180 },
  });
}

/** Attaches a native UI-thread scroll source name to a scroll container. */
export function scrollSource(name: string) {
  return Animation.source(name);
}

/**
 * Drives a subtle 60fps UI-thread depth recede on a preview header as the
 * underlying scroll view glides down.
 */
export function scrollDepthHeader(options: {
  readonly scrollName: string;
  readonly reducedMotion: boolean | undefined;
  readonly distance?: number;
}) {
  if (options.reducedMotion === true) {
    return Animation.style({ opacity: 1 }, Animation.immediate);
  }
  const dist = options.distance ?? 200;
  const scrollY = Animation.scroll(options.scrollName, 'y');
  return Animation.style(
    {
      opacity: Animation.interpolate(scrollY, [0, dist], [1, 0.3], 'clamp'),
      transform: [
        { scale: Animation.interpolate(scrollY, [0, dist], [1, 0.94], 'clamp') },
        { translateY: Animation.interpolate(scrollY, [0, dist], [0, 22], 'clamp') },
      ],
    },
    Animation.immediate,
  );
}

/**
 * Critically-damped spring entrance (transform + opacity only) for tactile
 * floating docks, stages, and step cards.
 */
export function springEnter(options: {
  readonly reducedMotion: boolean | undefined;
  readonly fromY?: number;
  readonly fromScale?: number;
  readonly fromOpacity?: number;
  readonly stiffness?: number;
  readonly damping?: number;
  readonly mass?: number;
}) {
  if (options.reducedMotion === true) {
    return Animation.style({ opacity: 1 }, Animation.immediate);
  }
  const fromTransform: { readonly translateY?: number; readonly scale?: number }[] = [];
  const toTransform: { readonly translateY?: number; readonly scale?: number }[] = [];
  if (options.fromY !== undefined) {
    fromTransform.push({ translateY: options.fromY });
    toTransform.push({ translateY: 0 });
  }
  if (options.fromScale !== undefined) {
    fromTransform.push({ scale: options.fromScale });
    toTransform.push({ scale: 1 });
  }
  const spring = Animation.spring({
    stiffness: options.stiffness ?? 330,
    damping: options.damping ?? 28,
    mass: options.mass ?? 0.85,
  });
  return Animation.style(
    {
      opacity: 1,
      ...(toTransform.length > 0 ? { transform: toTransform } : {}),
    },
    spring,
    {
      opacity: options.fromOpacity ?? 0,
      ...(fromTransform.length > 0 ? { transform: fromTransform } : {}),
    },
  );
}

/** Crisp cubic ease-out entrance for lightweight chrome bars. */
export function easeOutEnter(options: {
  readonly reducedMotion: boolean | undefined;
  readonly fromY?: number;
  readonly durationMs?: number;
}) {
  if (options.reducedMotion === true) {
    return Animation.style({ opacity: 1 }, Animation.immediate);
  }
  const y = options.fromY ?? -10;
  const timing = Animation.timing({
    duration: options.durationMs ?? 240,
    easing: easeOutCubic,
  });
  return Animation.style({ opacity: 1, transform: [{ translateY: 0 }] }, timing, {
    opacity: 0,
    transform: [{ translateY: y }],
  });
}

/**
 * Horizontal pan container for smooth 360° touch dragging on 3D stages without
 * fighting parent vertical scroll containers.
 */
export function orbitPan<M>(
  h: { readonly view: Native.ViewElement<M, never, Native.ViewEvents, 'view'> },
  options: {
    readonly onStart?: View.Handler<NoInfer<M>, Gesture> | undefined;
    readonly onMove?: View.Handler<NoInfer<M>, Gesture> | undefined;
    readonly onEnd?: View.Handler<NoInfer<M>, Gesture> | undefined;
    readonly onCancel?: View.Handler<NoInfer<M>, Gesture> | undefined;
  },
) {
  return Pan(h, {
    props: {
      axis: 'x',
      threshold: 4,
      cancelable: false,
      blockNative: true,
    },
    ...(options.onStart === undefined ? {} : { onStart: options.onStart }),
    ...(options.onMove === undefined ? {} : { onMove: options.onMove }),
    ...(options.onEnd === undefined ? {} : { onEnd: options.onEnd }),
    ...(options.onCancel === undefined ? {} : { onCancel: options.onCancel }),
  });
}
