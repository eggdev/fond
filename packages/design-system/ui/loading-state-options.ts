export type LoadingStateVariant = 'Drive' | 'Dots' | 'Orbit';

/**
 * A loader: a 3 x 3 grid of pixels in motion beside a shimmering label, and
 * the elapsed time when the caller passes it. The loader keeps no clock.
 */
export type LoadingStateOptions = {
  /** What is loading, such as `Reading files`; it is the spoken name too. */
  readonly label: string;
  readonly variant?: LoadingStateVariant | undefined;
  /** Seconds since the work began, from the caller's own clock: shown as `4.2s`, then `1m 5.0s`. Left out, no counter shows. */
  readonly elapsed?: number | undefined;
  readonly className?: string | undefined;
  /** Tells two loaders in one view apart. */
  readonly key?: string | undefined;
};
