import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxPaginationOptions } from '@repo/design-system/ui/ix-pagination-options';
import * as IxPaginationState from '@repo/design-system/ui/ix-pagination-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixPagination as ixPaginationStyles } from '@repo/design-system/ui/native/styles/ix-pagination';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronLeft, ChevronRight } from 'lucide';

const IxPaginationView = Native.component({
  ...IxPaginationState.ixPaginationSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({
    internal: IxPaginationState.clampIxPage($.props.defaultPage ?? 1, $.props.count),
    spoken: '',
  }),
  update: {
    Went: ($, { page }) => {
      const current = IxPaginationState.clampIxPage(
        $.props.page ?? $.model.internal,
        $.props.count,
      );
      const next = IxPaginationState.clampIxPage(page, $.props.count);
      if (next === current) {
        return $.model;
      }
      const spoken = `Page ${next} of ${Math.max(1, Math.trunc($.props.count))}`;
      const updated = (
        $.props.page === undefined ? $.evolve({ internal: next, spoken }) : $.evolve({ spoken })
      ).emit(IxPaginationState.ixPaginationEvents.ChangedPage({ page: next }));
      return $.reads.theme.reducedMotion
        ? updated
        : updated.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const state = IxPaginationState.deriveIxPagination(p.props, model);
    return {
      ...state,
      prev: p.part('view', (view) =>
        Pressable(
          { view },
          {
            props: { disabled: !state.canPrev },
            onPress: state.canPrev
              ? IxPaginationState.ixPaginationMessage.Went({ page: state.page - 1 })
              : undefined,
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Previous page')
          .prop('accessibilityState', { disabled: !state.canPrev }),
      ),
      next: p.part('view', (view) =>
        Pressable(
          { view },
          {
            props: { disabled: !state.canNext },
            onPress: state.canNext
              ? IxPaginationState.ixPaginationMessage.Went({ page: state.page + 1 })
              : undefined,
          },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Next page')
          .prop('accessibilityState', { disabled: !state.canNext }),
      ),
      pageButton: p.part('view', (view, pageNumber: number, selected: boolean) =>
        Pressable(
          { view },
          { onPress: IxPaginationState.ixPaginationMessage.Went({ page: pageNumber }) },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Page ${pageNumber}`)
          .prop('accessibilityState', { selected }),
      ),
    };
  },
});

export function ixPagination<M>(h: ThemedH<M>, options: IxPaginationOptions<M>) {
  const siblings = options.siblings ?? 1;
  const boundaries = options.boundaries ?? 1;
  const label = options.label ?? 'Pagination';
  const slot = IxPaginationState.ixPaginationSlotWidth(options.count);
  const styles = ixPaginationStyles(h.reads.theme);

  return IxPaginationView(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      count: options.count,
      ...(options.page === undefined ? {} : { page: options.page }),
      ...(options.defaultPage === undefined ? {} : { defaultPage: options.defaultPage }),
      siblings,
      boundaries,
    },
    onEmit: {
      ChangedPage: ({ page }) => options.onPageChange?.(page),
    },
    view: (parts) =>
      h.view
        .prop('role', 'navigation')
        .prop('accessibilityLabel', label)
        .style(styles.root.view)
        .children(
          parts
            .prev(h.view)
            .style({
              ...styles.arrow.view,
              ...(!parts.canPrev && styles.arrowDisabled.view),
            })
            .children(icon(h, { icon: ChevronLeft, size: 14, color: h.reads.theme.fgMuted })),
          h.view.style(styles.list.view).children(
            parts.items.map((item) => {
              if (typeof item !== 'number') {
                return h.view
                  .key(item)
                  .prop('accessible', false)
                  .prop('accessibilityElementsHidden', true)
                  .prop('importantForAccessibility', 'no-hide-descendants')
                  .style({ ...styles.ellipsis.view, width: slot })
                  .children(h.text.style(styles.ellipsis.text).children('…'));
              }
              const selected = item === parts.page;
              return parts
                .pageButton(h.view, item, selected)
                .key(`slot-${item}`)
                .style({
                  ...styles.pageButton.view,
                  width: slot,
                  ...(selected && styles.pageButtonActiveNative.view),
                })
                .children(
                  h.text
                    .style({
                      ...styles.pageButton.text,
                      ...(selected && styles.pageButtonActive.text),
                    })
                    .children(String(item)),
                );
            }),
          ),
          parts
            .next(h.view)
            .style({
              ...styles.arrow.view,
              ...(!parts.canNext && styles.arrowDisabled.view),
            })
            .children(icon(h, { icon: ChevronRight, size: 14, color: h.reads.theme.fgMuted })),
        ),
  });
}
