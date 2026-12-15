import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What lays a gauge out: a fixed box, or the box its parent gives it and the page measures. */
type GaugeMode = 'arc' | 'arc-responsive' | 'linear' | 'linear-responsive';

export function gaugeMode(options: GaugeOptions): GaugeMode {
  if (options.orientation === 'linear') {
    return options.width === undefined ? 'linear-responsive' : 'linear';
  }
  // The source ignores a lone width or height: both pin the box, otherwise the parent does.
  return options.width !== undefined && options.height !== undefined ? 'arc' : 'arc-responsive';
}

/** The narrowest a responsive gauge draws: the source's 300px arc and 200px linear track. */
export function gaugeMinWidth(options: GaugeOptions) {
  return options.minWidth ?? (options.orientation === 'linear' ? 200 : 300);
}

/** The thickness of a responsive linear track, in pixels. */
export function gaugeTrackHeight(options: GaugeOptions) {
  return options.linearHeight ?? 24;
}

/**
 * The square that holds an arc's center statistic. It is the size of the donut hole less 16px, and
 * the whole block sits 8% of the chart's size below the middle.
 */
export function gaugeCenterBox(size: number) {
  return { size: Math.max(size * 0.2, 52) * 2 - 16, offset: size * 0.08 };
}

/** The size a responsive gauge reports back once the page has laid out its box. */
const gaugeMessages = { Sized: { width: Schema.Number, height: Schema.Number } } as const;
export const GaugeMessage = UiSchema.TaggedEnum(gaugeMessages);
const GaugeModel = Schema.Struct({ width: Schema.Number, height: Schema.Number });
export type GaugeModelType = typeof GaugeModel.Type;
export const gaugeSpec = {
  name: 'DesignSystemGaugeBox',
  // The options are plain data and differ per call, as in the source's `spec`.
  props: Schema.Struct({ options: Schema.Any }),
  model: GaugeModel,
  message: GaugeMessage,
};
export const gaugeBehavior = {
  init: (): GaugeModelType => ({ width: 0, height: 0 }),
  update: {
    Sized: (
      { model }: { model: GaugeModelType },
      { width, height }: { width: number; height: number },
    ) => (model.width === width && model.height === height ? model : { width, height }),
  },
};

/**
 * The size to draw a responsive gauge at once the box is measured, or nothing before then.
 * An arc takes the measured box. A linear track takes the width and its own thickness.
 */
export function gaugeResponsiveSize(options: GaugeOptions, measured: GaugeModelType) {
  if (measured.width <= 0) {
    return;
  }
  if (options.orientation === 'linear') {
    return { width: measured.width, height: gaugeTrackHeight(options) };
  }
  return measured.height > 0 ? measured : undefined;
}
