import * as EventCalendarState from '@repo/design-system/ui/event-calendar-state';
import { ganttChartLabels } from '@repo/design-system/ui/gantt-chart-options';
import type { GanttChartOptions, GanttScale } from '@repo/design-system/ui/gantt-chart-options';
import * as GanttChartScale from '@repo/design-system/ui/gantt-chart-scale';
import type { Span } from '@repo/design-system/ui/gantt-chart-scale';
import * as SchedulingTime from '@repo/design-system/ui/scheduling-time';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

/** Points or pixels of one row, and of each of the two heading rows. */
export const ROW_HEIGHT = 40;
export const HEAD_HEIGHT = 28;
/** The loading chart keeps the two heading rows and six task rows. */
export const ganttLoadingShape = { head: HEAD_HEIGHT * 2, rows: 6, row: ROW_HEIGHT } as const;

const TaskSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  parent: Schema.String,
  start: Schema.Number,
  end: Schema.Number,
  progress: Schema.Number,
  color: Schema.Number,
});
const ScaleSchema = Schema.Literals(GanttChartScale.ganttScales);
export const ganttMessage = UiSchema.TaggedEnum({
  ScaleChosen: { scale: ScaleSchema },
  Zoomed: { direction: Schema.Number },
  Stepped: { direction: Schema.Number },
  WentToday: {},
  Toggled: { id: Schema.String },
  Selected: { id: Schema.String },
  Retried: {},
  EmptyActionPressed: {},
});
const events = UiSchema.TaggedEnum({
  ScaleChanged: { scale: ScaleSchema },
  TaskSelected: { id: Schema.String },
  RetryPressed: {},
  EmptyActionPressed: {},
});
export const ganttSpec = {
  name: 'DesignSystemGanttChart',
  props: Schema.Struct({
    tasks: Schema.Array(TaskSchema),
    defaultScale: ScaleSchema,
    /** Now, in epoch ms. */
    today: Schema.Number,
    /** Epoch ms of the day to center on. */
    defaultDate: Schema.Number,
    label: Schema.String,
    locale: Schema.UndefinedOr(Schema.String),
    status: Schema.Literals(['ready', 'loading', 'error']),
    errorMessage: Schema.String,
    canRetry: Schema.Boolean,
    /** The empty plan's button label, or '' for none. */
    emptyActionLabel: Schema.String,
    labels: Schema.Struct({
      views: Schema.String,
      day: Schema.String,
      week: Schema.String,
      month: Schema.String,
      quarter: Schema.String,
      year: Schema.String,
      quarterName: Schema.String,
      today: Schema.String,
      previous: Schema.String,
      next: Schema.String,
      close: Schema.String,
      details: Schema.String,
      zoomIn: Schema.String,
      zoomOut: Schema.String,
      expand: Schema.String,
      collapse: Schema.String,
      complete: Schema.String,
      resources: Schema.String,
      retry: Schema.String,
      error: Schema.String,
      loading: Schema.String,
      empty: Schema.String,
      emptyDescription: Schema.String,
    }),
  }),
  model: Schema.Struct({
    scale: ScaleSchema,
    anchor: Schema.Number,
    /** The ids of the groups folded away. */
    collapsed: Schema.Array(Schema.String),
    /** The id of the task being inspected, or an empty string. */
    selected: Schema.String,
  }),
  message: ganttMessage,
  events,
} as const;
type Props = typeof ganttSpec.props.Type;
type Model = typeof ganttSpec.model.Type;
type Update = Component.Update<Model, typeof ganttMessage.Type, typeof events.Type, Props>;

const rescale = ($: Update, scale: GanttScale) =>
  scale === $.model.scale ? $.model : $.evolve({ scale }).emit(events.ScaleChanged({ scale }));

export const ganttBehavior = {
  init: ($: { readonly props: Props }): Model => ({
    scale: $.props.defaultScale,
    anchor: SchedulingTime.dayStart($.props.defaultDate),
    collapsed: [],
    selected: '',
  }),
  update: ($: Update, m: typeof ganttMessage.Type) => {
    const { model } = $;
    return ganttMessage.match(m, {
      ScaleChosen: ({ scale }) => rescale($, scale),
      Zoomed: ({ direction }) => {
        const at = GanttChartScale.ganttScales.indexOf(model.scale) + direction;
        return rescale(
          $,
          GanttChartScale.ganttScales[
            Math.min(GanttChartScale.ganttScales.length - 1, Math.max(0, at))
          ] ?? model.scale,
        );
      },
      Stepped: ({ direction }) =>
        $.evolve({ anchor: GanttChartScale.steppers[model.scale](model.anchor, direction) }),
      WentToday: () => $.evolve({ anchor: SchedulingTime.dayStart($.props.today) }),
      Toggled: ({ id }) =>
        $.evolve({
          collapsed: model.collapsed.includes(id)
            ? model.collapsed.filter((item) => item !== id)
            : [...model.collapsed, id],
        }),
      Retried: () => $.emit(events.RetryPressed()),
      EmptyActionPressed: () => $.emit(events.EmptyActionPressed()),
      Selected: ({ id }) =>
        id === model.selected
          ? $.evolve({ selected: '' })
          : $.evolve({ selected: id }).emit(events.TaskSelected({ id })),
    });
  },
};

const percent = (n: number) => Math.min(100, Math.max(0, n));

export function ganttBindings<M>(o: GanttChartOptions<M>) {
  return {
    key: o.key,
    props: {
      tasks: o.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        parent: t.parent ?? '',
        start: t.start,
        end: t.end,
        progress: percent(t.progress ?? 0),
        color: t.color ?? 1,
      })),
      defaultScale: o.defaultScale ?? 'month',
      today: o.today,
      defaultDate: o.defaultDate ?? o.today,
      label: o.label,
      locale: o.locale,
      status: o.status ?? 'ready',
      errorMessage: o.errorMessage ?? '',
      canRetry: o.onRetry !== undefined,
      emptyActionLabel: o.emptyAction?.label ?? '',
      labels: { ...ganttChartLabels, ...o.labels },
    },
    onEmit: {
      ScaleChanged: ({ scale }: { scale: GanttScale }) => o.onScaleChange?.(scale),
      TaskSelected: ({ id }: { id: string }) => o.onTaskSelect?.(id),
      RetryPressed: () => o.onRetry?.(),
      EmptyActionPressed: () => o.emptyAction?.onPress(),
    },
  };
}

export type GanttRow = {
  readonly id: string;
  readonly title: string;
  readonly depth: number;
  readonly group: boolean;
  readonly collapsed: boolean;
  readonly selected: boolean;
  readonly color: ReturnType<typeof EventCalendarState.clampColor>;
  readonly progress: number;
  /** `Jan 3 - Jan 9`, the last day inclusive. */
  readonly range: string;
  /** The accessible name of the row's bar. */
  readonly label: string;
  /** The bar as percentages of the timeline, or null when it lies outside the window. */
  readonly bar: { readonly left: number; readonly width: number } | null;
};

type Flat = typeof TaskSchema.Type & {
  readonly depth: number;
  readonly group: boolean;
  readonly weight: number;
};
type Part = { start: number; end: number; weight: number; done: number };

/** Rows in display order, with each group's span and progress rolled up from its children. */
function flatten(tasks: Props['tasks']): ReadonlyArray<Flat> {
  const out: Flat[] = [];
  const walk = (parent: string, depth: number): Part => {
    let total: Part = { start: Infinity, end: -Infinity, weight: 0, done: 0 };
    for (const t of tasks.filter((x) => x.parent === parent)) {
      const slot = out.length;
      out.push({ ...t, depth, group: false, weight: 0 });
      const weight = Math.max(1, t.end - t.start);
      const group = tasks.some((x) => x.parent === t.id);
      const part: Part = group
        ? walk(t.id, depth + 1)
        : { start: t.start, end: t.end, weight, done: weight * t.progress };
      out[slot] = {
        ...t,
        depth,
        group,
        weight: part.weight,
        start: part.start,
        end: part.end,
        progress: group ? Math.round(part.done / Math.max(1, part.weight)) : t.progress,
      };
      total = {
        start: Math.min(total.start, part.start),
        end: Math.max(total.end, part.end),
        weight: total.weight + part.weight,
        done: total.done + part.done,
      };
    }
    return total;
  };
  walk('', 0);
  return out;
}

/** What the views draw: the heading spans, the visible rows with their bars, and the inspected task. */
export function ganttScene(props: Props, model: Model) {
  const now = props.today;
  const t = SchedulingTime.textFor(props.locale);
  const win = GanttChartScale.windowOf(model.scale, model.anchor, t, props.labels);
  const length = win.end - win.start;
  const pct = (ms: number) => ((ms - win.start) / length) * 100;
  const flat = flatten(props.tasks);
  const hidden = (row: Flat) => {
    for (let p = row.parent; p !== '';) {
      if (model.collapsed.includes(p)) {
        return true;
      }
      p = flat.find((x) => x.id === p)?.parent ?? '';
    }
    return false;
  };
  const rows: ReadonlyArray<GanttRow> = flat
    .filter((row) => !hidden(row))
    .map((row) => {
      const range = t.range(row.start, Math.max(row.start, row.end - 1));
      const left = Math.max(0, pct(row.start));
      const right = Math.min(100, pct(row.end));
      return {
        id: row.id,
        title: row.title,
        depth: row.depth,
        group: row.group,
        collapsed: model.collapsed.includes(row.id),
        selected: row.id === model.selected,
        color: EventCalendarState.clampColor(row.color),
        progress: row.progress,
        range,
        label: `${row.title}, ${range}, ${row.progress}% complete`,
        bar:
          row.end > win.start && row.start < win.end
            ? { left, width: Math.max(0, right - left) }
            : null,
      };
    });
  const widthOf = (c: Span) => ((c.end - c.start) / length) * 100;
  const dailyScale = model.scale === 'week' || model.scale === 'month';
  const zoom = GanttChartScale.ganttScales.indexOf(model.scale);
  return {
    label: props.label,
    labels: props.labels,
    scale: model.scale,
    title: GanttChartScale.titleOf(model.scale, model.anchor, t, props.labels),
    cells: win.cells.map((c, i) => ({
      key: `${i}-${c.start}`,
      label: c.label,
      width: widthOf(c),
      weekend: dailyScale && [0, 6].includes(new Date(c.start).getDay()),
    })),
    groups: win.groups.map((g) => ({ key: String(g.start), label: g.label, width: widthOf(g) })),
    /** Points or pixels across the whole timeline. */
    width: win.cells.length * win.cellPx,
    rows,
    canZoomIn: zoom > 0,
    canZoomOut: zoom < GanttChartScale.ganttScales.length - 1,
    today: now >= win.start && now < win.end ? pct(now) : null,
    selected: rows.find((r) => r.selected) ?? null,
  };
}
export type GanttScene = ReturnType<typeof ganttScene>;
