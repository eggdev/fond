import type { IxNewItemsPillOptions } from '@repo/design-system/ui/ix-new-items-pill-options';
import * as IxNewItemsPillState from '@repo/design-system/ui/ix-new-items-pill-state';
import { ixNewItemsPill as ixNewItemsPillStyles } from '@repo/design-system/ui/styles/ix-new-items-pill';
import { icon } from '@repo/design-system/ui/web/icon';
import { ixLiveWeb } from '@repo/design-system/ui/web/internal/ix-live.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxNewItemsPillControl = Html.component(IxNewItemsPillState.ixNewItemsPillSpec).make({
  init: () => null,
  update: {
    Pressed: ($) =>
      $.emit(IxNewItemsPillState.ixNewItemsPillEvents.Flushed({ count: $.props.count })),
  },
  parts: (p) => ({
    button: p.part('button', (button) =>
      button.on('click', IxNewItemsPillState.ixNewItemsPillMessage.Pressed()),
    ),
  }),
});

export function ixNewItemsPill<M>(h: Html.H<M>, options: IxNewItemsPillOptions<M>) {
  const anchor = options.anchor ?? 'top';
  const max = options.max ?? 99;
  const present = options.count > 0;
  const phrase = IxNewItemsPillState.formatNewItemsPhrase(options.count, max, options.label);
  const bottom = IxNewItemsPillState.isNewItemsAnchorBottom(anchor);

  return IxNewItemsPillControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { count: options.count, anchor, max },
    onEmit: {
      Flushed: ({ count }) => options.onFlush?.(count),
    },
    view: (parts) =>
      h.div
        .attrs({ 'data-anchor': anchor, 'data-present': String(present) })
        .class(
          stylex.props(
            ixNewItemsPillStyles.root,
            bottom ? ixNewItemsPillStyles.anchorBottom : ixNewItemsPillStyles.anchorTop,
            ixLiveWeb.pillRoot,
          ).className,
          options.className,
        )
        .children(
          present &&
            parts
              .button(
                h.button
                  .attrs({ type: 'button', 'aria-label': phrase })
                  .class(
                    stylex.props(
                      ixNewItemsPillStyles.button,
                      ixLiveWeb.interactive,
                      ixLiveWeb.pillButton,
                    ).className,
                  ),
              )
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    stylex.props(ixNewItemsPillStyles.icon, bottom && ixLiveWeb.pillArrowBottom)
                      .className,
                  )
                  .children(
                    icon(h, {
                      icon: IxNewItemsPillState.ixNewItemsArrowIcon,
                      size: 14,
                      strokeWidth: 2,
                    }),
                  ),
                h.span
                  .attr('aria-hidden', 'true')
                  .class(stylex.props(ixNewItemsPillStyles.label, ixLiveWeb.tabular).className)
                  .children(phrase),
              ),
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(present ? phrase : ''),
        ),
  });
}
