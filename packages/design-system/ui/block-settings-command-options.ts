/** The options of `BlockSettingsCommand`. Web and native take the same shape. */
export type BlockSettingsCommandOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
