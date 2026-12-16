import type { AccordionOptions } from '@repo/design-system/ui/disclosure-options';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import { disclosure } from '@repo/design-system/ui/styles/disclosure';
import { icon } from '@repo/design-system/ui/web/icon';
import type { Box, Trigger } from '@repo/design-system/ui/web/internal/disclosure-control';
import * as InternalDisclosureControl from '@repo/design-system/ui/web/internal/disclosure-control';
import { tabular } from '@repo/design-system/ui/web/internal/tabular.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const keys = Mount.make('AccordionKeys', { args: {} }, (node: unknown, _, changes) =>
  Effect.gen(function* () {
    if (!(node instanceof HTMLElement)) {
      return Component.noop;
    }
    const moveFocus = (event: KeyboardEvent) => {
      if (
        !(event.target instanceof HTMLButtonElement) ||
        event.target.closest('[data-accordion]') !== node
      ) {
        return;
      }
      const horizontal = node.dataset['orientation'] === 'horizontal';
      const rtl = node.dir === 'rtl';
      const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
      const back = rtl ? 'ArrowRight' : 'ArrowLeft';
      const next = horizontal ? forward : 'ArrowDown';
      const prev = horizontal ? back : 'ArrowUp';
      if (![next, prev, 'Home', 'End'].includes(event.key)) {
        return;
      }
      const triggers = [
        ...node.querySelectorAll<HTMLButtonElement>('[data-accordion-trigger]:enabled'),
      ].filter((button) => button.closest('[data-accordion]') === node);
      const at = triggers.indexOf(event.target);
      if (at === -1) {
        return;
      }
      event.preventDefault();
      let index = (at + (event.key === next ? 1 : -1) + triggers.length) % triggers.length;
      if (event.key === 'Home') {
        index = 0;
      }
      if (event.key === 'End') {
        index = triggers.length - 1;
      }
      triggers[index]?.focus();
    };
    node.addEventListener('keydown', moveFocus);
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => node.removeEventListener('keydown', moveFocus)),
    );
    yield* Stream.runDrain(changes);
    return Component.noop;
  }).pipe(Effect.scoped),
);

export function accordion<M, R = never>(
  h: Html.H<M>,
  options: AccordionOptions<M, Box<M>, Trigger<M>, View.Content<M, R>>,
) {
  const { key, disabled = false, orientation = 'vertical', dir, type } = options;
  const multiple = type === 'multiple';
  const collapsible = multiple || options.collapsible === true;
  const variant = options.variant ?? 'default';
  const compact = variant !== 'default';
  const heading = h[`h${options.headingLevel ?? 3}`];
  return InternalDisclosureControl.DisclosureControl(h, {
    key,
    props: {
      multiple,
      collapsible,
      disabled,
      value: DisclosureState.valueArray(options.value),
      defaultValue: DisclosureState.valueArray(options.defaultValue),
    },
    onEmit: { Change: ({ value }) => options.onValueChange?.(multiple ? value : (value[0] ?? '')) },
    view: (p) =>
      options.view({
        value: p.value,
        root: (element = h.div) =>
          element
            .attrs({ 'data-accordion': '', 'data-orientation': orientation, dir })
            .onMount(keys({})),
        item: (item) => {
          const open = p.value.includes(item.value);
          const blocked = disabled || item.disabled === true;
          const attrs = {
            'data-state': open ? 'open' : 'closed',
            'data-orientation': orientation,
            'data-disabled': blocked ? '' : undefined,
          };
          const id = p.triggerId(item.value);
          const panelId = p.panelId(item.value);
          return h.div
            .attrs(attrs)
            .class(
              stylex.props(
                disclosure.item,
                variant === 'bordered' && disclosure.itemBordered,
                variant === 'flush' && disclosure.itemFlush,
              ).className,
              item.className,
            )
            .children(
              item.view({
                open,
                disabled: blocked,
                trigger: (opt = {}) =>
                  p
                    .press(opt.element ?? h.button, item.value)
                    .id(id)
                    .attrs({
                      ...attrs,
                      type: 'button',
                      disabled: blocked ? '' : undefined,
                      'aria-disabled': blocked || (open && !collapsible) ? 'true' : undefined,
                      'aria-expanded': open ? 'true' : 'false',
                      'aria-controls': panelId,
                      'data-accordion-trigger': '',
                    })
                    .class(
                      stylex.props(
                        disclosure.trigger,
                        compact && disclosure.triggerSmall,
                        variant === 'bordered' && disclosure.triggerBordered,
                        variant === 'flush' && disclosure.triggerFlush,
                      ).className,
                      opt.className,
                    )
                    .forward((node) => {
                      const chevron = icon(h, {
                        icon: DisclosureState.disclosureChevron,
                        size: compact ? 20 : 16,
                        strokeWidth: 1.5,
                        className: stylex.props(
                          disclosure.chevron,
                          compact && disclosure.chevronMuted,
                          open && disclosure.rotated,
                        ).className,
                      });
                      return heading
                        .class(stylex.props(disclosure.header).className)
                        .children(
                          node.children(
                            opt.meta === undefined
                              ? chevron
                              : h.span
                                  .class(stylex.props(disclosure.end).className)
                                  .children(
                                    h.span
                                      .class(stylex.props(disclosure.meta, tabular.nums).className)
                                      .children(opt.meta),
                                    chevron,
                                  ),
                          ),
                        );
                    }),
                content: (opt = {}) =>
                  InternalDisclosureControl.panel(
                    h,
                    h.div.class(
                      stylex.props(
                        disclosure.body,
                        compact && disclosure.bodySmall,
                        variant === 'flush' && disclosure.bodyFlush,
                      ).className,
                      opt.className,
                    ),
                    open,
                    panelId,
                    id,
                  ),
              }),
            );
        },
      }),
  });
}
