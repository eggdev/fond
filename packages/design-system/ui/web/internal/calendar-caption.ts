import type { CalendarMessage } from '@repo/design-system/ui/calendar-state';
import * as CalendarState from '@repo/design-system/ui/calendar-state';
import type {
  CalendarView,
  CaptionPart,
  MonthView,
} from '@repo/design-system/ui/calendar-view-model';
import { calendar as styles } from '@repo/design-system/ui/styles/calendar';
import type {
  CalendarH,
  DayPickerContext,
} from '@repo/design-system/ui/web/internal/calendar-parts';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';

// The month caption: a live label, or react-day-picker's dropdowns, where a
// bare `<select>` sits beside the label it shows and a screen-reader status
// carries the caption.

type Child = View.Input<CalendarMessage>;

/** One dropdown: the `<select>` and its shown label with a chevron. */
function dropdown(
  h: CalendarH,
  view: CalendarView,
  dp: DayPickerContext,
  month: MonthView,
  part: Extract<CaptionPart, { kind: 'select' }>,
  style: string | undefined,
): Child {
  const time = month.month.date.getTime();
  const selected = part.options.find((option) => option.value === part.value);
  return h.span
    .key(part.name)
    .attrs({ class: 'rdp-dropdown_root', 'data-disabled': String(view.config.disableNavigation) })
    .children(
      h.select
        .attrs({
          class: `rdp-dropdown rdp-${part.name}s_dropdown`,
          'aria-label': part.label,
          style,
        })
        .on('change', ({ value }) =>
          part.name === 'month'
            ? CalendarState.calendarMessage.ChangedMonth({ time, value: Number(value) })
            : CalendarState.calendarMessage.ChangedYear({ time, value: Number(value) }),
        )
        .children(
          ...part.options.map((option) =>
            h.option
              .key(String(option.value))
              .attrs({
                value: String(option.value),
                selected: option.value === part.value ? '' : undefined,
                disabled: option.disabled ? '' : undefined,
              })
              .children(option.label),
          ),
        ),
      h.span
        .attrs({ class: stylex.props(styles.captionLabel).className, 'aria-hidden': 'true' })
        .children(
          selected?.label ?? '',
          dp.components.Chevron(
            h,
            { orientation: 'down', size: 18, className: stylex.props(styles.chevron).className },
            dp,
          ),
        ),
    );
}

/** The caption inside a month's `MonthCaption`. */
export function renderCaption(
  h: CalendarH,
  view: CalendarView,
  dp: DayPickerContext,
  month: MonthView,
  style: (name: string) => string | undefined,
): Child {
  if (month.dropdowns === undefined) {
    return dp.components.CaptionLabel(
      h,
      {
        attrs: {
          class: stylex.props(styles.captionLabel).className,
          style: style('caption_label'),
          role: 'status',
          'aria-live': 'polite',
        },
        on: {},
        children: [month.caption],
      },
      dp,
    );
  }
  return h.div.attrs({ class: 'rdp-dropdowns', style: style('dropdowns') }).children(
    ...month.dropdowns.map((part) =>
      part.kind === 'select'
        ? dropdown(h, view, dp, month, part, style('dropdown'))
        : h.span.key(part.name).children(part.text),
    ),
    h.span
      .attrs({
        class: stylex.props(a11y.hidden).className,
        role: 'status',
        'aria-live': 'polite',
      })
      .children(month.caption),
  );
}
