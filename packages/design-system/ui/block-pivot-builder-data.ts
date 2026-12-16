import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type {
  PivotDimension,
  PivotMeasure,
  PivotRecord,
} from '@repo/design-system/ui/block-pivot-builder-options';

export type DimId = string;
export type MeasureId = string;
export type FieldId = string;
export type ZoneId = 'filters' | 'columns' | 'rows' | 'values';

export type FieldInfo = {
  readonly label: string;
  readonly kind: 'dimension' | 'measure';
};

export const ZONE_IDS: ReadonlyArray<ZoneId> = ['filters', 'columns', 'rows', 'values'];
export const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

export const asZoneId = (value: string): ZoneId | undefined => ZONE_IDS.find((z) => z === value);

export type Zones = {
  readonly filters: ReadonlyArray<FieldId>;
  readonly columns: ReadonlyArray<FieldId>;
  readonly rows: ReadonlyArray<FieldId>;
  readonly values: ReadonlyArray<FieldId>;
};

export const EMPTY_ZONES: Zones = { filters: [], columns: [], rows: [], values: [] };

export const whereOf = (zones: Zones, field: FieldId): ZoneId | undefined =>
  ZONE_IDS.find((z) => zones[z].includes(field));

/**
 * The caller's dimensions, measures and records as the pivot reads them:
 * field names and kinds, their values in order, and the zones a field may go in.
 */
export function pivotCube(input: {
  readonly dimensions: ReadonlyArray<PivotDimension>;
  readonly measures: ReadonlyArray<PivotMeasure>;
  readonly records: ReadonlyArray<PivotRecord>;
}) {
  const DIMENSIONS: ReadonlyArray<DimId> = input.dimensions.map((d) => d.id);
  const MEASURES: ReadonlyArray<MeasureId> = input.measures.map((m) => m.id);
  const FIELD_INFO: Readonly<globalThis.Record<FieldId, FieldInfo>> = Object.fromEntries([
    ...input.dimensions.map((d) => [d.id, { label: d.label, kind: 'dimension' as const }]),
    ...input.measures.map((m) => [m.id, { label: m.label, kind: 'measure' as const }]),
  ]);
  const DIM_VALUES: Readonly<globalThis.Record<DimId, ReadonlyArray<string>>> = Object.fromEntries(
    input.dimensions.map((d) => [d.id, d.values]),
  );
  const asDimId = (value: string): DimId | undefined => DIMENSIONS.find((d) => d === value);
  const asMeasureId = (value: string): MeasureId | undefined => MEASURES.find((m) => m === value);
  return {
    records: input.records,
    DIMENSIONS,
    MEASURES,
    FIELD_INFO,
    DIM_VALUES,
    kindOf: (m: MeasureId) => input.measures.find((x) => x.id === m)?.kind ?? 'count',
    labelOf: (field: FieldId) => FIELD_INFO[field]?.label ?? field,
    asDimId,
    asMeasureId,
    asFieldId: (value: string): FieldId | undefined => asDimId(value) ?? asMeasureId(value),
    allowed: (field: FieldId, zone: ZoneId): boolean =>
      FIELD_INFO[field]?.kind === 'measure' ? zone === 'values' : zone !== 'values',
  };
}
export type PivotCube = ReturnType<typeof pivotCube>;

export function place(
  cube: PivotCube,
  zones: Zones,
  field: FieldId,
  zone: ZoneId | '',
  index: number,
): Zones {
  const without: Zones = {
    filters: zones.filters.filter((f) => f !== field),
    columns: zones.columns.filter((f) => f !== field),
    rows: zones.rows.filter((f) => f !== field),
    values: zones.values.filter((f) => f !== field),
  };
  if (zone === '' || !cube.allowed(field, zone)) {
    return without;
  }
  const list = [...without[zone]];
  list.splice(clamp(index, 0, list.length), 0, field);
  return { ...without, [zone]: list };
}

export function nudge(cube: PivotCube, zones: Zones, field: FieldId, delta: number): Zones {
  const zone = whereOf(zones, field);
  if (zone === undefined) {
    return zones;
  }
  const at = zones[zone].indexOf(field);
  const to = clamp(at + delta, 0, zones[zone].length - 1);
  return to === at ? zones : place(cube, zones, field, zone, to);
}

export const hiddenKey = (dim: DimId, value: string): string => `${dim}:${value}`;

export type RowNode = {
  readonly key: string;
  readonly label: string;
  readonly depth: number;
  readonly leaf: boolean;
  readonly path: ReadonlyArray<string>;
  readonly children: ReadonlyArray<RowNode>;
};

export function buildRows(cube: PivotCube, dims: ReadonlyArray<DimId>): ReadonlyArray<RowNode> {
  const level = (depth: number, path: ReadonlyArray<string>): ReadonlyArray<RowNode> => {
    const dim = dims[depth];
    if (dim === undefined) {
      return [];
    }
    return (cube.DIM_VALUES[dim] ?? []).map((value) => {
      const p = [...path, value];
      const leaf = depth === dims.length - 1;
      return {
        key: p.join('/'),
        label: value,
        depth,
        leaf,
        path: p,
        children: leaf ? [] : level(depth + 1, p),
      };
    });
  };
  return dims.length === 0 ? [] : level(0, []);
}

export function columnLeaves(
  cube: PivotCube,
  dims: ReadonlyArray<DimId>,
): ReadonlyArray<ReadonlyArray<string>> {
  let paths: ReadonlyArray<ReadonlyArray<string>> = [[]];
  for (const dim of dims) {
    paths = paths.flatMap((p) => (cube.DIM_VALUES[dim] ?? []).map((v) => [...p, v]));
  }
  return paths;
}

export type PivotQuery = {
  readonly rowDims: ReadonlyArray<DimId>;
  readonly colDims: ReadonlyArray<DimId>;
  readonly filterDims: ReadonlyArray<DimId>;
  readonly hidden: ReadonlySet<string>;
};

export function sumQuery(
  cube: PivotCube,
  q: PivotQuery,
  measure: MeasureId,
  rowPath: ReadonlyArray<string>,
  colPath: ReadonlyArray<string>,
): number {
  let total = 0;
  for (const r of cube.records) {
    let ok = true;
    for (let i = 0; ok && i < rowPath.length; i++) {
      const dim = q.rowDims[i];
      if (dim === undefined || r.dims[dim] !== rowPath[i]) {
        ok = false;
      }
    }
    for (let i = 0; ok && i < colPath.length; i++) {
      const dim = q.colDims[i];
      if (dim === undefined || r.dims[dim] !== colPath[i]) {
        ok = false;
      }
    }
    for (const d of q.filterDims) {
      if (ok && q.hidden.has(hiddenKey(d, r.dims[d] ?? ''))) {
        ok = false;
      }
    }
    if (ok) {
      total += r.values[measure] ?? 0;
    }
  }
  return total;
}

export function flattenRows(
  nodes: ReadonlyArray<RowNode>,
  folded: ReadonlySet<string>,
): ReadonlyArray<RowNode> {
  return nodes.flatMap((n) => [
    n,
    ...(n.leaf || folded.has(n.key) ? [] : flattenRows(n.children, folded)),
  ]);
}

export function flattenAllRows(nodes: ReadonlyArray<RowNode>): ReadonlyArray<RowNode> {
  return nodes.flatMap((n) => [n, ...flattenAllRows(n.children)]);
}

const csvCell = (s: string): string => (/[",\n]/u.test(s) ? `"${s.replaceAll('"', '""')}"` : s);

/** The table as CSV, in the block's words: `total` and `subtotal` templates fill `{measure}` and `{name}`. */
export function buildPivotCsv(
  cube: PivotCube,
  words: { readonly totalOf: string; readonly subtotal: string; readonly grandTotal: string },
  rowHeadingText: string,
  hasColumns: boolean,
  leaves: ReadonlyArray<ReadonlyArray<string>>,
  values: ReadonlyArray<MeasureId>,
  rowTree: ReadonlyArray<RowNode>,
  cell: (m: MeasureId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) => number,
  grand: ReadonlyArray<number>,
): string {
  const activeLeaves = hasColumns ? leaves : [];
  const header = [
    rowHeadingText,
    ...activeLeaves.flatMap((c) => values.map((m) => `${c.join(' ')} ${cube.labelOf(m)}`.trim())),
    ...values.map((m) => BlockAnalytics.fill(words.totalOf, { measure: cube.labelOf(m) })),
  ];
  const lines = flattenAllRows(rowTree).map((n) => [
    n.leaf ? n.label : BlockAnalytics.fill(words.subtotal, { name: n.label }),
    ...activeLeaves.flatMap((c) => values.map((m) => String(cell(m, n.path, c)))),
    ...values.map((m) => String(cell(m, n.path, []))),
  ]);
  const total = [
    words.grandTotal,
    ...activeLeaves.flatMap((c) => values.map((m) => String(cell(m, [], c)))),
    ...grand.map(String),
  ];
  return [header, ...lines, total].map((l) => l.map(csvCell).join(',')).join('\n');
}
