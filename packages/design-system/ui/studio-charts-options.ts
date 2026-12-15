import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

/**
 * The dot-matrix palette of the studio charts: each hue keeps at least 4.5:1
 * against the dark surface (`#0d0e11`), so a mark reads well past the 3:1 a
 * graphic needs.
 */
export const studioPalette = ['#7c86f2', '#26b5ce', '#f2994a', '#a78bfa', '#34d399'] as const;
export const paletteColor = (index: number): string =>
  studioPalette[index % studioPalette.length] ?? studioPalette[0];

export type StudioMemberChartOptions<M = never> = {
  /** Tells two charts in one view apart. */
  readonly key?: string | undefined;
  /** New members per day, oldest first, with at least twice the longest range. */
  readonly daily: ReadonlyArray<number>;
  /** The last day of `daily`, `YYYY-MM-DD`. */
  readonly endDate: string;
  /** Range buttons as day counts: 7, 14, 30 and 90 by default. */
  readonly ranges?: ReadonlyArray<number> | undefined;
  readonly defaultRange?: number | undefined;
  readonly title?: string | undefined;
  readonly className?: string | undefined;
  /** The days of the range the reader picked. */
  readonly onRangeChange?: ((days: number) => M | undefined) | undefined;
};

export type PaymentMethod = {
  readonly label: string;
  /** A hex color. Left out, the palette's color for its position. */
  readonly color?: string | undefined;
};
export type PaymentBranch = {
  readonly label: string;
  /** One amount per method, in the order of `methods`. */
  readonly amounts: ReadonlyArray<number>;
};
export type PaymentRange = {
  readonly value: string;
  readonly label: string;
  /** The line at the top right, such as "This month". */
  readonly caption: string;
  /** The line under the total, such as "processed this month". */
  readonly context: string;
  /** Change against the period before, in percent. */
  readonly change: number;
  readonly branches: ReadonlyArray<PaymentBranch>;
};
export type StudioPaymentsChartOptions<M = never> = {
  readonly key?: string | undefined;
  readonly title: string;
  readonly methods: ReadonlyArray<PaymentMethod>;
  readonly ranges: ReadonlyArray<PaymentRange>;
  readonly defaultRange?: string | undefined;
  readonly className?: string | undefined;
  readonly onRangeChange?: ((range: string) => M | undefined) | undefined;
  /** The method and branch kept lit; -1 for none. */
  readonly onSelectionChange?:
    | ((selection: { readonly method: number; readonly branch: number }) => M | undefined)
    | undefined;
};

export type DonutItem = { readonly label: string; readonly value: number };
export type DonutRange = {
  readonly value: string;
  /** The switch button's text. */
  readonly label: string;
  /** The line at the top right, such as "Month to date". */
  readonly caption: string;
  readonly items: ReadonlyArray<DonutItem>;
};
export type StudioPlanDonutOptions<M = never> = {
  readonly key?: string | undefined;
  readonly title: string;
  /** The text after the total, such as "total members". */
  readonly totalLabel: string;
  readonly ranges: ReadonlyArray<DonutRange>;
  readonly defaultRange?: string | undefined;
  readonly className?: string | undefined;
  readonly onRangeChange?: ((range: string) => M | undefined) | undefined;
  /** The index of the plan kept lit; -1 for none. */
  readonly onSelectionChange?: ((index: number) => M | undefined) | undefined;
};

const Resized = { width: Schema.Number, height: Schema.Number };
const At = { x: Schema.Number, y: Schema.Number };

export const MemberMessage = UiSchema.TaggedEnum({
  Picked: { days: Schema.Number },
  /** The day under the pointer or the keys; -1 for none. */
  Hovered: { index: Schema.Number },
  Stepped: { delta: Schema.Number },
  Resized,
  /** Native: a press, in the plot's box from its top left corner. */
  Touched: At,
  /** Native: the press as fractions of the plot, once measured. */
  Located: At,
});
export const MemberEvents = UiSchema.TaggedEnum({ RangeChanged: { days: Schema.Number } });
export const memberSpec = {
  name: 'StudioMemberChart',
  props: Schema.Struct({
    daily: Schema.Array(Schema.Number),
    endDate: Schema.String,
    ranges: Schema.Array(Schema.Number),
    defaultRange: Schema.Number,
    title: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    days: Schema.Number,
    hover: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  }),
  message: MemberMessage,
  events: MemberEvents,
} as const;

const methodSchema = Schema.Struct({ label: Schema.String, color: Schema.String });
const branchSchema = Schema.Struct({ label: Schema.String, amounts: Schema.Array(Schema.Number) });
export const PaymentsMessage = UiSchema.TaggedEnum({
  Picked: { range: Schema.String },
  /** The method and branch to light; -1 leaves that one unlit, both -1 clears. */
  Hovered: { method: Schema.Number, branch: Schema.Number },
  /** Keeps the method and branch lit, or lets go when they already are; -1 skips that one. */
  Pinned: { method: Schema.Number, branch: Schema.Number },
  Resized,
  Touched: At,
  Located: At,
});
export const PaymentsEvents = UiSchema.TaggedEnum({
  RangeChanged: { range: Schema.String },
  SelectionChanged: { method: Schema.Number, branch: Schema.Number },
});
export const paymentsSpec = {
  name: 'StudioPaymentsChart',
  props: Schema.Struct({
    title: Schema.String,
    methods: Schema.Array(methodSchema),
    ranges: Schema.Array(
      Schema.Struct({
        value: Schema.String,
        label: Schema.String,
        caption: Schema.String,
        context: Schema.String,
        change: Schema.Number,
        branches: Schema.Array(branchSchema),
      }),
    ),
    defaultRange: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    range: Schema.String,
    hoverMethod: Schema.Number,
    hoverBranch: Schema.Number,
    pinMethod: Schema.Number,
    pinBranch: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  }),
  message: PaymentsMessage,
  events: PaymentsEvents,
} as const;

export const DonutMessage = UiSchema.TaggedEnum({
  Picked: { range: Schema.String },
  Hovered: { index: Schema.Number },
  Pinned: { index: Schema.Number },
  Resized,
  Touched: At,
  Located: At,
});
export const DonutEvents = UiSchema.TaggedEnum({
  RangeChanged: { range: Schema.String },
  SelectionChanged: { index: Schema.Number },
});
export const donutSpec = {
  name: 'StudioPlanDonut',
  props: Schema.Struct({
    title: Schema.String,
    totalLabel: Schema.String,
    ranges: Schema.Array(
      Schema.Struct({
        value: Schema.String,
        label: Schema.String,
        caption: Schema.String,
        items: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Number })),
      }),
    ),
    defaultRange: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    range: Schema.String,
    hover: Schema.Number,
    pin: Schema.Number,
    width: Schema.Number,
    height: Schema.Number,
  }),
  message: DonutMessage,
  events: DonutEvents,
} as const;

const classProp = (className: string | undefined) => (className === undefined ? {} : { className });

export function memberProps<M>(options: StudioMemberChartOptions<M>) {
  const ranges = options.ranges ?? [7, 14, 30, 90];
  const first = ranges[0] ?? 30;
  return {
    daily: options.daily,
    endDate: options.endDate,
    ranges,
    defaultRange: options.defaultRange ?? (ranges.includes(30) ? 30 : first),
    title: options.title ?? 'New members',
    ...classProp(options.className),
  };
}

export function paymentsProps<M>(options: StudioPaymentsChartOptions<M>) {
  return {
    title: options.title,
    methods: options.methods.map((method, index) => ({
      label: method.label,
      color: method.color ?? paletteColor(index),
    })),
    ranges: options.ranges,
    defaultRange: options.defaultRange ?? options.ranges[0]?.value ?? '',
    ...classProp(options.className),
  };
}

export function donutProps<M>(options: StudioPlanDonutOptions<M>) {
  return {
    title: options.title,
    totalLabel: options.totalLabel,
    ranges: options.ranges,
    defaultRange: options.defaultRange ?? options.ranges[0]?.value ?? '',
    ...classProp(options.className),
  };
}

/** The route names the gallery registers for this kit. */
export const studioKitRouteNames = [
  'magnetic-drop-zone',
  'studio-member-chart',
  'studio-payments-chart',
  'studio-plan-donut',
] as const;
export type StudioKitRouteName = (typeof studioKitRouteNames)[number];

// Numbers the scenes and the views share.
export const r1 = (value: number) => Math.round(value * 10) / 10;
export const sum = (values: ReadonlyArray<number>) => values.reduce((a, b) => a + b, 0);
export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

/** A steady pseudo-random number in 0..1 for a grid cell. */
export function noise(a: number, b: number, salt = 0): number {
  const x = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43_758.5453;
  return x - Math.floor(x);
}

/** Cubic Hermite interpolation through evenly spaced `values`, sampled at `t` in 0..1. */
export function smooth(values: ReadonlyArray<number>, t: number): number {
  const n = values.length;
  const at = (k: number) => values[clamp(k, 0, n - 1)] ?? 0;
  if (n < 2) {
    return at(0);
  }
  const x = clamp(t, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  const [u, tangent] = [x - i, (k: number) => (at(k + 1) - at(k - 1)) / 2];
  const [u2, u3] = [u * u, u * u * u];
  return (
    (2 * u3 - 3 * u2 + 1) * at(i) +
    (u3 - 2 * u2 + u) * tangent(i) +
    (-2 * u3 + 3 * u2) * at(i + 1) +
    (u3 - u2) * tangent(i + 1)
  );
}

/** A date such as "Jun 15", `back` days before `end` (`YYYY-MM-DD`). */
export function dayLabel(end: string, back: number): string {
  const date = new Date(`${end}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - back);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const trim = (n: number) => String(Math.round(n * 100) / 100);
export const percentChange = (now: number, before: number): number =>
  before === 0 ? 0 : Math.round(((now - before) / before) * 100);
export const formatCount = (value: number) => Math.round(value).toLocaleString('en-US');
export const formatMoney = (value: number) => `$${formatCount(value)}`;
export function formatMoneyShort(value: number): string {
  if (value === 0) {
    return '$0';
  }
  if (value >= 1_000_000) {
    return `$${trim(value / 1_000_000)}M`;
  }
  return value >= 1000 ? `$${trim(value / 1000)}k` : `$${trim(value)}`;
}
/** The next 1, 2, 2.5, 5 or 10 times a power of ten at or above `value`. */
export function niceMax(value: number): number {
  if (value <= 0) {
    return 1;
  }
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((step) => step * power).find((step) => step >= value) ?? 10 * power;
}

export type UpdateOf<
  S extends {
    readonly props: { readonly Type: unknown };
    readonly model: { readonly Type: unknown };
    readonly message: { readonly Type: unknown };
    readonly events: { readonly Type: unknown };
  },
> = Component.Update<
  S['model']['Type'],
  S['message']['Type'],
  S['events']['Type'],
  S['props']['Type']
>;

/** The range the reader picked, or the first one. */
export const rangeOf = <R extends { readonly value: string }>(
  ranges: ReadonlyArray<R>,
  value: string,
) => ranges.find((range) => range.value === value) ?? ranges[0];
