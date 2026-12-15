export type IxSnapCarouselOptions<M, Content = unknown> = {
  /** Tells two carousels in one view apart. */
  readonly key?: string | undefined;
  readonly slides: ReadonlyArray<Content>;
  /** Accessible name of the carousel region. */
  readonly label: string;
  /** Controlled active slide index. */
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?: ((index: number) => M | undefined) | undefined;
  /** Gap between slides in pixels. Defaults to 12. */
  readonly gap?: number | undefined;
  /** Horizontal inset in pixels that reveals neighboring slides. Defaults to 0. */
  readonly peek?: number | undefined;
  readonly prevLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly className?: string | undefined;
};
