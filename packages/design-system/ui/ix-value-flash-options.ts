export type IxFlashDirection = 'up' | 'down';

export type IxValueFlashOptions = {
  /** Tells two instances in one view apart. */
  readonly key: string;
  readonly value: number;
  readonly format?: ((value: number) => string) | undefined;
  readonly label?: string | undefined;
  readonly hold?: number | undefined;
  readonly announceAfter?: number | undefined;
  /** A positive result flashes up, a negative one down, zero not at all. */
  readonly compare?: ((next: number, previous: number) => number) | undefined;
  readonly className?: string | undefined;
};
