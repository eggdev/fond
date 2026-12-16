export type CodeTab = { readonly label: string; readonly lang: string; readonly code: string };
export type CodeTabsOptions<M = never> = {
  readonly key?: string;
  readonly tabs: ReadonlyArray<CodeTab>;
  readonly defaultTab?: number;
  /** The copy button's name. Default "Copy". */
  readonly copyLabel?: string;
  /** The open listing was copied. */
  /** Copy was pressed. The button itself says Copied once the write succeeds. */
  readonly onCopy?: (() => M | undefined) | undefined;
  readonly className?: string;
  readonly writeText?: (value: string) => Promise<unknown>;
};
