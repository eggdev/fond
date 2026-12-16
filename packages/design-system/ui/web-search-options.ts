export type WebSearchStatus = 'pending' | 'loading' | 'done';

export type WebSearchSite = {
  readonly title: string;
  readonly url: string;
  /** Ms from the start of a cycle until the page starts loading. */
  readonly discover?: number | undefined;
  /** Ms from the start of a cycle until the page has been read. */
  readonly finish?: number | undefined;
};

export type WebSearchOptions = {
  /** Tells two in one view apart. */
  readonly key?: string | undefined;
  readonly query?: string | undefined;
  readonly sites?: ReadonlyArray<WebSearchSite> | undefined;
  /** Left out, the search plays and loops. `false` shows the finished search. */
  readonly autoplay?: boolean | undefined;
  readonly className?: string | undefined;
};
