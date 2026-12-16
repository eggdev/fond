/**
 * The options of `RollingNumber`: a number whose digits roll to their new
 * value. It takes the type of the text around it. Web and native take the same shape.
 */
export type RollingNumberOptions = {
  /** Tells two rolling numbers in one parent apart. */
  readonly key: string;
  /** The number already formatted, such as `$18,420.55` or `80%`. */
  readonly text: string;
  readonly className?: string | undefined;
};
