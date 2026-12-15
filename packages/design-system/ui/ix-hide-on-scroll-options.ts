export type IxHideOnScrollOptions<M, Content = unknown> = {
  readonly key?: string | undefined;
  readonly bar: Content;
  readonly children: Content;
  readonly barHeight?: number | undefined;
  readonly hideAfter?: number | undefined;
  readonly revealAfter?: number | undefined;
  readonly topGuard?: number | undefined;
  readonly pinned?: boolean | undefined;
  readonly maxHeight?: number | undefined;
  readonly label?: string | undefined;
  readonly onHiddenChange?: ((hidden: boolean) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
