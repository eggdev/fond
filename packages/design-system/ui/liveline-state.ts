import type {
  LivelineMomentum,
  LivelineOptions,
  LivelinePoint,
} from '@repo/design-system/ui/liveline-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const padTwo = (n: number) => String(n).padStart(2, '0');
export const defaultFormatValue = (v: number): string => v.toFixed(2);
export const defaultFormatTime = (t: number): string => {
  const date = new Date(t * 1000);
  return `${padTwo(date.getUTCHours())}:${padTwo(date.getUTCMinutes())}:${padTwo(date.getUTCSeconds())}`;
};

const PointSchema = Schema.Struct({ time: Schema.Number, value: Schema.Number });
const SeriesSchema = Schema.Struct({
  id: Schema.String,
  data: Schema.Array(PointSchema),
  value: Schema.Number,
  color: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
});
const ReferenceSchema = Schema.Struct({
  value: Schema.Number,
  label: Schema.optional(Schema.String),
});
const PaddingSchema = Schema.Struct({
  top: Schema.optional(Schema.Number),
  right: Schema.optional(Schema.Number),
  bottom: Schema.optional(Schema.Number),
  left: Schema.optional(Schema.Number),
});
const FormatFn = Schema.declare(
  (input): input is (v: number) => string => typeof input === 'function',
);

export const LivelineSharedProps = Schema.Struct({
  chartKey: Schema.String,
  data: Schema.Array(PointSchema),
  value: Schema.Number,
  series: Schema.optional(Schema.Array(SeriesSchema)),
  color: Schema.String,
  grid: Schema.Boolean,
  badge: Schema.Boolean,
  fill: Schema.Boolean,
  momentum: Schema.Union([Schema.Boolean, Schema.Literals(['up', 'down', 'flat'])]),
  scrub: Schema.Boolean,
  loading: Schema.Boolean,
  emptyText: Schema.optional(Schema.String),
  exaggerate: Schema.Boolean,
  showValue: Schema.Boolean,
  valueMomentumColor: Schema.Boolean,
  referenceLine: Schema.optional(ReferenceSchema),
  formatValue: FormatFn,
  formatTime: FormatFn,
  padding: Schema.optional(PaddingSchema),
  pulse: Schema.Boolean,
  lineWidth: Schema.Number,
  label: Schema.String,
  className: Schema.optional(Schema.String),
});
export type LivelineSharedPropsType = typeof LivelineSharedProps.Type;

function optionalProps<M>(options: LivelineOptions<M>) {
  return {
    ...(options.series === undefined ? {} : { series: options.series }),
    ...(options.emptyText === undefined ? {} : { emptyText: options.emptyText }),
    ...(options.referenceLine === undefined ? {} : { referenceLine: options.referenceLine }),
    ...(options.padding === undefined ? {} : { padding: options.padding }),
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

export function normalizeLivelineProps<M>(
  options: LivelineOptions<M>,
  defaultColor: string,
): LivelineSharedPropsType {
  const emptyData: ReadonlyArray<LivelinePoint> = [];
  const defaultMomentum: boolean | LivelineMomentum = true;
  const base = {
    chartKey: options.key ?? 'liveline',
    data: options.data ?? emptyData,
    value: options.value ?? 0,
    color: options.color ?? defaultColor,
    grid: options.grid ?? true,
    badge: options.badge ?? true,
    fill: options.fill ?? true,
    momentum: options.momentum ?? defaultMomentum,
    scrub: options.scrub ?? true,
  };
  const flags = {
    loading: options.loading ?? false,
    exaggerate: options.exaggerate ?? false,
    showValue: options.showValue ?? false,
    valueMomentumColor: options.valueMomentumColor ?? false,
    formatValue: options.formatValue ?? defaultFormatValue,
    formatTime: options.formatTime ?? defaultFormatTime,
    pulse: options.pulse ?? true,
    lineWidth: options.lineWidth ?? 2,
    label: options.label ?? 'Liveline chart',
  };
  return { ...base, ...flags, ...optionalProps(options) };
}

export const LivelineMessage = UiSchema.TaggedEnum({
  SeriesToggled: { id: Schema.String },
  HoverMoved: { index: Schema.Number },
  HoverCleared: {},
});
export const LivelineEvents = UiSchema.TaggedEnum({
  SeriesToggle: { id: Schema.String, visible: Schema.Boolean },
});
export const LivelineModel = Schema.Struct({
  hidden: Schema.Array(Schema.String),
  hoverIndex: Schema.Number,
});
export type LivelineModelType = typeof LivelineModel.Type;

export function toggleHiddenSeries(
  hidden: ReadonlyArray<string>,
  allIds: ReadonlyArray<string>,
  id: string,
) {
  if (hidden.includes(id)) {
    return { next: hidden.filter((item) => item !== id), visible: true, changed: true };
  }
  const visibleCount = allIds.filter((item) => !hidden.includes(item)).length;
  if (visibleCount <= 1) {
    return { next: hidden, visible: true, changed: false };
  }
  return { next: [...hidden, id], visible: false, changed: true };
}
