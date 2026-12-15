import * as Native from '@effect/ui-native/Native';
import { calendarLocales } from '@repo/design-system/ui/calendar-locales';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import { calendar } from '@repo/design-system/ui/native/calendar';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import {
  asDate,
  asDates,
  asRange,
  caption,
  framed,
  label,
  note,
  today,
} from '@/src/gallery-calendar-styles';

// Every react-day-picker mode and prop the shadcn calendar passes through, on native.

const Message = UiSchema.TaggedEnum({
  PickedMultiple: { dates: CalendarState.CalendarSelectionSchema },
  PickedRange: { range: CalendarState.CalendarSelectionSchema },
  PickedSingle: { date: CalendarState.CalendarSelectionSchema },
});

export const CalendarVariantsDemo = Native.component({
  name: 'CalendarVariantsGallery',
  reads: Theme.nativeThemeReads,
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
    const { theme } = h.reads;
    const dates = asDates(model.dates);
    const range = asRange(model.range);
    const single = asDate(model.single);
    const style = framed(theme);
    const title = (text: string) => h.text.style(caption(theme)).children(text);
    const text = (value: string) => h.text.style(note(theme)).children(value);
    return h.scroll.style({ flex: 1 }).children(
      h.view.style({ gap: 24, padding: 16 }).children(
        h.view.style({ gap: 8 }).children(
          title('multiple, min 2, max 3, Sundays disabled'),
          calendar(h, {
            key: 'multiple',
            mode: 'multiple',
            today,
            min: 2,
            max: 3,
            selected: dates,
            onSelect: (value) => Message.PickedMultiple({ dates: value }),
            disabled: { dayOfWeek: [0] },
            style,
          }),
          text(`Selected: ${(dates ?? []).map(label).join(', ') || 'none'}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('range, min 3, max 6'),
          calendar(h, {
            key: 'range',
            mode: 'range',
            today,
            min: 3,
            max: 6,
            selected: range,
            onSelect: (value) => Message.PickedRange({ range: value }),
            style,
          }),
          text(`Range: ${label(range?.from)} to ${label(range?.to)}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('single, required, start and end month'),
          calendar(h, {
            key: 'bounded',
            mode: 'single',
            today,
            required: true,
            selected: single,
            onSelect: (value) => Message.PickedSingle({ date: value }),
            startMonth: new Date(2026, 10, 1),
            endMonth: new Date(2027, 0, 1),
            style,
          }),
          text(`Selected: ${label(single)}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('captionLayout dropdown'),
          calendar(h, {
            key: 'dropdown',
            mode: 'single',
            today,
            captionLayout: 'dropdown',
            startMonth: new Date(2024, 5, 1),
            endMonth: new Date(2027, 4, 1),
            defaultMonth: new Date(2026, 2, 1),
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('captionLayout dropdown-months'),
          calendar(h, {
            key: 'dropdown-months',
            mode: 'single',
            today,
            captionLayout: 'dropdown-months',
            startMonth: new Date(2026, 1, 1),
            endMonth: new Date(2026, 9, 1),
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('captionLayout dropdown-years, default range'),
          calendar(h, {
            key: 'dropdown-years',
            mode: 'single',
            today,
            captionLayout: 'dropdown-years',
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('ISO weeks, week numbers, fixed weeks'),
          calendar(h, {
            key: 'iso',
            mode: 'single',
            today,
            ISOWeek: true,
            showWeekNumber: true,
            fixedWeeks: true,
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('locale fr, week numbers, footer'),
          calendar(h, {
            key: 'fr',
            mode: 'single',
            today,
            locale: calendarLocales.fr,
            showWeekNumber: true,
            footer: 'Choisissez un jour.',
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('locale ja, dropdown (year first)'),
          calendar(h, {
            key: 'ja',
            mode: 'single',
            today,
            locale: calendarLocales.ja,
            captionLayout: 'dropdown',
            startMonth: new Date(2025, 0, 1),
            endMonth: new Date(2027, 11, 1),
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('two months, fixed weeks, disabled matchers, hidden, footer'),
          h.scroll.prop('horizontal', true).children(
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
              footer: (f) =>
                f.text
                  .style({ color: theme.fg, fontSize: 14 })
                  .children('Weekends and some days are off.'),
              style,
            }),
          ),
        ),
        h.view.style({ gap: 8 }).children(
          title('rtl, navLayout around'),
          calendar(h, {
            key: 'rtl',
            mode: 'single',
            today,
            dir: 'rtl',
            navLayout: 'around',
            showWeekNumber: true,
            style,
          }),
        ),
      ),
    );
  },
});
