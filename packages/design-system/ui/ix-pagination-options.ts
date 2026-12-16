export type IxPaginationItem = number | 'gap-l' | 'gap-r';

export type IxPaginationOptions<M> = {
  readonly key?: string | undefined;
  readonly count: number;
  readonly page?: number | undefined;
  readonly defaultPage?: number | undefined;
  readonly siblings?: number | undefined;
  readonly boundaries?: number | undefined;
  readonly onPageChange?: ((page: number) => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
