import type {
  InsightCard,
  InsightCardsOptions,
  InsightColumn,
  InsightProse,
  InsightTone,
  InsightView,
} from '@repo/design-system/ui/insight-cards-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const formatPercent = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
const formatMoney = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;

const MINT_POINTS = [-2.9, -3.4, -3.05, -3.86, -3.52, -4.1, -3.82, -4.41] as const;
const PISTACHIO_POINTS = [0.22, 0.58, 0.42, 0.91, 0.76, 1.08, 0.96, 1.15] as const;
const SPEND_POINTS = [274, 289, 264, 307, 331, 1210, 1718, 2112] as const;
const USAGE_POINTS = [18, 19, 17, 21, 22, 58, 81, 96] as const;

type AllocationSegment = {
  readonly name: string;
  readonly label: string;
  readonly pct: number;
  readonly amount: string;
  readonly tone: InsightTone;
};

const SEGMENTS: ReadonlyArray<AllocationSegment> = [
  { name: 'VAN', label: 'Vanilla', pct: 72.5, amount: '$51,785', tone: 'warn' },
  { name: 'CHOC', label: 'Chocolate', pct: 22.8, amount: '$16,278', tone: 'info' },
  { name: 'MINT', label: 'Mint', pct: 4.7, amount: '$3,357', tone: 'accent' },
];

const ALLOCATION_DETAIL =
  'Contribution snapshot across current inventory value. Segment selection changes the inspected group without moving the card.';

type InsightPage = {
  readonly key: 'compare' | 'anomaly' | 'allocation';
  readonly prose: ReadonlyArray<InsightProse>;
  readonly pill: string;
};

const COMPARE_PAGE: InsightPage = {
  key: 'compare',
  prose: [
    { kind: 'text', text: 'The worst performer in your ' },
    { kind: 'entity', text: 'Creamery', tone: 'warn' },
    { kind: 'text', text: ' is Rocky Road, down ' },
    { kind: 'mono', text: '-6%', tone: 'error' },
    { kind: 'text', text: ' or ' },
    { kind: 'mono', text: '-$2,453.44', tone: 'error' },
    { kind: 'text', text: '.' },
  ],
  pill: 'Should I rebalance flavors?',
};

const PAGES: ReadonlyArray<InsightPage> = [
  COMPARE_PAGE,
  {
    key: 'anomaly',
    prose: [
      { kind: 'text', text: 'Unusually high freezer bill on ' },
      { kind: 'strong', text: 'Dec 13' },
      { kind: 'text', text: ': ' },
      { kind: 'mono', text: '+$1,834.66', tone: 'error' },
      { kind: 'text', text: ' above your average.' },
    ],
    pill: 'Get tips on cutting freezer costs',
  },
  {
    key: 'allocation',
    prose: [
      { kind: 'text', text: "You're heavily invested in " },
      { kind: 'entity', text: 'Vanilla', tone: 'warn' },
      { kind: 'text', text: ", and it's " },
      { kind: 'strong', text: '72.5%' },
      { kind: 'text', text: ' of your case.' },
    ],
    pill: 'If we look at seasonals, what changes?',
  },
];

export const INSIGHT_PAGE_COUNT = PAGES.length;

export const InsightCardsMessage = UiSchema.TaggedEnum({
  Moved: { direction: Schema.Number },
  Prompted: { prompt: Schema.String },
  MetricChanged: { metric: Schema.Literals(['spend', 'usage']) },
  ColumnPicked: { index: Schema.NullOr(Schema.Number) },
  SegmentPicked: { name: Schema.String },
});

export const InsightCardsEvents = UiSchema.TaggedEnum({
  Prompt: { prompt: Schema.String },
});

export const insightCardsSpec = {
  name: 'InsightCards',
  props: Schema.Struct({
    label: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    page: Schema.Number,
    metric: Schema.Literals(['spend', 'usage']),
    column: Schema.NullOr(Schema.Number),
    segment: Schema.String,
  }),
  message: InsightCardsMessage,
  events: InsightCardsEvents,
} as const;

type Props = typeof insightCardsSpec.props.Type;
type Model = typeof insightCardsSpec.model.Type;

export function insightCardsProps<M>(options: InsightCardsOptions<M>): Props {
  return {
    label: options.label ?? 'Insights',
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

const definition = Component.define(insightCardsSpec);
const state = {
  init: definition.init(() => ({
    page: 0,
    metric: 'spend' as const,
    column: null,
    segment: SEGMENTS[0]?.name ?? 'VAN',
  })),
  update: definition.update({
    Moved: ($, { direction }) =>
      $.evolve({
        page: ($.model.page + direction + PAGES.length) % PAGES.length,
        column: null,
      }),
    Prompted: ($, { prompt }) => $.emit(InsightCardsEvents.Prompt({ prompt })),
    MetricChanged: ($, { metric }) => $.evolve({ metric, column: null }),
    ColumnPicked: ($, { index }) =>
      $.model.column === index ? $.model : $.evolve({ column: index }),
    SegmentPicked: ($, { name }) => $.evolve({ segment: name }),
  }),
};

type Update = Component.Update<
  Model,
  typeof InsightCardsMessage.Type,
  typeof InsightCardsEvents.Type,
  Props
>;

export const insightCardsState = {
  init: state.init,
  update: ($: Update, message: typeof InsightCardsMessage.Type) => state.update($, message),
};

function scaleBar(value: number, max: number): number {
  if (max <= 0) {
    return 14;
  }
  return Math.max(14, Math.min(100, Math.round((Math.abs(value) / max) * 100)));
}

function compareCard(column: number | null): InsightCard {
  const latestMint = MINT_POINTS.at(-1) ?? -4.41;
  const latestPistachio = PISTACHIO_POINTS.at(-1) ?? 1.15;
  const maxMint = Math.max(...MINT_POINTS.map((v) => Math.abs(v)));
  const maxPistachio = Math.max(...PISTACHIO_POINTS.map((v) => Math.abs(v)));
  const columns: InsightColumn[] = MINT_POINTS.map((mint, index) => {
    const pistachio = PISTACHIO_POINTS[index] ?? 0;
    return {
      index,
      label: `Point ${index + 1}: Mint Chip ${formatPercent(mint)}, Pistachio ${formatPercent(pistachio)}`,
      bars: [
        { pct: scaleBar(mint, maxMint), tone: 'warn' },
        { pct: scaleBar(pistachio, maxPistachio), tone: 'accent' },
      ],
      active: column === index,
    };
  });
  const activeMint = column === null ? undefined : MINT_POINTS[column];
  const activePistachio = column === null ? undefined : PISTACHIO_POINTS[column];
  const readout =
    activeMint !== undefined && activePistachio !== undefined
      ? `Mint ${formatPercent(activeMint)} · Pistachio ${formatPercent(activePistachio)}`
      : 'Trend snapshot';
  return {
    kind: 'compare',
    summary: [
      {
        name: 'Mint Chip',
        delta: formatPercent(latestMint),
        sub: '-$2,377.66',
        deltaTone: 'error',
        dotTone: 'warn',
      },
      {
        name: 'Pistachio',
        delta: formatPercent(latestPistachio),
        sub: '+$617.22',
        deltaTone: 'success',
        dotTone: 'accent',
      },
    ],
    readout,
    columns,
  };
}

function anomalyCard(metric: 'spend' | 'usage', column: number | null): InsightCard {
  const points = metric === 'spend' ? SPEND_POINTS : USAGE_POINTS;
  const max = Math.max(...points);
  const formatValue = (v: number) => (metric === 'spend' ? formatMoney(v) : `${Math.round(v)} kWh`);
  const threshold = metric === 'spend' ? '$2,112 threshold' : '82 kWh threshold';
  const columns: InsightColumn[] = points.map((value, index) => ({
    index,
    label: `Point ${index + 1}: ${formatValue(value)}`,
    bars: [{ pct: scaleBar(value, max), tone: 'error' }],
    active: column === index,
  }));
  const activeValue = column === null ? undefined : points[column];
  const latestSpend = SPEND_POINTS.at(-1) ?? 2112;
  return {
    kind: 'anomaly',
    title: 'High freezer spend',
    metric,
    readout: activeValue === undefined ? threshold : formatValue(activeValue),
    columns,
    total: `${formatMoney(latestSpend)} spent`,
    delta: '+$1,834.66',
    note: 'vs 3 months',
  };
}

function allocationCard(selected: string): InsightCard {
  const active = SEGMENTS.find((segment) => segment.name === selected) ?? SEGMENTS[0];
  return {
    kind: 'allocation',
    title: 'Vanilla allocation',
    amount: active?.amount ?? '$51,785',
    segments: SEGMENTS.map((segment) => ({
      name: segment.name,
      label: segment.label,
      pct: segment.pct,
      tone: segment.tone,
      on: segment.name === (active?.name ?? 'VAN'),
      aria: `${segment.label}: ${segment.pct}%`,
    })),
    detailTitle: active?.label ?? 'Vanilla',
    detail: ALLOCATION_DETAIL,
  };
}

/** Derives the active carousel page and its card view model. */
export function insightCardsView(model: Model): InsightView {
  const page = PAGES[model.page] ?? COMPARE_PAGE;
  let card: InsightCard;
  if (page.key === 'compare') {
    card = compareCard(model.column);
  } else if (page.key === 'anomaly') {
    card = anomalyCard(model.metric, model.column);
  } else {
    card = allocationCard(model.segment);
  }
  return {
    key: page.key,
    page: model.page,
    count: PAGES.length,
    prose: page.prose,
    pill: page.pill,
    card,
  };
}
