export type PaginationClassOptions = { readonly className?: string | undefined };

export type PaginationEllipsisOptions = PaginationClassOptions & {
  /** The spoken word for the gap. Default `More pages`. */
  readonly label?: string | undefined;
};

export type PaginationLinkOptions<M> = PaginationClassOptions & {
  readonly href?: string;
  /** The spoken name. */
  readonly label?: string;
  /** Previous and Next: the visible word, in English by default. */
  readonly text?: string;
  readonly onPress?: M;
  readonly isActive?: boolean;
  readonly disabled?: boolean;
  readonly size?: 'sm' | 'default' | 'lg' | 'icon' | 'icon-sm';
};

/** One entry of a page range: a page number, or a gap of skipped pages before or after the current one. */
export type PaginationRangeItem = number | 'gap-start' | 'gap-end';

/** The generic words of a whole pagination, in English by default. */
export type PaginationLabels = {
  /** The name of the navigation landmark. Default `Pagination`. */
  readonly nav?: string | undefined;
  /** The visible words of the steps. Default `Previous` and `Next`. */
  readonly previous?: string | undefined;
  readonly next?: string | undefined;
  /** The spoken names of the steps, as the parts speak them. Default `Go to previous page` and `Go to next page`. */
  readonly previousPage?: string | undefined;
  readonly nextPage?: string | undefined;
  /** The spoken name of a page link. Default `Page 3`. */
  readonly page?: ((page: string) => string) | undefined;
  /** The spoken word for a gap. Default `More pages`. */
  readonly more?: string | undefined;
};

/**
 * A whole pagination: the component draws Previous, the page range with its
 * gaps, and Next from `count` and the current page.
 */
export type PaginationOptions<M> = PaginationClassOptions & {
  /** Tells two paginations in one view apart. */
  readonly key?: string | undefined;
  /** How many pages there are, 1 or more. */
  readonly count: number;
  /** The current page, from 1. Controlled; leave it out to keep the page inside. */
  readonly page?: number | undefined;
  readonly defaultPage?: number | undefined;
  readonly onPageChange?: ((page: number) => M | undefined) | undefined;
  /** Pages shown on each side of the current one. Default 1. */
  readonly siblings?: number | undefined;
  /** Pages shown at each end of the range. Default 1. */
  readonly boundaries?: number | undefined;
  /** The locale the page numbers print in. Default: the runtime's. */
  readonly locale?: string | undefined;
  readonly labels?: PaginationLabels | undefined;
};

/** What `Pagination` takes: the landmark's class alone, or a whole pagination. */
export type PaginationRootOptions<M> = PaginationClassOptions | PaginationOptions<M>;
