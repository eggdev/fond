import type { DayModifiers } from '@repo/design-system/ui/calendar-options';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import { calendar } from '@repo/design-system/ui/web/calendar';
import type { CalendarComponents } from '@repo/design-system/ui/web/internal/calendar-parts';
import * as CalendarParts from '@repo/design-system/ui/web/internal/calendar-parts';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import type { View } from 'effect/ui';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { asDate, demo, today } from '@/src/gallery-calendar-styles';

// The react-day-picker props the calendar ports beyond the basics: `animate`,
// `timeZone`, `numerals`, `broadcastCalendar`, `components`, `formatters`,
// `labels`, `modifiers` with `modifiersClassNames` and `modifiersStyles`
// (and `styles`), and the `onDay*` callbacks.

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const yearMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const flags = (m: DayModifiers) =>
  Object.keys(m)
    .filter((k) => m[k])
    .join('+') || '-';

const look = stylex.create({
  star: {
    marginLeft: 1,
    fontSize: 8,
    lineHeight: 0,
    position: 'relative',
    verticalAlign: 'baseline',
    top: '-0.5em',
  },
  footer: { marginTop: 8, fontSize: 12, lineHeight: '16px', fontStyle: 'italic' },
  booked: {
    borderRadius: 6.4,
    // The original's 20% red puts the muted day number under AA contrast.
    backgroundColor: 'color-mix(in oklab, oklch(63.7% 0.237 25.331) 14%, transparent)',
  },
  soon: { textDecorationLine: 'underline' },
  today: { borderRadius: 6.4, boxShadow: '0 0 0 2px oklch(62.3% 0.214 259.815)' },
  outside: { fontStyle: 'italic' },
  log: { minHeight: 176, fontSize: 12, lineHeight: '16px', color: 'var(--fg-muted)' },
});

// `components`: view functions keyed like react-day-picker's component names.
const customComponents: CalendarComponents = {
  Chevron: (h, { orientation, className }) =>
    h.span.attr('class', className).children(orientation === 'left' ? '‹' : '›'),
  CaptionLabel: (h, props) =>
    CalendarParts.renderPart(h.span, {
      ...props,
      children: props.children.map((child) =>
        typeof child === 'string' ? child.toUpperCase() : child,
      ),
    }),
  Day: (h, props) =>
    CalendarParts.renderPart(h.td, {
      ...props,
      attrs: { ...props.attrs, 'data-custom-day': props.modifiers['today'] ? 'today' : 'day' },
    }),
  DayButton: (h, props, dp) =>
    dp.defaults.DayButton(
      h,
      {
        ...props,
        children: [
          ...props.children,
          ...(props.day.date.getDate() % 5 === 0
            ? [h.sup.class(stylex.props(look.star).className).children('*')]
            : []),
        ],
      },
      dp,
    ),
  Footer: (h, props) =>
    CalendarParts.renderPart(h.div, {
      ...props,
      attrs: {
        ...props.attrs,
        class: [props.attrs['class'], stylex.props(look.footer).className]
          .filter(Boolean)
          .join(' '),
        'data-custom-footer': 'true',
      },
    }),
  Weekday: (h, props) =>
    CalendarParts.renderPart(h.th, {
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
type Msg = typeof Message.Type;

export const CalendarPropsDemo = Html.component({
  name: 'CalendarPropsGallery',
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
    const auckland = asDate(model.auckland);
    const losAngeles = asDate(model.losAngeles);
    const booked = asDate(model.booked);
    const { className } = stylex.props(demo.framed);
    const cell = (title: string, wide: boolean, ...children: ReadonlyArray<View.Input<Msg>>) =>
      h.div
        .class(stylex.props(demo.cell, wide && demo.wide).className)
        .children(h.p.class(stylex.props(demo.caption).className).children(title), ...children);
    const note = (text: string) => h.p.class(stylex.props(demo.note).className).children(text);
    return h.div.class(stylex.props(demo.grid).className).children(
      cell(
        'animate',
        false,
        calendar(h, {
          key: 'animate',
          id: 'cal-animate',
          mode: 'single',
          today,
          animate: true,
          className,
        }),
      ),
      cell(
        'animate, two months, paged, rtl',
        true,
        calendar(h, {
          key: 'animate-two',
          id: 'cal-animate-two',
          mode: 'single',
          today,
          animate: true,
          numberOfMonths: 2,
          dir: 'rtl',
          pagedNavigation: true,
          className,
        }),
      ),
      cell(
        'timeZone Pacific/Auckland (today is the 16th there)',
        false,
        calendar(h, {
          key: 'tz-auckland',
          id: 'cal-tz-auckland',
          mode: 'single',
          today,
          timeZone: 'Pacific/Auckland',
          selected: auckland,
          onSelect: (value) => Message.PickedAuckland({ date: value }),
          className,
        }),
        note(`Picked: ${auckland === undefined ? 'none' : auckland.toISOString()}`),
      ),
      cell(
        'timeZone America/Los_Angeles, week numbers, ISO weeks',
        false,
        calendar(h, {
          key: 'tz-la',
          id: 'cal-tz-la',
          mode: 'single',
          today,
          timeZone: 'America/Los_Angeles',
          showWeekNumber: true,
          ISOWeek: true,
          selected: losAngeles,
          onSelect: (value) => Message.PickedLosAngeles({ date: value }),
          className,
        }),
        note(`Picked: ${losAngeles === undefined ? 'none' : losAngeles.toISOString()}`),
      ),
      cell(
        'numerals arab, week numbers',
        false,
        calendar(h, {
          key: 'numerals',
          id: 'cal-numerals',
          mode: 'single',
          today,
          numerals: 'arab',
          showWeekNumber: true,
          captionLayout: 'dropdown',
          startMonth: new Date(2025, 0, 1),
          endMonth: new Date(2027, 11, 1),
          className,
        }),
      ),
      cell(
        'broadcastCalendar, week numbers',
        false,
        calendar(h, {
          key: 'broadcast',
          id: 'cal-broadcast',
          mode: 'single',
          today,
          broadcastCalendar: true,
          showWeekNumber: true,
          className,
        }),
      ),
      cell(
        'broadcastCalendar, no outside days, February',
        false,
        calendar(h, {
          key: 'broadcast-feb',
          id: 'cal-broadcast-feb',
          mode: 'single',
          today,
          broadcastCalendar: true,
          showOutsideDays: false,
          defaultMonth: new Date(2027, 1, 1),
          className,
        }),
      ),
      cell(
        'components: Chevron, CaptionLabel, Day, DayButton, Footer, Weekday',
        false,
        calendar(h, {
          key: 'components',
          id: 'cal-components',
          mode: 'single',
          today,
          components: customComponents,
          footer: 'Every fifth day is starred.',
          className,
        }),
      ),
      cell(
        'formatters and labels',
        false,
        calendar(h, {
          key: 'formatters',
          id: 'cal-formatters',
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
            labelGrid: (date, _options, dateLib) => `Grid of ${dateLib.format(date, 'LLLL')}`,
            labelMonthDropdown: () => 'Month',
            labelYearDropdown: () => 'Year',
            labelNav: () => 'Months',
            labelNext: () => 'Forward one month',
            labelPrevious: () => 'Back one month',
            labelWeekday: (date, _options, dateLib) => `Every ${dateLib.format(date, 'cccc')}`,
            labelWeekNumber: (weekNumber) => `Calendar week ${weekNumber}`,
            labelWeekNumberHeader: () => 'Calendar week',
          },
          className,
        }),
      ),
      cell(
        'modifiers, modifiersClassNames, modifiersStyles, styles',
        false,
        calendar(h, {
          key: 'modifiers',
          id: 'cal-modifiers',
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
          modifiersClassNames: {
            booked: stylex.props(look.booked).className ?? '',
            soon: stylex.props(look.soon).className ?? '',
            today: stylex.props(look.today).className ?? '',
            outside: stylex.props(look.outside).className ?? '',
          },
          modifiersStyles: {
            booked: {
              fontWeight: 700,
              borderWidth: 2,
              borderStyle: 'dashed',
              borderColor: 'rgb(220, 38, 38)',
            },
            weekend: { color: 'rgb(37, 99, 235)' },
            // The original's 0.4 and purple caption fall under WCAG AA contrast on the dark gallery.
            eleven: { opacity: 0.9, zIndex: 3 },
            selected: { outline: '2px solid rgb(22, 163, 74)' },
          },
          styles: {
            weekday: { letterSpacing: 1, textTransform: 'uppercase' },
            caption_label: { color: 'rgb(192, 132, 252)' },
            nav: { top: 18 },
          },
          style: { background: 'rgba(250, 204, 21, 0.12)' },
          className,
        }),
        note(`Picked: ${booked === undefined ? 'none' : iso(booked)}`),
      ),
      cell(
        'onDayClick, onDayFocus, onDayBlur, onDayKeyDown, onDayMouseEnter, onDayMouseLeave, onPrevClick, onNextClick',
        false,
        calendar(h, {
          key: 'events',
          id: 'cal-events',
          mode: 'single',
          today,
          onDayClick: (date, modifiers) => log(`click ${iso(date)} ${flags(modifiers)}`),
          onDayFocus: (date, modifiers) => log(`focus ${iso(date)} ${flags(modifiers)}`),
          onDayBlur: (date, modifiers) => log(`blur ${iso(date)} ${flags(modifiers)}`),
          onDayKeyDown: (date, modifiers, event) =>
            log(`keydown ${event.key} ${iso(date)} ${flags(modifiers)}`),
          onDayMouseEnter: (date, modifiers) => log(`enter ${iso(date)} ${flags(modifiers)}`),
          onDayMouseLeave: (date, modifiers) => log(`leave ${iso(date)} ${flags(modifiers)}`),
          onPrevClick: (month) => log(`prev ${yearMonth(month)}`),
          onNextClick: (month) => log(`next ${yearMonth(month)}`),
          onMonthChange: (month) => log(`month ${yearMonth(month)}`),
          className,
        }),
        h.ul
          .attr('id', 'event-log')
          .class(stylex.props(look.log).className)
          .children(
            ...model.log.map((text, index) => h.li.key(`log-${index}-${text}`).children(text)),
          ),
      ),
    );
  },
});
