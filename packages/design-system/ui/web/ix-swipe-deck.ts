import type { IxSwipeDeckOptions } from '@repo/design-system/ui/ix-swipe-deck-options';
import * as IxSwipeDeckState from '@repo/design-system/ui/ix-swipe-deck-state';
import { ixSwipeDeck as ixSwipeDeckStyles } from '@repo/design-system/ui/styles/ix-swipe-deck';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixCardsWeb } from '@repo/design-system/ui/web/internal/ix-cards.stylex';
import * as IxSwipeDeckMounts from '@repo/design-system/ui/web/internal/ix-swipe-deck-mounts';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, RotateCcw, X } from 'lucide';

const IxSwipeDeckControl = Html.component(IxSwipeDeckState.ixSwipeDeckSpec).make({
  init: () => IxSwipeDeckState.initialIxSwipeDeckModel(),
  update: {
    Decide: ($, { choice }) => {
      const at = $.model.decisions.length;
      if (at >= Math.max(0, Math.floor($.props.count))) {
        return $.model;
      }
      return $.evolve({
        decisions: [...$.model.decisions, choice],
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Decided({ index: at, choice }));
    },
    Undo: ($) => {
      if ($.model.decisions.length === 0) {
        return $.model;
      }
      const nextIndex = $.model.decisions.length - 1;
      return $.evolve({
        decisions: $.model.decisions.slice(0, nextIndex),
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Undone({ index: nextIndex }));
    },
    Reset: ($) =>
      $.model.decisions.length === 0
        ? $.model
        : $.evolve({ decisions: [], dragX: 0, dragging: false }).emit(
            IxSwipeDeckState.ixSwipeDeckEvents.Reset(),
          ),
    DragMoved: ($, { dx }) => $.evolve({ dragX: dx, dragging: true }),
    DragReleased: ($, { dx, vx }) => {
      const choice = IxSwipeDeckState.resolveIxSwipeRelease($.props, dx, vx);
      const at = $.model.decisions.length;
      if (choice === undefined || at >= Math.max(0, Math.floor($.props.count))) {
        return $.evolve({ dragX: 0, dragging: false });
      }
      return $.evolve({
        decisions: [...$.model.decisions, choice],
        dragX: 0,
        dragging: false,
      }).emit(IxSwipeDeckState.ixSwipeDeckEvents.Decided({ index: at, choice }));
    },
    Clear: ($) =>
      $.model.dragX === 0 && !$.model.dragging ? $.model : $.evolve({ dragX: 0, dragging: false }),
  },
  parts: (p, model) => {
    const scene = IxSwipeDeckState.ixSwipeDeckScene(p.props, model);
    return {
      scene,
      hintId: p.id('hint'),
      stage: p.part('div', (element) =>
        element.onMount(IxSwipeDeckMounts.swipeDeckKeys({ done: scene.done })),
      ),
      card: p.part('div', (element, active: boolean) =>
        element.onMount(IxSwipeDeckMounts.swipeCardDrag({ active })),
      ),
      skip: p.part('button', (button) =>
        button.on('click', IxSwipeDeckState.ixSwipeDeckMessage.Decide({ choice: 'left' })),
      ),
      keep: p.part('button', (button) =>
        button.on('click', IxSwipeDeckState.ixSwipeDeckMessage.Decide({ choice: 'right' })),
      ),
      undo: p.part('button', (button) =>
        button.on('click', IxSwipeDeckState.ixSwipeDeckMessage.Undo()),
      ),
      reset: p.part('button', (button) =>
        button.on('click', IxSwipeDeckState.ixSwipeDeckMessage.Reset()),
      ),
    };
  },
});

const actionClass = (disabled: boolean) =>
  stylex.props(
    ixSwipeDeckStyles.actionButton,
    ixCardsWeb.surfaceButton,
    disabled && ixSwipeDeckStyles.actionButtonDisabled,
    disabled && ixCardsWeb.surfaceButtonDisabled,
  ).className;

const subtleClass = (disabled: boolean) =>
  stylex.props(
    ixSwipeDeckStyles.subtleButton,
    ixCardsWeb.subtleButtonWeb,
    ixCardsWeb.focusRing,
    disabled && ixSwipeDeckStyles.subtleButtonDisabled,
    disabled && ixCardsWeb.surfaceButtonDisabled,
  ).className;

function renderBadge<M>(h: Html.H<M>, side: 'left' | 'right', text: string, progress: number) {
  const isLeft = side === 'left';
  return h.span
    .attr('aria-hidden', 'true')
    .class(
      stylex.props(
        ixSwipeDeckStyles.badge,
        isLeft ? ixSwipeDeckStyles.badgeLeft : ixSwipeDeckStyles.badgeRight,
        ixCardsWeb.deckBadge,
      ).className,
    )
    .style({ opacity: String(Math.min(1, progress * 1.4)) })
    .children(
      h.span
        .class(
          stylex.props(isLeft ? ixSwipeDeckStyles.badgeTextLeft : ixSwipeDeckStyles.badgeTextRight)
            .className,
        )
        .children(text),
    );
}

/** `<IxSwipeDeck>`: a stack of swipeable cards with drag, keyboard, skip/keep, undo and reset controls. */
export function ixSwipeDeck<M, T, R = never>(
  h: Html.H<M>,
  options: IxSwipeDeckOptions<M, T, View.Content<M, R>>,
) {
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
    props: { count: items.length, threshold: options.threshold ?? 96, peek },
    onEmit: {
      Decided: ({ index, choice }) =>
        items[index] === undefined ? undefined : options.onDecide?.(items[index], choice),
      Undone: ({ index }) =>
        items[index] === undefined ? undefined : options.onUndo?.(items[index]),
      Reset: () => options.onReset?.(),
    },
    view: ({ scene, hintId, stage, card, skip, keep, undo, reset }) => {
      const current = items[scene.index];
      const stageHeight = height + (peek - 1) * 10;
      const stageClass = stylex.props(
        ixSwipeDeckStyles.stage,
        ixCardsWeb.deckStage,
        ixCardsWeb.focusRing,
      ).className;

      return h.div
        .class(stylex.props(ixSwipeDeckStyles.root).className, options.className)
        .children(
          stage(
            h.div
              .attrs({
                role: 'region',
                'aria-roledescription': 'card deck',
                'aria-label': label,
                'aria-describedby': hintId,
                tabindex: '0',
              })
              .class(stageClass)
              .style({ height: `${stageHeight}px` }),
          ).children(
            h.div
              .key('empty')
              .attr('aria-hidden', scene.done ? 'false' : 'true')
              .class(stylex.props(ixSwipeDeckStyles.empty).className)
              .style({ height: `${height}px`, opacity: scene.done ? '1' : '0' })
              .children(
                h.span
                  .class(stylex.props(ixSwipeDeckStyles.emptyText).className)
                  .children(emptyLabel),
              ),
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
              const cardClass = stylex.props(
                ixSwipeDeckStyles.card,
                ixCardsWeb.deckCard,
                entry.active && ixCardsWeb.deckCardActive,
                entry.active && scene.dragging && ixCardsWeb.deckCardDragging,
              ).className;
              return card(
                h.div
                  .key(`card-${options.itemKey(item)}`)
                  .attrs({
                    role: 'group',
                    'aria-label': options.itemLabel(item),
                    'aria-hidden': entry.active ? 'false' : 'true',
                    inert: entry.active ? undefined : '',
                    draggable: entry.active ? 'false' : undefined,
                  })
                  .class(cardClass)
                  .style({
                    height: `${height}px`,
                    zIndex: String(10 - entry.depth),
                    transform: `translate3d(${translateX}px, ${offsetY}px, 0px) scale(${scale}) rotate(${rotate}deg)`,
                  }),
                entry.active,
              ).children(
                options.children(item),
                entry.active &&
                  scene.intentDir < 0 &&
                  renderBadge(h, 'left', leftLabel, scene.progress),
                entry.active &&
                  scene.intentDir > 0 &&
                  renderBadge(h, 'right', rightLabel, scene.progress),
              );
            }),
          ),
          h.div.class(stylex.props(ixSwipeDeckStyles.footer).className).children(
            skip(
              h.button
                .key('skip')
                .attrs({ type: 'button', disabled: scene.done ? '' : undefined })
                .class(actionClass(scene.done)),
            ).children(icon(h, { icon: X, size: 12 }), h.span.children(leftLabel)),
            h.div.class(stylex.props(ixSwipeDeckStyles.centerMeta).className).children(
              h.span
                .class(stylex.props(ixSwipeDeckStyles.counter, ixCardsWeb.tabular).className)
                .children(`${scene.remaining} left`),
              undo(
                h.button
                  .key('undo')
                  .attrs({ type: 'button', disabled: scene.canUndo ? undefined : '' })
                  .class(subtleClass(!scene.canUndo)),
              ).children(icon(h, { icon: RotateCcw, size: 12 }), h.span.children(undoLabel)),
              reset(
                h.button
                  .key('reset')
                  .attrs({ type: 'button', disabled: scene.canReset ? undefined : '' })
                  .class(subtleClass(!scene.canReset)),
              ).children(h.span.children(resetLabel)),
            ),
            keep(
              h.button
                .key('keep')
                .attrs({ type: 'button', disabled: scene.done ? '' : undefined })
                .class(actionClass(scene.done)),
            ).children(h.span.children(rightLabel), icon(h, { icon: Check, size: 12 })),
          ),
          h.p
            .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
            .class(stylex.props(ixCardsWeb.srOnly).className)
            .children(
              scene.done || current === undefined
                ? emptyLabel
                : `${options.itemLabel(current)}. Card ${scene.index + 1} of ${scene.total}.`,
            ),
          h.span
            .id(hintId)
            .class(stylex.props(ixCardsWeb.srOnly).className)
            .children(
              'Left and right arrow keys decide the top card. Backspace brings the last one back.',
            ),
        );
    },
  });
}
