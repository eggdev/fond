import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const radialChartNames = [
  'chart-radial',
  'chart-radial-grid',
  'chart-radial-label',
  'chart-radial-shape',
  'chart-radial-simple',
  'chart-radial-stacked',
  'chart-radial-text',
] as const;
export type RadialChartName = (typeof radialChartNames)[number];

export function radialDemos<T>(render: (name: RadialChartName) => T) {
  return {
    'chart-radial': () => render('chart-radial'),
    'chart-radial-grid': () => render('chart-radial-grid'),
    'chart-radial-label': () => render('chart-radial-label'),
    'chart-radial-shape': () => render('chart-radial-shape'),
    'chart-radial-simple': () => render('chart-radial-simple'),
    'chart-radial-stacked': () => render('chart-radial-stacked'),
    'chart-radial-text': () => render('chart-radial-text'),
  } satisfies globalThis.Record<RadialChartName, () => T>;
}

/** The measured size of the host box. The source draws a 250px square. */
export type RadialChartOptions = {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
};

const RadialModel = Schema.Struct({
  /** The inspected row, or -1 when nothing is inspected. */
  index: Schema.Int,
  /** Where the tooltip anchors, in the chart's own units. */
  x: Schema.Number,
  y: Schema.Number,
  /** The last measured size of the tooltip card, in the same units. */
  width: Schema.Number,
  height: Schema.Number,
});
type RadialModelType = typeof RadialModel.Type;
export const radialMessages = {
  Hover: { index: Schema.Int, x: Schema.Number, y: Schema.Number },
  Sized: { width: Schema.Number, height: Schema.Number },
} as const;
export const RadialMessage = UiSchema.TaggedEnum(radialMessages);
export const radialSpec = {
  name: 'DesignSystemRadialChart',
  props: Schema.Struct({
    name: Schema.Literals(radialChartNames),
    width: Schema.optional(Schema.Number),
    height: Schema.optional(Schema.Number),
  }),
  model: RadialModel,
  message: RadialMessage,
};
export const radialBehavior = {
  init: (): RadialModelType => ({ index: -1, x: 0, y: 0, width: 0, height: 0 }),
  update: {
    Hover: (
      { model }: { model: RadialModelType },
      { index, x, y }: { index: number; x: number; y: number },
    ) => (index < 0 ? { ...model, index } : { ...model, index, x, y }),
    Sized: (
      { model }: { model: RadialModelType },
      { width, height }: { width: number; height: number },
    ) => (width > 0 && height > 0 ? { ...model, width, height } : model),
  },
};
