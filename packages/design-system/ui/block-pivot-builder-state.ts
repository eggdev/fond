import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockPivotBuilderData from '@repo/design-system/ui/block-pivot-builder-data';
import type {
  DimId,
  FieldId,
  MeasureId,
  ZoneId,
  Zones,
} from '@repo/design-system/ui/block-pivot-builder-data';
import { pivotBuilderLabels } from '@repo/design-system/ui/block-pivot-builder-options';
import type { BlockPivotBuilderOptions } from '@repo/design-system/ui/block-pivot-builder-options';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import type { MenuNode } from '@repo/design-system/ui/menu-nodes';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const BlockPivotBuilderMessage = UiSchema.TaggedEnum({
  DragMoved: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  Dropped: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  DragEnded: {},
  Placed: { field: Schema.String, zone: Schema.String },
  Nudged: { field: Schema.String, delta: Schema.Number },
  Removed: { field: Schema.String },
  Swapped: {},
  Cleared: {},
  Restored: {},
  Downloaded: { csv: Schema.String },
  Shaded: { on: Schema.Boolean },
  Filtered: { dim: Schema.String, value: Schema.String, on: Schema.Boolean },
  Folded: { key: Schema.String },
  Retried: {},
});

const ZoneSchema = Schema.Struct({
  filters: Schema.Array(Schema.String),
  columns: Schema.Array(Schema.String),
  rows: Schema.Array(Schema.String),
  values: Schema.Array(Schema.String),
});

export const BlockPivotBuilderEvents = UiSchema.TaggedEnum({
  RetryAsked: {},
  DownloadAsked: { csv: Schema.String },
  LayoutChanged: { zones: ZoneSchema },
});

export const blockPivotBuilderSpec = {
  name: 'DesignSystemBlockPivotBuilder',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    dimensions: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        values: Schema.Array(Schema.String),
      }),
    ),
    measures: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        kind: Schema.Literals(['count', 'money']),
      }),
    ),
    records: Schema.Array(
      Schema.Struct({
        dims: Schema.Record(Schema.String, Schema.String),
        values: Schema.Record(Schema.String, Schema.Number),
      }),
    ),
    currency: Schema.String,
    defaultZones: ZoneSchema,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    zones: ZoneSchema,
    hidden: Schema.Array(Schema.String),
    folded: Schema.Array(Schema.String),
    shade: Schema.Boolean,
    downloads: Schema.Number,
    dragField: Schema.String,
    dragZone: Schema.String,
    dragIndex: Schema.Number,
    focusField: Schema.String,
    focusSeq: Schema.Number,
    note: Schema.String,
  }),
  message: BlockPivotBuilderMessage,
  events: BlockPivotBuilderEvents,
} as const;

type Props = typeof blockPivotBuilderSpec.props.Type;
/**
 * The props' records as the pivot reads them, worked out once per records list
 * and worked out again when the dimensions or measures that name them change.
 */
const cubes = new WeakMap<
  object,
  {
    readonly cube: ReturnType<typeof BlockPivotBuilderData.pivotCube>;
    readonly dimensions: Props['dimensions'];
    readonly measures: Props['measures'];
  }
>();
export const cubeFor = (props: Props) => {
  const hit = cubes.get(props.records);
  if (hit !== undefined && hit.dimensions === props.dimensions && hit.measures === props.measures) {
    return hit.cube;
  }
  const cube = BlockPivotBuilderData.pivotCube(props);
  cubes.set(props.records, { cube, dimensions: props.dimensions, measures: props.measures });
  return cube;
};

/** The model's zones, keeping only fields the props know. */
export const toZones = (props: Props, raw: typeof ZoneSchema.Type): Zones => {
  const known = (list: ReadonlyArray<string>) =>
    list.filter((f): f is FieldId => cubeFor(props).asFieldId(f) !== undefined);
  return {
    filters: known(raw.filters),
    columns: known(raw.columns),
    rows: known(raw.rows),
    values: known(raw.values),
  };
};

/** What `BlockPivotBuilder(h, options)` hands the component as props. */
export const blockPivotBuilderProps = <M>(options: BlockPivotBuilderOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  dimensions: options.dimensions,
  measures: options.measures,
  records: options.records,
  currency: options.currency,
  defaultZones: options.defaultZones,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockPivotBuilderEmit = <M>(options: BlockPivotBuilderOptions<M>) => ({
  RetryAsked: () => options.onRetry?.(),
  DownloadAsked: ({ csv }: { readonly csv: string }) => options.onDownload?.(csv),
  LayoutChanged: ({ zones }: { readonly zones: typeof ZoneSchema.Type }) =>
    options.onLayoutChange?.(zones),
});

type Model = typeof blockPivotBuilderSpec.model.Type;
const Message = BlockPivotBuilderMessage;

export type BlockPivotBuilderModel = Model;
export type BlockPivotBuilderProps = Props;

/** The actions a field's menu offers: its filter values, where it can go, and its order. */
export function pivotMenuNodes(
  props: Props,
  zones: Zones,
  hidden: ReadonlySet<string>,
  field: FieldId,
): ReadonlyArray<MenuNode<typeof Message.Type>> {
  const { FIELD_INFO, DIM_VALUES, asDimId } = cubeFor(props);
  const words = BlockAnalytics.withLabels(pivotBuilderLabels, props.labels);
  const where = BlockPivotBuilderData.whereOf(zones, field);
  const info = FIELD_INFO[field] ?? { label: field, kind: 'dimension' as const };
  const nodes: MenuNode<typeof Message.Type>[] = [];
  const dim = asDimId(field);
  const zoneName = (z: ZoneId) => words[z].toLowerCase();

  if (dim !== undefined && where === 'filters') {
    nodes.push(
      MenuNodes.menuLabel({}, BlockAnalytics.fill(words.show, { field: info.label.toLowerCase() })),
      ...(DIM_VALUES[dim] ?? []).map((v) =>
        MenuNodes.menuCheckboxItem<typeof Message.Type>({
          value: `filter-${v}`,
          label: v,
          checked: !hidden.has(BlockPivotBuilderData.hiddenKey(dim, v)),
          onCheckedChange: (on: boolean) => Message.Filtered({ dim, value: v, on }),
        }),
      ),
      MenuNodes.menuSeparator(),
    );
  }
  if (info.kind === 'dimension') {
    const allZones: ReadonlyArray<ZoneId> = ['filters', 'columns', 'rows'];
    const targets = where === undefined ? allZones : allZones.filter((z) => z !== where);
    for (const z of targets) {
      nodes.push(
        MenuNodes.menuItem({
          value: `to-${z}`,
          label: BlockAnalytics.fill(where === undefined ? words.addTo : words.moveTo, {
            zone: zoneName(z),
          }),
          onSelect: () => Message.Placed({ field, zone: z }),
        }),
      );
    }
  } else if (where === undefined) {
    nodes.push(
      MenuNodes.menuItem({
        value: 'to-values',
        label: BlockAnalytics.fill(words.addTo, { zone: zoneName('values') }),
        onSelect: () => Message.Placed({ field, zone: 'values' }),
      }),
    );
  }
  if (where !== undefined) {
    const list = zones[where];
    const at = list.indexOf(field);
    if (info.kind === 'dimension') {
      nodes.push(MenuNodes.menuSeparator());
    }
    nodes.push(
      MenuNodes.menuItem({
        value: 'earlier',
        label: words.moveEarlier,
        disabled: at === 0,
        onSelect: () => Message.Nudged({ field, delta: -1 }),
      }),
      MenuNodes.menuItem({
        value: 'later',
        label: words.moveLater,
        disabled: at === list.length - 1,
        onSelect: () => Message.Nudged({ field, delta: 1 }),
      }),
      MenuNodes.menuSeparator(),
      MenuNodes.menuItem({
        value: 'remove',
        label: words.remove,
        onSelect: () => Message.Removed({ field }),
      }),
    );
  }
  return nodes;
}

/** Derived view model for `BlockPivotBuilder`, shared by web and native. */
export function blockPivotBuilderView(props: Props, model: Model) {
  const cube = cubeFor(props);
  const { DIM_VALUES, asDimId, asMeasureId, labelOf } = cube;
  const words = BlockAnalytics.withLabels(pivotBuilderLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  /** A measure's value in its own words: a count, or money. */
  const formatMeasure = (m: MeasureId, n: number) =>
    cube.kindOf(m) === 'money' ? money.format(n) : int(n);
  const zones = toZones(props, model.zones);
  const hidden = new Set(model.hidden);
  const folded = new Set(model.folded);
  const dimsIn = (list: ReadonlyArray<FieldId>) =>
    list.map(asDimId).filter((d): d is DimId => d !== undefined);
  const rowDims = dimsIn(zones.rows);
  const colDims = dimsIn(zones.columns);
  const filterDims = dimsIn(zones.filters);
  const values = zones.values.map(asMeasureId).filter((m): m is MeasureId => m !== undefined);
  const query = { rowDims, colDims, filterDims, hidden };

  const rowTree = BlockPivotBuilderData.buildRows(cube, rowDims);
  const visibleRows = BlockPivotBuilderData.flattenRows(rowTree, folded);
  const leaves = BlockPivotBuilderData.columnLeaves(cube, colDims);
  const hasColumns = colDims.length > 0;
  const measureCount = values.length;
  const headerLevels = Math.max(colDims.length, 1);

  const cell = (m: MeasureId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) =>
    BlockPivotBuilderData.sumQuery(cube, query, m, rowPath, colPath);

  const peak: Partial<globalThis.Record<MeasureId, number>> = {};
  if (model.shade && hasColumns) {
    for (const m of values) {
      let best = 0;
      for (const node of BlockPivotBuilderData.flattenAllRows(rowTree)) {
        if (node.leaf) {
          for (const col of leaves) {
            best = Math.max(best, cell(m, node.path, col));
          }
        }
      }
      peak[m] = best;
    }
  }

  const grand = values.map((m) => cell(m, [], []));
  const summaryParts = values.map((m, i) =>
    BlockAnalytics.fill(cube.kindOf(m) === 'money' ? words.partMoney : words.partCount, {
      value: formatMeasure(m, grand[i] ?? 0),
      measure: labelOf(m).toLowerCase(),
    }),
  );
  const parts = summaryParts.join(words.and);
  const summary =
    values.length === 0 ? words.noValues : BlockAnalytics.fill(words.inTotal, { parts });
  const lower = (ids: ReadonlyArray<string>, sep: string) =>
    ids.map((d) => labelOf(d).toLowerCase()).join(sep);
  const rowHeadingText =
    rowDims.length === 0 ? words.allRecords : rowDims.map(labelOf).join(words.andThen);
  const by =
    rowDims.length === 0
      ? ''
      : BlockAnalytics.fill(words.by, { rows: lower(rowDims, words.andThen) });
  const cols =
    colDims.length === 0
      ? ''
      : BlockAnalytics.fill(words.eachColumn, { cols: lower(colDims, words.and) });
  const caption =
    values.length === 0
      ? words.emptyTable
      : `${values.map(labelOf).join(words.and)}${by}${cols}. ${BlockAnalytics.fill(words.grand, { parts })}`;

  const csv = BlockPivotBuilderData.buildPivotCsv(
    cube,
    words,
    rowHeadingText,
    hasColumns,
    leaves,
    values,
    rowTree,
    cell,
    grand,
  );

  const selectedOf = (dim: DimId) =>
    (DIM_VALUES[dim] ?? []).filter((v) => !hidden.has(BlockPivotBuilderData.hiddenKey(dim, v)));

  const shadeRatio = (m: MeasureId, n: number): number => {
    const top = peak[m];
    if (top === undefined || top <= 0) {
      return 0;
    }
    const t = n / top;
    return Math.round(8 + 34 * t * t);
  };

  return {
    labels: words,
    cube,
    zones,
    hidden,
    folded,
    rowDims,
    colDims,
    values,
    rowTree,
    visibleRows,
    leaves,
    hasColumns,
    measureCount,
    headerLevels,
    summary,
    rowHeadingText,
    caption,
    csv,
    cell,
    selectedOf,
    shadeRatio,
    formatMeasure,
    isEmpty: props.records.length === 0,
  };
}
