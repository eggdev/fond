import type { IxFilterGridOptions } from '@repo/design-system/ui/ix-filter-grid-options';
import * as IxFilterGridState from '@repo/design-system/ui/ix-filter-grid-state';
import { ixFilterGrid as ixFilterGridStyles } from '@repo/design-system/ui/styles/ix-filter-grid';
import { ixDataWeb } from '@repo/design-system/ui/web/internal/ix-data.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const chipFocus = Mount.make(
  'IxFilterGridChipFocus',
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
          const chips = node.querySelectorAll<HTMLButtonElement>('[role="radio"]');
          chips[next.index]?.focus();
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

const IxFilterGridControl = Html.component(IxFilterGridState.ixFilterGridSpec).make({
  init: ($) => ({
    active: IxFilterGridState.initialIxFilterGridActive($.props),
    focusSeq: 0,
    focusIndex: 0,
  }),
  update: {
    Chose: ($, { index }) => {
      const id = $.props.ids[index];
      if (id === undefined) {
        return $.model;
      }
      const current = IxFilterGridState.currentIxFilterGridActive($.props, $.model);
      const step = $.props.value === undefined ? $.evolve({ active: id }) : $;
      return id === current
        ? step
        : step.emit(IxFilterGridState.ixFilterGridEvents.ValueChanged({ id }));
    },
    PressedKey: ($, { index, key }) => {
      const nextIndex = IxFilterGridState.nextIxFilterGridIndex($.props.ids.length, index, key);
      if (nextIndex === undefined) {
        return $.model;
      }
      const id = $.props.ids[nextIndex];
      if (id === undefined) {
        return $.model;
      }
      const current = IxFilterGridState.currentIxFilterGridActive($.props, $.model);
      const base = $.evolve({
        focusSeq: (n) => n + 1,
        focusIndex: nextIndex,
        ...($.props.value === undefined ? { active: id } : {}),
      });
      return id === current
        ? base
        : base.emit(IxFilterGridState.ixFilterGridEvents.ValueChanged({ id }));
    },
  },
  parts: (p, model) => {
    const active = IxFilterGridState.currentIxFilterGridActive(p.props, model);
    return {
      active,
      gridId: p.id('grid'),
      group: p.part('div', (element) =>
        element.onMount(chipFocus({ seq: model.focusSeq, index: model.focusIndex })),
      ),
      chip: p.part('button', (button, index: number) =>
        button
          .on('click', IxFilterGridState.ixFilterGridMessage.Chose({ index }))
          .on(
            'keydown',
            (event) =>
              IxFilterGridState.nextIxFilterGridIndex(p.props.ids.length, index, event.key) ===
              undefined
                ? undefined
                : IxFilterGridState.ixFilterGridMessage.PressedKey({ index, key: event.key }),
            { preventDefault: true },
          ),
      ),
    };
  },
});

export function ixFilterGrid<M, T, R = never>(
  h: Html.H<M>,
  options: IxFilterGridOptions<M, T, View.Content<M, R>>,
) {
  const columns = Math.max(1, Math.floor(options.columns ?? 3));
  const rowHeight = options.rowHeight ?? 72;
  const maxRows = Math.max(1, options.maxRows ?? 4);
  const gap = options.gap ?? 8;
  const emptyLabel = options.emptyLabel ?? 'Nothing matches this filter';
  const total = options.items.length;
  const { counts, visibleByFilter } = IxFilterGridState.partitionIxFilterGridItems(
    options.items,
    options.filters,
  );

  const totalRows = Math.max(1, Math.ceil(total / columns));
  const rows = Math.min(totalRows, maxRows);
  const boxHeight = rows * rowHeight + (rows - 1) * gap;
  const capped = totalRows > maxRows;

  return IxFilterGridControl(h, {
    key: options.key,
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ids: options.filters.map((filter) => filter.id),
    },
    onEmit: {
      ValueChanged: ({ id }) => options.onValueChange?.(id),
    },
    view: (parts) => {
      const { active } = parts;
      const visible = visibleByFilter[active] ?? [];
      const currentFilter =
        options.filters.find((filter) => filter.id === active) ?? options.filters[0];
      const activeLabel = currentFilter?.label ?? '';

      return h.div
        .class(stylex.props(ixFilterGridStyles.root).className, options.className)
        .children(
          parts
            .group(
              h.div
                .attrs({
                  role: 'radiogroup',
                  'aria-label': options.label,
                  'aria-controls': parts.gridId,
                })
                .class(stylex.props(ixFilterGridStyles.chips).className),
            )
            .children(
              options.filters.map((filter, index) => {
                const on = filter.id === active;
                const count = counts[filter.id] ?? 0;
                return parts
                  .chip(
                    h.button
                      .key(filter.id)
                      .attrs({
                        type: 'button',
                        role: 'radio',
                        'aria-checked': on ? 'true' : 'false',
                        tabindex: on ? '0' : '-1',
                      })
                      .class(
                        stylex.props(
                          ixFilterGridStyles.chip,
                          ixDataWeb.interactive,
                          ixDataWeb.focusRing,
                          on ? ixFilterGridStyles.chipActive : ixDataWeb.chipIdle,
                        ).className,
                      ),
                    index,
                  )
                  .children(
                    h.span
                      .attrs({ 'aria-hidden': 'true' })
                      .class(
                        stylex.props(
                          ixFilterGridStyles.chipLabel,
                          on && ixFilterGridStyles.chipLabelActive,
                        ).className,
                      )
                      .children(filter.label),
                    h.span
                      .attrs({ 'aria-hidden': 'true' })
                      .class(
                        stylex.props(
                          ixFilterGridStyles.chipCount,
                          ixDataWeb.tabular,
                          on && ixFilterGridStyles.chipCountActive,
                        ).className,
                      )
                      .children(String(count)),
                    h.span
                      .class(stylex.props(ixDataWeb.srOnly).className)
                      .children(`${filter.label}, ${count} of ${total}`),
                  );
              }),
            ),
          h.div.class(stylex.props(ixFilterGridStyles.gridWrap).className).children(
            visible.length === 0
              ? h.div
                  .id(parts.gridId)
                  .class(stylex.props(ixFilterGridStyles.empty).className)
                  .style({ minHeight: `${boxHeight}px` })
                  .children(
                    h.span
                      .class(stylex.props(ixFilterGridStyles.emptyText).className)
                      .children(emptyLabel),
                  )
              : h.ul
                  .id(parts.gridId)
                  .attrs({ tabindex: '-1' })
                  .class(
                    stylex.props(
                      ixFilterGridStyles.list,
                      ixDataWeb.gridList,
                      capped && ixDataWeb.cappedScroll,
                    ).className,
                  )
                  .style({
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    gridAutoRows: `${rowHeight}px`,
                    gap: `${gap}px`,
                    height: `${boxHeight}px`,
                  })
                  .children(
                    visible.map((item) =>
                      h.li
                        .key(options.getKey(item))
                        .class(
                          stylex.props(ixFilterGridStyles.card, ixDataWeb.cardShadow).className,
                        )
                        .children(options.renderItem(item)),
                    ),
                  ),
          ),
          h.p
            .attrs({ 'aria-live': 'polite' })
            .class(stylex.props(ixDataWeb.srOnly).className)
            .children(`${activeLabel}: ${visible.length} of ${total} shown`),
        );
    },
  });
}
