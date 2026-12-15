import { LayoutAnimation, Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxSwipeDeckOptions } from '@repo/design-system/ui/ix-swipe-deck-options';
import * as IxSwipeDeckState from '@repo/design-system/ui/ix-swipe-deck-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixSwipeDeck as ixSwipeDeckStyles } from '@repo/design-system/ui/native/styles/ix-swipe-deck';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, RotateCcw, X } from 'lucide';

const IxSwipeDeckControl = Native.component({
  ...IxSwipeDeckState.ixSwipeDeckSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => IxSwipeDeckState.initialIxSwipeDeckModel(),
  update: {
    Decide: ($, { choice }) => {
      const total = Math.max(0, Math.floor($.props.count));
      const at = $.model.decisions.length;
      if (at >= total) {
        return $.model;
      }
      const next = $.evolve({
        decisions: [...$.model.decisions, choice],
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Decided({ index: at, choice }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Undo: ($) => {
      if ($.model.decisions.length === 0) {
        return $.model;
      }
      const nextIndex = $.model.decisions.length - 1;
      const next = $.evolve({
        decisions: $.model.decisions.slice(0, nextIndex),
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Undone({ index: nextIndex }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Reset: ($) => {
      if ($.model.decisions.length === 0) {
        return $.model;
      }
      const next = $.evolve({
        decisions: [],
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Reset());
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    DragMoved: ($, { dx }) => $.evolve({ dragX: dx, dragging: true }),
    DragReleased: ($, { dx, vx }) => {
      const choice = IxSwipeDeckState.resolveIxSwipeRelease($.props, dx, vx);
      if (choice === undefined) {
        return $.evolve({ dragX: 0, dragging: false });
      }
      const total = Math.max(0, Math.floor($.props.count));
      const at = $.model.decisions.length;
      if (at >= total) {
        return $.evolve({ dragX: 0, dragging: false });
      }
      const next = $.evolve({
        decisions: [...$.model.decisions, choice],
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Decided({ index: at, choice }));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Clear: ($) =>
      $.model.dragX === 0 && !$.model.dragging ? $.model : $.evolve({ dragX: 0, dragging: false }),
  },
  parts: (p, model) => {
    const scene = IxSwipeDeckState.ixSwipeDeckScene(p.props, model);
    return {
      scene,
      card: p.part('view', (view, active: boolean) =>
        active
          ? Pan(
              { view },
              {
                props: { axis: 'x', threshold: 5, capture: false },
                onMove: (g) => IxSwipeDeckState.ixSwipeDeckMessage.DragMoved({ dx: g.dx }),
                onEnd: (g) =>
                  IxSwipeDeckState.ixSwipeDeckMessage.DragReleased({ dx: g.dx, vx: g.vx }),
                onCancel: () => IxSwipeDeckState.ixSwipeDeckMessage.Clear(),
              },
            )
          : view,
      ),
      action: p.part(
        'view',
        (
          view,
          message: typeof IxSwipeDeckState.ixSwipeDeckMessage.Type,
          enabled: boolean,
          label: string,
        ) =>
          Pressable(
            { view },
            {
              onPress: message,
              props: { disabled: !enabled, pressedStyle: { opacity: 0.85 } },
            },
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', label)
            .prop('accessibilityState', { disabled: !enabled }),
      ),
    };
  },
});

/** `<IxSwipeDeck>`: a stack of swipeable cards with pan gestures, skip/keep, undo and reset controls. */
export function ixSwipeDeck<M, T>(
  h: ThemedH<M>,
  options: IxSwipeDeckOptions<M, T, Native.NoTextInput<M>>,
) {
  const styles = ixSwipeDeckStyles(h.reads.theme);
  const { items } = options;
  const label = options.label ?? 'Card deck';
  const leftLabel = options.leftLabel ?? 'Skip';
  const rightLabel = options.rightLabel ?? 'Keep';
  const undoLabel = options.undoLabel ?? 'Undo';
  const resetLabel = options.resetLabel ?? 'Reset';
  const emptyLabel = options.emptyLabel ?? 'All caught up';
  const height = options.height ?? 180;
  const peek = Math.max(1, options.peek ?? 3);

  return IxSwipeDeckControl(h, {
    key: options.key,
    props: {
      count: items.length,
      threshold: options.threshold ?? 96,
      peek,
    },
    onEmit: {
      Decided: ({ index, choice }) => {
        const item = items[index];
        return item === undefined ? undefined : options.onDecide?.(item, choice);
      },
      Undone: ({ index }) => {
        const item = items[index];
        return item === undefined ? undefined : options.onUndo?.(item);
      },
      Reset: () => options.onReset?.(),
    },
    view: ({ scene, card, action }) => {
      const stageHeight = height + (peek - 1) * 10;
      return h.view
        .prop('role', 'region')
        .prop('accessibilityLabel', label)
        .style(styles.root.view)
        .children(
          h.view.style({ ...styles.stage.view, height: stageHeight }).children(
            h.view
              .key('empty')
              .style({ ...styles.empty.view, height, opacity: scene.done ? 1 : 0 })
              .children(h.text.style(styles.emptyText.text).children(emptyLabel)),
            scene.visible.toReversed().map((entry) => {
              const item = items[entry.at];
              if (item === undefined) {
                return null;
              }
              const offsetY = entry.depth * 10 - (entry.depth === 1 ? scene.progress * 10 : 0);
              const scale =
                1 - entry.depth * 0.045 + (entry.depth === 1 ? scene.progress * 0.045 : 0);
              const translateX = entry.active ? scene.dragX : 0;
              const rotate = entry.active ? Math.max(-8, Math.min(8, scene.dragX * 0.04)) : 0;
              return card(
                h.view
                  .key(`card-${options.itemKey(item)}`)
                  .prop('role', 'group')
                  .prop('accessibilityLabel', options.itemLabel(item))
                  .style({
                    ...styles.card.view,
                    height,
                    zIndex: 10 - entry.depth,
                    transform: [
                      { translateX },
                      { translateY: offsetY },
                      { scale },
                      { rotate: `${rotate}deg` },
                    ],
                  }),
                entry.active,
              ).children(
                options.children(item),
                entry.active &&
                  scene.intentDir < 0 &&
                  h.view
                    .style({
                      ...styles.badge.view,
                      ...styles.badgeLeft.view,
                      opacity: Math.min(1, scene.progress * 1.4),
                    })
                    .children(h.text.style(styles.badgeTextLeft.text).children(leftLabel)),
                entry.active &&
                  scene.intentDir > 0 &&
                  h.view
                    .style({
                      ...styles.badge.view,
                      ...styles.badgeRight.view,
                      opacity: Math.min(1, scene.progress * 1.4),
                    })
                    .children(h.text.style(styles.badgeTextRight.text).children(rightLabel)),
              );
            }),
          ),
          h.view.style(styles.footer.view).children(
            action(
              h.view.key('skip'),
              IxSwipeDeckState.ixSwipeDeckMessage.Decide({ choice: 'left' }),
              !scene.done,
              leftLabel,
            )
              .style({
                ...styles.actionButton.view,
                ...(scene.done && styles.actionButtonDisabled.view),
              })
              .children(
                icon(h, { icon: X, size: 12, color: h.reads.theme.fg }),
                h.text.style(styles.actionButton.text).children(leftLabel),
              ),
            h.view.style(styles.centerMeta.view).children(
              h.text
                .style({ ...styles.counter.text, fontVariant: ['tabular-nums'] })
                .children(`${scene.remaining} left`),
              action(
                h.view.key('undo'),
                IxSwipeDeckState.ixSwipeDeckMessage.Undo(),
                scene.canUndo,
                undoLabel,
              )
                .style({
                  ...styles.subtleButton.view,
                  ...(!scene.canUndo && styles.subtleButtonDisabled.view),
                })
                .children(
                  icon(h, { icon: RotateCcw, size: 12, color: h.reads.theme.fg }),
                  h.text.style(styles.subtleButton.text).children(undoLabel),
                ),
              action(
                h.view.key('reset'),
                IxSwipeDeckState.ixSwipeDeckMessage.Reset(),
                scene.canReset,
                resetLabel,
              )
                .style({
                  ...styles.subtleButton.view,
                  ...(!scene.canReset && styles.subtleButtonDisabled.view),
                })
                .children(h.text.style(styles.subtleButton.text).children(resetLabel)),
            ),
            action(
              h.view.key('keep'),
              IxSwipeDeckState.ixSwipeDeckMessage.Decide({ choice: 'right' }),
              !scene.done,
              rightLabel,
            )
              .style({
                ...styles.actionButton.view,
                ...(scene.done && styles.actionButtonDisabled.view),
              })
              .children(
                h.text.style(styles.actionButton.text).children(rightLabel),
                icon(h, { icon: Check, size: 12, color: h.reads.theme.fg }),
              ),
          ),
        );
    },
  });
}
