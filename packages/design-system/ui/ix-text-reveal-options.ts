export type TextRevealSplit = 'word' | 'character';

export type TextRevealUnit = {
  readonly key: string;
  readonly text: string;
  readonly index: number;
};

export type TextRevealGroup = {
  readonly key: string;
  readonly units: ReadonlyArray<TextRevealUnit>;
};

export type IxTextRevealOptions = {
  /** Tells two `IxTextReveal` instances in one view apart. */
  readonly key: string;
  readonly text: string;
  readonly by?: TextRevealSplit | undefined;
  readonly stagger?: number | undefined;
  readonly maxDuration?: number | undefined;
  readonly startOnView?: boolean | undefined;
  readonly play?: boolean | undefined;
  readonly once?: boolean | undefined;
  readonly amount?: number | undefined;
  readonly showReplay?: boolean | undefined;
  readonly replayLabel?: string | undefined;
  readonly reducedMotion?: boolean | undefined;
  readonly className?: string | undefined;
};
