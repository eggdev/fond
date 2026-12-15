export type LogoTraceLoaderOptions = {
  /** Tells two loaders in one view apart. */
  readonly key?: string | undefined;
  /** True while loading; false closes the outline and shows the logo. */
  readonly loading: boolean;
  /** The side of the square, 88 by default. */
  readonly size?: number | undefined;
  /** Web only: an extra class on the loader. */
  readonly className?: string | undefined;
};
