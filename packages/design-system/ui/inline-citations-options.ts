/** One source a `[n]` marker in the text points to. */
export type CitationRef = {
  readonly n: number;
  readonly label: string;
  readonly host: string;
  readonly url: string;
  /** A line from the source, shown on the detail card. */
  readonly excerpt?: string | undefined;
};

/**
 * What `InlineCitations` takes. Web and native take the same shape. Each `[n]` in the text
 * becomes a numbered badge: a press opens a card with the source; the references are listed below.
 */
export type InlineCitationsOptions<M> = {
  /** Tells two citation blocks in one view apart. */
  readonly key?: string | undefined;
  readonly text?: string | undefined;
  readonly refs?: ReadonlyArray<CitationRef> | undefined;
  /**
   * Sent when a source is opened. Web opens the source link itself, so this only observes it;
   * native has no link to follow, so without it the source is not offered.
   */
  readonly onOpen?: ((ref: CitationRef) => M) | undefined;
};
