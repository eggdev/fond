export type ScrollFadeItem = {
  readonly id: string;
  readonly label: string;
  /** The short mark in the round badge, such as two letters. */
  readonly badge?: string | undefined;
};

export type ScrollFadeListOptions = {
  /** Tells two lists in one view apart. */
  readonly key: string;
  readonly items: ReadonlyArray<ScrollFadeItem>;
  /** The tallest a fade grows, in px. 76 by default. */
  readonly fadeHeight?: number | undefined;
  /** The height of the scrolling area, in px. 256 by default. */
  readonly height?: number | undefined;
  /** The list's accessible name. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
