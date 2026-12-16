import type {
  CalendarDay,
  CalendarMonth,
  CalendarWeek,
} from '@repo/design-system/ui/calendar-grid';
import type {
  CalendarFormatters,
  CalendarLabels,
  DateLib,
  DayModifiers,
} from '@repo/design-system/ui/calendar-options';
import type { CalendarMessage } from '@repo/design-system/ui/calendar-state';
import { calendar as styles } from '@repo/design-system/ui/styles/calendar';
import { icon } from '@repo/design-system/ui/web/icon';
import * as CalendarBehavior from '@repo/design-system/ui/web/internal/calendar-behavior';
import * as stylex from '@stylexjs/stylex';
import type { Component, Mount, View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

// react-day-picker's components as view functions of the calendar's `h`. A
// custom component (the `components` option) wraps a default through
// `dp.defaults` or draws its element with `renderPart`.

/** The `h` a calendar part draws with. */
export type CalendarH = Html.H<CalendarMessage>;
/** What a calendar part draws. */
export type CalendarChild = View.Input<CalendarMessage>;
/** What a calendar part view returns: one drawn element. */
type CalendarContent = View.Content<CalendarMessage>;
type Child = CalendarChild;
type Handler<P> = CalendarMessage | ((payload: P) => CalendarMessage | undefined);

/** The calendar's handlers on a part; `renderPart` attaches each one given. */
export type PartHandlers = {
  readonly click?: Handler<Html.PointerPayload> | undefined;
  readonly focus?: CalendarMessage | undefined;
  readonly blur?: CalendarMessage | undefined;
  readonly keydown?: Handler<Html.KeyPayload> | undefined;
  readonly pointerenter?: CalendarMessage | undefined;
  readonly pointerleave?: CalendarMessage | undefined;
};

/** What a part that draws one element gets: its DOM attributes, handlers and drawn children. */
export type PartProps = {
  readonly key?: string | undefined;
  readonly attrs: Readonly<globalThis.Record<string, string | undefined>>;
  readonly on: PartHandlers;
  readonly children: ReadonlyArray<Child>;
  /** A mount for the element: the root's keys and month animation, a day button's focus. */
  readonly mount?: PartMount | undefined;
};
/** A calendar mount, which any element of a part can carry. */
type PartMount = Mount.Issued<CalendarMessage | Component.Noop, never, HTMLElement, never>;
type DayPartProps = PartProps & {
  readonly day: CalendarDay;
  readonly modifiers: DayModifiers;
};
type MonthPartProps = PartProps & {
  readonly calendarMonth: CalendarMonth;
  readonly displayIndex: number;
};
type WeekPartProps = PartProps & { readonly week: CalendarWeek };
type NavPartProps = PartProps & {
  readonly previousMonth: Date | undefined;
  readonly nextMonth: Date | undefined;
  readonly previous: PartProps;
  readonly next: PartProps;
};
type ChevronPartProps = {
  readonly className?: string | undefined;
  readonly orientation?: 'up' | 'down' | 'left' | 'right' | undefined;
  readonly size?: number | undefined;
  readonly disabled?: boolean | undefined;
};

/** What `useDayPicker` returns, as far as the parts need it. */
export type DayPickerContext = {
  readonly components: ResolvedComponents;
  /** react-day-picker's own components, for a custom one to wrap. */
  readonly defaults: ResolvedComponents;
  readonly labels: CalendarLabels;
  readonly formatters: CalendarFormatters;
  readonly dateLib: DateLib;
  /** The modifiers whose cell classes the caller replaced in `modifiersClassNames`. */
  readonly replacedClasses: ReadonlySet<string>;
};

type PartView<P> = (h: CalendarH, props: P, dp: DayPickerContext) => CalendarContent;

/** react-day-picker's component names, as the web calendar draws them. */
export type CalendarComponents = {
  readonly CaptionLabel?: PartView<PartProps> | undefined;
  readonly Chevron?: PartView<ChevronPartProps> | undefined;
  readonly Day?: PartView<DayPartProps> | undefined;
  readonly DayButton?: PartView<DayPartProps> | undefined;
  readonly Footer?: PartView<PartProps> | undefined;
  readonly Month?: PartView<MonthPartProps> | undefined;
  readonly MonthCaption?: PartView<MonthPartProps> | undefined;
  readonly MonthGrid?: PartView<PartProps> | undefined;
  readonly Months?: PartView<PartProps> | undefined;
  readonly Nav?: PartView<NavPartProps> | undefined;
  readonly NextMonthButton?: PartView<PartProps> | undefined;
  readonly PreviousMonthButton?: PartView<PartProps> | undefined;
  readonly Root?: PartView<PartProps> | undefined;
  readonly Week?: PartView<WeekPartProps> | undefined;
  readonly Weekday?: PartView<PartProps> | undefined;
  readonly Weekdays?: PartView<PartProps> | undefined;
  readonly WeekNumber?: PartView<WeekPartProps> | undefined;
  readonly WeekNumberHeader?: PartView<PartProps> | undefined;
  readonly Weeks?: PartView<PartProps> | undefined;
};
export type ResolvedComponents = {
  readonly [K in keyof CalendarComponents]-?: NonNullable<CalendarComponents[K]>;
};

/** Draws an element from a part's props: its key, attributes, handlers and children. */
export function renderPart<N extends HTMLElement, T extends string>(
  builder: Html.Element<CalendarMessage, never, Html.Events, N, T>,
  props: PartProps,
) {
  const { on } = props;
  const keyed = props.key === undefined ? builder : builder.key(props.key);
  let element = keyed.attrs(props.attrs);
  if (on.click !== undefined) {
    element = element.on('click', on.click, { preventDefault: true });
  }
  if (on.focus !== undefined) {
    element = element.on('focus', on.focus);
  }
  if (on.blur !== undefined) {
    element = element.on('blur', on.blur);
  }
  if (on.keydown !== undefined) {
    element = element.on('keydown', on.keydown);
  }
  if (on.pointerenter !== undefined) {
    element = element.on('pointerenter', on.pointerenter);
  }
  if (on.pointerleave !== undefined) {
    element = element.on('pointerleave', on.pointerleave);
  }
  const drawn = element.children(...props.children);
  return props.mount === undefined ? drawn : drawn.onMount(props.mount);
}

/** react-day-picker's `DayButton`: a button that takes the focus while its day is focused. */
const dayButton: PartView<DayPartProps> = (h, props) =>
  renderPart(h.button.attr('type', 'button'), {
    ...props,
    mount: CalendarBehavior.focusDayButton({ focused: props.modifiers['focused'] === true }),
  });

const chevronPaths = {
  up: 'M6.77 17 12.5 11.43 18.24 17 20 15.28 12.5 8 5 15.28Z',
  down: 'M6.77 8 12.5 13.57 18.24 8 20 9.72 12.5 17 5 9.72Z',
  left: 'M16 18.112 9.811 12 16 5.877 14.089 4 6 12 14.089 20Z',
  right: 'M8 18.112 14.189 12 8 5.877 9.911 4 18 12 9.911 20Z',
} as const;

const nav: PartView<NavPartProps> = (h, props, dp) =>
  renderPart(h.nav, {
    ...props,
    children: [
      dp.components.PreviousMonthButton(h, props.previous, dp),
      dp.components.NextMonthButton(h, props.next, dp),
    ],
  });

export const rdpComponents: ResolvedComponents = {
  CaptionLabel: (h, props) => renderPart(h.span, props),
  Chevron: (h, { size = 24, orientation = 'left', className }) =>
    h.svg
      .attrs({ class: className, width: String(size), height: String(size), viewBox: '0 0 24 24' })
      .children(h.path.attr('d', chevronPaths[orientation])),
  Day: (h, props) => renderPart(h.td, props),
  DayButton: dayButton,
  Footer: (h, props) => renderPart(h.div, props),
  Month: (h, props) => renderPart(h.div, props),
  MonthCaption: (h, props) => renderPart(h.div, props),
  MonthGrid: (h, props) => renderPart(h.table, props),
  Months: (h, props) => renderPart(h.div, props),
  Nav: nav,
  NextMonthButton: (h, props) => renderPart(h.button.attr('type', 'button'), props),
  PreviousMonthButton: (h, props) => renderPart(h.button.attr('type', 'button'), props),
  Root: (h, props) => renderPart(h.div, props),
  Week: (h, props) => renderPart(h.tr, props),
  Weekday: (h, props) => renderPart(h.th, props),
  Weekdays: (h, props) => h.thead.attr('aria-hidden', 'true').children(renderPart(h.tr, props)),
  WeekNumber: (h, props) => renderPart(h.th, props),
  WeekNumberHeader: (h, props) => renderPart(h.th, props),
  Weeks: (h, props) => renderPart(h.tbody, props),
};

const showsLook = (modifiers: DayModifiers, replaced: ReadonlySet<string>, name: string) =>
  modifiers[name] === true && !replaced.has(name);
const fadesLook = (modifiers: DayModifiers, replaced: ReadonlySet<string>) =>
  showsLook(modifiers, replaced, 'outside') || showsLook(modifiers, replaced, 'disabled');

/**
 * The classes of a day button from its modifiers: a later state wins a clash,
 * as shadcn's `cn` does. shadcn styles `today`, `outside` and `disabled`
 * through the cell's class names, so a modifier whose class the caller
 * replaced loses its look here too.
 */
const dayButtonClass = (modifiers: DayModifiers, replaced: ReadonlySet<string>) =>
  stylex.props(
    styles.dayButton,
    showsLook(modifiers, replaced, 'today') && styles.today,
    fadesLook(modifiers, replaced) && styles.muted,
    fadesLook(modifiers, replaced) && styles.dim,
    modifiers['selected'] === true && styles.selected,
    modifiers['selected'] === true && modifiers['range_middle'] === true && styles.rangeMiddle,
    modifiers['selected'] === true && styles.opaque,
  ).className;

/** shadcn's own `Chevron` and `DayButton`, which a `components` option replaces. */
export const shadcnComponents: CalendarComponents = {
  Chevron: (h, { orientation }) =>
    icon(h, {
      icon: orientation === 'left' ? ChevronLeft : ChevronRight,
      size: 16,
      className: stylex.props(styles.chevron).className,
    }),
  // `CalendarDayButton`: the button carries `data-selected`, since the cell holds `aria-selected`.
  DayButton: (h, props, dp) =>
    dp.defaults.DayButton(
      h,
      {
        ...props,
        attrs: {
          ...props.attrs,
          'data-selected': props.modifiers['selected'] ? 'true' : undefined,
          class: dayButtonClass(props.modifiers, dp.replacedClasses),
        },
      },
      dp,
    ),
};
