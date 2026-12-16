import * as Native from '@effect/ui-native/Native';
import type { CalendarEvent } from '@repo/design-system/ui/event-calendar-options';
import type { GanttTask } from '@repo/design-system/ui/gantt-chart-options';
import { eventCalendar } from '@repo/design-system/ui/native/event-calendar';
import { ganttChart } from '@repo/design-system/ui/native/gantt-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

// The demos stand on a fixed day, Wednesday 13 May 2026, so they open on the same events every time.
const now = new Date(2026, 4, 13, 10, 30).getTime();
const today = new Date(2026, 4, 13);
const day = (offset: number, hour = 0, minute = 0) => {
  const d = new Date(today);
  d.setDate(today.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
};
const sunday = -today.getDay();
const at = (offset: number, hour: number, minute = 0) => day(sunday + offset, hour, minute);

const events: ReadonlyArray<CalendarEvent> = [
  { id: 'standup-mon', title: 'Team stand-up', start: at(1, 9, 30), end: at(1, 10), color: 1 },
  { id: 'planning', title: 'Sprint planning', start: at(1, 11), end: at(1, 12, 30), color: 2 },
  { id: 'design-review', title: 'Design review', start: at(2, 14), end: at(2, 15), color: 3 },
  { id: 'standup-wed', title: 'Team stand-up', start: at(3, 9, 30), end: at(3, 10), color: 1 },
  { id: 'customer-call', title: 'Customer call', start: at(3, 13), end: at(3, 13, 45), color: 4 },
  { id: 'focus', title: 'Focus time', start: at(4, 9), end: at(4, 12), color: 5 },
  { id: 'interview', title: 'Interview', start: at(4, 10), end: at(4, 11), color: 3 },
  { id: 'demo', title: 'Friday demo', start: at(5, 15), end: at(5, 16), color: 2 },
  { id: 'review-next', title: 'Quarterly review', start: at(9, 10), end: at(9, 11, 30), color: 1 },
  {
    id: 'offsite',
    title: 'Team offsite',
    start: at(15, 0),
    end: at(16, 0),
    allDay: true,
    color: 4,
  },
];

const tasks: ReadonlyArray<GanttTask> = [
  { id: 'plan', title: 'Plan', start: 0, end: 0 },
  {
    id: 'brief',
    title: 'Project brief',
    parent: 'plan',
    start: day(-14),
    end: day(-11),
    progress: 100,
    color: 1,
  },
  {
    id: 'scope',
    title: 'Scope review',
    parent: 'plan',
    start: day(-11),
    end: day(-9),
    progress: 100,
    color: 1,
  },
  { id: 'design', title: 'Design', start: 0, end: 0 },
  {
    id: 'wireframes',
    title: 'Wireframes',
    parent: 'design',
    start: day(-9),
    end: day(-5),
    progress: 100,
    color: 2,
  },
  {
    id: 'visual',
    title: 'Visual design',
    parent: 'design',
    start: day(-5),
    end: day(1),
    progress: 15,
    color: 2,
  },
  { id: 'build', title: 'Build', start: 0, end: 0 },
  {
    id: 'front',
    title: 'Front end',
    parent: 'build',
    start: day(-3),
    end: day(9),
    progress: 10,
    color: 3,
  },
  {
    id: 'back',
    title: 'Back end',
    parent: 'build',
    start: day(0),
    end: day(11),
    progress: 0,
    color: 4,
  },
];

/** The scheduling demos: the event calendar on this week, and the Gantt chart on a project plan. */
const EventSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  start: Schema.Number,
  end: Schema.Number,
  allDay: Schema.optional(Schema.Boolean),
  color: Schema.optional(Schema.Literals([1, 2, 3, 4, 5])),
});
const CalendarMessage = UiSchema.TaggedEnum({ Created: { event: EventSchema } });

/** The caller side of the calendar: it keeps each event the New event button proposes. */
const CalendarDemo = Native.component({
  name: 'GalleryEventCalendar',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({ events: Schema.Array(EventSchema) }),
  message: CalendarMessage,
}).make({
  init: () => ({ events }),
  update: {
    Created: ($, { event }) => $.evolve({ events: [...$.model.events, event] }),
  },
  view: (h, model) =>
    eventCalendar(h, {
      key: 'event-calendar',
      today: now,
      events: model.events,
      defaultView: 'week',
      label: 'Team calendar',
      onEventCreate: (event) => CalendarMessage.Created({ event }),
    }),
});

export function galleryScheduling<M>(h: ThemedH<M>) {
  return {
    'event-calendar': () => CalendarDemo(h, { key: 'gallery-event-calendar' }),
    'gantt-chart': () =>
      ganttChart(h, {
        key: 'gantt-chart',
        today: now,
        tasks,
        defaultScale: 'month',
        label: 'Project plan',
      }),
  };
}
