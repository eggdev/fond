import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { MegaMenuOptions } from '@repo/design-system/ui/mega-menu-options';
import * as MegaMenuState from '@repo/design-system/ui/mega-menu-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { megaMenuSheet } from '@repo/design-system/ui/native/styles/mega-menu-sheet';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown } from 'lucide';

const Control = Native.component({
  ...MegaMenuState.megaMenuSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...MegaMenuState.megaMenuState,
  view: (h, model) => {
    const { theme } = h.reads;
    const styles = megaMenuSheet(theme);
    const panel = h.props.items.find((item) => item.id === model.active);
    const trigger = (item: (typeof h.props.items)[number]) => {
      const active = item.id === model.active;
      return Pressable(h, {
        onPress: MegaMenuState.megaMenuMessage.Toggle({ id: item.id }),
        props: { pressedStyle: styles.trigger.pressed },
      })
        .key(item.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', item.label)
        .prop('accessibilityState', { expanded: active })
        .style({ ...styles.trigger.view, ...(active && styles.active.view) })
        .children(
          h.text
            .style({ ...styles.trigger.text, ...(active && styles.active.text) })
            .children(item.label),
          h.view
            .style({ ...styles.chevron.view, transform: [{ rotate: active ? '180deg' : '0deg' }] })
            .children(
              icon(h, {
                icon: ChevronDown,
                size: 12,
                color: active ? theme.fg : theme.fgMuted,
              }),
            ),
        );
    };
    return h.view
      .prop('role', 'navigation')
      .prop('accessibilityLabel', h.props.label ?? 'Main menu')
      .style(styles.root.view)
      .children(
        h.view
          .prop('accessibilityRole', 'menubar')
          .style(styles.bar.view)
          .children(h.props.items.map(trigger)),
        panel &&
          h.view
            .key(panel.id)
            .prop('accessibilityLabel', panel.label)
            .style(styles.panel.view)
            .children(
              panel.columns.map((column) =>
                h.view
                  .key(column.title)
                  .style(styles.column.view)
                  .children(
                    h.text
                      .prop('accessibilityRole', 'header')
                      .style({ ...styles.title.view, ...styles.title.text })
                      .children(column.title),
                    column.items.map((link) =>
                      Pressable(h, {
                        onPress: MegaMenuState.megaMenuMessage.Close(),
                        props: { pressedStyle: styles.link.pressed },
                      })
                        .key(link)
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'link')
                        .style(styles.link.view)
                        .children(h.text.style(styles.link.text).children(link)),
                    ),
                  ),
              ),
            ),
      );
  },
});

/**
 * A bar of triggers. There is no hover on a touch screen: a press on a
 * trigger opens its panel beneath the bar, a press on another switches it,
 * and a second press on the same one, or a press on a link, closes it.
 */
export function megaMenu<M>(h: ThemedH<M>, options: MegaMenuOptions) {
  const { key = 'mega-menu', items } = options;
  return Control(h, {
    key,
    props: { ...MegaMenuState.megaMenuProps(items), label: options.label },
  });
}
