import type { CalendarMessage, CalendarSettings } from '@repo/design-system/ui/calendar-state';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type { MonthView } from '@repo/design-system/ui/calendar-view-model';
import { calendarView } from '@repo/design-system/ui/calendar-view-model';
import { calendar as styles } from '@repo/design-system/ui/styles/calendar';
import * as CalendarBehavior from '@repo/design-system/ui/web/internal/calendar-behavior';
import { renderCaption } from '@repo/design-system/ui/web/internal/calendar-caption';
import type { CalendarWebParts } from '@repo/design-system/ui/web/internal/calendar-day';
import * as CalendarDay from '@repo/design-system/ui/web/internal/calendar-day';
import type {
  CalendarComponents,
  CalendarH,
  DayPickerContext,
  PartHandlers,
  PartProps,
  ResolvedComponents,
} from '@repo/design-system/ui/web/internal/calendar-parts';
import * as CalendarParts from '@repo/design-system/ui/web/internal/calendar-parts';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';

type Child = View.Input<CalendarMessage>;
type Model = Parameters<typeof calendarView>[1];

const none: PartHandlers = {};

/** react-day-picker's components under the given ones: shadcn's when none are given. */
function resolveComponents(custom: CalendarComponents | undefined): ResolvedComponents {
  const given = custom ?? CalendarParts.shadcnComponents;
  const pick = <K extends keyof CalendarComponents>(name: K): NonNullable<CalendarComponents[K]> =>
    given[name] ?? CalendarParts.rdpComponents[name];
  return {
    CaptionLabel: pick('CaptionLabel'),
    Chevron: pick('Chevron'),
    Day: pick('Day'),
    DayButton: pick('DayButton'),
    Footer: pick('Footer'),
    Month: pick('Month'),
    MonthCaption: pick('MonthCaption'),
    MonthGrid: pick('MonthGrid'),
    Months: pick('Months'),
    Nav: pick('Nav'),
    NextMonthButton: pick('NextMonthButton'),
    PreviousMonthButton: pick('PreviousMonthButton'),
    Root: pick('Root'),
    Week: pick('Week'),
    Weekday: pick('Weekday'),
    Weekdays: pick('Weekdays'),
    WeekNumber: pick('WeekNumber'),
    WeekNumberHeader: pick('WeekNumberHeader'),
    Weeks: pick('Weeks'),
  };
}
/** The calendar's DOM, as react-day-picker draws it under shadcn's class map. */
export function renderCalendar(
  h: CalendarH,
  settings: CalendarSettings,
  web: CalendarWebParts,
  model: Model,
) {
  const view = calendarView(settings, model);
  const { config, labels } = view;
  const rtl = settings.dir === 'rtl';
  const animate = settings.animate === true;
  const style = (name: string) => CalendarDay.cssText(web.styles?.[name]);
  const components = resolveComponents(web.components);
  const dp: DayPickerContext = {
    components,
    defaults: CalendarParts.rdpComponents,
    labels,
    formatters: view.formatters,
    dateLib: view.lib,
    replacedClasses: new Set(Object.keys(settings.modifiersClassNames ?? {})),
  };
  const animated = (name: string) => (animate ? { [`data-animated-${name}`]: 'true' } : {});
  const chevron = (orientation: 'left' | 'right', target: Date | undefined) =>
    components.Chevron(
      h,
      {
        disabled: target ? undefined : true,
        orientation,
        className: stylex.props(styles.chevron).className,
      },
      dp,
    );
  const navButton = (
    which: 'previous' | 'next',
    extra?: globalThis.Record<string, string | undefined>,
  ): PartProps => {
    const isPrevious = which === 'previous';
    const target = isPrevious ? view.previousMonth : view.nextMonth;
    return {
      attrs: {
        type: 'button',
        class: stylex.props(
          styles.navButton,
          isPrevious ? styles.previous : styles.next,
          isPrevious && extra === undefined && styles.navGap,
        ).className,
        tabindex: target ? undefined : '-1',
        'aria-disabled': target ? undefined : 'true',
        'aria-label': isPrevious ? view.previousLabel : view.nextLabel,
        ...extra,
      },
      on: target
        ? {
            click: isPrevious
              ? CalendarState.calendarMessage.ClickedPrevious()
              : CalendarState.calendarMessage.ClickedNext(),
          }
        : none,
      children: [chevron(isPrevious === rtl && extra !== undefined ? 'right' : 'left', target)].map(
        (c) => (isPrevious || extra !== undefined ? c : chevron('right', target)),
      ),
    };
  };
  const around = (which: 'previous' | 'next') => {
    const props = navButton(which, animated('button'));
    const isPrevious = which === 'previous';
    const target = isPrevious ? view.previousMonth : view.nextMonth;
    const orientation = isPrevious === rtl ? 'right' : 'left';
    const button = { ...props, children: [chevron(orientation, target)] };
    return isPrevious
      ? components.PreviousMonthButton(h, button, dp)
      : components.NextMonthButton(h, button, dp);
  };
  const showNav = settings.hideNavigation !== true;
  const nav = () =>
    components.Nav(
      h,
      {
        attrs: {
          ...animated('nav'),
          class: stylex.props(styles.nav).className,
          style: style('nav'),
          'aria-label': view.navLabel,
        },
        on: none,
        children: [],
        previousMonth: view.previousMonth,
        nextMonth: view.nextMonth,
        previous: navButton('previous'),
        next: navButton('next'),
      },
      dp,
    );
  const signature: string[] = [];
  const month = (m: MonthView) => {
    const last = m.index === config.numberOfMonths - 1;
    const parts: Child[] = [];
    if (settings.navLayout === 'around' && showNav && m.index === 0) {
      parts.push(around('previous'));
    }
    parts.push(
      components.MonthCaption(
        h,
        {
          calendarMonth: m.month,
          displayIndex: m.index,
          attrs: {
            ...animated('caption'),
            class: stylex.props(styles.monthCaption, styles.monthGap).className,
            style: style('month_caption'),
          },
          on: none,
          children: [renderCaption(h, view, dp, m, style)],
        },
        dp,
      ),
    );
    if (settings.navLayout === 'around' && showNav && last) {
      parts.push(around('next'));
    }
    if (settings.navLayout === 'after' && showNav && last) {
      parts.push(nav());
    }
    const weekRows = m.weeks.map((week, weekIndex) =>
      components.Week(
        h,
        {
          key: `week-${week.days[0]?.day.key ?? weekIndex}-${weekIndex}`,
          week: week.week,
          attrs: { class: stylex.props(styles.week).className, style: style('week') },
          on: none,
          children: [
            settings.showWeekNumber === true
              ? components.WeekNumber(
                  h,
                  {
                    key: 'week-number',
                    week: week.week,
                    attrs: {
                      style: style('week_number'),
                      'aria-label': week.numberLabel,
                      class: 'rdp-week_number',
                      scope: 'row',
                      role: 'rowheader',
                    },
                    on: none,
                    children: [week.numberText],
                  },
                  dp,
                )
              : null,
            ...week.days.map((d, column) => {
              signature.push(`${d.day.key}|${d.tabStop}|${JSON.stringify(d.modifiers)}`);
              return CalendarDay.dayCell(h, view, settings, web, dp, d, column);
            }),
          ],
        },
        dp,
      ),
    );
    const weekdays = components.Weekdays(
      h,
      {
        attrs: {
          ...animated('weekdays'),
          class: stylex.props(styles.weekdays).className,
          style: style('weekdays'),
        },
        on: none,
        children: [
          settings.showWeekNumber === true
            ? components.WeekNumberHeader(
                h,
                {
                  key: 'week-number-header',
                  attrs: {
                    'aria-label': view.weekNumberHeader.label,
                    class: 'rdp-week_number_header',
                    style: style('week_number_header'),
                    scope: 'col',
                  },
                  on: none,
                  children: [view.weekNumberHeader.text],
                },
                dp,
              )
            : null,
          ...view.weekdays.map((w) =>
            components.Weekday(
              h,
              {
                key: w.key,
                attrs: {
                  'aria-label': w.label,
                  class: stylex.props(styles.weekday).className,
                  style: style('weekday'),
                  scope: 'col',
                },
                on: none,
                children: [w.text],
              },
              dp,
            ),
          ),
        ],
      },
      dp,
    );
    parts.push(
      components.MonthGrid(
        h,
        {
          attrs: {
            role: 'grid',
            'aria-multiselectable': String(config.mode === 'multiple' || config.mode === 'range'),
            'aria-label': m.gridLabel || undefined,
            class: stylex.props(styles.monthGrid).className,
            style: style('month_grid'),
          },
          on: none,
          children: [
            settings.hideWeekdays === true ? null : weekdays,
            components.Weeks(
              h,
              {
                attrs: { ...animated('weeks'), class: 'rdp-weeks', style: style('weeks') },
                on: none,
                children: weekRows,
              },
              dp,
            ),
          ],
        },
        dp,
      ),
    );
    return components.Month(
      h,
      {
        key: `month-${m.index}`,
        calendarMonth: m.month,
        displayIndex: m.index,
        attrs: {
          ...animated('month'),
          class: stylex.props(m.index < view.months.length - 1 && styles.monthsGap).className,
          style: style('month'),
        },
        on: none,
        children: parts,
      },
      dp,
    );
  };
  const months = view.months.map(month);
  const ownNav = showNav && settings.navLayout === undefined;
  const footer = typeof web.footer === 'function' ? web.footer(h) : web.footer;
  return components.Root(
    h,
    {
      attrs: {
        class: CalendarDay.cls('rdp-root', stylex.props(styles.root).className, web.className),
        style: CalendarDay.cssText({ ...web.styles?.['root'], ...web.style }),
        dir: settings.dir,
        id: settings.id,
        lang: settings.lang ?? view.lib.options.locale.code,
        'data-mode': config.mode,
        'data-required': settings.required === undefined ? undefined : String(settings.required),
        'data-multiple-months': config.numberOfMonths > 1 ? 'true' : undefined,
        'data-week-numbers': settings.showWeekNumber === true ? 'true' : undefined,
        'data-broadcast-calendar': config.broadcastCalendar ? 'true' : undefined,
        'data-nav-layout': settings.navLayout,
      },
      on: none,
      children: [
        components.Months(
          h,
          {
            attrs: { class: stylex.props(styles.months).className, style: style('months') },
            on: none,
            children: ownNav ? [nav(), ...months] : months,
          },
          dp,
        ),
        footer === undefined
          ? null
          : components.Footer(
              h,
              {
                attrs: {
                  class: 'rdp-footer',
                  style: style('footer'),
                  role: 'status',
                  'aria-live': 'polite',
                },
                on: none,
                children: [footer],
              },
              dp,
            ),
      ],
      mount: CalendarBehavior.calendarRoot({
        enabled: animate,
        rtl,
        firstMonth: view.months[0]?.month.date.getTime() ?? 0,
        focused: model.focused !== null,
        signature: animate ? signature.join(';') : '',
      }),
    },
    dp,
  );
}
