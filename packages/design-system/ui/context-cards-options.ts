export type ContextChunk = {
  readonly title: string;
  readonly chars: string;
  readonly body: string;
  readonly source: string;
  /** File kind badge, such as "PDF" or "CSV". */
  readonly badge: string;
};

export type ContextCardsOptions = {
  /** Tells two in one view apart. */
  readonly key?: string | undefined;
  readonly label?: string | undefined;
  readonly count?: number | undefined;
  readonly chunks?: ReadonlyArray<ContextChunk> | undefined;
  /** Left out, the source chips pop in after a beat. `false` shows them at once. */
  readonly reveal?: boolean | undefined;
  readonly className?: string | undefined;
};

export type ContextCardOptions = {
  readonly title: string;
  readonly chars?: number | undefined;
  readonly source?: { readonly kind: string; readonly name: string } | undefined;
  /** The body text. */
  readonly body?: string | undefined;
  readonly className?: string | undefined;
};
