import type * as Native from '@effect/ui-native/Native';
import type { CalendarSettings } from '@repo/design-system/ui/calendar-state';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type {
  CalendarView,
  CaptionPart,
  DayView,
  MonthView,
} from '@repo/design-system/ui/calendar-view-model';
import { calendarView } from '@repo/design-system/ui/calendar-view-model';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type {
  NativeCalendarChild,
  NativeCalendarComponents,
  NativeCalendarH,
  NativeDayPickerContext,
  ResolvedNativeComponents,
} from '@repo/design-system/ui/native/internal/calendar-parts';
import * as CalendarParts from '@repo/design-system/ui/native/internal/calendar-parts';
import { optionSheet } from '@repo/design-system/ui/native/option-sheet';
import { calendar } from '@repo/design-system/ui/native/styles/calendar';

// The calendar on native: each month a caption row with the nav buttons at
// its ends, a weekday row and week rows of pressable days. A dropdown caption
// opens an option sheet. There is no keyboard focus to walk.

/** The native-only options: part views, a drawn footer and native styles. */
export type CalendarNativeParts = {
  readonly components?: NativeCalendarComponents | undefined;
  readonly footer?: string | ((h: NativeCalendarH) => NativeCalendarChild) | undefined;
  readonly style?: Native.TextStyle | undefined;
  readonly styles?: Readonly<globalThis.Record<string, Native.TextStyle>> | undefined;
  readonly modifiersStyles?: Readonly<globalThis.Record<string, Native.TextStyle>> | undefined;
};
type Model = Parameters<typeof calendarView>[1] & { readonly sheet: string | null };
type Styles = ReturnType<typeof calendar>;

function resolve(custom: NativeCalendarComponents | undefined): ResolvedNativeComponents {
  const pick = <K extends keyof NativeCalendarComponents>(
    name: K,
  ): NonNullable<NativeCalendarComponents[K]> =>
    custom?.[name] ?? CalendarParts.nativeRdpComponents[name];
  return {
    CaptionLabel: pick('CaptionLabel'),
    Chevron: pick('Chevron'),
    Day: pick('Day'),
    DayButton: pick('DayButton'),
    Footer: pick('Footer'),
    Weekday: pick('Weekday'),
  };
}

type DayLook = {
  readonly button: Native.TextStyle;
  readonly text: Native.TextStyle;
  readonly cell: Native.TextStyle;
};

/** The styles of a day's button, text and cell from its modifiers: a later state wins, as shadcn's `cn` does. */
function dayLook(s: Styles, parts: CalendarNativeParts, modifiers: DayView['modifiers']): DayLook {
  const on = (name: string) => modifiers[name] === true;
  const dim = on('outside') || on('disabled');
  const button: globalThis.Record<string, unknown> = { ...s.dayButton.view };
  const text: globalThis.Record<string, unknown> = { ...s.dayButton.text };
  const cell: globalThis.Record<string, unknown> = { ...parts.styles?.['day'] };
  for (const [name, value] of Object.entries(modifiers)) {
    if (value === true) {
      Object.assign(cell, parts.modifiersStyles?.[name]);
    }
  }
  if (on('today')) {
    Object.assign(button, s.today.view);
    Object.assign(text, s.today.text);
  }
  if (dim) {
    Object.assign(button, s.dim.view, on('disabled') && s.dim.disabled);
    Object.assign(text, s.muted.text);
  }
  if (on('selected')) {
    Object.assign(button, s.selected.view, s.opaque.view, on('range_middle') && s.rangeMiddle.view);
    Object.assign(text, s.selected.text, on('range_middle') && s.rangeMiddle.text);
  }
  Object.assign(text, parts.styles?.['day_button']);
  return { button, text, cell };
}

/** What a day cell holds: its pressable button, its bare number when presses are off, or nothing when hidden. */
function dayContent(
  h: NativeCalendarH,
  view: CalendarView,
  s: Styles,
  look: DayLook,
  dp: NativeDayPickerContext,
  day: DayView,
) {
  const { modifiers } = day;
  if (modifiers['hidden'] === true) {
    return null;
  }
  if (!view.interactive) {
    return h.text
      .style({ ...s.day.text, ...look.text, lineHeight: s.day.view.height })
      .children(day.text);
  }
  const disabled = modifiers['disabled'] === true;
  return dp.components.DayButton(
    h,
    {
      day: day.day,
      modifiers,
      style: look.button,
      props: {
        accessible: true,
        accessibilityRole: 'button',
        accessibilityLabel: day.label,
        accessibilityState: { selected: modifiers['selected'] === true, disabled },
      },
      onPress: CalendarState.calendarMessage.ClickedDay({
        key: day.day.key,
        disabled,
        modifiers: { ...modifiers },
      }),
      disabled,
      children: [h.text.style(look.text).children(day.text)],
    },
    dp,
  );
}

/** One day: the cell, and its pressable button while the calendar takes presses. */
function dayCell(
  h: NativeCalendarH,
  view: CalendarView,
  s: Styles,
  parts: CalendarNativeParts,
  dp: NativeDayPickerContext,
  day: DayView,
  column: number,
) {
  const { modifiers } = day;
  const hidden = modifiers['hidden'] === true;
  const selected = modifiers['selected'] === true && !hidden && view.interactive;
  const look = dayLook(s, parts, modifiers);
  return dp.components.Day(
    h,
    {
      key: day.day.key,
      day: day.day,
      modifiers,
      style: {
        ...s.day.view,
        ...(selected ? s.cellSelected.view : {}),
        ...(selected && column === 0 ? s.cellFirst.view : {}),
        ...(selected && column === 6 ? s.cellLast.view : {}),
        ...(hidden ? s.hidden.view : {}),
        ...look.cell,
      },
      props: view.interactive ? {} : { accessible: true, accessibilityLabel: day.label },
      children: [dayContent(h, view, s, look, dp, day)],
    },
    dp,
  );
}

/** A caption dropdown: its shown label opens an option sheet of its choices. */
function dropdown(
  h: NativeCalendarH,
  view: CalendarView,
  s: Styles,
  month: MonthView,
  part: CaptionPart,
  model: Model,
) {
  if (part.kind === 'text') {
    return h.text
      .key(part.name)
      .style({ ...s.dropdownCaption.text, color: h.reads.theme.fg })
      .children(part.text);
  }
  const time = month.month.date.getTime();
  const name = `${part.name}-${time}`;
  const shown = part.options.find((option) => option.value === part.value)?.label ?? '';
  return h.view.key(part.name).children(
    CalendarParts.renderPressable(h, {
      style: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: NativeTokens.nativeMetrics.spacing,
      },
      props: {
        accessible: true,
        accessibilityRole: 'button',
        accessibilityLabel: `${part.label}: ${shown}`,
      },
      onPress: CalendarState.calendarMessage.OpenedSheet({ name }),
      disabled: view.config.disableNavigation,
      children: [
        h.text.style({ ...s.dropdownCaption.text, color: h.reads.theme.fg }).children(`${shown} ⌄`),
      ],
    }),
    model.sheet === name &&
      optionSheet(h, {
        onClose: CalendarState.calendarMessage.ClosedSheet(),
        role: 'button',
        items: part.options.map((option) => ({
          value: String(option.value),
          label: option.label,
          disabled: option.disabled,
          selected: option.value === part.value,
        })),
        onSelect: (value) =>
          part.name === 'month'
            ? CalendarState.calendarMessage.ChangedMonth({ time, value: Number(value) })
            : CalendarState.calendarMessage.ChangedYear({ time, value: Number(value) }),
      }),
  );
}

/** The calendar's native tree from its settings, parts and model. */
export function renderNativeCalendar(
  h: NativeCalendarH,
  settings: CalendarSettings,
  parts: CalendarNativeParts,
  model: Model,
) {
  const view = calendarView(settings, model);
  const s = calendar(h.reads.theme);
  const rtl = settings.dir === 'rtl';
  const components = resolve(parts.components);
  const dp: NativeDayPickerContext = {
    components,
    defaults: CalendarParts.nativeRdpComponents,
    labels: view.labels,
    dateLib: view.lib,
  };
  const style = (name: string) => parts.styles?.[name] ?? {};
  const showNav = settings.hideNavigation !== true;
  const navButton = (which: 'previous' | 'next') => {
    const target = which === 'previous' ? view.previousMonth : view.nextMonth;
    const orientation = (which === 'previous') === rtl ? 'right' : 'left';
    return CalendarParts.renderPressable(h, {
      key: which,
      style: { ...s.navButton.view, ...style('nav') },
      props: {
        accessible: true,
        accessibilityRole: 'button',
        accessibilityLabel: which === 'previous' ? view.previousLabel : view.nextLabel,
        accessibilityState: { disabled: target === undefined },
      },
      onPress:
        which === 'previous'
          ? CalendarState.calendarMessage.ClickedPrevious()
          : CalendarState.calendarMessage.ClickedNext(),
      disabled: target === undefined,
      children: [components.Chevron(h, { orientation, disabled: target === undefined }, dp)],
    }).prop('hitSlop', { top: 6, bottom: 6, left: 6, right: 6 });
  };
  const caption = (m: MonthView) =>
    m.dropdowns === undefined
      ? components.CaptionLabel(
          h,
          {
            style: { ...s.captionLabel.text, color: h.reads.theme.fg, ...style('caption_label') },
            props: { accessibilityRole: 'header', accessibilityLiveRegion: 'polite' },
            children: [m.caption],
          },
          dp,
        )
      : h.view
          .style({ flexDirection: 'row', alignItems: 'center' })
          .children(...m.dropdowns.map((part) => dropdown(h, view, s, m, part, model)));
  const month = (m: MonthView) => {
    const first = m.index === 0;
    const last = m.index === view.months.length - 1;
    const spacer = h.view.style({ width: s.navButton.view.width });
    const start = showNav && first ? navButton(rtl ? 'next' : 'previous') : spacer;
    const end = showNav && last ? navButton(rtl ? 'previous' : 'next') : spacer;
    return h.view
      .key(`month-${m.index}`)
      .style({ ...(last ? {} : s.monthsGap.view), ...style('month') })
      .children(
        h.view
          .style({
            ...s.monthCaption.view,
            ...s.monthGap.view,
            justifyContent: 'space-between',
            ...style('month_caption'),
          })
          .children(start, caption(m), end),
        settings.hideWeekdays !== true &&
          h.view.style({ ...s.weekdays.view, ...style('weekdays') }).children(
            settings.showWeekNumber === true &&
              h.text
                .style({ ...s.weekday.view, ...s.weekday.text, textAlign: 'center' })
                .prop('accessibilityLabel', view.weekNumberHeader.label)
                .children(view.weekNumberHeader.text),
            ...view.weekdays.map((w) =>
              components.Weekday(
                h,
                {
                  key: w.key,
                  style: {
                    ...s.weekday.view,
                    ...s.weekday.text,
                    textAlign: 'center',
                    ...style('weekday'),
                  },
                  props: { accessibilityLabel: w.label },
                  children: [w.text],
                },
                dp,
              ),
            ),
          ),
        ...m.weeks.map((week, index) =>
          h.view
            .key(`week-${index}`)
            .style({ ...s.week.view, flexDirection: rtl ? 'row-reverse' : 'row', ...style('week') })
            .children(
              settings.showWeekNumber === true &&
                h.text
                  .style({
                    ...s.day.view,
                    ...s.day.text,
                    fontWeight: '700',
                    color: h.reads.theme.fg,
                    lineHeight: s.day.view.height,
                  })
                  .prop('accessibilityLabel', week.numberLabel)
                  .children(week.numberText),
              ...week.days.map((d, column) => dayCell(h, view, s, parts, dp, d, column)),
            ),
        ),
      );
  };
  const footer = typeof parts.footer === 'function' ? parts.footer(h) : parts.footer;
  return h.view
    .style({ ...s.root.view, alignSelf: 'flex-start', ...style('root'), ...parts.style })
    .prop('accessibilityLanguage', settings.lang ?? view.lib.options.locale.code)
    .children(
      h.view
        .style({ ...s.months.view, flexDirection: rtl ? 'row-reverse' : 'row', ...style('months') })
        .children(...view.months.map(month)),
      footer !== undefined &&
        components.Footer(
          h,
          {
            style: {
              ...s.captionLabel.text,
              fontWeight: '400',
              color: h.reads.theme.fg,
              ...style('footer'),
            },
            props: { accessibilityLiveRegion: 'polite' },
            children: [footer],
          },
          dp,
        ),
    );
}
