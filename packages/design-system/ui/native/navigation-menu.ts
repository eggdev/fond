import { Modal } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { NavigationControl } from '@repo/design-system/ui/native/internal/navigation-menu-control';
import type { Box } from '@repo/design-system/ui/native/internal/navigation-menu-control';
import { navigationMenuSheet } from '@repo/design-system/ui/native/styles/navigation-menu-sheet';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  NavigationMenuItemSpec,
  NavigationMenuLinkOptions,
  NavigationMenuOptions,
  NavigationMenuParts,
  NavigationMenuSubOptions,
} from '@repo/design-system/ui/navigation-menu-options';
import * as NavigationMenuState from '@repo/design-system/ui/navigation-menu-state';
import { constUndefined } from 'effect/Function';
import { ChevronDown } from 'lucide';

type Content<M, R> = Native.NoTextInput<M, R>;
type Parts<M, R> = NavigationMenuParts<M, Box<M>, Content<M, R>>;
type Item<M, R> = NavigationMenuItemSpec<M, Box<M>, Content<M, R>>;
type Panel<M, R> = Extract<Item<M, R>, { readonly kind: 'panel' }>;
type Styles = ReturnType<typeof navigationMenuSheet>;

const isPanel = <M, R>(item: Item<M, R>): item is Panel<M, R> => item.kind === 'panel';

/** A trigger's label and its chevron, which points up while the panel is open. */
function triggerBody<M>(h: ThemedH<M>, styles: Styles, label: string, open: boolean) {
  return [
    h.text.style(styles.trigger.text).children(label),
    h.view
      .style({ ...styles.chevron.view, transform: [{ rotate: open ? '180deg' : '0deg' }] })
      .children(icon(h, { icon: ChevronDown, size: 12 })),
  ] as const;
}

/**
 * A menu inside a panel, as a column: a press on a row opens its panel in
 * place beneath it. Its items draw with the root's parts, so their links
 * close the root menu.
 */
function renderSub<M, R>(
  h: ThemedH<M>,
  styles: Styles,
  sub: NavigationMenuSubOptions<M, Box<M>, Content<M, R>>,
  root: Parts<M, R>,
) {
  const props = NavigationMenuState.navigationMenuProps(sub);
  return NavigationControl(h, {
    key: sub.key,
    props,
    onEmit: {
      ValueChanged: ({ value }) => sub.onValueChange?.(value),
      LinkPressed: constUndefined,
    },
    view: (p) =>
      h.view.style({ ...styles.subList.view, direction: sub.dir ?? 'inherit' }).children(
        sub.items.map((item) => {
          if (!isPanel(item)) {
            return h.view.key(item.value).children(item.content(root));
          }
          const open = item.value === p.value;
          // `disableToggle` keeps the open row open on a second press.
          const target = open && !props.disableToggle ? '' : item.value;
          return h.view.key(item.value).children(
            p
              .trigger(h.view, target, styles.trigger.pressed)
              .prop('accessibilityLabel', item.label)
              .prop('accessibilityState', { expanded: open })
              .style({
                ...styles.trigger.view,
                ...styles.subRow.view,
                ...(open && styles.open.view),
              })
              .children(...triggerBody(h, styles, item.label, open)),
            open && h.view.style(styles.subPanel.view).children(item.content(root)),
          );
        }),
      ),
  });
}

/**
 * A bar of links and triggers. On a touch screen there is no hover: a press
 * on a trigger opens its panel in a modal, and a tap outside it, the back
 * request or a press on one of its links closes it.
 */
export function navigationMenu<M, R = never>(
  h: ThemedH<M>,
  options: NavigationMenuOptions<M, Box<M>, Content<M, R>>,
) {
  const styles = navigationMenuSheet(h.reads.theme);
  const direction = options.dir ?? 'inherit';
  // What each link sends when pressed, by the link's href, so a drawing again keeps one entry.
  const presses = new Map<string, M | undefined>();
  const register = (link: NavigationMenuLinkOptions<M>) => {
    const id = link.href ?? `#${presses.size}`;
    presses.set(id, link.onPress);
    return id;
  };
  return NavigationControl(h, {
    key: options.key,
    props: NavigationMenuState.navigationMenuProps(options),
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
      LinkPressed: ({ link }) => presses.get(link),
    },
    view: (p) => {
      const parts: Parts<M, R> = {
        value: p.value,
        link: (link = {}) => {
          const trigger = link.look === 'trigger';
          return p
            .link(h.view, register(link), styles.trigger.pressed)
            .prop('accessibilityState', link.active === true ? { selected: true } : undefined)
            .style(trigger ? styles.trigger.view : {});
        },
        sub: (sub) => renderSub(h, styles, sub, parts),
      };
      const entry = (item: Item<M, R>) => {
        if (!isPanel(item)) {
          return h.view.key(item.value).children(item.content(parts));
        }
        const open = item.value === p.value;
        return p
          .trigger(h.view, open ? '' : item.value, styles.trigger.pressed)
          .key(item.value)
          .prop('accessibilityLabel', item.label)
          .prop('accessibilityState', { expanded: open })
          .style({ ...styles.trigger.view, ...(open && styles.open.view) })
          .children(...triggerBody(h, styles, item.label, open));
      };
      const shown = options.items.filter(isPanel).find((item) => item.value === p.value);
      return h.view.children(
        h.view
          .prop('accessibilityRole', 'menubar')
          .style({
            ...styles.bar.view,
            ...(options.orientation === 'vertical' && styles.vertical.view),
            direction,
          })
          .children(options.items.map(entry)),
        shown &&
          p
            .portal(
              Modal(h, {
                onRequestClose: () => {
                  /* The owned portal part binds the Back handler. */
                },
                transparent: true,
                animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                statusBarTranslucent: true,
              }),
            )
            .children(
              h.view.style({ flex: 1 }).children(
                p.backdrop(h.view.style(styles.backdrop.view)),
                h.view
                  .prop('pointerEvents', 'box-none')
                  .style(styles.modal.view)
                  .children(
                    h.view
                      .prop('accessibilityViewIsModal', true)
                      .prop('accessibilityLabel', shown.label)
                      .style({ ...styles.popup.view, direction })
                      .children(shown.content(parts)),
                  ),
              ),
            ),
      );
    },
  });
}
