import * as SvgTraceLength from '@repo/design-system/ui/svg-trace-length';
import * as SvgTracePaths from '@repo/design-system/ui/svg-trace-paths';

/** A CSS cubic-bezier easing: the two control points. */
export type Bezier = readonly [number, number, number, number];

/** One stroke of a trace: it starts `delay` seconds in and takes `duration` seconds to draw. */
export type TraceStroke = {
  readonly d: string;
  readonly delay: number;
  readonly duration: number;
  readonly ease: Bezier;
};

export const SIGNATURE_EASE: Bezier = [0.2, 0.2, 0.8, 0.9];
const HELLO_SWASH_EASE: Bezier = [0.45, 0, 0.55, 1];
const HELLO_WRITE_EASE: Bezier = [0.3, 0.5, 0.3, 1];
const LOGO_CLOSE_EASE: Bezier = [0.2, 0.8, 0.2, 1];
/** CSS `ease-out`. */
const FADE_EASE: Bezier = [0, 0, 0.58, 1];

export const cssEasing = (ease: Bezier) => `cubic-bezier(${ease.join(', ')})`;
/** Seconds as CSS writes them, without float noise: `0.72s`. */
export const cssSeconds = (seconds: number) => `${Number(seconds.toFixed(3))}s`;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** One axis of a cubic-bezier from (0, 0) to (1, 1), at curve parameter `s`. */
const coordinate = (a: number, b: number, s: number) =>
  3 * a * (1 - s) ** 2 * s + 3 * b * (1 - s) * s ** 2 + s ** 3;

/** The eased value of a cubic-bezier at `t` (0..1), as CSS computes it. */
export function easeAt(ease: Bezier, t: number): number {
  const x = clamp(t);
  if (x === 0 || x === 1) {
    return x;
  }
  const [x1, y1, x2, y2] = ease;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (coordinate(x1, x2, middle) < x) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return coordinate(y1, y2, (low + high) / 2);
}

/** The strokes of the signature: each one draws after the one before it, `gap` seconds apart. */
export const signatureStrokes = (
  paths: ReadonlyArray<string>,
  duration: number,
  gap: number,
): ReadonlyArray<TraceStroke> =>
  paths.map((d, index) => ({ d, delay: index * (duration + gap), duration, ease: SIGNATURE_EASE }));

/** The greeting: the swash and h take `duration`, then "ello" starts at 80% of it and takes 2.1 times as long. */
export const helloStrokes = (duration: number): ReadonlyArray<TraceStroke> => [
  { d: SvgTracePaths.HELLO_PATHS[0] ?? '', delay: 0, duration, ease: HELLO_SWASH_EASE },
  {
    d: SvgTracePaths.HELLO_PATHS[1] ?? '',
    delay: duration * 0.8,
    duration: duration * 2.1,
    ease: HELLO_WRITE_EASE,
  },
];

/** Seconds until every stroke is drawn. */
export function traceSeconds(strokes: ReadonlyArray<TraceStroke>) {
  let last = 0;
  for (const stroke of strokes) {
    last = Math.max(last, stroke.delay + stroke.duration);
  }
  return last;
}

/** How much of a stroke is drawn `elapsedMs` after the trace began: 0 before its delay, 1 after it ends. */
export const strokeProgress = (stroke: TraceStroke, elapsedMs: number) =>
  easeAt(stroke.ease, (elapsedMs / 1000 - stroke.delay) / stroke.duration);

/** What native sets on a path to draw `stroke` at `elapsedMs`: a dash as long as the path, slid into view. */
export function nativeStroke(stroke: TraceStroke, elapsedMs: number) {
  const length = SvgTraceLength.cachedPathLength(stroke.d);
  const progress = strokeProgress(stroke, elapsedMs);
  return {
    d: stroke.d,
    dasharray: [length, length] as const,
    dashoffset: length * (1 - progress),
    visible: progress > 0,
  };
}

const LOGO_LOOP_MS = 1200;
export const LOGO_CLOSE_MS = 440;
export const LOGO_FADE_MS = 360;
/** The share of the outline the running arc covers. */
const LOGO_ARC = 0.18;

type LogoTracePhase = 'loop' | 'closingOutline' | 'fadingFill' | 'done';

export type LogoFrame = {
  readonly phase: LogoTracePhase;
  /** The lit share of the outline, 0..1; the rest is gap. */
  readonly dash: number;
  /** Where the dash starts, as a share of the outline (negative runs it forward). */
  readonly offset: number;
  /** How far the logo has faded in, 0..1. */
  readonly fill: number;
};

/**
 * The loader `elapsedMs` after it started: the arc runs one lap every 1.2 s while `loading`; once
 * it is false the outline closes over 440 ms, then the logo fades in over 360 ms.
 */
export function logoFrame(loading: boolean, elapsedMs: number): LogoFrame {
  if (loading) {
    return {
      phase: 'loop',
      dash: LOGO_ARC,
      offset: -((elapsedMs % LOGO_LOOP_MS) / LOGO_LOOP_MS),
      fill: 0,
    };
  }
  if (elapsedMs < LOGO_CLOSE_MS) {
    const closed = easeAt(LOGO_CLOSE_EASE, elapsedMs / LOGO_CLOSE_MS);
    return {
      phase: 'closingOutline',
      dash: LOGO_ARC + (1 - LOGO_ARC) * closed,
      offset: 0,
      fill: 0,
    };
  }
  const phase = elapsedMs >= LOGO_CLOSE_MS + LOGO_FADE_MS ? 'done' : 'fadingFill';
  return {
    phase,
    dash: 1,
    offset: 0,
    fill: easeAt(FADE_EASE, (elapsedMs - LOGO_CLOSE_MS) / LOGO_FADE_MS),
  };
}

/** True once the loader has nothing left to animate. */
export const logoSettled = (loading: boolean, elapsedMs: number) =>
  !loading && elapsedMs >= LOGO_CLOSE_MS + LOGO_FADE_MS;
