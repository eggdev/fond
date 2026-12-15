import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import type { ItemListOptions, ItemOptions } from '@repo/design-system/ui/item-options';
import { item as itemStyles } from '@repo/design-system/ui/native/styles/item';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type Target<M> = ReturnType<ThemedH<M>['view']['style']>;

/**
 * A settings row, menu item or list item: a tile for an icon, a title with a subtitle,
 * and an action at the end.
 */
export function item<M, R = never>(
  h: ThemedH<M>,
  options: ItemOptions<M, Native.NoTextInput<M, R>, Target<M>>,
) {
  const s = itemStyles(h.reads.theme);
  const interactive = options.interactive ?? true;
  const disabled = options.disabled === true;
  const base = options.element ?? h.view;
  const pressable = options.onPress !== undefined && interactive && !disabled;
  const root = (
    pressable
      ? Pressable(h, {
          element: base,
          onPress: options.onPress,
          props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
        })
      : base
  )
    .style({
      ...s.root.view,
      ...(interactive && s.interactive.view),
      ...(options.divider && s.divider.view),
      ...(disabled && s.disabled.view),
    })
    .prop('accessible', pressable)
    .prop('accessibilityRole', pressable ? 'button' : undefined)
    .prop('accessibilityState', { disabled });
  const withClass = options.className ? root.prop('className', options.className) : root;
  return withClass.children(
    options.leading !== undefined && h.view.style(s.leading.view).children(options.leading),
    h.view.style(s.text.view).children(
      h.text
        .style({ ...s.title.text, ...(disabled && s.disabled.text) })
        .prop('numberOfLines', options.wrap === true ? 0 : 1)
        .children(options.title),
      options.subtitle !== undefined &&
        h.text.style(s.subtitle.text).prop('numberOfLines', 1).children(options.subtitle),
      options.content ?? null,
    ),
    options.trailing !== undefined && h.view.style(s.trailing.view).children(options.trailing),
  );
}

/** Groups items. Native items draw their own `divider`, so `divided` has no effect here. */
export function itemList<M>(h: ThemedH<M>, options: ItemListOptions = {}) {
  const builder = h.view.style(itemStyles(h.reads.theme).list.view);
  return options.className ? builder.prop('className', options.className) : builder;
}
