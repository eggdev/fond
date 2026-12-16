import { eventCalendarLabels } from '@repo/design-system/ui/event-calendar-options';
import type {
  EventCalendarOptions,
  EventCalendarView,
  SchedulingColor,
} from '@repo/design-system/ui/event-calendar-options';
import * as SchedulingTime from '@repo/design-system/ui/scheduling-time';
import type { CalendarText, LoadingShape } from '@repo/design-system/ui/scheduling-time';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const viewNames = ['month', 'week', 'day', 'agenda'] as const;
export const HOUR_HEIGHT = 48;

/** The loaded view's shape: hour rows for a week or a day, six weeks for a month, a list for the agenda. */
export function eventCalendarLoadingShape(
  view: EventCalendarView,
  startHour: number,
  endHour: number,
): LoadingShape {
  if (view === 'month') {
    return { head: 24, rows: 6, row: 112 };
  }
  if (view === 'agenda') {
    return { head: 0, rows: 6, row: 48 };
  }
  return { head: 48, rows: Math.max(1, endHour - startHour), row: HOUR_HEIGHT };
}
const AGENDA_DAYS = 30;
const MONTH_CHIPS = 3;

const viewDays = { week: 7, day: 1, agenda: AGENDA_DAYS, month: 42 } as const;
/** The days a view shows around its anchor day. */
export function rangeDays(view: EventCalendarView, anchor: number, weekStartsOn: number) {
  const first =
    view === 'day' || view === 'agenda'
      ? SchedulingTime.dayStart(anchor)
      : SchedulingTime.weekStart(
          view === 'month' ? SchedulingTime.monthStart(anchor) : anchor,
          weekStartsOn,
        );
  return globalThis.Array.from({ length: viewDays[view] }, (_, i) =>
    SchedulingTime.shiftDays(first, i),
  );
}

export const calendarTitle = (
  view: EventCalendarView,
  anchor: number,
  days: ReadonlyArray<number>,
  t: CalendarText,
) => {
  if (view === 'month') {
    return t.monthYear(anchor);
  }
  const first = days[0] ?? anchor;
  return view === 'day' ? t.full(first) : t.range(first, days.at(-1) ?? first);
};
const stepAnchor = (view: EventCalendarView, anchor: number, direction: number) =>
  view === 'month'
    ? SchedulingTime.shiftMonths(anchor, direction)
    : SchedulingTime.shiftDays(anchor, viewDays[view] * direction);

export const clampColor = (n: number): SchedulingColor =>
  n === 2 || n === 3 || n === 4 || n === 5 ? n : 1;

const EventSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  start: Schema.Number,
  end: Schema.Number,
  allDay: Schema.Boolean,
  color: Schema.Number,
});
const ViewSchema = Schema.Literals(viewNames);

export const eventCalendarMessage = UiSchema.TaggedEnum({
  ViewChosen: { view: ViewSchema },
  Stepped: { direction: Schema.Number },
  WentToday: {},
  Selected: { id: Schema.String },
  OpenedDay: { day: Schema.Number },
  Created: {},
  Retried: {},
});
const events = UiSchema.TaggedEnum({
  ViewChanged: { view: ViewSchema, start: Schema.Number, end: Schema.Number },
  EventSelected: { id: Schema.String },
  EventCreated: EventSchema.fields,
  RetryPressed: {},
});
export const eventCalendarSpec = {
  name: 'DesignSystemEventCalendar',
  props: Schema.Struct({
    events: Schema.Array(EventSchema),
    defaultView: ViewSchema,
    today: Schema.Number,
    defaultDate: Schema.Number,
    weekStartsOn: Schema.Number,
    dayStartHour: Schema.Number,
    dayEndHour: Schema.Number,
    label: Schema.String,
    locale: Schema.UndefinedOr(Schema.String),
    status: Schema.Literals(['ready', 'loading', 'error']),
    errorMessage: Schema.String,
    canRetry: Schema.Boolean,
    /** The caller hears a new event, so the Add event button draws. */
    canCreate: Schema.Boolean,
    labels: Schema.Struct({
      views: Schema.String,
      month: Schema.String,
      week: Schema.String,
      day: Schema.String,
      agenda: Schema.String,
      today: Schema.String,
      previous: Schema.String,
      next: Schema.String,
      close: Schema.String,
      details: Schema.String,
      newEvent: Schema.String,
      newEventTitle: Schema.String,
      allDay: Schema.String,
      noEvents: Schema.String,
      retry: Schema.String,
      error: Schema.String,
      loading: Schema.String,
    }),
  }),
  model: Schema.Struct({
    view: ViewSchema,
    anchor: Schema.Number,
    /** The id of the event being inspected, or an empty string. */
    selected: Schema.String,
  }),
  message: eventCalendarMessage,
  events,
} as const;
type Props = typeof eventCalendarSpec.props.Type;
type Model = typeof eventCalendarSpec.model.Type;
type Update = Component.Update<Model, typeof eventCalendarMessage.Type, typeof events.Type, Props>;

const rangeOf = (props: Props, view: EventCalendarView, anchor: number) => {
  const days = rangeDays(view, anchor, props.weekStartsOn);
  return {
    view,
    start: days[0] ?? anchor,
    end: SchedulingTime.shiftDays(days.at(-1) ?? anchor, 1),
  };
};
const moved = ($: Update, view: EventCalendarView, anchor: number) =>
  $.evolve({ view, anchor }).emit(events.ViewChanged(rangeOf($.props, view, anchor)));

export const eventCalendarBehavior = {
  init: ($: { readonly props: Props }): Model => ({
    view: $.props.defaultView,
    anchor: SchedulingTime.dayStart($.props.defaultDate),
    selected: '',
  }),
  update: ($: Update, m: typeof eventCalendarMessage.Type) => {
    const { model, props } = $;
    return eventCalendarMessage.match(m, {
      ViewChosen: ({ view }) => (view === model.view ? model : moved($, view, model.anchor)),
      Stepped: ({ direction }) =>
        moved($, model.view, stepAnchor(model.view, model.anchor, direction)),
      WentToday: () => moved($, model.view, SchedulingTime.dayStart(props.today)),
      OpenedDay: ({ day }) => moved($, 'day', SchedulingTime.dayStart(day)),
      Selected: ({ id }) =>
        id === model.selected
          ? $.evolve({ selected: '' })
          : $.evolve({ selected: id }).emit(events.EventSelected({ id })),
      Created: () => {
        // A one-hour draft on the open day; the caller adds it to `events` to keep it.
        const hour = Math.min(Math.max(9, props.dayStartHour), Math.max(0, props.dayEndHour - 1));
        const start = SchedulingTime.atMinutes(model.anchor, hour * 60);
        const made = {
          // The count of events the caller holds keeps each press's id unique once it keeps the last.
          id: `new-${start}-${props.events.length}`,
          title: props.labels.newEventTitle,
          start,
          end: start + 3_600_000,
          allDay: false,
          color: 1,
        };
        return $.evolve({ selected: made.id }).emit(events.EventCreated(made));
      },
      Retried: () => $.emit(events.RetryPressed()),
    });
  },
};

export function eventCalendarBindings<M>(o: EventCalendarOptions<M>) {
  return {
    key: o.key,
    props: {
      events: o.events.map((e) => ({
        id: e.id,
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay === true,
        color: e.color ?? 1,
      })),
      defaultView: o.defaultView ?? 'week',
      today: o.today,
      defaultDate: o.defaultDate ?? o.today,
      weekStartsOn: o.weekStartsOn ?? 0,
      dayStartHour: o.dayStartHour ?? 8,
      dayEndHour: o.dayEndHour ?? 18,
      label: o.label,
      locale: o.locale,
      status: o.status ?? 'ready',
      errorMessage: o.errorMessage ?? '',
      canRetry: o.onRetry !== undefined,
      canCreate: o.onEventCreate !== undefined,
      labels: { ...eventCalendarLabels, ...o.labels },
    },
    onEmit: {
      ViewChanged: (range: { view: EventCalendarView; start: number; end: number }) =>
        o.onRangeChange?.(range),
      EventSelected: ({ id }: { id: string }) => o.onEventSelect?.(id),
      EventCreated: (e: typeof EventSchema.Type) =>
        o.onEventCreate?.({ ...e, color: clampColor(e.color) }),
      RetryPressed: () => o.onRetry?.(),
    },
  };
}

export type SceneEvent = {
  readonly id: string;
  readonly title: string;
  readonly start: number;
  readonly end: number;
  readonly allDay: boolean;
  readonly color: SchedulingColor;
  /** The accessible name: the title and when. */
  readonly label: string;
  /** The start time, or an empty string for an all-day event. */
  readonly time: string;
  readonly range: string;
  readonly selected: boolean;
};
export type PlacedEvent = {
  readonly event: SceneEvent;
  /** Minutes from the top of the grid, and how many. */
  readonly top: number;
  readonly height: number;
  readonly col: number;
  readonly cols: number;
};
export type SceneDay = {
  readonly ms: number;
  readonly weekday: string;
  readonly number: string;
  /** `Mon 12`. */
  readonly label: string;
  readonly full: string;
  readonly today: boolean;
  readonly outside: boolean;
  readonly events: ReadonlyArray<SceneEvent>;
  readonly allDay: ReadonlyArray<SceneEvent>;
  readonly chips: ReadonlyArray<SceneEvent>;
  readonly more: number;
  readonly placed: ReadonlyArray<PlacedEvent>;
};

/** Minute spans of a day's events, side by side where they overlap. */
function placeDay(
  items: ReadonlyArray<{
    readonly event: SceneEvent;
    readonly start: number;
    readonly end: number;
  }>,
  boundsStart: number,
): ReadonlyArray<PlacedEvent> {
  const sorted = items.toSorted((a, b) => a.start - b.start || b.end - a.end);
  const out: PlacedEvent[] = [];
  let cluster: { item: (typeof sorted)[number]; col: number }[] = [];
  let clusterEnd = -1;
  const columnEnds: number[] = [];
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    for (const { item, col } of cluster) {
      out.push({
        event: item.event,
        top: item.start - boundsStart,
        height: item.end - item.start,
        col,
        cols,
      });
    }
    cluster = [];
    clusterEnd = -1;
    columnEnds.length = 0;
  };
  for (const item of sorted) {
    if (cluster.length > 0 && item.start >= clusterEnd) {
      flush();
    }
    const free = columnEnds.findIndex((end) => end <= item.start);
    const col = free === -1 ? columnEnds.length : free;
    columnEnds[col] = item.end;
    cluster.push({ item, col });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return out;
}

/** What the views draw: the days of the range with their events, laid out for the view. */
export function eventCalendarScene(props: Props, model: Model) {
  const t = SchedulingTime.textFor(props.locale);
  const now = props.today;
  const view: EventCalendarView = model.view;
  const days = rangeDays(view, model.anchor, props.weekStartsOn);
  const today = SchedulingTime.dayStart(now);
  const boundsStart = props.dayStartHour * 60;
  const boundsEnd = Math.max(boundsStart + 60, props.dayEndHour * 60);
  const all: ReadonlyArray<SceneEvent> = props.events.map((e) => {
    const range = `${t.time(e.start)} - ${t.time(e.end)}`;
    return {
      ...e,
      color: clampColor(e.color),
      range: e.allDay ? props.labels.allDay : range,
      time: e.allDay ? '' : t.time(e.start),
      label: `${e.title}, ${e.allDay ? props.labels.allDay : range}`,
      selected: e.id === model.selected,
    };
  });
  const eventsOn = (day: number) => {
    const next = SchedulingTime.shiftDays(day, 1);
    return all
      .filter((e) => e.start < next && (e.end > day || (e.end === e.start && e.start >= day)))
      .toSorted((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start);
  };
  const month = new Date(model.anchor).getMonth();
  const timed = view === 'week' || view === 'day';
  const sceneDays: ReadonlyArray<SceneDay> = days.map((ms) => {
    const list = eventsOn(ms);
    const spans = list
      .filter((e) => !e.allDay)
      .map((event) => {
        const start = Math.max(
          boundsStart,
          event.start >= ms ? SchedulingTime.minutesOf(event.start) : 0,
        );
        const endsLater = SchedulingTime.dayStart(Math.max(event.start, event.end - 1)) > ms;
        const end = endsLater ? 1440 : SchedulingTime.minutesOf(event.end);
        return { event, start, end: Math.min(boundsEnd, Math.max(end, start + 15)) };
      })
      .filter((s) => s.start < boundsEnd && s.end > boundsStart);
    return {
      ms,
      weekday: t.weekday(ms),
      number: t.day(ms),
      label: t.weekdayDay(ms),
      full: t.full(ms),
      today: ms === today,
      outside: new Date(ms).getMonth() !== month,
      events: list,
      allDay: list.filter((e) => e.allDay),
      chips: list.slice(0, MONTH_CHIPS),
      more: Math.max(0, list.length - MONTH_CHIPS),
      placed: timed ? placeDay(spans, boundsStart) : [],
    };
  });
  const nowMinutes = SchedulingTime.minutesOf(now);
  const todayIndex = days.indexOf(today);
  return {
    view,
    label: props.label,
    labels: props.labels,
    /** The long date of a day, such as an event's start in its details. */
    formatFull: t.full,
    title: calendarTitle(view, model.anchor, days, t),
    weekdays: sceneDays.slice(0, 7).map((d) => d.weekday),
    days: sceneDays,
    weeks: globalThis.Array.from({ length: 6 }, (_, r) => sceneDays.slice(r * 7, r * 7 + 7)),
    agenda: sceneDays.filter((d) => d.events.length > 0),
    hours: globalThis.Array.from({ length: Math.ceil((boundsEnd - boundsStart) / 60) }, (_, i) => ({
      key: String(i),
      label: i === 0 ? '' : t.hour(SchedulingTime.atMinutes(today, (props.dayStartHour + i) * 60)),
    })),
    minutes: boundsEnd - boundsStart,
    nowTop:
      timed && todayIndex !== -1 && nowMinutes >= boundsStart && nowMinutes <= boundsEnd
        ? nowMinutes - boundsStart
        : null,
    nowDay: todayIndex,
    selected: all.find((e) => e.selected) ?? null,
  };
}
export type EventCalendarScene = ReturnType<typeof eventCalendarScene>;
