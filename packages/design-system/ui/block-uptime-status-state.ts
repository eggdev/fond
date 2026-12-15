import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import type { Status } from '@repo/design-system/ui/block-colors';
import { uptimeDataOf } from '@repo/design-system/ui/block-uptime-status-dataset';
import * as BlockUptimeStatusFormat from '@repo/design-system/ui/block-uptime-status-format';
import type { BlockUptimeStatusOptions } from '@repo/design-system/ui/block-uptime-status-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockUptimeStatusMessage = UiSchema.TaggedEnum({
  Selected: { index: Schema.Number },
  RadioKey: { key: Schema.String },
  BarHovered: { service: Schema.Number, day: Schema.Number },
  BarClicked: { service: Schema.Number, day: Schema.Number },
  StripFocused: { service: Schema.Number },
  StripBlurred: {},
  StripKey: { service: Schema.Number, key: Schema.String },
  ChartHovered: { index: Schema.Number },
  ChartFocused: {},
  ChartBlurred: {},
  ChartKey: { key: Schema.String },
  OpenedIncident: { id: Schema.String },
  ClosedIncident: {},
  ShownInChart: { index: Schema.Number },
  MeasuredChart: { width: Schema.Number, height: Schema.Number },
  MeasuredStrip: { width: Schema.Number },
  Retried: {},
});

const BlockUptimeStatusEvents = UiSchema.TaggedEnum({
  ServiceChanged: { id: Schema.String },
  IncidentOpened: { id: Schema.String },
  RetryAsked: {},
});

export const blockUptimeStatusSpec = {
  name: 'DesignSystemBlockUptimeStatus',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    subtitle: Schema.String,
    services: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        uptime: Schema.Number,
        status: Schema.Literals(['good', 'watch', 'risk']),
        response: Schema.Array(Schema.Number),
      }),
    ),
    incidents: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        service: Schema.String,
        date: Schema.String,
        status: Schema.Literals(['watch', 'risk']),
        title: Schema.String,
        minutes: Schema.Number,
        started: Schema.String,
        effect: Schema.String,
        ongoing: Schema.optional(Schema.Boolean),
      }),
    ),
    start: Schema.String,
    days: Schema.Number,
    responseTimes: Schema.Array(Schema.String),
    defaultService: Schema.String,
    maxIncidents: Schema.Number,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    selected: Schema.Number,
    moved: Schema.Number,
    hoverService: Schema.Number,
    hoverDay: Schema.Number,
    focusService: Schema.Number,
    focusDay: Schema.Number,
    chartHover: Schema.Number,
    chartFocus: Schema.Number,
    open: Schema.String,
    lastOpen: Schema.String,
    returned: Schema.Number,
    chartWidth: Schema.Number,
    chartHeight: Schema.Number,
    stripWidth: Schema.Number,
  }),
  message: BlockUptimeStatusMessage,
  events: BlockUptimeStatusEvents,
} as const;

type Props = typeof blockUptimeStatusSpec.props.Type;
type Model = typeof blockUptimeStatusSpec.model.Type;
const Message = BlockUptimeStatusMessage;
const Events = BlockUptimeStatusEvents;
type Update = Component.Update<Model, typeof Message.Type, typeof Events.Type, Props>;
const definition = Component.define(blockUptimeStatusSpec);

function stepIndex(at: number, last: number, key: string, vertical = false): number {
  if (key === 'ArrowRight' || (vertical && key === 'ArrowDown')) {
    return BlockUptimeStatusFormat.clamp(at + 1, 0, last);
  }
  if (key === 'ArrowLeft' || (vertical && key === 'ArrowUp')) {
    return BlockUptimeStatusFormat.clamp(at - 1, 0, last);
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return last;
  }
  return at;
}

/** The service at `index`, picked: the model moves, and the caller hears which service. */
const pick = ($: Update, index: number, fields: Partial<Model> = {}) => {
  const selected = BlockUptimeStatusFormat.clamp(index, 0, $.props.services.length - 1);
  const id = $.props.services[selected]?.id ?? '';
  const next = $.evolve({ ...fields, selected });
  return selected === $.model.selected || id === ''
    ? next
    : next.emit(Events.ServiceChanged({ id }));
};

export const blockUptimeStatusState = {
  init: definition.init(($) => ({
    selected: Math.max(
      0,
      $.props.services.findIndex((s) => s.id === $.props.defaultService),
    ),
    moved: 0,
    hoverService: -1,
    hoverDay: -1,
    focusService: -1,
    focusDay: $.props.days - 1,
    chartHover: -1,
    chartFocus: -1,
    open: '',
    lastOpen: '',
    returned: 0,
    chartWidth: 320,
    chartHeight: 180,
    stripWidth: 280,
  })),
  update: ($: Update, message: typeof Message.Type) => {
    const d = uptimeDataOf($.props);
    const lastDay = $.props.days - 1;
    const lastPoint = $.props.responseTimes.length - 1;
    const open = (id: string, fields: Partial<Model>) => {
      const next = pick($, fields.selected ?? $.model.selected, {
        ...fields,
        ...(id === '' ? {} : { open: id }),
      });
      return id === '' || id === $.model.open ? next : next.emit(Events.IncidentOpened({ id }));
    };
    return Message.match(message, {
      Selected: ({ index }) => pick($, index, { moved: 0 }),
      RadioKey: ({ key }) => {
        const at = $.model.selected;
        const index = stepIndex(at, $.props.services.length - 1, key, true);
        return index === at ? $.model : pick($, index, { moved: $.model.moved + 1 });
      },
      BarHovered: ({ service, day }) => $.evolve({ hoverService: service, hoverDay: day }),
      BarClicked: ({ service, day }) =>
        open(d.incidentOn(service, day)?.id ?? '', {
          selected: service,
          moved: 0,
          focusDay: BlockUptimeStatusFormat.clamp(day, 0, lastDay),
        }),
      StripFocused: ({ service }) =>
        $.evolve({
          focusService: service,
          focusDay: $.model.focusService === service ? $.model.focusDay : lastDay,
        }),
      StripBlurred: () => $.evolve({ focusService: -1 }),
      StripKey: ({ service, key }) => {
        const day = $.model.focusDay;
        if (key === 'Enter' || key === ' ') {
          return open(d.incidentOn(service, day)?.id ?? '', { selected: service, moved: 0 });
        }
        return $.evolve({ focusDay: stepIndex(day, lastDay, key) });
      },
      ChartHovered: ({ index }) => $.evolve({ chartHover: index }),
      ChartFocused: () => ($.model.chartFocus >= 0 ? $.model : $.evolve({ chartFocus: lastPoint })),
      ChartBlurred: () => $.evolve({ chartFocus: -1 }),
      ChartKey: ({ key }) => {
        const at = $.model.chartFocus < 0 ? lastPoint : $.model.chartFocus;
        return $.evolve({ chartFocus: stepIndex(at, lastPoint, key), chartHover: -1 });
      },
      OpenedIncident: ({ id }) => open(id, {}),
      ClosedIncident: () =>
        $.evolve({ open: '', lastOpen: $.model.open, returned: $.model.returned + 1 }),
      ShownInChart: ({ index }) => pick($, index, { moved: 0 }),
      MeasuredChart: ({ width, height }) =>
        width === $.model.chartWidth && height === $.model.chartHeight
          ? $.model
          : $.evolve({ chartWidth: Math.max(1, width), chartHeight: Math.max(1, height) }),
      MeasuredStrip: ({ width }) =>
        width === $.model.stripWidth ? $.model : $.evolve({ stripWidth: Math.max(1, width) }),
      Retried: () => $.emit(Events.RetryAsked()),
    });
  },
};

/** What `BlockUptimeStatus(h, options)` hands the component as props. */
export const blockUptimeStatusProps = <M>(options: BlockUptimeStatusOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  subtitle: options.subtitle ?? '',
  services: options.services,
  incidents: options.incidents,
  start: options.start,
  days: options.days,
  responseTimes: options.responseTimes,
  defaultService: options.defaultService ?? options.services[0]?.id ?? '',
  maxIncidents: options.maxIncidents ?? 4,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockUptimeStatusEmit = <M>(options: BlockUptimeStatusOptions<M>) => ({
  ServiceChanged: ({ id }: { id: string }) => options.onServiceChange?.(id),
  IncidentOpened: ({ id }: { id: string }) => options.onIncidentOpen?.(id),
  RetryAsked: () => options.onRetry?.(),
});

/** Derived view model for `BlockUptimeStatus`, shared by web and native. */
export function blockUptimeStatusView(props: Props, model: Model) {
  const d = uptimeDataOf(props);
  const selected = BlockUptimeStatusFormat.clamp(model.selected, 0, props.services.length - 1);
  const service = d.serviceByIndex(selected);
  const series = service.response;
  const lowest = Math.min(...series);
  const highest = Math.max(...series);
  const domainLow = Math.round(lowest * 0.924);
  const domainHigh = Math.floor(highest * 1.04);
  const ticks = [0, 1, 2, 3].map((k) =>
    Math.round(domainLow + ((domainHigh - domainLow) * (3 - k)) / 3),
  );
  const avgMs = BlockUptimeStatusFormat.seriesMean(series);
  const barService = model.hoverService >= 0 ? model.hoverService : model.focusService;
  const barDay = model.hoverService >= 0 ? model.hoverDay : model.focusDay;
  const chartAt = model.chartHover >= 0 ? model.chartHover : model.chartFocus;
  const chartValue = chartAt >= 0 ? series[chartAt] : undefined;
  const chartWord =
    chartAt >= 0 && chartValue !== undefined
      ? `${d.pointTime(chartAt).long}: ${d.count(chartValue)} ms`
      : '';
  const worst =
    props.services.find((s) => s.status === 'risk') ??
    props.services.find((s) => s.status === 'watch');
  return {
    d,
    selected,
    service,
    series,
    domainLow,
    domainHigh,
    ticks,
    avgMs,
    barService,
    barDay,
    chartAt,
    chartValue,
    chartWord,
    listed: d.placed.slice(0, props.maxIncidents),
    opened: model.open === '' ? undefined : d.placed.find((i) => i.id === model.open),
    uptimeOf: (i: number) => d.serviceByIndex(i).uptime,
    statusOf: (i: number): Status => d.serviceByIndex(i).status,
    headStatus: worst?.status ?? 'good',
    headline:
      worst === undefined
        ? BlockAnalytics.fill(d.labels.allGood, { n: String(props.services.length) })
        : BlockAnalytics.fill(d.labels.serviceDown, { service: worst.name }),
  };
}
