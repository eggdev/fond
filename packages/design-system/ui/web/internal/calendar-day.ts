import type { CalendarStyle, DayModifiers } from '@repo/design-system/ui/calendar-options';
import type { CalendarMessage, CalendarSettings } from '@repo/design-system/ui/calendar-state';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type { CalendarView, DayView } from '@repo/design-system/ui/calendar-view-model';
import { calendar as styles } from '@repo/design-system/ui/styles/calendar';
import type {
  CalendarComponents,
  CalendarH,
  DayPickerContext,
  PartHandlers,
} from '@repo/design-system/ui/web/internal/calendar-parts';
import * as CalendarParts from '@repo/design-system/ui/web/internal/calendar-parts';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';

type Child = View.Input<CalendarMessage>;

/** The web-only options: part views, a drawn footer and the root's classes. */
export type CalendarWebParts = {
  readonly components?: CalendarComponents | undefined;
  readonly footer?: string | ((h: CalendarH) => Child) | undefined;
  readonly className?: string | undefined;
  readonly style?: CalendarStyle | undefined;
  readonly styles?: Readonly<globalThis.Record<string, CalendarStyle>> | undefined;
  readonly modifiersStyles?: Readonly<globalThis.Record<string, CalendarStyle>> | undefined;
};

const unitless = new Set([
  'opacity',
  'zIndex',
  'fontWeight',
  'lineHeight',
  'flex',
  'flexGrow',
  'order',
]);
/** A React style object as CSS text: numbers are pixels except for unitless properties. */
export function cssText(style: CalendarStyle | undefined): string | undefined {
  const declarations = Object.entries(style ?? {}).map(([name, value]) => {
    const property = name.startsWith('--')
      ? name
      : name.replaceAll(/[A-Z]/gu, (c) => `-${c.toLowerCase()}`);
    const text =
      typeof value === 'number' && value !== 0 && !unitless.has(name) ? `${value}px` : value;
    return `${property}: ${text};`;
  });
  return declarations.length === 0 ? undefined : declarations.join(' ');
}

/** Joins class names, or `undefined` when there are none. */
export const cls = (...parts: ReadonlyArray<string | undefined | false>) =>
  parts.filter(Boolean).join(' ') || undefined;

const flag = (on: boolean | undefined) => (on === true ? 'true' : undefined);

/** The classes and style of a cell's modifiers, as react-day-picker's `getClassNamesForModifiers` and `getStyleForModifiers`. */
function modifierLook(settings: CalendarSettings, web: CalendarWebParts, modifiers: DayModifiers) {
  const classes: string[] = [];
  const style: globalThis.Record<string, string | number> = { ...web.styles?.['day'] };
  for (const [name, on] of Object.entries(modifiers)) {
    if (on === true) {
      classes.push(settings.modifiersClassNames?.[name] ?? `rdp-${name}`);
      Object.assign(style, web.modifiersStyles?.[name]);
    }
  }
  return { classes, style };
}

/** The messages of a day button; the pointer ones only when a callback hears them. */
function dayHandlers(
  settings: CalendarSettings,
  key: string,
  modifiers: DayModifiers,
): PartHandlers {
  const flags = { ...modifiers };
  return {
    click: CalendarState.calendarMessage.ClickedDay({
      key,
      disabled: modifiers['disabled'] === true,
      modifiers: flags,
    }),
    focus: CalendarState.calendarMessage.FocusedDay({ key, modifiers: flags }),
    blur: CalendarState.calendarMessage.BlurredDay({ key, modifiers: flags }),
    keydown: (event) =>
      CalendarState.isNavKey(event.key) || settings.onDayKeyDown !== undefined
        ? CalendarState.calendarMessage.PressedKey({
            key: event.key,
            shift: event.shift,
            day: key,
            modifiers: flags,
          })
        : undefined,
    pointerenter:
      settings.onDayMouseEnter === undefined
        ? undefined
        : CalendarState.calendarMessage.EnteredDay({ key, modifiers: flags }),
    pointerleave:
      settings.onDayMouseLeave === undefined
        ? undefined
        : CalendarState.calendarMessage.LeftDay({ key, modifiers: flags }),
  };
}

/*
 * A day button's name. react-day-picker puts the label in `aria-label`; when
 * the label does not hold the visible day number as a word (the default
 * "Wednesday, November 18th, 2026"), the name moves into visually hidden
 * text, so the number stays part of it (WCAG 2.5.3).
 */
const namesDay = (day: DayView) => day.label.split(/[^\p{L}\p{N}]+/u).includes(day.text);
function dayButtonText(h: CalendarH, day: DayView): ReadonlyArray<Child> {
  return namesDay(day)
    ? [day.text]
    : [
        h.span.attr('aria-hidden', 'true').children(day.text),
        h.span.class(stylex.props(a11y.hidden).className).children(day.label),
      ];
}

/** The day's button, through the caller's `DayButton`. */
function dayButton(
  h: CalendarH,
  settings: CalendarSettings,
  web: CalendarWebParts,
  dp: DayPickerContext,
  day: DayView,
) {
  const { modifiers } = day;
  const focused = modifiers['focused'] === true;
  const disabled = modifiers['disabled'] === true;
  return dp.components.DayButton(
    h,
    {
      day: day.day,
      modifiers,
      attrs: {
        class: stylex.props(styles.dayButton).className,
        style: cssText(web.styles?.['day_button']),
        type: 'button',
        disabled: !focused && disabled ? '' : undefined,
        'aria-disabled': flag(focused && disabled),
        tabindex: day.tabStop ? '0' : '-1',
        'aria-label': namesDay(day) ? day.label : undefined,
      },
      on: dayHandlers(settings, day.day.key, modifiers),
      children: dayButtonText(h, day),
    },
    dp,
  );
}

function dayContent(
  h: CalendarH,
  view: CalendarView,
  settings: CalendarSettings,
  web: CalendarWebParts,
  dp: DayPickerContext,
  day: DayView,
): Child {
  if (day.modifiers['hidden'] === true) {
    return '';
  }
  return view.interactive ? dayButton(h, settings, web, dp, day) : day.text;
}

/** One day cell and its button, with the classes and styles of its modifiers. */
export function dayCell(
  h: CalendarH,
  view: CalendarView,
  settings: CalendarSettings,
  web: CalendarWebParts,
  dp: DayPickerContext,
  day: DayView,
  column: number,
) {
  const { modifiers } = day;
  const look = modifierLook(settings, web, modifiers);
  const hidden = modifiers['hidden'] === true;
  const selectedButton =
    !hidden &&
    view.interactive &&
    modifiers['selected'] === true &&
    dp.components.DayButton === CalendarParts.shadcnComponents.DayButton;
  const { key } = day.day;
  return dp.components.Day(
    h,
    {
      key,
      day: day.day,
      modifiers,
      attrs: {
        class: cls(
          stylex.props(
            styles.day,
            selectedButton && styles.cellSelected,
            selectedButton && column === 0 && !settings.showWeekNumber && styles.cellFirst,
            selectedButton && column === 6 && styles.cellLast,
            hidden && styles.hidden,
          ).className,
          ...look.classes,
        ),
        style: cssText(look.style),
        role: 'gridcell',
        'aria-selected': flag(modifiers['selected']),
        'aria-label': !view.interactive && !hidden ? day.label : undefined,
        'data-day': day.day.isoDate,
        'data-month': day.day.outside ? day.day.dateMonthId : undefined,
        'data-selected': flag(modifiers['selected']),
        'data-disabled': flag(modifiers['disabled']),
        'data-hidden': flag(hidden),
        'data-outside': flag(day.day.outside),
        'data-focused': flag(modifiers['focused']),
        'data-today': flag(modifiers['today']),
      },
      on: {},
      children: [dayContent(h, view, settings, web, dp, day)],
    },
    dp,
  );
}
