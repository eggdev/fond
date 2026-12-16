export type AppleHelloOptions = {
  /** Tells two greetings in one view apart. */
  readonly key?: string | undefined;
  /** Change this to draw again. */
  readonly replay?: number | undefined;
  /** Seconds the swash and the h take; the rest takes about twice as long. */
  readonly duration?: number | undefined;
  /** The accessible name of the drawing, "hello" by default. */
  readonly label?: string | undefined;
  /** Web only: an extra class on the drawing. */
  readonly className?: string | undefined;
};
