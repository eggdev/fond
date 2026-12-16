export type ScrambleTextOptions = {
  /** Tells two scrambles in one view apart. */
  readonly key?: string;
  /** Mounting, and every change of `text`, scrambles it out of noise one character at a time. */
  readonly text: string;
  /** Skips the scramble. Web reads `prefers-reduced-motion`; native reads the theme. */
  readonly reducedMotion?: boolean;
  readonly className?: string;
};
