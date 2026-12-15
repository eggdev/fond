import { advancedPickers as styles } from '@repo/design-system/ui/styles/advanced-pickers';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { advancedPickersWeb as web } from '@repo/design-system/ui/web/internal/advanced-pickers.stylex';
import type { WheelPickerOptions } from '@repo/design-system/ui/wheel-picker-options';
import * as WheelPickerState from '@repo/design-system/ui/wheel-picker-state';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronDown, ChevronUp } from 'lucide';

const css = (...styleList: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styleList).className ?? '';

/** How far the wheel must turn, in pixels, before the column steps one row. */
const WHEEL_STEP = 36;
/** A pause longer than this, in milliseconds, between wheel events starts a new turn. */
const WHEEL_PAUSE = 200;

/**
 * Turns the mouse wheel over a column into whole steps. It reads the column
 * from the `data-wheel-column` attribute under the pointer and keeps the page
 * from scrolling while the wheel is over the picker.
 */
const WheelPickerEffects = Mount.makeStream(
  'WheelPickerEffects',
  { args: { uid: Schema.String } },
  (node: unknown) =>
    Stream.callback<typeof WheelPickerState.wheelMessage.Type>(
      (queue: Queue.Queue<typeof WheelPickerState.wheelMessage.Type, Cause.Done>) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          let travelled = 0;
          let lastAt = 0;
          const onWheel = (event: WheelEvent) => {
            const column =
              event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-wheel-column]')?.dataset['wheelColumn']
                : undefined;
            if (column === undefined) {
              return;
            }
            event.preventDefault();
            if (event.timeStamp - lastAt > WHEEL_PAUSE) {
              travelled = 0;
            }
            lastAt = event.timeStamp;
            travelled += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
            if (Math.abs(travelled) >= WHEEL_STEP) {
              const delta = travelled > 0 ? 1 : -1;
              travelled = 0;
              Queue.offerUnsafe(queue, WheelPickerState.wheelMessage.Step({ column, delta }));
            }
          };
          yield* Effect.acquireRelease(
            Effect.sync(() => node.addEventListener('wheel', onWheel, { passive: false })),
            () => Effect.sync(() => node.removeEventListener('wheel', onWheel)),
          );
        }),
    ),
);

const keys = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']);

const Control = Html.component(WheelPickerState.wheelSpec).make({
  ...WheelPickerState.wheelState,
  view: (h, model) => {
    const { columns, label, className } = h.props;
    return h.div
      .attrs({ role: 'group', 'aria-label': label })
      .class(css(styles.wpRoot), className)
      .onMount(WheelPickerEffects({ uid: label }))
      .children(
        ...columns.map((column) => {
          const chosen = model.indexes[column.id] ?? 0;
          const count = column.options.length;
          const step = (name: string, delta: number, icon: typeof ChevronUp) =>
            h.button
              .key(name)
              .attrs({ type: 'button', 'aria-label': `${name} ${column.label}`, tabindex: '-1' })
              .class(css(styles.wpStep, web.control, web.controlHover))
              .on('click', WheelPickerState.wheelMessage.Step({ column: column.id, delta }))
              .children(h.span.attr('aria-hidden', 'true').children(uiIcon(h, { icon, size: 14 })));
          return h.div
            .key(column.id)
            .class(css(styles.wpColumn))
            .children(
              step('Previous', -1, ChevronUp),
              h.div
                .key('window')
                .attrs({
                  role: 'spinbutton',
                  tabindex: '0',
                  'aria-label': column.label,
                  'aria-valuemin': '0',
                  'aria-valuemax': String(Math.max(0, count - 1)),
                  'aria-valuenow': String(chosen),
                  'aria-valuetext': column.options[chosen]?.label ?? '',
                  'data-wheel-column': column.id,
                })
                .class(css(styles.wpWindow, web.wpColumn))
                .on(
                  'keydown',
                  ({ key, ctrl, alt, meta }) =>
                    keys.has(key) || (key.length === 1 && key !== ' ' && !ctrl && !alt && !meta)
                      ? WheelPickerState.wheelMessage.Key({ column: column.id, key })
                      : undefined,
                  { preventDefault: true },
                )
                .children(
                  ...WheelPickerState.windowRows(column, chosen).map((row) => {
                    const option = row.index === null ? undefined : column.options[row.index];
                    const selected = row.offset === 0;
                    return h.div
                      .key(`row${row.offset}`)
                      .attr('aria-hidden', 'true')
                      .attr('data-disabled', option?.disabled ? 'true' : undefined)
                      .class(
                        css(
                          styles.wpRow,
                          web.wpRow,
                          !selected && Math.abs(row.offset) === 1 && styles.wpRowNear,
                          !selected && Math.abs(row.offset) > 1 && styles.wpRowFar,
                          selected && styles.wpRowSelected,
                          option?.disabled && styles.dim,
                        ),
                      )
                      .on(
                        'click',
                        WheelPickerState.wheelMessage.Jump({
                          column: column.id,
                          index: row.index ?? chosen,
                        }),
                      )
                      .children(
                        h.span
                          .class(css(styles.wpRowText, selected && styles.wpRowSelectedText))
                          .children(option?.label ?? ''),
                      );
                  }),
                ),
              step('Next', 1, ChevronDown),
            );
        }),
      );
  },
});

/**
 * Columns of options that turn like a drum. A column turns with the mouse
 * wheel, the Previous and Next buttons, a click on a nearby row, or the
 * keyboard: Up and Down step, Page Up and Page Down jump five, Home and End
 * go to the ends and a typed letter jumps to a match. A column can loop
 * (hours) or stop at its ends (AM and PM).
 */
export function wheelPicker<M>(h: Html.H<M>, options: WheelPickerOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      columns: options.columns.map((column) => ({
        id: column.id,
        label: column.label,
        options: column.options.map((option) => ({
          value: option.value,
          label: option.label,
          disabled: option.disabled === true,
        })),
        infinite: column.infinite === true,
        defaultValue: column.defaultValue ?? column.options[0]?.value ?? '',
      })),
      label: options.label ?? 'Picker',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { ValueChanged: ({ values }) => options.onValueChange?.(values) },
  });
}
