import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { isPlainClick } from '@repo/design-system/ui/web/internal/plain-click';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/**
 * The part of a block row that opens its item. With `href` it is a link, so it
 * opens in a new tab and can be shared: a plain click sends `onOpen` in place
 * of the browser's navigation, and a modified or middle click is the
 * browser's. With only `onOpen` it is a button. With neither it is a plain
 * span. The caller's `className` lays it out; the focus ring is the block's.
 */
export function blockOpenTarget<M>(
  h: Html.H<M>,
  options: {
    readonly href?: string | undefined;
    readonly onOpen?: M | undefined;
    readonly className?: string | undefined;
  },
  ...children: ReadonlyArray<View.Content<M>>
) {
  const { href, onOpen } = options;
  const interactive = stylex.props(blockChromeWeb.interactive).className;
  if (href !== undefined) {
    const link = h.a.attr('href', href).class(interactive, options.className);
    return (
      onOpen === undefined
        ? link
        : link.on('click', (click) => (isPlainClick(click) ? onOpen : undefined), {
            preventDefault: true,
          })
    ).children(...children);
  }
  if (onOpen !== undefined) {
    return h.button
      .attr('type', 'button')
      .class(stylex.props(blockChromeWeb.buttonReset).className, interactive, options.className)
      .on('click', onOpen)
      .children(...children);
  }
  return h.span.class(options.className).children(...children);
}
