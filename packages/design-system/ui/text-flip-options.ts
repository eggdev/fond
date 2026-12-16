export type TextFlipOptions = {
  /** Tells two flips in one view apart. */
  readonly key?: string;
  /** The fixed text before the word. */
  readonly prefix: string;
  readonly words: ReadonlyArray<string>;
  /** Milliseconds from one swap to the next. The default is 2000. */
  readonly interval?: number;
  /** Keeps the first word still. Web reads `prefers-reduced-motion`; native reads the theme. */
  readonly reducedMotion?: boolean;
  readonly className?: string;
  readonly wordClassName?: string;
};
