import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxReorderListOptions } from '@repo/design-system/ui/ix-reorder-list-options';
import * as IxReorderListState from '@repo/design-system/ui/ix-reorder-list-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixReorderList as ixReorderListStyles } from '@repo/design-system/ui/native/styles/ix-reorder-list';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide';

const IxReorderListControl = Native.component({
  ...IxReorderListState.ixReorderListSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ grabbed: null, dragging: null, snapshot: null, spoken: '' }),
  update: {
    Grab: ($, { id }) => ($.props.disabled ? $.model : $.evolve({ grabbed: id })),
    Drop: ($) => $.evolve({ grabbed: null, snapshot: null }),
    Cancel: ($) => $.evolve({ grabbed: null, snapshot: null }),
    Step: ($, { id, delta }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const from = $.props.ids.indexOf(id);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= $.props.ids.length) {
        return $.model;
      }
      const nextIds = IxReorderListState.moveReorderItem($.props.ids, from, to);
      const step = $.emit(IxReorderListState.ixReorderListEvents.Reordered({ ids: nextIds })).emit(
        IxReorderListState.ixReorderListEvents.Committed({ ids: nextIds }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    DragStarted: ($, { id }) => $.evolve({ dragging: id }),
    DragEnded: ($) => $.evolve({ dragging: null }),
    Swapped: ($, { ids }) => $.emit(IxReorderListState.ixReorderListEvents.Reordered({ ids })),
  },
  parts: (p) => ({
    stepButton: p.part(
      'view',
      (view, id: string, delta: -1 | 1, label: string, disabled: boolean) =>
        (disabled
          ? view
          : Pressable(
              { view },
              {
                onPress: IxReorderListState.ixReorderListMessage.Step({ id, delta, commit: true }),
              },
            )
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { disabled }),
    ),
  }),
});

export function ixReorderList<M, T, R = never>(
  h: ThemedH<M>,
  options: IxReorderListOptions<M, T, Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = ixReorderListStyles(h.reads.theme);
  const disabled = options.disabled === true;
  const ids = options.items.map(options.getId);
  const labels = options.items.map(options.getLabel);
  const byId = new Map(options.items.map((item) => [options.getId(item), item] as const));
  const resolve = (orderedIds: ReadonlyArray<string>): ReadonlyArray<T> => {
    const resolved: T[] = [];
    for (const id of orderedIds) {
      const item = byId.get(id);
      if (item !== undefined) {
        resolved.push(item);
      }
    }
    return resolved;
  };

  return IxReorderListControl(h, {
    key: options.key,
    props: { ids, labels, disabled },
    onEmit: {
      Reordered: ({ ids: nextIds }) => options.onReorder(resolve(nextIds)),
      Committed: ({ ids: nextIds }) => options.onCommit?.(resolve(nextIds)),
    },
    view: (parts) =>
      h.view
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(
          h.view.style(styles.list.view).children(
            options.items.map((item, index) => {
              const id = options.getId(item);
              const itemLabel = options.getLabel(item);
              const canUp = !disabled && index > 0;
              const canDown = !disabled && index < options.items.length - 1;
              return h.view
                .key(id)
                .prop('accessibilityLabel', itemLabel)
                .style({
                  ...styles.row.view,
                  ...(disabled && styles.rowDisabled.view),
                })
                .children(
                  h.view.style(styles.grip.view).children(
                    icon(h, {
                      icon: GripVertical,
                      size: 14,
                      color: h.reads.theme.fgMuted,
                    }),
                  ),
                  h.view.style(styles.content.view).children(options.children(item)),
                  h.view.style(styles.actions.view).children(
                    parts
                      .stepButton(h.view, id, -1, `Move ${itemLabel} up`, !canUp)
                      .style({
                        ...styles.stepButton.view,
                        ...(!canUp && styles.stepButtonDisabled.view),
                      })
                      .children(
                        icon(h, {
                          icon: ArrowUp,
                          size: 12,
                          color: h.reads.theme.fgMuted,
                        }),
                      ),
                    parts
                      .stepButton(h.view, id, 1, `Move ${itemLabel} down`, !canDown)
                      .style({
                        ...styles.stepButton.view,
                        ...(!canDown && styles.stepButtonDisabled.view),
                      })
                      .children(
                        icon(h, {
                          icon: ArrowDown,
                          size: 12,
                          color: h.reads.theme.fgMuted,
                        }),
                      ),
                  ),
                );
            }),
          ),
        ),
  });
}
