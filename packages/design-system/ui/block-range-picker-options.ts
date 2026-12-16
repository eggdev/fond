/** One choice of a `BlockRangePicker`. */
export type BlockRangeOption = {
  readonly value: string;
  readonly label: string;
};

/**
 * The options of `BlockRangePicker`: pill buttons in one radio group, such as
 * `30 days` and `90 days`. Web and native take the same shape.
 */
export type BlockRangePickerOptions<M> = {
  /** Unique across the page. */
  readonly key: string;
  readonly label: string;
  readonly options: ReadonlyArray<BlockRangeOption>;
  readonly value: string;
  readonly onChange: (value: string) => M | undefined;
};
