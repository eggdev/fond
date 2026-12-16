import type {
  IxTooltipGroupOptions,
  IxTooltipOptions,
} from '@repo/design-system/ui/ix-tooltip-group-options';
import * as IxTooltipGroupState from '@repo/design-system/ui/ix-tooltip-group-state';
import { ixTooltipGroup as styles } from '@repo/design-system/ui/styles/ix-tooltip-group';
import { ixPopupsWeb as web } from '@repo/design-system/ui/web/internal/ix-popups.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Stream } from 'effect';
import type { View } from 'effect/ui';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const sender =
  (queue: Queue.Queue<typeof IxTooltipGroupState.ixTooltipGroupMessage.Type, Cause.Done>) =>
  (message: typeof IxTooltipGroupState.ixTooltipGroupMessage.Type) =>
    Queue.offerUnsafe(queue, message);

const tooltipState = (open: boolean, skipped: boolean) => {
  if (!open) {
    return 'closed';
  }
  return skipped ? 'instant-open' : 'delayed-open';
};

/** Resets a tooltip group when the window loses focus or the tab becomes hidden. */
const IxTooltipGroupEffects = Mount.makeStream('IxTooltipGroupEffects', {}, (node: unknown) =>
  Stream.callback<typeof IxTooltipGroupState.ixTooltipGroupMessage.Type>((queue) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const send = sender(queue);
      const onBlur = () => send(IxTooltipGroupState.ixTooltipGroupMessage.Reset());
      const onVisibility = () => {
        if (document.hidden) {
          send(IxTooltipGroupState.ixTooltipGroupMessage.Reset());
        }
      };
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          window.addEventListener('blur', onBlur);
          document.addEventListener('visibilitychange', onVisibility);
        }),
        () =>
          Effect.sync(() => {
            window.removeEventListener('blur', onBlur);
            document.removeEventListener('visibilitychange', onVisibility);
          }),
      );
    }),
  ),
);

const GroupControl = Html.component(IxTooltipGroupState.ixTooltipGroupSpec).make({
  ...IxTooltipGroupState.ixTooltipGroupState,
  parts: (p, model) => ({
    activeId: model.activeId,
    warm: model.warm,
    skipped: model.skipped,
    travel: model.travel,
    root: p.part('div', (div) => div.onMount(IxTooltipGroupEffects())),
    anchor: p.part('span', (span, id: string, order: number, disabled: boolean) => {
      if (disabled) {
        return span;
      }
      return span
        .on('pointerenter', ({ pointerType }) =>
          pointerType === 'touch'
            ? undefined
            : IxTooltipGroupState.ixTooltipGroupMessage.OpenRequested({
                id,
                immediate: false,
                order,
              }),
        )
        .on('pointerleave', () =>
          IxTooltipGroupState.ixTooltipGroupMessage.CloseRequested({ id, immediate: false }),
        )
        .on('pointerdown', IxTooltipGroupState.ixTooltipGroupMessage.Dismissed({ id }))
        .on(
          'pointercancel',
          IxTooltipGroupState.ixTooltipGroupMessage.CloseRequested({ id, immediate: true }),
        )
        .on(
          'focusin',
          IxTooltipGroupState.ixTooltipGroupMessage.OpenRequested({ id, immediate: true, order }),
        )
        .on(
          'focusout',
          IxTooltipGroupState.ixTooltipGroupMessage.CloseRequested({ id, immediate: true }),
        )
        .on('keydown', ({ key }) =>
          key === 'Escape'
            ? IxTooltipGroupState.ixTooltipGroupMessage.Dismissed({ id })
            : undefined,
        );
    }),
  }),
});

/**
 * Tooltips that share warm-up timing: once one has shown, the next opens at
 * once as focus or pointer hover moves between triggers.
 */
export function ixTooltipGroup<M, R = never>(
  h: Html.H<M>,
  options: IxTooltipGroupOptions<M, View.Content<M, R>>,
) {
  const groupUid = h.id('ix-tooltip-group', options.key);
  return GroupControl(h, {
    key: options.key,
    props: {
      openDelay: options.openDelay ?? 200,
      closeDelay: options.closeDelay ?? 120,
      skipDelay: options.skipDelay ?? 400,
    },
    onEmit: { WarmChanged: ({ warm }) => options.onWarmChange?.(warm) },
    view: (parts) => {
      let index = 0;
      const tip = (tipOptions: IxTooltipOptions<M, View.Content<M, R>>): View.Content<M, R> => {
        const order = index;
        index += 1;
        const tipId = `${groupUid}-${tipOptions.key ?? order}`;
        const side = tipOptions.side ?? 'top';
        const open = parts.activeId === tipId && tipOptions.disabled !== true;
        return parts
          .anchor(
            h.span
              .key(tipOptions.key ?? String(order))
              .attrs({
                'aria-describedby': open ? tipId : undefined,
                'data-tooltip-key': tipOptions.key ?? String(order),
                'data-state': tooltipState(open, parts.skipped),
              })
              .class(
                stylex.props(styles.anchor, web.tooltipAnchor).className,
                tipOptions.className,
              ),
            tipId,
            order,
            tipOptions.disabled === true,
          )
          .children(
            tipOptions.children,
            open &&
              h.span
                .class(
                  stylex.props(
                    web.tooltipPositioner,
                    side === 'top' ? web.tooltipTop : web.tooltipBottom,
                  ).className,
                )
                .children(
                  h.span
                    .attrs({
                      id: tipId,
                      role: 'tooltip',
                      'data-side': side,
                      'data-skipped': String(parts.skipped),
                    })
                    .class(
                      stylex.props(
                        styles.bubble,
                        web.tooltipBubble,
                        side === 'top' ? web.tooltipEnterTop : web.tooltipEnterBottom,
                      ).className,
                      tipOptions.contentClassName,
                    )
                    .children(
                      h.span.class(stylex.props(styles.label).className).children(tipOptions.label),
                    ),
                ),
          );
      };
      return parts
        .root(
          h.div
            .attr('data-warm', String(parts.warm))
            .class(stylex.props(styles.group).className, options.className),
        )
        .children(options.children(tip));
    },
  });
}

/**
 * A standalone tooltip with hover/focus delay and Escape dismissal.
 */
export function ixTooltip<M, R = never>(
  h: Html.H<M>,
  options: IxTooltipOptions<M, View.Content<M, R>>,
) {
  return ixTooltipGroup<M, R>(h, {
    key: options.key ? `solo-${options.key}` : undefined,
    openDelay: options.openDelay,
    closeDelay: options.closeDelay,
    skipDelay: options.skipDelay,
    className: stylex.props(web.contents).className,
    onWarmChange: options.onOpenChange,
    children: (tip) => tip(options),
  });
}
