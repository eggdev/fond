import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { IxShowMoreOptions } from '@repo/design-system/ui/ix-show-more-options';
import * as IxShowMoreState from '@repo/design-system/ui/ix-show-more-state';
import { ixShowMore as ixShowMoreStyles } from '@repo/design-system/ui/styles/ix-show-more';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixDisclosureWeb } from '@repo/design-system/ui/web/internal/ix-disclosure.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const measureContent = Mount.makeStream('IxShowMoreMeasure', { args: {} }, (node: unknown) =>
  Stream.callback<typeof IxShowMoreState.ixShowMoreMessage.Type>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        if (!(node instanceof HTMLElement)) {
          return null;
        }
        const read = () => {
          const full = node.scrollHeight;
          if (full <= 0) {
            return;
          }
          const styles = getComputedStyle(node);
          const parsed = Number(styles.lineHeight.replace(/px$/u, ''));
          const fontSize = Number(styles.fontSize.replace(/px$/u, ''));
          let line = 20;
          if (Number.isFinite(parsed) && parsed > 0) {
            line = parsed;
          } else if (Number.isFinite(fontSize) && fontSize > 0) {
            line = fontSize * 1.5;
          }
          Queue.offerUnsafe(queue, IxShowMoreState.ixShowMoreMessage.Measured({ line, full }));
        };
        read();
        if (typeof ResizeObserver === 'undefined') {
          return null;
        }
        const observer = new ResizeObserver(read);
        observer.observe(node);
        return () => observer.disconnect();
      }),
      (cleanup) => Effect.sync(() => cleanup?.()),
    ),
  ),
);

const scrollRegion = (regionId: string) => {
  const escaped = regionId.replaceAll('"', String.raw`\"`);
  document.querySelector(`[id="${escaped}"]`)?.scrollTo({ top: 0 });
};

const resetScrollOnClose = Mount.make(
  'IxShowMoreScrollTop',
  { args: { open: Schema.Boolean, regionId: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let current = args;
      const onClick = () => {
        if (current.open) {
          scrollRegion(current.regionId);
        }
      };
      node.addEventListener('click', onClick, { capture: true });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => node.removeEventListener('click', onClick, { capture: true })),
      );
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (current.open && !next.open) {
            scrollRegion(next.regionId);
          }
          current = next;
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxShowMoreControl = Html.component(IxShowMoreState.ixShowMoreSpec).make({
  init: ($) => ({ uncontrolled: $.props.defaultExpanded, metrics: null }),
  update: {
    Measured: ($, { line, full }) =>
      $.model.metrics !== null && $.model.metrics.line === line && $.model.metrics.full === full
        ? $.model
        : $.evolve({ metrics: { line, full } }),
    Pressed: ($) => {
      const expanded = $.props.expanded ?? $.model.uncontrolled;
      const next = !expanded;
      return ($.props.expanded === undefined ? $.evolve({ uncontrolled: next }) : $).emit(
        IxShowMoreState.ixShowMoreEvents.ExpandedChange({ expanded: next }),
      );
    },
  },
  parts: (p, model) => {
    const derived = IxShowMoreState.deriveIxShowMore(p.props, model);
    const regionId = p.id('region');
    return {
      ...derived,
      regionId,
      content: p.part('div', (element) => element.onMount(measureContent({}))),
      toggle: p.part('button', (button) =>
        button
          .on('click', IxShowMoreState.ixShowMoreMessage.Pressed())
          .onMount(resetScrollOnClose({ open: derived.open, regionId })),
      ),
    };
  },
});

export function ixShowMore<M, R = never>(
  h: Html.H<M>,
  options: IxShowMoreOptions<M, View.Content<M, R>>,
) {
  const {
    key,
    children,
    moreLabel = 'Show more',
    lessLabel = 'Show less',
    label = 'Details',
    lines = 3,
    maxHeight = 320,
    className,
  } = options;

  return IxShowMoreControl(h, {
    key,
    props: {
      lines,
      maxHeight,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      defaultExpanded: options.defaultExpanded ?? false,
    },
    onEmit: {
      ExpandedChange: ({ expanded }) => options.onExpandedChange?.(expanded),
    },
    view: (parts) => {
      const { open, height, expandable, capped, scrollable, regionId } = parts;
      const veiled = expandable && (!open || scrollable);
      return h.div.class(stylex.props(ixShowMoreStyles.root).className, className).children(
        h.div
          .id(regionId)
          .attrs({
            role: scrollable ? 'region' : undefined,
            'aria-label': scrollable ? label : undefined,
            tabindex: scrollable ? '0' : undefined,
            'data-state': open ? 'open' : 'closed',
          })
          .class(
            stylex.props(
              ixShowMoreStyles.region,
              ixDisclosureWeb.showMoreRegion,
              scrollable && ixDisclosureWeb.showMoreScrollable,
              capped && ixDisclosureWeb.showMoreCapped,
              veiled && ixDisclosureWeb.showMoreVeiled,
            ).className,
          )
          .style(
            height === null
              ? { maxHeight: open ? `${maxHeight}px` : `${lines}lh` }
              : { height: `${height}px` },
          )
          .children(
            parts
              .content(h.div.class(stylex.props(ixShowMoreStyles.content).className))
              .children(children),
          ),
        h.div.class(stylex.props(ixShowMoreStyles.footer).className).children(
          parts
            .toggle(
              h.button
                .attrs({
                  type: 'button',
                  'aria-expanded': `${open}`,
                  'aria-controls': regionId,
                  'aria-hidden': expandable ? undefined : 'true',
                  tabindex: expandable ? undefined : '-1',
                })
                .class(
                  stylex.props(
                    ixShowMoreStyles.toggle,
                    ixDisclosureWeb.interactive,
                    ixDisclosureWeb.showMoreToggle,
                    !expandable && ixDisclosureWeb.showMoreToggleHidden,
                  ).className,
                ),
            )
            .children(
              h.span.class(stylex.props(ixDisclosureWeb.labelStack).className).children(
                h.span
                  .attr('aria-hidden', `${open}`)
                  .class(
                    stylex.props(
                      ixShowMoreStyles.toggleLabel,
                      ixDisclosureWeb.labelSlot,
                      open ? ixDisclosureWeb.labelHidden : ixDisclosureWeb.labelVisible,
                    ).className,
                  )
                  .children(moreLabel),
                h.span
                  .attr('aria-hidden', `${!open}`)
                  .class(
                    stylex.props(
                      ixShowMoreStyles.toggleLabel,
                      ixDisclosureWeb.labelSlot,
                      open ? ixDisclosureWeb.labelVisible : ixDisclosureWeb.labelHidden,
                    ).className,
                  )
                  .children(lessLabel),
              ),
              icon(h, {
                icon: DisclosureState.disclosureChevron,
                size: 12,
                strokeWidth: 1.75,
                className: stylex.props(
                  ixShowMoreStyles.chevron,
                  ixDisclosureWeb.chevron,
                  open && ixDisclosureWeb.chevronOpen,
                ).className,
              }),
            ),
        ),
      );
    },
  });
}
