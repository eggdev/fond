import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { IxAccordionOptions } from '@repo/design-system/ui/ix-accordion-options';
import * as IxAccordionState from '@repo/design-system/ui/ix-accordion-state';
import { ixAccordion as ixAccordionStyles } from '@repo/design-system/ui/styles/ix-accordion';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixDisclosureWeb } from '@repo/design-system/ui/web/internal/ix-disclosure.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const rowFocus = Mount.make(
  'IxAccordionRowFocus',
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let { seq } = args;
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) {
            return;
          }
          ({ seq } = next);
          const triggers = [
            ...node.querySelectorAll<HTMLButtonElement>('[data-ix-accordion-trigger]'),
          ].filter((button) => button.closest('[data-ix-accordion]') === node);
          triggers[next.index]?.focus();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxAccordionControl = Html.component(IxAccordionState.ixAccordionSpec).make({
  init: ($) => ({
    internal: IxAccordionState.initialIxAccordionOpen($.props),
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Toggled: ($, { id }) => {
      const next = IxAccordionState.toggleIxAccordion($.props, $.model, id);
      if (!next) {
        return $.model;
      }
      return ($.props.open === undefined ? $.evolve({ internal: next }) : $).emit(
        IxAccordionState.ixAccordionEvents.OpenChanged({ open: next }),
      );
    },
    PressedKey: ($, { id, key }) => {
      const next = IxAccordionState.nextIxAccordionFocusIndex($.props.ids, id, key);
      if (next === undefined) {
        return $.model;
      }
      return $.evolve({ focusSeq: (n) => n + 1, focusIndex: next });
    },
  },
  parts: (p, model) => {
    const open = IxAccordionState.currentIxAccordionOpen(p.props, model);
    return {
      open,
      isOpen: (id: string) => open.includes(id),
      headerId: (id: string) => p.id('header', id),
      panelId: (id: string) => p.id('panel', id),
      root: p.part('div', (element) =>
        element
          .attr('data-ix-accordion', '')
          .onMount(rowFocus({ seq: model.focusSeq, index: model.focusIndex })),
      ),
      header: p.part('button', (button, id: string) =>
        button
          .attr('data-ix-accordion-trigger', '')
          .on('click', IxAccordionState.ixAccordionMessage.Toggled({ id }))
          .on(
            'keydown',
            (event) =>
              event.key === 'ArrowDown' ||
              event.key === 'ArrowUp' ||
              event.key === 'Home' ||
              event.key === 'End'
                ? IxAccordionState.ixAccordionMessage.PressedKey({ id, key: event.key })
                : undefined,
            { preventDefault: true },
          ),
      ),
    };
  },
});

export function ixAccordion<M, R = never>(
  h: Html.H<M>,
  options: IxAccordionOptions<M, View.Content<M, R>>,
) {
  const type = options.type ?? 'single';
  const maxPanelHeight = options.maxPanelHeight ?? 220;
  const headingLevel = options.headingLevel ?? 3;
  const collapsible = options.collapsible ?? true;
  return IxAccordionControl(h, {
    key: options.key,
    props: {
      ids: options.items.map((item) => item.id),
      type,
      defaultOpen: options.defaultOpen ? [...options.defaultOpen] : [],
      ...(options.open === undefined ? {} : { open: [...options.open] }),
      collapsible,
    },
    onEmit: {
      OpenChanged: ({ open }) => options.onOpenChange?.(open),
    },
    view: (parts) =>
      parts
        .root(
          h.div.class(
            stylex.props(ixAccordionStyles.root, ixDisclosureWeb.cardShadow).className,
            options.className,
          ),
        )
        .children(
          options.items.map((item, index) => {
            const open = parts.isOpen(item.id);
            const headerId = parts.headerId(item.id);
            const panelId = parts.panelId(item.id);
            return h.div
              .key(item.id)
              .class(
                stylex.props(ixAccordionStyles.row, index > 0 && ixAccordionStyles.rowDivided)
                  .className,
              )
              .children(
                h.div.attrs({ role: 'heading', 'aria-level': String(headingLevel) }).children(
                  parts
                    .header(
                      h.button
                        .id(headerId)
                        .attrs({
                          type: 'button',
                          'aria-expanded': `${open}`,
                          'aria-controls': panelId,
                          'aria-disabled':
                            open && !collapsible && type === 'single' ? 'true' : undefined,
                          'data-state': open ? 'open' : 'closed',
                        })
                        .class(
                          stylex.props(
                            ixAccordionStyles.header,
                            ixDisclosureWeb.interactive,
                            ixDisclosureWeb.accordionHeader,
                          ).className,
                        ),
                      item.id,
                    )
                    .children(
                      h.span
                        .class(
                          stylex.props(
                            ixAccordionStyles.title,
                            open && ixAccordionStyles.titleOpen,
                            ixDisclosureWeb.truncate,
                          ).className,
                        )
                        .children(item.title),
                      item.meta !== undefined &&
                        h.span
                          .class(
                            stylex.props(ixAccordionStyles.meta, ixDisclosureWeb.tabular).className,
                          )
                          .children(item.meta),
                      icon(h, {
                        icon: DisclosureState.disclosureChevron,
                        size: 14,
                        strokeWidth: 1.75,
                        className: stylex.props(
                          ixAccordionStyles.chevron,
                          ixDisclosureWeb.chevron,
                          open && ixDisclosureWeb.chevronOpen,
                        ).className,
                      }),
                    ),
                ),
                h.div
                  .class(
                    stylex.props(
                      ixDisclosureWeb.collapseGrid,
                      open && ixDisclosureWeb.collapseGridOpen,
                    ).className,
                  )
                  .children(
                    h.div.class(stylex.props(ixDisclosureWeb.collapseClip).className).children(
                      h.div
                        .id(panelId)
                        .attrs({
                          role: 'region',
                          tabindex: open ? '0' : undefined,
                          'aria-labelledby': headerId,
                          'aria-hidden': open ? undefined : 'true',
                          inert: open ? undefined : '',
                          'data-state': open ? 'open' : 'closed',
                        })
                        .class(
                          stylex.props(
                            ixAccordionStyles.panel,
                            ixDisclosureWeb.accordionPanelScroll,
                          ).className,
                        )
                        .style({ maxHeight: `${maxPanelHeight}px` })
                        .children(
                          h.div
                            .class(
                              stylex.props(
                                ixAccordionStyles.panelContent,
                                ixDisclosureWeb.panelFade,
                                open && ixDisclosureWeb.panelFadeOpen,
                              ).className,
                            )
                            .children(item.content),
                        ),
                    ),
                  ),
              );
          }),
        ),
  });
}
