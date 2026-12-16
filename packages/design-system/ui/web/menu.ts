import type { MenuOptions } from '@repo/design-system/ui/options';
import { menu as menuStyles } from '@repo/design-system/ui/styles/menu';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Menu as UiMenu } from 'effect/ui/kit';

function ignoreEvent(): undefined {
  // Kit events without a caller handler are ignored.
}

export function menu<M>(h: Html.H<M>, options: MenuOptions<M>) {
  return UiMenu(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      items: options.items.map(({ value, label, disabled }) => ({
        value,
        label,
        ...(disabled === undefined ? {} : { disabled }),
      })),
      disabled: options.disabled,
    },
    onEmit: {
      Picked: ({ value }) => options.onSelect(value),
      RequestedOpen: () => options.onOpenChange(true),
      RequestedClose: () => options.onOpenChange(false),
      Highlighted: ignoreEvent,
      RequestedQuery: ignoreEvent,
      Settled: ignoreEvent,
    },
    view: (parts) =>
      h.div.class(stylex.props(menuStyles.root).className).children(
        parts
          .trigger({
            element: h.button
              .attr('type', 'button')
              .class(stylex.props(menuStyles.trigger).className),
          })
          .children(options.label),
        parts.mounted &&
          parts.positioner(h.div.class(stylex.props(menuStyles.positioner).className)).children(
            parts.popup(h.div.class(stylex.props(menuStyles.popup).className)).children(
              parts.list(h.div.class(stylex.props(menuStyles.list).className)).children(
                ...options.items.map((item) => {
                  const row = h.div
                    .key(item.value)
                    .class(
                      stylex.props(
                        menuStyles.item,
                        item.destructive ? menuStyles.destructive : menuStyles.label,
                        item.disabled ? menuStyles.disabled : null,
                      ).className,
                    );
                  return parts
                    .item({
                      element: item.shortcut ? row.attr('aria-keyshortcuts', item.shortcut) : row,
                      value: item.value,
                    })
                    .children(
                      h.span.children(item.label),
                      item.shortcut &&
                        h.kbd
                          .attr('aria-hidden', 'true')
                          .class(stylex.props(menuStyles.shortcut).className)
                          .children(item.shortcut),
                    );
                }),
              ),
            ),
          ),
      ),
  });
}
