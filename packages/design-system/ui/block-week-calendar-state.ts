import * as BlockWeekCalendarData from '@repo/design-system/ui/block-week-calendar-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockWeekCalendarMessage = UiSchema.TaggedEnum({
  Viewed: { view: Schema.String },
  Stepped: { dir: Schema.Number },
  WentToday: {},
  Picked: { day: Schema.Number },
  Toggled: { cal: Schema.Number, shown: Schema.Boolean },
  Drew: { day: Schema.Number, start: Schema.Number, end: Schema.Number, final: Schema.Boolean },
  DrawCancelled: {},
  Moved: { id: Schema.String, day: Schema.Number, start: Schema.Number, final: Schema.Boolean },
  Resized: { id: Schema.String, end: Schema.Number, final: Schema.Boolean },
  Keyed: { key: Schema.String },
  NewEvent: {},
  EditedTitle: { value: Schema.String },
  PickedCalendar: { cal: Schema.Number },
  Saved: {},
  Cancelled: {},
});

const Message = BlockWeekCalendarMessage;

export const blockWeekCalendarSpec = {
  name: 'DesignSystemBlockWeekCalendar',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    view: Schema.String,
    anchor: Schema.Number,
    visits: Schema.Array(BlockWeekCalendarData.Visit),
    allDay: Schema.Array(BlockWeekCalendarData.AllDay),
    hidden: Schema.Array(Schema.Number),
    draft: Schema.NullOr(BlockWeekCalendarData.Draft),
    nextId: Schema.Number,
    announcement: Schema.String,
  }),
  message: BlockWeekCalendarMessage,
} as const;

const definition = Component.define(blockWeekCalendarSpec);

const newDraft = (day: number): BlockWeekCalendarData.Draft => ({
  day,
  start: BlockWeekCalendarData.minutesAtHour(9),
  end: BlockWeekCalendarData.minutesAtHour(9) + BlockWeekCalendarData.DEFAULT_LENGTH,
  title: '',
  cal: 0,
  ready: true,
});

const state = {
  init: definition.init(() => ({
    view: 'week',
    anchor: BlockWeekCalendarData.TODAY,
    visits: [...BlockWeekCalendarData.INITIAL_VISITS],
    allDay: [...BlockWeekCalendarData.INITIAL_ALL_DAY],
    hidden: [],
    draft: null,
    nextId: 1,
    announcement: '',
  })),
  update: definition.update({
    Viewed: ($, { view }) => $.evolve({ view: BlockWeekCalendarData.parseCalendarView(view) }),
    Stepped: ($, { dir }) =>
      $.evolve({ anchor: $.model.anchor + dir * ($.model.view === 'day' ? 1 : 7) }),
    WentToday: ($) => $.evolve({ anchor: BlockWeekCalendarData.TODAY }),
    Picked: ($, { day }) => $.evolve({ anchor: day }),
    Toggled: ($, { cal, shown }) =>
      $.evolve({
        hidden: shown
          ? $.model.hidden.filter((c) => c !== cal)
          : [...$.model.hidden.filter((c) => c !== cal), cal],
      }),
    Drew: ($, { day, start, end, final }) =>
      $.evolve({
        draft: {
          day,
          start,
          end,
          title: $.model.draft?.title ?? '',
          cal: $.model.draft?.cal ?? 0,
          ready: final,
        },
      }),
    DrawCancelled: ($) => $.evolve({ draft: null }),
    Moved: ($, { id, day, start, final }) => {
      const visit = $.model.visits.find((v) => v.id === id);
      if (visit === undefined) {
        return $.model;
      }
      const end = start + (visit.end - visit.start);
      const visits = $.model.visits.map((v) => (v.id === id ? { ...v, day, start, end } : v));
      return $.evolve({
        visits,
        ...(final
          ? {
              announcement: `Moved ${visit.title} to ${BlockWeekCalendarData.weekdayLong(day)}, ${BlockWeekCalendarData.monthDay(day)}, ${BlockWeekCalendarData.timeRange(start, end)}.`,
            }
          : {}),
      });
    },
    Resized: ($, { id, end, final }) => {
      const visit = $.model.visits.find((v) => v.id === id);
      if (visit === undefined) {
        return $.model;
      }
      return $.evolve({
        visits: $.model.visits.map((v) => (v.id === id ? { ...v, end } : v)),
        ...(final
          ? {
              announcement: `${visit.title} now runs ${BlockWeekCalendarData.timeRange(visit.start, end)}.`,
            }
          : {}),
      });
    },
    Keyed: ($, { key }) => {
      if (key === 'left') {
        return $.evolve({ anchor: $.model.anchor - 1 });
      }
      if (key === 'right') {
        return $.evolve({ anchor: $.model.anchor + 1 });
      }
      if (key === 'today') {
        return $.evolve({ anchor: BlockWeekCalendarData.TODAY });
      }
      return $.evolve({ draft: newDraft($.model.anchor) });
    },
    NewEvent: ($) => $.evolve({ draft: newDraft($.model.anchor) }),
    EditedTitle: ($, { value }) =>
      $.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, title: value } }),
    PickedCalendar: ($, { cal }) =>
      $.model.draft === null ? $.model : $.evolve({ draft: { ...$.model.draft, cal } }),
    Saved: ($) => {
      const { draft } = $.model;
      if (draft === null) {
        return $.model;
      }
      const title = draft.title.trim() === '' ? 'New visit' : draft.title.trim();
      const visit: BlockWeekCalendarData.Visit = {
        id: `n${$.model.nextId}`,
        title,
        cal: draft.cal,
        day: draft.day,
        start: draft.start,
        end: draft.end,
      };
      return $.evolve({
        visits: [...$.model.visits, visit],
        draft: null,
        nextId: $.model.nextId + 1,
        announcement: `Added ${title}.`,
      });
    },
    Cancelled: ($) => $.evolve({ draft: null }),
  }),
};

export type BlockWeekCalendarModel = typeof blockWeekCalendarSpec.model.Type;
type Update = Component.Update<
  BlockWeekCalendarModel,
  typeof Message.Type,
  never,
  typeof blockWeekCalendarSpec.props.Type
>;

const blockWeekCalendarStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockWeekCalendarView(model: BlockWeekCalendarModel) {
  const view = BlockWeekCalendarData.parseCalendarView(model.view);
  const days = BlockWeekCalendarData.rangeDays(view, model.anchor);
  const first = days[0] ?? model.anchor;
  const last = days.at(-1) ?? first;
  const shownVisits = model.visits.filter((v) => !model.hidden.includes(v.cal));
  const shownAllDay = model.allDay.filter((a) => !model.hidden.includes(a.cal));
  return { view, days, first, last, shownVisits, shownAllDay };
}

type BlockWeekCalendarStateUpdate = Component.Update<
  typeof blockWeekCalendarSpec.model.Type,
  typeof blockWeekCalendarSpec.message.Type,
  never,
  typeof blockWeekCalendarSpec.props.Type
>;

export const blockWeekCalendarState = {
  ...blockWeekCalendarStateRaw,
  update: ($: BlockWeekCalendarStateUpdate, message: typeof blockWeekCalendarSpec.message.Type) =>
    blockWeekCalendarStateRaw.update($, message),
};
