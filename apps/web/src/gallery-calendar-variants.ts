import { calendarLocales } from '@repo/design-system/ui/calendar-locales';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import { calendar } from '@repo/design-system/ui/web/calendar';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import type { View } from 'effect/ui';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { asDate, asDates, asRange, demo, label, today } from '@/src/gallery-calendar-styles';

// Every react-day-picker mode and prop the shadcn calendar passes through.

const Message = UiSchema.TaggedEnum({
  PickedMultiple: { dates: CalendarState.CalendarSelectionSchema },
  PickedRange: { range: CalendarState.CalendarSelectionSchema },
  PickedSingle: { date: CalendarState.CalendarSelectionSchema },
});

export const CalendarVariantsDemo = Html.component({
  name: 'CalendarVariantsGallery',
  model: Schema.Struct({
    dates: CalendarState.CalendarSelectionSchema,
    range: CalendarState.CalendarSelectionSchema,
    single: CalendarState.CalendarSelectionSchema,
  }),
  message: Message,
}).make({
  init: () => ({
    dates: [new Date(2026, 11, 3), new Date(2026, 11, 10)],
    range: undefined,
    single: undefined,
  }),
  update: {
    PickedMultiple: ($, { dates }) => $.evolve({ dates }),
    PickedRange: ($, { range }) => $.evolve({ range }),
    PickedSingle: ($, { date }) => $.evolve({ single: date }),
  },
  view: (h, model) => {
    const dates = asDates(model.dates);
    const range = asRange(model.range);
    const single = asDate(model.single);
    const { className } = stylex.props(demo.framed);
    const cell = (title: string, ...children: ReadonlyArray<View.Input<typeof Message.Type>>) =>
      h.div
        .class(stylex.props(demo.cell).className)
        .children(h.p.class(stylex.props(demo.caption).className).children(title), ...children);
    const note = (text: string) => h.p.class(stylex.props(demo.note).className).children(text);
    return h.div.class(stylex.props(demo.grid).className).children(
      cell(
        'multiple, min 2, max 3, Sundays disabled',
        calendar(h, {
          key: 'multiple',
          mode: 'multiple',
          today,
          min: 2,
          max: 3,
          selected: dates,
          onSelect: (value) => Message.PickedMultiple({ dates: value }),
          disabled: { dayOfWeek: [0] },
          className,
        }),
        note(`Selected: ${(dates ?? []).map(label).join(', ') || 'none'}`),
      ),
      cell(
        'range, min 3, max 6',
        calendar(h, {
          key: 'range',
          mode: 'range',
          today,
          min: 3,
          max: 6,
          selected: range,
          onSelect: (value) => Message.PickedRange({ range: value }),
          className,
        }),
        note(`Range: ${label(range?.from)} to ${label(range?.to)}`),
      ),
      cell(
        'single, required, start and end month',
        calendar(h, {
          key: 'bounded',
          mode: 'single',
          today,
          required: true,
          selected: single,
          onSelect: (value) => Message.PickedSingle({ date: value }),
          startMonth: new Date(2026, 10, 1),
          endMonth: new Date(2027, 0, 1),
          className,
        }),
        note(`Selected: ${label(single)}`),
      ),
      cell(
        'captionLayout dropdown',
        calendar(h, {
          key: 'dropdown',
          mode: 'single',
          today,
          captionLayout: 'dropdown',
          startMonth: new Date(2024, 5, 1),
          endMonth: new Date(2027, 4, 1),
          defaultMonth: new Date(2026, 2, 1),
          className,
        }),
      ),
      cell(
        'captionLayout dropdown-months',
        calendar(h, {
          key: 'dropdown-months',
          mode: 'single',
          today,
          captionLayout: 'dropdown-months',
          startMonth: new Date(2026, 1, 1),
          endMonth: new Date(2026, 9, 1),
          className,
        }),
      ),
      cell(
        'captionLayout dropdown-years, default range',
        calendar(h, {
          key: 'dropdown-years',
          mode: 'single',
          today,
          captionLayout: 'dropdown-years',
          className,
        }),
      ),
      cell(
        'ISO weeks, week numbers, fixed weeks',
        calendar(h, {
          key: 'iso',
          mode: 'single',
          today,
          ISOWeek: true,
          showWeekNumber: true,
          fixedWeeks: true,
          className,
        }),
      ),
      cell(
        'locale fr, week numbers, footer',
        calendar(h, {
          key: 'fr',
          mode: 'single',
          today,
          locale: calendarLocales.fr,
          showWeekNumber: true,
          footer: 'Choisissez un jour.',
          className,
        }),
      ),
      cell(
        'locale ja, dropdown (year first)',
        calendar(h, {
          key: 'ja',
          mode: 'single',
          today,
          locale: calendarLocales.ja,
          captionLayout: 'dropdown',
          startMonth: new Date(2025, 0, 1),
          endMonth: new Date(2027, 11, 1),
          className,
        }),
      ),
      h.div.class(stylex.props(demo.cell, demo.wide).className).children(
        h.p
          .class(stylex.props(demo.caption).className)
          .children('two months, fixed weeks, disabled matchers, hidden, footer'),
        calendar(h, {
          key: 'matchers',
          mode: 'single',
          today,
          numberOfMonths: 2,
          fixedWeeks: true,
          disabled: [
            { dayOfWeek: [6] },
            new Date(2026, 11, 24),
            [new Date(2026, 11, 28), new Date(2026, 11, 29)],
            { from: new Date(2027, 0, 11), to: new Date(2027, 0, 13) },
            { before: new Date(2026, 11, 3) },
            (date) => date.getMonth() === 0 && date.getDate() === 20,
          ],
          hidden: { after: new Date(2027, 0, 28) },
          footer: (f) => f.span.children('Weekends and some days are off.'),
          className,
        }),
      ),
      cell(
        'rtl, navLayout around',
        calendar(h, {
          key: 'rtl',
          mode: 'single',
          today,
          dir: 'rtl',
          navLayout: 'around',
          showWeekNumber: true,
          className,
        }),
      ),
    );
  },
});
