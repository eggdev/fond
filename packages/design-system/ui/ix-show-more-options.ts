export type IxShowMoreOptions<M, Content = unknown> = {
  readonly key: string;
  readonly children: Content;
  readonly moreLabel?: string | undefined;
  readonly lessLabel?: string | undefined;
  readonly label?: string | undefined;
  readonly lines?: number | undefined;
  readonly maxHeight?: number | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly expanded?: boolean | undefined;
  readonly onExpandedChange?: ((expanded: boolean) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
