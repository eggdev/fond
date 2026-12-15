import type { IxReorderListOptions } from '@repo/design-system/ui/ix-reorder-list-options';
import * as IxReorderListState from '@repo/design-system/ui/ix-reorder-list-state';
import { ixReorderList as ixReorderListStyles } from '@repo/design-system/ui/styles/ix-reorder-list';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixListsWeb } from '@repo/design-system/ui/web/internal/ix-lists.stylex';
import { ixReorderDrag } from '@repo/design-system/ui/web/internal/ix-reorder-drag';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide';

const IxReorderListControl = Html.component(IxReorderListState.ixReorderListSpec).make({
  init: () => ({ grabbed: null, dragging: null, snapshot: null, spoken: '' }),
  update: {
    Grab: ($, { id }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const pos = $.props.ids.indexOf(id) + 1;
      const label = IxReorderListState.reorderLabelFor($.props.ids, $.props.labels, id);
      return $.evolve({
        grabbed: id,
        snapshot: $.props.ids,
        spoken: `Grabbed ${label}, position ${pos} of ${$.props.ids.length}. Use arrow keys to move, Space to drop, Escape to cancel.`,
      });
    },
    Drop: ($, { id }) => {
      const pos = $.props.ids.indexOf(id) + 1;
      const label = IxReorderListState.reorderLabelFor($.props.ids, $.props.labels, id);
      const changed =
        $.model.snapshot !== null && !IxReorderListState.arraysEqual($.model.snapshot, $.props.ids);
      const next = $.evolve({
        grabbed: null,
        snapshot: null,
        spoken: `Dropped ${label} at position ${pos} of ${$.props.ids.length}.`,
      });
      return changed
        ? next.emit(IxReorderListState.ixReorderListEvents.Committed({ ids: $.props.ids }))
        : next;
    },
    Cancel: ($) => {
      const previous = $.model.snapshot;
      const next = $.evolve({
        grabbed: null,
        snapshot: null,
        spoken: 'Cancelled reorder.',
      });
      if (previous && !IxReorderListState.arraysEqual(previous, $.props.ids)) {
        return next.emit(IxReorderListState.ixReorderListEvents.Reordered({ ids: previous }));
      }
      return next;
    },
    Step: ($, { id, delta, commit }) => {
      if ($.props.disabled) {
        return $.model;
      }
      const from = $.props.ids.indexOf(id);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= $.props.ids.length) {
        return $.model;
      }
      const nextIds = IxReorderListState.moveReorderItem($.props.ids, from, to);
      const label = IxReorderListState.reorderLabelFor($.props.ids, $.props.labels, id);
      const next = $.evolve({
        spoken: `Moved ${label} to position ${to + 1} of ${nextIds.length}.`,
      }).emit(IxReorderListState.ixReorderListEvents.Reordered({ ids: nextIds }));
      return commit
        ? next.emit(IxReorderListState.ixReorderListEvents.Committed({ ids: nextIds }))
        : next;
    },
    DragStarted: ($, { id }) => $.evolve({ dragging: id }),
    DragEnded: ($) =>
      $.evolve({ dragging: null }).emit(
        IxReorderListState.ixReorderListEvents.Committed({ ids: $.props.ids }),
      ),
    Swapped: ($, { ids }) => $.emit(IxReorderListState.ixReorderListEvents.Reordered({ ids })),
  },
  parts: (p, model) => ({
    grabbed: model.grabbed,
    dragging: model.dragging,
    spoken: model.spoken,
    hintId: p.id('hint'),
    list: p.part('ul', (el) =>
      el.onMount(
        ixReorderDrag({
          ids: p.props.ids,
          grabbed: model.grabbed,
          disabled: p.props.disabled,
        }),
      ),
    ),
    stepButton: p.part('button', (btn, id: string, delta: -1 | 1) =>
      btn.on('click', IxReorderListState.ixReorderListMessage.Step({ id, delta, commit: true })),
    ),
  }),
});

export function ixReorderList<M, T, R = never>(
  h: Html.H<M>,
  options: IxReorderListOptions<M, T, View.Content<M, R>>,
) {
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
      h.div.class(stylex.props(ixReorderListStyles.root).className, options.className).children(
        parts
          .list(
            h.ul
              .attrs({ 'aria-label': options.label, 'data-slot': 'reorder-list' })
              .class(stylex.props(ixReorderListStyles.list, ixListsWeb.reorderList).className),
          )
          .children(
            options.items.map((item, index) => {
              const id = options.getId(item);
              const itemLabel = options.getLabel(item);
              const held = parts.grabbed === id;
              const lifted = held || parts.dragging === id;
              const canUp = !disabled && index > 0;
              const canDown = !disabled && index < options.items.length - 1;
              return h.li
                .key(id)
                .attrs({
                  tabindex: disabled ? '-1' : '0',
                  'aria-roledescription': 'reorderable item',
                  'aria-label': itemLabel,
                  'aria-describedby': parts.hintId,
                  'aria-disabled': disabled ? 'true' : undefined,
                  'data-grabbed': held ? 'true' : 'false',
                  'data-slot': 'reorder-item',
                  'data-value': id,
                })
                .class(
                  stylex.props(
                    ixReorderListStyles.row,
                    ixListsWeb.reorderRow,
                    lifted && ixReorderListStyles.rowLifted,
                    lifted && ixListsWeb.reorderRowLifted,
                    held && ixReorderListStyles.rowHeld,
                    disabled && ixReorderListStyles.rowDisabled,
                    disabled && ixListsWeb.reorderRowDisabled,
                  ).className,
                )
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixReorderListStyles.grip).className)
                    .children(icon(h, { icon: GripVertical, size: 14 })),
                  h.div
                    .class(stylex.props(ixReorderListStyles.content).className)
                    .children(options.children(item)),
                  h.div.class(stylex.props(ixReorderListStyles.actions).className).children(
                    parts
                      .stepButton(
                        h.button
                          .attrs({
                            type: 'button',
                            'aria-label': `Move ${itemLabel} up`,
                            disabled: canUp ? undefined : '',
                          })
                          .class(
                            stylex.props(
                              ixReorderListStyles.stepButton,
                              ixListsWeb.actionButton,
                              !canUp && ixReorderListStyles.stepButtonDisabled,
                              !canUp && ixListsWeb.actionButtonDisabled,
                            ).className,
                          ),
                        id,
                        -1,
                      )
                      .children(icon(h, { icon: ArrowUp, size: 12 })),
                    parts
                      .stepButton(
                        h.button
                          .attrs({
                            type: 'button',
                            'aria-label': `Move ${itemLabel} down`,
                            disabled: canDown ? undefined : '',
                          })
                          .class(
                            stylex.props(
                              ixReorderListStyles.stepButton,
                              ixListsWeb.actionButton,
                              !canDown && ixReorderListStyles.stepButtonDisabled,
                              !canDown && ixListsWeb.actionButtonDisabled,
                            ).className,
                          ),
                        id,
                        1,
                      )
                      .children(icon(h, { icon: ArrowDown, size: 12 })),
                  ),
                );
            }),
          ),
        h.span
          .id(parts.hintId)
          .class(stylex.props(ixListsWeb.srOnly).className)
          .children(
            'Drag to reorder, use move buttons, or press Space to grab, arrow keys to move, Space to drop, and Escape to cancel.',
          ),
        h.span
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(stylex.props(ixListsWeb.srOnly).className)
          .children(parts.spoken),
      ),
  });
}
