export type IxReadingProgressOptions = {
  /** CSS selector for the content element whose height is measured (web). */
  readonly target?: string | undefined;
  /** CSS selector for the scrolling container (web; defaults to window). */
  readonly scroller?: string | undefined;
  /** Controlled 0..1 progress ratio (used on native or controlled web views). */
  readonly progress?: number | undefined;
  readonly steps?: number | undefined;
  readonly words?: number | undefined;
  readonly wordsPerMinute?: number | undefined;
  readonly label?: string | undefined;
  readonly doneLabel?: string | undefined;
  readonly className?: string | undefined;
  /** Tells two indicators in one view apart. */
  readonly key?: string | undefined;
};
