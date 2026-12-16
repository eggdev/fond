import type {
  ProgressOptions,
  SliderOptions,
  SliderDetentsOptions,
} from '@repo/design-system/ui/choice-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const numbers = Schema.Array(Schema.Number);
export const RangeMessage = UiSchema.TaggedEnum({
  Down: { fraction: Schema.Number, index: Schema.Number },
  Move: { fraction: Schema.Number },
  Delta: { points: Schema.Number },
  End: {},
  Cancel: {},
  Measure: { length: Schema.Number },
  Key: { index: Schema.Number, key: Schema.String, shift: Schema.Boolean },
});
const Events = UiSchema.TaggedEnum({
  Changed: { values: numbers },
  Committed: { values: numbers },
});
export const rangeSpec = {
  name: 'DesignSystemRange',
  props: Schema.Struct({
    values: Schema.optional(numbers),
    initial: numbers,
    min: Schema.Number,
    max: Schema.Number,
    step: Schema.Number,
    gap: Schema.Number,
    preserve: Schema.Boolean,
    reversed: Schema.Boolean,
    vertical: Schema.Boolean,
    disabled: Schema.Boolean,
    detent: Schema.Boolean,
    haptic: Schema.Boolean,
    stops: numbers,
    pull: Schema.Number,
  }),
  model: Schema.Struct({
    values: numbers,
    start: numbers,
    last: numbers,
    active: Schema.Number,
    origin: Schema.Number,
    length: Schema.Number,
  }),
  message: RangeMessage,
  events: Events,
} as const;
type RangeProps = typeof rangeSpec.props.Type;
type Model = typeof rangeSpec.model.Type;
type Update = Component.Update<Model, typeof RangeMessage.Type, typeof Events.Type, RangeProps>;
const bounded = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const percent = (n: number, min: number, max: number) =>
  max > min ? bounded(((n - min) / (max - min)) * 100, 0, 100) : 0;
const tidy = (n: number) => Number(n.toFixed(10));
const normalize = (values: ReadonlyArray<number>, min: number, max: number) =>
  values
    .filter(Number.isFinite)
    .map((n) => bounded(n, min, max))
    .toSorted((a, b) => a - b);
export function rangeProps<M>(
  options: SliderOptions<M>,
  detent?: SliderDetentsOptions<M>,
): RangeProps {
  const min = Number.isFinite(options.min) ? Number(options.min) : 0;
  const proposedMax = Number.isFinite(options.max) ? Number(options.max) : 100;
  const max = Math.max(min, proposedMax);
  const step = Number(options.step) > 0 ? Number(options.step) : 1;
  const vertical = options.orientation === 'vertical';
  const reversed = vertical
    ? !options.inverted
    : (options.dir === 'rtl') !== Boolean(options.inverted);
  return {
    min,
    max,
    step,
    values: options.value && normalize(options.value, min, max),
    initial: normalize(options.defaultValue ?? [min], min, max),
    disabled: options.disabled === true,
    preserve: options.preserveThumbOrder === true,
    gap: Math.max(0, options.minStepsBetweenThumbs ?? 0) * step,
    vertical,
    reversed,
    detent: detent !== undefined,
    haptic: detent !== undefined && detent.haptic !== false,
    stops: (detent?.detents ?? [])
      .map((d) => (typeof d === 'number' ? d : d.value))
      .filter((n) => Number.isFinite(n) && n >= min && n <= max)
      .toSorted((a, b) => a - b),
    pull: Math.max(0, detent?.pull ?? (max - min) * 0.045),
  };
}
const same = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.length === b.length && a.every((v, i) => v === b[i]);
const valueAt = (p: RangeProps, fraction: number) =>
  p.min + (p.max - p.min) * (p.reversed ? 1 - fraction : fraction);
function nearestIndex(values: ReadonlyArray<number>, raw: number) {
  let index = -1;
  let distance = Infinity;
  for (const [i, value] of values.entries()) {
    const next = Math.abs(raw - value);
    if (next < distance) {
      index = i;
      distance = next;
    }
  }
  return index;
}
function snapped(p: RangeProps, raw: number, drag: boolean) {
  if (p.detent && p.stops.includes(raw)) {
    return raw;
  }
  if (drag && p.detent) {
    const nearest = p.stops[nearestIndex(p.stops, raw)];
    if (nearest !== undefined && Math.abs(nearest - raw) <= p.pull) {
      return nearest;
    }
  }
  return bounded(tidy(p.min + Math.round((raw - p.min) / p.step) * p.step), p.min, p.max);
}
const select = (
  $: Update,
  current: ReadonlyArray<number>,
  index: number,
  raw: number,
  drag: boolean,
) => {
  const p = $.props;
  if (current[index] === undefined) {
    return { values: current, active: index };
  }
  let next = snapped(p, raw, drag);
  if (p.preserve) {
    next = bounded(
      next,
      index > 0 ? (current[index - 1] ?? p.min) + p.gap : p.min,
      index < current.length - 1 ? (current[index + 1] ?? p.max) - p.gap : p.max,
    );
  }
  const values = [...current];
  values[index] = next;
  values.sort((a, b) => a - b);
  if (values.some((n, i) => i > 0 && n - (values[i - 1] ?? n) < p.gap - 1e-9)) {
    return { values: current, active: index };
  }
  return { values, active: p.preserve ? index : values.indexOf(next) };
};
const drag = ($: Update, fraction: number) => {
  if ($.model.active < 0 || $.props.disabled) {
    return $.model;
  }
  const result = select($, $.model.last, $.model.active, valueAt($.props, fraction), true);
  if (same(result.values, $.model.last)) {
    return $.model;
  }
  return $.evolve({
    last: result.values,
    active: result.active,
    values: $.props.values === undefined ? result.values : $.model.values,
  }).emit(Events.Changed({ values: result.values }));
};
/** Radix sends Home to the first value and End to the last, whichever thumb has focus. */
function keyIndex(key: string, thumb: number, count: number) {
  if (key === 'Home') {
    return 0;
  }
  return key === 'End' ? count - 1 : thumb;
}
function keyValue(p: RangeProps, n: number, key: string, shift: boolean) {
  if (key === 'Home') {
    return p.min;
  }
  if (key === 'End') {
    return p.max;
  }
  const horizontalDirection = p.reversed && !p.vertical ? -1 : 1;
  const upDirection = p.vertical && !p.reversed ? -1 : 1;
  const directions: Readonly<globalThis.Record<string, number>> = {
    ArrowUp: upDirection,
    ArrowDown: -upDirection,
    ArrowRight: horizontalDirection,
    ArrowLeft: -horizontalDirection,
    PageDown: -1,
    decrement: -1,
    PageUp: 1,
    increment: 1,
  };
  const direction = directions[key];
  if (direction === undefined) {
    return n;
  }
  if (p.detent && (shift || key.startsWith('Page'))) {
    if (direction > 0) {
      return p.stops.find((d) => d > n) ?? p.max;
    }
    return p.stops.findLast((d) => d < n) ?? p.min;
  }
  return n + p.step * direction * (shift || key.startsWith('Page') ? 10 : 1);
}
function beginDrag($: Update, message: Extract<typeof RangeMessage.Type, { _tag: 'Down' }>) {
  const p = $.props;
  const current = p.values ?? $.model.values;

  if (p.disabled || !current.length) {
    return $.model;
  }
  const raw = valueAt(p, message.fraction);
  const index = message.index >= 0 ? message.index : nearestIndex(current, raw);
  const result =
    message.index >= 0 ? { values: current, active: index } : select($, current, index, raw, true);
  const move = $.evolve({
    start: current,
    last: result.values,
    origin: message.fraction,
    active: result.active,
    values: p.values === undefined ? result.values : $.model.values,
  });
  return same(current, result.values) ? move : move.emit(Events.Changed({ values: result.values }));
}
export const rangeState = {
  init: Component.define(rangeSpec).init(($) => ({
    values: $.props.initial,
    start: [],
    last: [],
    active: -1,
    origin: 0,
    length: 0,
  })),
  update: ($: Update, message: typeof RangeMessage.Type) => {
    const p = $.props;
    const current = p.values ?? $.model.values;
    return RangeMessage.match(message, {
      Measure: ({ length }) => $.evolve({ length }),
      Down: (msg) => beginDrag($, msg),
      Move: ({ fraction }) => drag($, fraction),
      Delta: ({ points }) =>
        $.model.length > 0 ? drag($, $.model.origin + points / $.model.length) : $.model,
      Cancel: () => $.evolve({ active: -1 }),
      End: () => {
        const done = $.evolve({ active: -1 });
        return $.model.active >= 0 && !p.disabled && !same($.model.start, $.model.last)
          ? done.emit(Events.Committed({ values: $.model.last }))
          : done;
      },
      Key: ({ key, index: thumbIndex, shift }) => {
        const index = keyIndex(key, thumbIndex, current.length);
        const n = current[index];
        if (p.disabled || n === undefined) {
          return $.model;
        }
        const raw = keyValue(p, n, key, shift);
        const result = select($, current, index, raw, false);
        if (same(result.values, current)) {
          return $.model;
        }
        const move = p.values === undefined ? $.evolve({ values: result.values }) : $;
        return move
          .emit(Events.Changed({ values: result.values }))
          .emit(Events.Committed({ values: result.values }));
      },
    });
  },
};
export function thumbLabel(label: string | undefined, index: number, count: number) {
  if (count === 1) {
    return label ?? 'Value';
  }
  const position = count === 2 ? ['Minimum', 'Maximum'][index] : `Value ${index + 1} of ${count}`;
  return label ? `${label} ${position}` : position;
}
export function detentDetails<M>(o: SliderDetentsOptions<M>) {
  const formatted = o.format ? o.format(o.value) : String(o.value);
  const label = o.detents?.find((d) => typeof d !== 'number' && d.value === o.value);
  const suffix = typeof label === 'object' ? label.label : undefined;
  const shown = (n: number) => (o.format ? o.format(n) : String(n));
  const texts = [shown(o.min ?? 0), shown(o.max ?? 100)];
  for (const d of o.detents ?? []) {
    const value = typeof d === 'number' ? d : d.value;
    const name = typeof d === 'number' ? undefined : d.label;
    texts.push(name ? `${shown(value)} · ${name}` : shown(value));
  }
  // The readout is as wide as its longest text, so it does not jump as the value moves.
  let widest = '';
  for (const text of texts) {
    if (text.length > widest.length) {
      widest = text;
    }
  }
  return { formatted, suffix, widest, valueText: suffix ? `${formatted}, ${suffix}` : formatted };
}
export function progressValue(options: ProgressOptions) {
  const max = Number.isFinite(options.max) && Number(options.max) > 0 ? Number(options.max) : 100;
  const value =
    typeof options.value === 'number' && Number.isFinite(options.value)
      ? bounded(options.value, 0, max)
      : undefined;
  const measuredState = value === max ? 'complete' : 'loading';
  const state = value === undefined ? 'indeterminate' : measuredState;
  return { max, value, state, percent: percent(value ?? 0, 0, max) };
}
