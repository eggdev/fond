import { sampleGooeyOptions } from '@repo/design-system/ui/gooey-dropdown-options';
import type { GooeyDropdownOptions } from '@repo/design-system/ui/gooey-dropdown-options';
import * as GooeyDropdownState from '@repo/design-system/ui/gooey-dropdown-state';
import { advancedPickers as styles } from '@repo/design-system/ui/styles/advanced-pickers';
import { icon } from '@repo/design-system/ui/web/icon';
import { advancedPickersWeb as web } from '@repo/design-system/ui/web/internal/advanced-pickers.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown } from 'lucide';

const css = (...styleList: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styleList).className ?? '';

const sender =
  (queue: Queue.Queue<typeof GooeyDropdownState.gooeyMessage.Type, Cause.Done>) =>
  (message: typeof GooeyDropdownState.gooeyMessage.Type) =>
    Queue.offerUnsafe(queue, message);

const effectArgs = { open: Schema.Boolean, triggerSeq: Schema.Number };

/**
 * Focus and dismissal of the menu: it takes focus when it opens, the trigger
 * takes it back on a keyboard close, and a press outside or a window blur
 * closes it.
 */
const GooeyDropdownEffects = Mount.makeStream(
  'GooeyDropdownEffects',
  { args: effectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof GooeyDropdownState.gooeyMessage.Type>(
      (queue: Queue.Queue<typeof GooeyDropdownState.gooeyMessage.Type, Cause.Done>) =>
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return;
          }
          const send = sender(queue);
          let undoDismiss: (() => void) | undefined;
          const apply = (prev: typeof first | undefined, next: typeof first) => {
            if (prev === undefined || prev.open !== next.open) {
              undoDismiss?.();
              undoDismiss = undefined;
              if (next.open) {
                node.querySelector<HTMLElement>('[role="menu"]')?.focus();
                const close = () =>
                  send(GooeyDropdownState.gooeyMessage.Closed({ restore: false }));
                const onPointerDown = (event: PointerEvent) => {
                  if (!(event.target instanceof Node && node.contains(event.target))) {
                    close();
                  }
                };
                document.addEventListener('pointerdown', onPointerDown, true);
                window.addEventListener('blur', close);
                undoDismiss = () => {
                  document.removeEventListener('pointerdown', onPointerDown, true);
                  window.removeEventListener('blur', close);
                };
              }
            }
            if (prev !== undefined && prev.triggerSeq !== next.triggerSeq) {
              node.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
            }
          };
          let last = first;
          yield* Effect.acquireRelease(
            Effect.sync(() => apply(undefined, first)),
            () =>
              Effect.sync(() => {
                undoDismiss?.();
                undoDismiss = undefined;
              }),
          );
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                const previous = last;
                last = next;
                apply(previous, next);
              }),
            ),
          );
        }),
    ),
);

const Control = Html.component(GooeyDropdownState.gooeySpec).make({
  ...GooeyDropdownState.gooeyState,
  view: (h, model) => {
    const { uid, options, label, className } = h.props;
    const selectedIndex = GooeyDropdownState.gooeySelectedIndex(h.props, model.internal);
    const selected = options[selectedIndex];
    const filterId = `${uid}-filter`;
    const menuId = `${uid}-menu`;
    const height = GooeyDropdownState.gooeyMenuHeight(options.length);
    const { trigger, gap } = GooeyDropdownState.gooeyGeometry;
    const drip = model.open
      ? { top: `${trigger + gap}px`, height: `${height}px`, borderRadius: 'var(--radius-surface)' }
      : { top: `${trigger / 2 - 2}px`, height: '12px', borderRadius: 'var(--radius-control)' };

    return h.div
      .class(css(styles.gooRoot, web.gooRoot), className)
      .onMount(GooeyDropdownEffects({ open: model.open, triggerSeq: model.triggerSeq }))
      .children(
        h.svg
          .attr('aria-hidden', 'true')
          .class(css(web.gooFilterSvg))
          .children(
            h.defs.children(
              h.filter.attrs({ id: filterId, 'color-interpolation-filters': 'sRGB' }).children(
                h
                  .el('feGaussianBlur')
                  .attrs({ in: 'SourceGraphic', stdDeviation: '1.5', result: 'blur' }),
                h.el('feColorMatrix').attrs({
                  in: 'blur',
                  mode: 'matrix',
                  values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9',
                  result: 'goo',
                }),
                h.el('feComposite').attrs({ in: 'SourceGraphic', in2: 'goo', operator: 'atop' }),
              ),
            ),
          ),
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.gooBlobLayer))
          .style({ filter: `url("#${filterId}")` })
          .children(
            h.div.key('trigger-shape').class(css(web.gooTriggerShape)),
            h.div.key('drip').class(css(web.gooDrip)).style(drip),
          ),
        h.button
          .attrs({
            type: 'button',
            'aria-haspopup': 'menu',
            'aria-expanded': model.open ? 'true' : 'false',
            'aria-controls': model.open ? menuId : undefined,
            'aria-label': `${label}: ${selected?.label ?? ''}`,
            'data-state': model.open ? 'open' : 'closed',
          })
          .class(css(styles.gooTrigger, web.gooTrigger, model.open && styles.gooTriggerOpen))
          .on('click', GooeyDropdownState.gooeyMessage.TriggerClicked())
          .on(
            'keydown',
            ({ key }) =>
              key === 'ArrowDown' || key === 'ArrowUp'
                ? GooeyDropdownState.gooeyMessage.TriggerKey({ key })
                : undefined,
            { preventDefault: true },
          )
          .children(
            h.span.class(css(styles.strong)).children(selected?.label ?? ''),
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.gooChevron, model.open && web.gooChevronOpen))
              .children(icon(h, { icon: ChevronDown, size: 14 })),
          ),
        model.open &&
          h.div
            .key('menu')
            .attrs({
              id: menuId,
              role: 'menu',
              tabindex: '-1',
              'aria-orientation': 'vertical',
              'aria-label': label,
              'aria-activedescendant': model.active >= 0 ? `${uid}-opt-${model.active}` : undefined,
            })
            .class(css(styles.gooMenu, web.gooMenu))
            .style({ height: `${height}px` })
            .on(
              'keydown',
              ({ key, ctrl, alt, meta }) =>
                key === 'ArrowDown' ||
                key === 'ArrowUp' ||
                key === 'Home' ||
                key === 'End' ||
                key === 'Enter' ||
                key === ' ' ||
                key === 'Escape' ||
                key === 'Tab' ||
                (key.length === 1 && !ctrl && !alt && !meta)
                  ? GooeyDropdownState.gooeyMessage.MenuKey({ key })
                  : undefined,
              { preventDefault: true },
            )
            .children(
              ...options.map((option, index) => {
                const checked = index === selectedIndex;
                return h.div
                  .key(option.value)
                  .attrs({
                    id: `${uid}-opt-${index}`,
                    role: 'menuitemradio',
                    'aria-checked': checked ? 'true' : 'false',
                  })
                  .class(
                    css(
                      styles.gooOption,
                      web.gooOption,
                      index === model.active && styles.gooOptionActive,
                    ),
                  )
                  .on('click', GooeyDropdownState.gooeyMessage.Picked({ index }))
                  .on('pointermove', GooeyDropdownState.gooeyMessage.Hovered({ index }))
                  .children(
                    h.span
                      .class(css(styles.label, checked && styles.gooOptionTextChecked))
                      .children(option.label),
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.gooCheck))
                      .children(checked && icon(h, { icon: Check, size: 14 })),
                  );
              }),
            ),
      );
  },
});

/**
 * A select whose menu pours out of the trigger: two blobs under an SVG
 * blur-and-contrast filter merge as the menu opens. Arrow keys, Home, End and
 * a typed letter move through the menu, Enter or Space picks, and Escape or a
 * press outside closes it.
 */
export function gooeyDropdown<M>(h: Html.H<M>, options: GooeyDropdownOptions<M> = {}) {
  const items = options.options ?? sampleGooeyOptions;
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      uid: h.id('gooey-dropdown', options.key),
      options: items.map((item) => ({ value: item.value, label: item.label })),
      ...(options.value === undefined ? {} : { value: options.value }),
      defaultValue: options.defaultValue ?? '',
      label: options.label ?? 'Pass',
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: { ValueChanged: ({ value }) => options.onValueChange?.(value) },
  });
}
