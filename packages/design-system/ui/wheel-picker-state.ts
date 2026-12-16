import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const wheelColumnSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  options: Schema.Array(
    Schema.Struct({ value: Schema.String, label: Schema.String, disabled: Schema.Boolean }),
  ),
  infinite: Schema.Boolean,
  defaultValue: Schema.String,
});

export type WheelColumnProp = typeof wheelColumnSchema.Type;

export const wheelMessage = UiSchema.TaggedEnum({
  Step: { column: Schema.String, delta: Schema.Number },
  Jump: { column: Schema.String, index: Schema.Number },
  Key: { column: Schema.String, key: Schema.String },
});

export const wheelEvent = UiSchema.TaggedEnum({
  ValueChanged: { values: Schema.Record(Schema.String, Schema.String) },
});

export const wheelSpec = {
  name: 'WheelPicker',
  props: Schema.Struct({
    columns: Schema.Array(wheelColumnSchema),
    label: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    /** The chosen option index per column id. */
    indexes: Schema.Record(Schema.String, Schema.Number),
  }),
  message: wheelMessage,
  events: wheelEvent,
} as const;

type Update = Component.Update<
  typeof wheelSpec.model.Type,
  typeof wheelMessage.Type,
  typeof wheelEvent.Type,
  typeof wheelSpec.props.Type
>;

/** How many rows the drum shows above and below the chosen one. */
export const wheelReach = 2;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * The index `delta` enabled rows from `from`: a looping column wraps, a
 * stopping one stays at its end. Disabled rows are skipped.
 */
export function moveIndex(column: WheelColumnProp, from: number, delta: number): number {
  const count = column.options.length;
  const dir = delta < 0 ? -1 : 1;
  let index = from;
  for (let moved = 0; moved < Math.abs(delta); moved += 1) {
    let next = index;
    let found = false;
    for (let tries = 0; tries < count && !found; tries += 1) {
      next += dir;
      if (!column.infinite && (next < 0 || next >= count)) {
        break;
      }
      found = column.options[mod(next, count)]?.disabled !== true;
    }
    if (!found) {
      return index;
    }
    index = mod(next, count);
  }
  return index;
}

/** The first (`dir` 1) or last (`dir` -1) enabled index. */
export function edgeIndex(column: WheelColumnProp, dir: 1 | -1): number {
  const count = column.options.length;
  for (let step = 0; step < count; step += 1) {
    const index = dir === 1 ? step : count - 1 - step;
    if (column.options[index]?.disabled !== true) {
      return index;
    }
  }
  return 0;
}

/** The next enabled option after `from` whose label starts with `char`, or `from`. */
function typeahead(column: WheelColumnProp, from: number, char: string): number {
  const count = column.options.length;
  const wanted = char.toLowerCase();
  for (let step = 1; step <= count; step += 1) {
    const index = (from + step) % count;
    const option = column.options[index];
    if (option?.disabled !== true && option?.label.toLowerCase().startsWith(wanted)) {
      return index;
    }
  }
  return from;
}

/** The index a key moves a column to, or null when the key does nothing. */
export function keyTarget(column: WheelColumnProp, from: number, key: string): number | null {
  const moves: Readonly<globalThis.Record<string, number>> = {
    ArrowDown: 1,
    ArrowUp: -1,
    PageDown: 5,
    PageUp: -5,
  };
  const delta = moves[key];
  if (delta !== undefined) {
    return moveIndex(column, from, delta);
  }
  if (key === 'Home' || key === 'End') {
    return edgeIndex(column, key === 'Home' ? 1 : -1);
  }
  return key.length === 1 && key !== ' ' ? typeahead(column, from, key) : null;
}

export type WheelRow = {
  /** Rows from the chosen one: negative above, positive below. */
  readonly offset: number;
  /** The option's index, or null past the end of a stopping column. */
  readonly index: number | null;
};

/** The rows the drum shows, from the top: `wheelReach` above to `wheelReach` below. */
export function windowRows(column: WheelColumnProp, chosen: number): ReadonlyArray<WheelRow> {
  const count = column.options.length;
  return globalThis.Array.from({ length: wheelReach * 2 + 1 }, (_, slot) => {
    const offset = slot - wheelReach;
    const at = chosen + offset;
    const inside = column.infinite ? count > 0 : at >= 0 && at < count;
    return { offset, index: inside ? mod(at, count) : null };
  });
}

function settle($: Update, column: string, index: number) {
  const target = $.props.columns.find((candidate) => candidate.id === column);
  if (target?.options[index] === undefined || $.model.indexes[column] === index) {
    return $.model;
  }
  const indexes = { ...$.model.indexes, [column]: index };
  const values: globalThis.Record<string, string> = {};
  for (const each of $.props.columns) {
    values[each.id] = each.options[indexes[each.id] ?? 0]?.value ?? '';
  }
  return $.evolve({ indexes }).emit(wheelEvent.ValueChanged({ values }));
}

const columnOf = ($: Update, id: string) => $.props.columns.find((column) => column.id === id);

export const wheelState = {
  init: ($: { readonly props: typeof wheelSpec.props.Type }) => ({
    indexes: Object.fromEntries<number>(
      $.props.columns.map((column) => {
        const wanted = column.options.findIndex((option) => option.value === column.defaultValue);
        return [column.id, wanted === -1 ? edgeIndex(column, 1) : wanted];
      }),
    ),
  }),
  update: {
    Step: ($: Update, { column, delta }: { readonly column: string; readonly delta: number }) => {
      const target = columnOf($, column);
      return target === undefined
        ? $.model
        : settle($, column, moveIndex(target, $.model.indexes[column] ?? 0, delta));
    },
    Jump: ($: Update, { column, index }: { readonly column: string; readonly index: number }) =>
      columnOf($, column)?.options[index]?.disabled === true ? $.model : settle($, column, index),
    Key: ($: Update, { column, key }: { readonly column: string; readonly key: string }) => {
      const target = columnOf($, column);
      const next =
        target === undefined ? null : keyTarget(target, $.model.indexes[column] ?? 0, key);
      return next === null ? $.model : settle($, column, next);
    },
  },
};
