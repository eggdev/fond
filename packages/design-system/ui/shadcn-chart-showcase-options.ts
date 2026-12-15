import type { LegendIcon, MiniChartSpec } from '@repo/design-system/ui/chart-chrome-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The four shadcn chart pages: axis labels, the default legend, the default tooltip and a title with a description. */
export const shadcnShowcaseNames = [
  'charts-shadcn-axis-label',
  'charts-shadcn-default-legend',
  'charts-shadcn-default-tooltip',
  'charts-shadcn-title-desc',
] as const;
export type ShadcnShowcaseName = (typeof shadcnShowcaseNames)[number];

export type ShadcnChartShowcaseOptions = {
  readonly name: ShadcnShowcaseName;
};

export type PieSlice = {
  readonly key: string;
  readonly label: string;
  readonly value: number;
  readonly color: `#${string}`;
};

export type PieSpec = {
  readonly id: string;
  readonly title: string;
  readonly desc?: string;
  readonly width: number;
  readonly height: number;
  readonly slices: ReadonlyArray<PieSlice>;
};

export type ShowcaseChart =
  | { readonly kind: 'cartesian'; readonly spec: MiniChartSpec }
  | { readonly kind: 'pie'; readonly spec: PieSpec };

/** The tooltip's formatters and styles, as the source passes them to `ChartTooltip`. */
export type ShowcaseTooltip = {
  readonly separator?: string;
  readonly label?: (label: string) => string;
  readonly format?: (value: number, name: string) => readonly [string, string];
  /** The smaller panel: a tighter radius and padding, a bold figure and a small label. */
  readonly compact?: boolean;
};

export type ShowcaseLegendItem = {
  readonly key: string;
  readonly name: string;
  readonly color: string;
  readonly icon: LegendIcon;
};

export type ShowcaseLegend = {
  readonly position?: 'bottom' | 'top' | 'right';
  readonly align?: 'center' | 'end';
  readonly icon?: LegendIcon;
  readonly format?: (name: string) => string;
  /** A click on a row hides its series, and hovering or focusing it dims the others. */
  readonly interactive?: boolean;
  /** Rows that replace the ones the series give. */
  readonly items?: ReadonlyArray<ShowcaseLegendItem>;
};

export type ShowcaseCell = {
  readonly id: string;
  readonly title: string;
  readonly chart: ShowcaseChart;
  readonly tooltip?: ShowcaseTooltip;
  readonly legend?: ShowcaseLegend;
};

const Props = Schema.Struct({ name: Schema.Literals(shadcnShowcaseNames) });

const Model = Schema.Struct({
  /** The id of the cell with an inspected row, or an empty string. */
  cell: Schema.String,
  index: Schema.Int,
  /** The series of the interactive legend in focus, or an empty string. */
  active: Schema.String,
  /** The series that a click on the interactive legend hid. */
  hidden: Schema.Array(Schema.String),
});
export type ShowcaseModel = typeof Model.Type;

export const shadcnShowcaseMessages = {
  Inspected: { cell: Schema.String, index: Schema.Int },
  Cleared: {},
  Highlighted: { key: Schema.String },
  Toggled: { key: Schema.String },
} as const;
export const ShadcnShowcaseMessage = UiSchema.TaggedEnum(shadcnShowcaseMessages);

export const shadcnShowcaseSpec = {
  name: 'DesignSystemShadcnChartShowcase',
  props: Props,
  model: Model,
  message: ShadcnShowcaseMessage,
};

type Context = { model: ShowcaseModel };

export const shadcnShowcaseBehavior = {
  init: (): ShowcaseModel => ({ cell: '', index: -1, active: '', hidden: [] }),
  update: {
    Inspected: (
      { model }: Context,
      { cell, index }: { cell: string; index: number },
    ): ShowcaseModel =>
      cell === model.cell && index === model.index ? model : { ...model, cell, index },
    Cleared: ({ model }: Context): ShowcaseModel =>
      model.cell === '' ? model : { ...model, cell: '', index: -1 },
    Highlighted: ({ model }: Context, { key }: { key: string }): ShowcaseModel =>
      key === model.active ? model : { ...model, active: key },
    Toggled: ({ model }: Context, { key }: { key: string }): ShowcaseModel => ({
      ...model,
      hidden: model.hidden.includes(key)
        ? model.hidden.filter((hiddenKey) => hiddenKey !== key)
        : [...model.hidden, key],
    }),
  },
};
