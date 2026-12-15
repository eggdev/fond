export type IxSkeletonSwapOptions<Content = unknown> = {
  /** Tells two instances in one view apart. */
  readonly key: string;
  readonly ready: boolean;
  readonly children: Content;
  readonly lines?: number | undefined;
  readonly lineHeight?: number | undefined;
  readonly barHeight?: number | undefined;
  readonly reserve?: number | undefined;
  readonly delay?: number | undefined;
  readonly minVisible?: number | undefined;
  readonly label?: string | undefined;
  readonly skeleton?: Content | undefined;
  readonly className?: string | undefined;
};
