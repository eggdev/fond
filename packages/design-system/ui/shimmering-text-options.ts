export type ShimmeringTextOptions = {
  /** Tells two shimmering texts in one view apart. */
  readonly key?: string;
  readonly text: string;
  /** Seconds between two neighbouring letters reaching their peak. */
  readonly stagger?: number;
  /** Seconds a letter takes to go from the base colour to the peak and back. */
  readonly rise?: number;
  /** Seconds of rest between two sweeps. */
  readonly pause?: number;
  /** Holds the letters still in the base colour. Web reads `prefers-reduced-motion`; native reads the theme. */
  readonly reducedMotion?: boolean;
  readonly className?: string;
};

/** The timing of the Linear showcase: about 63 ms between letters, a 0.66 s rise and fall, then a short rest. */
export const SHIMMER_STAGGER = 0.0626;
export const SHIMMER_RISE = 0.66;
export const SHIMMER_PAUSE = 0.18;

/** Seconds of one sweep, rest included, over `count` letters. */
export const shimmerCycle = (
  count: number,
  stagger: number = SHIMMER_STAGGER,
  rise: number = SHIMMER_RISE,
  pause: number = SHIMMER_PAUSE,
) => Math.max(0, count - 1) * stagger + rise + pause;

/** How bright the letter at `index` is at `phase`, 0 at the base color and 1 at the peak. */
export const shimmerIntensity = (index: number, phase: number, stagger: number, rise: number) => {
  const span = rise / stagger;
  const along = phase - index;
  return along < 0 || along > span ? 0 : 1 - Math.abs(along - span / 2) / (span / 2);
};
