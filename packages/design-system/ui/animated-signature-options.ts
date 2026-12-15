export type AnimatedSignatureOptions = {
  /** Tells two signatures in one view apart. */
  readonly key?: string | undefined;
  /** SVG path data, one entry per stroke; the strokes draw one after the other. */
  readonly paths?: ReadonlyArray<string> | undefined;
  readonly viewBox?: string | undefined;
  /** Seconds one stroke takes to draw. */
  readonly duration?: number | undefined;
  /** Seconds between the end of one stroke and the start of the next. */
  readonly gap?: number | undefined;
  readonly strokeWidth?: number | undefined;
  /** The accessible name of the drawing. */
  readonly label?: string | undefined;
  /** Change this to draw again. */
  readonly replay?: number | undefined;
  /** Web only: an extra class on the drawing. */
  readonly className?: string | undefined;
};
