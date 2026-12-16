export type IxCommandItem = {
  readonly id: string;
  readonly label: string;
  readonly hint?: string | undefined;
  readonly keywords?: string | undefined;
  readonly shortcut?: ReadonlyArray<string> | undefined;
};

export type IxCommandPaletteOptions<M> = {
  /** Tells two command palettes in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxCommandItem>;
  /** When defined, the palette renders as an overlaid dialog controlled by this flag. */
  readonly open?: boolean | undefined;
  readonly onSelect?: ((item: IxCommandItem) => M | undefined) | undefined;
  readonly onDismiss?: (() => M | undefined) | undefined;
  readonly placeholder?: string | undefined;
  readonly emptyLabel?: string | undefined;
  readonly label?: string | undefined;
  readonly maxVisible?: number | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly className?: string | undefined;
};
