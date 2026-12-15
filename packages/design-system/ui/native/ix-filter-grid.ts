import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxFilterGridOptions } from '@repo/design-system/ui/ix-filter-grid-options';
import * as IxFilterGridState from '@repo/design-system/ui/ix-filter-grid-state';
import { ixFilterGrid as ixFilterGridStyles } from '@repo/design-system/ui/native/styles/ix-filter-grid';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxFilterGridControl = Native.component({
  ...IxFilterGridState.ixFilterGridSpec,
  reads: Theme.nativeThemeReads,
}).make({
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
      if (id === current) {
        return $.model;
      }
      const next = ($.props.value === undefined ? $.evolve({ active: id }) : $).emit(
        IxFilterGridState.ixFilterGridEvents.ValueChanged({ id }),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    PressedKey: ($) => $.model,
  },
  parts: (p, model) => {
    const active = IxFilterGridState.currentIxFilterGridActive(p.props, model);
    return {
      active,
      chip: p.part('view', (view, index: number, checked: boolean, accessibilityLabel: string) =>
        Pressable({ view }, { onPress: IxFilterGridState.ixFilterGridMessage.Chose({ index }) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', accessibilityLabel)
          .prop('accessibilityState', { checked }),
      ),
    };
  },
});

export function ixFilterGrid<M, T, R = never>(
  h: ThemedH<M>,
  options: IxFilterGridOptions<M, T, Exclude<View.Content<M, R>, View.Text>>,
) {
  const columns = Math.max(1, Math.floor(options.columns ?? 2));
  const rowHeight = options.rowHeight ?? 72;
  const gap = options.gap ?? 8;
  const emptyLabel = options.emptyLabel ?? 'Nothing matches this filter';
  const total = options.items.length;
  const { counts, visibleByFilter } = IxFilterGridState.partitionIxFilterGridItems(
    options.items,
    options.filters,
  );
  const styles = ixFilterGridStyles(h.reads.theme);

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
      const rowChunks: T[][] = [];
      for (let i = 0; i < visible.length; i += columns) {
        rowChunks.push(visible.slice(i, i + columns));
      }

      return h.view.style(styles.root.view).children(
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', options.label)
          .style(styles.chips.view)
          .children(
            options.filters.map((filter, index) => {
              const on = filter.id === active;
              const count = counts[filter.id] ?? 0;
              return parts
                .chip(h.view, index, on, `${filter.label}, ${count} of ${total}`)
                .key(filter.id)
                .style({
                  ...styles.chip.view,
                  ...(on && styles.chipActive.view),
                })
                .children(
                  h.text
                    .style({
                      ...styles.chipLabel.text,
                      ...(on && styles.chipLabelActive.text),
                    })
                    .children(filter.label),
                  h.text
                    .style({
                      ...styles.chipCount.text,
                      ...(on && styles.chipCountActive.text),
                    })
                    .children(String(count)),
                );
            }),
          ),
        h.view
          .prop('accessibilityLabel', `${activeLabel}: ${visible.length} of ${total} shown`)
          .style(styles.gridWrap.view)
          .children(
            visible.length === 0
              ? h.view
                  .style({ ...styles.empty.view, minHeight: rowHeight })
                  .children(h.text.style(styles.emptyText.text).children(emptyLabel))
              : h.view.style({ gap }).children(
                  rowChunks.map((chunk, rowIndex) =>
                    h.view
                      .key(`row-${rowIndex}`)
                      .style({ flexDirection: 'row', gap })
                      .children(
                        chunk.map((item) =>
                          h.view
                            .key(options.getKey(item))
                            .style({
                              ...styles.card.view,
                              flex: 1,
                              minHeight: rowHeight,
                            })
                            .children(options.renderItem(item)),
                        ),
                        ...globalThis.Array.from(
                          { length: Math.max(0, columns - chunk.length) },
                          (_, pad) => h.view.key(`pad-${rowIndex}-${pad}`).style({ flex: 1 }),
                        ),
                      ),
                  ),
                ),
          ),
      );
    },
  });
}
