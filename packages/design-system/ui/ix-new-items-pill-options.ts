export type IxNewItemsAnchor = 'top' | 'bottom';

export type IxNewItemsPillOptions<M> = {
  readonly key?: string | undefined;
  readonly count: number;
  readonly anchor?: IxNewItemsAnchor | undefined;
  readonly max?: number | undefined;
  readonly label?: ((count: number) => string) | undefined;
  readonly onFlush?: ((count: number) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
