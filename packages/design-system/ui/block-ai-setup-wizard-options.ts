/** The options of `BlockAiSetupWizard`. Web and native take the same shape. */
export type BlockAiSetupWizardOptions = {
  /** Tells two wizards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of a test answer, in milliseconds. Left out, the model's own pace (18, 34 or 60). */
  readonly wordMs?: number | undefined;
  /** The pause between two steps of a source sync, in milliseconds. Left out, 45. */
  readonly syncMs?: number | undefined;
  /** Syncs and answers arrive whole: the host reports that the person asked for less motion. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultSyncMs = 45;
