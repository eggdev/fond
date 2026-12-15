import type { ItemListOptions, ItemOptions } from '@repo/design-system/ui/item-options';
import { item as itemStyles } from '@repo/design-system/ui/styles/item';
import { dividedList, itemDivider } from '@repo/design-system/ui/web/internal/item-divider.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Row<M> = ReturnType<Html.H<M>['div']['attr']>;
type Link<M> = ReturnType<Html.H<M>['a']['attr']>;
type Press<M> = ReturnType<Html.H<M>['button']['attr']>;

/**
 * A settings row, menu item or list item: a tile for an icon, a title with a subtitle,
 * and an action at the end.
 */
export function item<M, R = never>(h: Html.H<M>, options: ItemOptions<M, View.Input<M, R>>): Row<M>;
export function item<M, R = never>(
  h: Html.H<M>,
  options: ItemOptions<M, View.Input<M, R>, Link<M>>,
): Row<M> | Link<M>;
export function item<M, R = never>(
  h: Html.H<M>,
  options: ItemOptions<M, View.Input<M, R>, Link<M>>,
) {
  const interactive = options.interactive ?? true;
  const disabled = options.disabled === true;
  const target = (): Row<M> | Link<M> | Press<M> => {
    if (options.element) {
      return options.element;
    }
    return options.onPress === undefined ? h.div : h.button.attr('type', 'button');
  };
  const pressed = options.onPress !== undefined && !disabled;
  const root = target();
  const press = pressed && options.onPress !== undefined ? root.on('click', options.onPress) : root;
  return press
    .class(
      stylex.props(
        itemStyles.root,
        itemDivider.row,
        interactive && itemStyles.interactive,
        options.divider && itemStyles.divider,
        disabled && itemStyles.disabled,
      ).className,
      options.className,
    )
    .attr('aria-disabled', disabled ? 'true' : undefined)
    .children(
      options.leading !== undefined &&
        h.div.class(stylex.props(itemStyles.leading).className).children(options.leading),
      h.div
        .class(stylex.props(itemStyles.text).className)
        .children(
          h.span
            .class(
              stylex.props(itemStyles.title, options.wrap === true && itemStyles.titleWrap)
                .className,
            )
            .children(options.title),
          options.subtitle !== undefined &&
            h.span.class(stylex.props(itemStyles.subtitle).className).children(options.subtitle),
          options.content ?? null,
        ),
      options.trailing !== undefined &&
        h.div.class(stylex.props(itemStyles.trailing).className).children(options.trailing),
    );
}

/** Groups items. `divided` draws a hairline between them. */
export function itemList<M>(h: Html.H<M>, options: ItemListOptions = {}) {
  return h.div.class(
    stylex.props(itemStyles.list, options.divided === true && dividedList).className,
    options.className,
  );
}
