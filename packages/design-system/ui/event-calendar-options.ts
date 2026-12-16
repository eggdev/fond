export type EventCalendarView = 'month' | 'week' | 'day' | 'agenda';

/** A chart color of an event or a task, one of five roles. */
export type SchedulingColor = 1 | 2 | 3 | 4 | 5;

export type CalendarEvent = {
  readonly id: string;
  readonly title: string;
  /** Epoch milliseconds, read in local time. */
  readonly start: number;
  /** Epoch milliseconds. */
  readonly end: number;
  readonly allDay?: boolean | undefined;
  readonly color?: SchedulingColor | undefined;
};

/** The days a view shows. `end` is exclusive. */
export type EventCalendarRange = {
  readonly view: EventCalendarView;
  readonly start: number;
  readonly end: number;
};

/** The calendar's generic words, in English by default. `{title}` is filled in. */
export type EventCalendarLabels = {
  /** The view switch's name. */
  readonly views: string;
  readonly month: string;
  readonly week: string;
  readonly day: string;
  readonly agenda: string;
  readonly today: string;
  readonly previous: string;
  readonly next: string;
  readonly close: string;
  /** The detail panel's name. */
  readonly details: string;
  readonly newEvent: string;
  /** The title a new event starts with. */
  readonly newEventTitle: string;
  readonly allDay: string;
  readonly noEvents: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
};

export const eventCalendarLabels: EventCalendarLabels = {
  views: 'View',
  month: 'Month',
  week: 'Week',
  day: 'Day',
  agenda: 'Agenda',
  today: 'Today',
  previous: 'Previous',
  next: 'Next',
  close: 'Close',
  details: 'Details of {title}',
  newEvent: 'Add event',
  newEventTitle: 'New event',
  allDay: 'All day',
  noEvents: 'No events',
  retry: 'Retry',
  error: 'The calendar could not load. Check your connection.',
  loading: 'Loading the calendar',
};

export type EventCalendarOptions<M> = {
  /** Tells two calendars in one view apart. */
  readonly key?: string | undefined;
  /** Now, in epoch milliseconds: the highlighted day, the line for the time and where Today goes. The caller reads the clock. */
  readonly today: number;
  readonly events: ReadonlyArray<CalendarEvent>;
  readonly defaultView?: EventCalendarView | undefined;
  /** A day to open on, in epoch milliseconds. Left out, `today`. */
  readonly defaultDate?: number | undefined;
  /** 0 is Sunday. Left out, 0. */
  readonly weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  /** The hours the week and day views show. Left out, 8 to 18. */
  readonly dayStartHour?: number | undefined;
  readonly dayEndHour?: number | undefined;
  /** The calendar's accessible name, such as "Team schedule". */
  readonly label: string;
  /** A BCP 47 tag for dates and times, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  /** `loading` marks the grid busy and holds its place; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  readonly labels?: Partial<EventCalendarLabels> | undefined;
  /** The view, or the range it shows, changed. */
  readonly onRangeChange?: ((range: EventCalendarRange) => M | undefined) | undefined;
  /** An event was selected for inspection. */
  readonly onEventSelect?: ((id: string) => M | undefined) | undefined;
  /** The New event button proposes a one-hour event on the open day; add it to `events` to keep it. */
  readonly onEventCreate?: ((event: CalendarEvent) => M | undefined) | undefined;
};
