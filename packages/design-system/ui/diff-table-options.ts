export type DiffTableColumn = { readonly id: string; readonly label: string };

/** How a row changes: a proposed addition, a proposed removal, or a row that stays. */
export type DiffTableChange = 'added' | 'removed' | 'unchanged';

export type DiffTableRow = {
  readonly id: string;
  /** The row's text by column id. */
  readonly cells: Readonly<globalThis.Record<string, string>>;
  readonly change: DiffTableChange;
};

/** The table's generic words, in English by default. */
export type DiffTableLabels = {
  readonly changedOnly: string;
  /** Read before an added or removed row, so the change is not told by color alone. */
  readonly added: string;
  readonly removed: string;
  /** The body when no row is shown. */
  readonly empty: string;
};

export const diffTableLabels: DiffTableLabels = {
  changedOnly: 'Changed only',
  added: 'Added',
  removed: 'Removed',
  empty: 'No changes',
};

/**
 * Proposed edits to a table: added rows in green with a plus, removed rows
 * struck in red. The caller holds the rows, so it shows its own loading and
 * error states; an empty `rows` means there are no changes.
 */
export type DiffTableOptions<M> = {
  readonly key?: string | undefined;
  /** What the edit is, such as "Proposed menu cleanup". */
  readonly title: string;
  readonly columns: ReadonlyArray<DiffTableColumn>;
  readonly rows: ReadonlyArray<DiffTableRow>;
  /** Start with only the added and removed rows. */
  readonly defaultChangedOnly?: boolean | undefined;
  /** A row was selected, or `undefined` when the selection was cleared. */
  readonly onRowSelect?: ((id: string | undefined) => M | undefined) | undefined;
  readonly labels?: Partial<DiffTableLabels> | undefined;
  readonly className?: string | undefined;
};
