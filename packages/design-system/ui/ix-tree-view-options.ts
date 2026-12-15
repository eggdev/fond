export type IxTreeNode = {
  readonly id: string;
  readonly label: string;
  readonly meta?: string | undefined;
  readonly children?: ReadonlyArray<IxTreeNode> | undefined;
};

export type IxTreeViewOptions<M> = {
  /** Tells two tree views in one view apart. */
  readonly key?: string | undefined;
  readonly nodes: ReadonlyArray<IxTreeNode>;
  readonly label: string;
  readonly expanded?: ReadonlyArray<string> | undefined;
  readonly defaultExpanded?: ReadonlyArray<string> | undefined;
  readonly onExpandedChange?: ((expanded: ReadonlyArray<string>) => M | undefined) | undefined;
  readonly selected?: string | null | undefined;
  readonly defaultSelected?: string | null | undefined;
  readonly onSelectedChange?: ((selected: string) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
