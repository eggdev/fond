export type IxMarqueeDirection = 'left' | 'right';

export type IxLogoMarqueeItemOption = {
  readonly id: string;
  readonly label: string;
  readonly href?: string | undefined;
};

export type IxLogoMarqueeOptions<M, Mark = unknown> = {
  /** Tells two marquees in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxLogoMarqueeItemOption>;
  /** Draws the logo of an item. Items without a mark show their label. */
  readonly mark?: ((item: IxLogoMarqueeItemOption) => Mark | null | undefined) | undefined;
  readonly label?: string | undefined;
  readonly speed?: number | undefined;
  readonly direction?: IxMarqueeDirection | undefined;
  readonly gap?: number | undefined;
  readonly paused?: boolean | undefined;
  /** Renders items without an `href` as buttons. */
  readonly onSelect?: ((item: IxLogoMarqueeItemOption) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
