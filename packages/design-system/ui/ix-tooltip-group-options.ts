export type IxTooltipSide = 'top' | 'bottom';

export type IxTooltipOptions<M, Content> = {
  /** Tells two tooltips in one view apart. */
  readonly key?: string | undefined;
  readonly label: string;
  readonly children: Content;
  readonly side?: IxTooltipSide | undefined;
  readonly disabled?: boolean | undefined;
  readonly openDelay?: number | undefined;
  readonly closeDelay?: number | undefined;
  readonly skipDelay?: number | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly className?: string | undefined;
  readonly contentClassName?: string | undefined;
};

export type IxTooltipGroupOptions<M, Content> = {
  /** Tells two tooltip groups in one view apart. */
  readonly key?: string | undefined;
  /** Builds the group's tooltips; each one made with the given function shares warm-up timing. */
  readonly children: (tooltip: (options: IxTooltipOptions<M, Content>) => Content) => Content;
  readonly openDelay?: number | undefined;
  readonly closeDelay?: number | undefined;
  readonly skipDelay?: number | undefined;
  readonly onWarmChange?: ((warm: boolean) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
