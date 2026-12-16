import * as Native from '@effect/ui-native/Native';
import type { DayModifiers } from '@repo/design-system/ui/calendar-options';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import { calendar } from '@repo/design-system/ui/native/calendar';
import type { NativeCalendarComponents } from '@repo/design-system/ui/native/internal/calendar-parts';
import * as CalendarParts from '@repo/design-system/ui/native/internal/calendar-parts';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { asDate, caption, framed, note, today } from '@/src/gallery-calendar-styles';

// The react-day-picker props beyond the basics, on native: `timeZone`,
// `numerals`, `broadcastCalendar`, `components`, `formatters`, `labels`,
// `modifiers` with `modifiersStyles` (and `styles`), and the day callbacks.
// `animate`, `modifiersClassNames` and the focus, key and pointer callbacks
// have no native counterpart, so their calendars draw without them.

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const yearMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const flags = (m: DayModifiers) =>
  Object.keys(m)
    .filter((k) => m[k])
    .join('+') || '-';

const customComponents: NativeCalendarComponents = {
  Chevron: (h, { orientation }) =>
    h.text
      .style({ color: h.reads.theme.fg, fontSize: 16 })
      .children(orientation === 'left' ? '‹' : '›'),
  CaptionLabel: (h, props) =>
    CalendarParts.renderText(h, {
      ...props,
      children: props.children.map((child) =>
        typeof child === 'string' ? child.toUpperCase() : child,
      ),
    }),
  Day: (h, props) =>
    CalendarParts.renderView(h, {
      ...props,
      props: { ...props.props, testID: props.modifiers['today'] ? 'today' : 'day' },
    }),
  DayButton: (h, props, dp) =>
    dp.defaults.DayButton(
      h,
      {
        ...props,
        children: [
          ...props.children,
          props.day.date.getDate() % 5 === 0 &&
            h.text.style({ fontSize: 8, color: h.reads.theme.fgMuted }).children('*'),
        ],
      },
      dp,
    ),
  Footer: (h, props) =>
    CalendarParts.renderText(h, {
      ...props,
      style: { ...props.style, marginTop: 8, fontSize: 12, fontStyle: 'italic' },
    }),
  Weekday: (h, props) =>
    CalendarParts.renderText(h, {
      ...props,
      children: props.children.map((child) =>
        typeof child === 'string' ? child.slice(0, 1) : child,
      ),
    }),
};

const Message = UiSchema.TaggedEnum({
  Logged: { text: Schema.String },
  PickedAuckland: { date: CalendarState.CalendarSelectionSchema },
  PickedLosAngeles: { date: CalendarState.CalendarSelectionSchema },
  PickedModifiers: { date: CalendarState.CalendarSelectionSchema },
});
/** A line of the event log. */
const log = (text: string) => Message.Logged({ text });

export const CalendarPropsDemo = Native.component({
  name: 'CalendarPropsGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    log: Schema.Array(Schema.String),
    auckland: CalendarState.CalendarSelectionSchema,
    losAngeles: CalendarState.CalendarSelectionSchema,
    booked: CalendarState.CalendarSelectionSchema,
  }),
  message: Message,
}).make({
  init: () => ({ log: [], auckland: undefined, losAngeles: undefined, booked: undefined }),
  update: {
    Logged: ($, { text }) => $.evolve({ log: [...$.model.log, text].slice(-8) }),
    PickedAuckland: ($, { date }) => $.evolve({ auckland: date }),
    PickedLosAngeles: ($, { date }) => $.evolve({ losAngeles: date }),
    PickedModifiers: ($, { date }) => $.evolve({ booked: date }),
  },
  view: (h, model) => {
    const { theme } = h.reads;
    const auckland = asDate(model.auckland);
    const losAngeles = asDate(model.losAngeles);
    const booked = asDate(model.booked);
    const style = framed(theme);
    const title = (text: string) => h.text.style(caption(theme)).children(text);
    const text = (value: string) => h.text.style(note(theme)).children(value);
    return h.scroll.style({ flex: 1 }).children(
      h.view.style({ gap: 24, padding: 16 }).children(
        h.view.style({ gap: 8 }).children(
          title('timeZone Pacific/Auckland (today is the 16th there)'),
          calendar(h, {
            key: 'tz-auckland',
            mode: 'single',
            today,
            timeZone: 'Pacific/Auckland',
            selected: auckland,
            onSelect: (value) => Message.PickedAuckland({ date: value }),
            style,
          }),
          text(`Picked: ${auckland === undefined ? 'none' : auckland.toISOString()}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('timeZone America/Los_Angeles, week numbers, ISO weeks'),
          calendar(h, {
            key: 'tz-la',
            mode: 'single',
            today,
            timeZone: 'America/Los_Angeles',
            showWeekNumber: true,
            ISOWeek: true,
            selected: losAngeles,
            onSelect: (value) => Message.PickedLosAngeles({ date: value }),
            style,
          }),
          text(`Picked: ${losAngeles === undefined ? 'none' : losAngeles.toISOString()}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('numerals arab, week numbers'),
          calendar(h, {
            key: 'numerals',
            mode: 'single',
            today,
            numerals: 'arab',
            showWeekNumber: true,
            captionLayout: 'dropdown',
            startMonth: new Date(2025, 0, 1),
            endMonth: new Date(2027, 11, 1),
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('broadcastCalendar, week numbers'),
          calendar(h, {
            key: 'broadcast',
            mode: 'single',
            today,
            broadcastCalendar: true,
            showWeekNumber: true,
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('broadcastCalendar, no outside days, February'),
          calendar(h, {
            key: 'broadcast-feb',
            mode: 'single',
            today,
            broadcastCalendar: true,
            showOutsideDays: false,
            defaultMonth: new Date(2027, 1, 1),
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('components: Chevron, CaptionLabel, Day, DayButton, Footer, Weekday'),
          calendar(h, {
            key: 'components',
            mode: 'single',
            today,
            components: customComponents,
            footer: 'Every fifth day is starred.',
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('formatters and labels'),
          calendar(h, {
            key: 'formatters',
            mode: 'single',
            today,
            showWeekNumber: true,
            captionLayout: 'dropdown',
            startMonth: new Date(2025, 0, 1),
            endMonth: new Date(2027, 11, 1),
            formatters: {
              formatCaption: (month, _options, dateLib) => dateLib.format(month, 'MMM yyyy'),
              formatDay: (date, _options, dateLib) => dateLib.format(date, 'dd'),
              formatMonthDropdown: (month, dateLib) => dateLib.format(month, 'MMM'),
              formatYearDropdown: (year, dateLib) => dateLib.format(year, "''yy"),
              formatWeekNumber: (weekNumber) => `W${weekNumber}`,
              formatWeekNumberHeader: () => 'Wk',
              formatWeekdayName: (weekday, _options, dateLib) => dateLib.format(weekday, 'EEE'),
            },
            labels: {
              labelDayButton: (date, modifiers, _options, dateLib) =>
                `Pick ${dateLib.format(date, 'PP')}${modifiers['selected'] ? ' (chosen)' : ''}`,
              labelMonthDropdown: () => 'Month',
              labelYearDropdown: () => 'Year',
              labelNext: () => 'Forward one month',
              labelPrevious: () => 'Back one month',
              labelWeekday: (date, _options, dateLib) => `Every ${dateLib.format(date, 'cccc')}`,
              labelWeekNumber: (weekNumber) => `Calendar week ${weekNumber}`,
              labelWeekNumberHeader: () => 'Calendar week',
            },
            style,
          }),
        ),
        h.view.style({ gap: 8 }).children(
          title('modifiers, modifiersStyles, styles'),
          calendar(h, {
            key: 'modifiers',
            mode: 'single',
            today,
            selected: booked,
            onSelect: (value) => Message.PickedModifiers({ date: value }),
            modifiers: {
              booked: [new Date(2026, 11, 10), new Date(2026, 11, 18), new Date(2026, 11, 22)],
              weekend: { dayOfWeek: [0, 6] },
              soon: { from: new Date(2026, 11, 16), to: new Date(2026, 11, 17) },
              eleven: (date) => date.getDate() % 11 === 0,
              never: false,
            },
            modifiersStyles: {
              booked: {
                borderWidth: 2,
                borderStyle: 'dashed',
                borderColor: 'rgb(220, 38, 38)',
                borderRadius: 6.4,
              },
              today: { borderWidth: 2, borderColor: 'rgb(59, 130, 246)', borderRadius: 6.4 },
              eleven: { opacity: 0.9, zIndex: 3 },
              selected: { borderWidth: 2, borderColor: 'rgb(22, 163, 74)' },
            },
            styles: {
              weekday: { letterSpacing: 1, textTransform: 'uppercase' },
              caption_label: { color: 'rgb(192, 132, 252)' },
            },
            style: { ...style, backgroundColor: 'rgba(250, 204, 21, 0.12)' },
          }),
          text(`Picked: ${booked === undefined ? 'none' : iso(booked)}`),
        ),
        h.view.style({ gap: 8 }).children(
          title('onDayClick, onPrevClick, onNextClick, onMonthChange'),
          calendar(h, {
            key: 'events',
            mode: 'single',
            today,
            onDayClick: (date, modifiers) => log(`click ${iso(date)} ${flags(modifiers)}`),
            onPrevClick: (month) => log(`prev ${yearMonth(month)}`),
            onNextClick: (month) => log(`next ${yearMonth(month)}`),
            onMonthChange: (month) => log(`month ${yearMonth(month)}`),
            style,
          }),
          h.view
            .style({ minHeight: 176 })
            .children(
              ...model.log.map((entry, index) =>
                h.text.key(`log-${index}-${entry}`).style(caption(theme)).children(entry),
              ),
            ),
        ),
      ),
    );
  },
});
