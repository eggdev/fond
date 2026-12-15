import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** A field to group by, with its values in order. */
export type PivotDimension = {
  readonly id: string;
  readonly label: string;
  readonly values: ReadonlyArray<string>;
};

/** A field to sum: a count, or money in the block's currency. */
export type PivotMeasure = {
  readonly id: string;
  readonly label: string;
  readonly kind: 'count' | 'money';
};

/** One record: its value in each dimension and each measure, by field id. */
export type PivotRecord = {
  readonly dims: Readonly<globalThis.Record<string, string>>;
  readonly values: Readonly<globalThis.Record<string, number>>;
};

/** Which fields sit in which zone, by field id. */
export type PivotZones = {
  readonly filters: ReadonlyArray<string>;
  readonly columns: ReadonlyArray<string>;
  readonly rows: ReadonlyArray<string>;
  readonly values: ReadonlyArray<string>;
};

/** The words of the block, with English defaults. A template fills its `{name}` slots. */
export const pivotBuilderLabels = {
  ...BlockAnalytics.blockStatusLabels,
  filters: 'Filters',
  columns: 'Columns',
  rows: 'Rows',
  values: 'Values',
  total: 'Total',
  grandTotal: 'Grand total',
  subtotal: '{name} subtotal',
  movedTo: '{field} moved to {zone}.',
  removed: '{field} removed.',
  cannotGo: '{field} cannot go in {zone}.',
  position: '{field} is now {n} of {count} in {zone}.',
  swapped: 'Rows and columns swapped.',
  cleared: 'Table cleared.',
  restored: 'Table restored.',
  downloaded: 'Downloaded the table.',
  show: 'Show {field}',
  addTo: 'Add to {zone}',
  moveTo: 'Move to {zone}',
  moveEarlier: 'Move earlier',
  moveLater: 'Move later',
  remove: 'Remove',
  partMoney: '{value} in {measure}',
  partCount: '{value} {measure}',
  and: ' and ',
  andThen: ', then ',
  noValues: 'Add a figure to Values to see totals.',
  inTotal: '{parts} in total.',
  allRecords: 'All records',
  by: ' by {rows}',
  eachColumn: ', with a column for each {cols}',
  emptyTable: 'Empty pivot table.',
  grand: 'Grand total: {parts}.',
  swap: 'Swap',
  swapNote: 'rows and columns',
  clear: 'Clear',
  clearNote: 'the table',
  download: 'Download',
  downloadNote: 'data',
  fileName: 'pivot.csv',
  groupBy: 'Group by',
  figures: 'Figures',
  hint: 'Drag a field into a box, or open its menu to place it.',
  touchHint: 'Open a field menu to place it into Values.',
  shade: 'Shade cells',
  table: 'Pivot table',
  dropHere: 'Drop a field here',
  /** An empty zone on native, which places fields from a menu, not by drag. */
  noFields: 'No fields placed',
  empty: 'empty',
  restore: 'Restore the table',
  nothing: 'Nothing to show.',
  fold: 'Fold {name}',
  unfold: 'Unfold {name}',
  placeIt: '{field}: place it',
  moveIt: '{field}, {zone}: move or remove',
  ofCount: '{n} of {count}',
  zoneList: '{zone}: {fields}',
  totalOf: 'Total {measure}',
};
export type BlockPivotBuilderLabels = typeof pivotBuilderLabels;

/**
 * The options of `BlockPivotBuilder`: records summed into a table the person
 * builds by moving fields between filters, columns, rows and values. The
 * caller owns the records; the layout stays inside. Web and native take the
 * same shape.
 */
export type BlockPivotBuilderOptions<M> = BlockStatusOptions<M> & {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly dimensions: ReadonlyArray<PivotDimension>;
  readonly measures: ReadonlyArray<PivotMeasure>;
  readonly records: ReadonlyArray<PivotRecord>;
  /** An ISO 4217 code, such as `USD`, for money measures. */
  readonly currency: string;
  /** The layout it opens with, and that Restore brings back. */
  readonly defaultZones: PivotZones;
  /** The table as CSV text when the person downloads it; the web block also saves it as `labels.fileName`. */
  readonly onDownload?: ((csv: string) => M | undefined) | undefined;
  /** The layout after the person moves, swaps, clears or restores fields, for the caller to keep. */
  readonly onLayoutChange?: ((zones: PivotZones) => M | undefined) | undefined;
  readonly labels?: Partial<BlockPivotBuilderLabels> | undefined;
};
