import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxContextMenuOptions } from '@repo/design-system/ui/ix-context-menu-options';
import * as IxContextMenuState from '@repo/design-system/ui/ix-context-menu-state';
import { ixContextMenu as ixContextMenuStyles } from '@repo/design-system/ui/native/styles/ix-context-menu';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { constUndefined } from 'effect/Function';

const Control = Native.component({
  ...IxContextMenuState.ixContextMenuSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxContextMenuState.ixContextMenuState,
  parts: (p, model) => ({
    open: model.open,
    active: model.active,
    trigger: p.part('view', (view, disabled: boolean) =>
      (disabled
        ? view
        : Pressable(
            { view },
            {
              onLongPress: IxContextMenuState.ixContextMenuMessage.OpenRequested({
                x: 0,
                y: 0,
                viewportWidth: 390,
                viewportHeight: 844,
                keyboard: false,
              }),
            },
          )
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityHint', 'Long press for options'),
    ),
    item: p.part('view', (view, index: number, disabled: boolean) =>
      (disabled
        ? view
        : Pressable(
            { view },
            { onPress: IxContextMenuState.ixContextMenuMessage.Selected({ index }) },
          )
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'menuitem'),
    ),
    backdrop: p.part('view', (view) =>
      Pressable(
        { view },
        { onPress: IxContextMenuState.ixContextMenuMessage.CloseRequested({ restore: false }) },
      ).prop('accessible', false),
    ),
    portal: p.part((builder) =>
      builder.on(
        'requestClose',
        IxContextMenuState.ixContextMenuMessage.CloseRequested({ restore: true }),
      ),
    ),
  }),
});

/**
 * A context menu on native. Long-pressing the trigger area opens a modal list
 * of actions; tapping an item runs its handler and closes the menu.
 */
export function ixContextMenu<M, R = never>(
  h: ThemedH<M>,
  options: IxContextMenuOptions<M, Native.NoTextInput<M, R>>,
) {
  const styles = ixContextMenuStyles(h.reads.theme);
  const label = options.label ?? 'Context menu';
  const disabled = options.disabled === true;
  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) =>
        item.type === 'separator'
          ? { id: item.id, separator: true, label: '', disabled: false }
          : {
              id: item.id,
              separator: false,
              label: item.label,
              disabled: item.disabled === true,
            },
      ),
      width: options.width ?? 224,
      disabled,
    },
    onEmit: {
      ItemSelected: ({ id }) => {
        const match = options.items.find((item) => item.id === id);
        return match === undefined || match.type === 'separator' ? undefined : match.onSelect?.(id);
      },
      Selected: ({ id }) => options.onSelect?.(id),
    },
    view: (parts) =>
      h.view.children(
        parts
          .trigger(
            h.view
              .prop('accessibilityLabel', label)
              .prop('accessibilityState', { expanded: parts.open, disabled })
              .style({
                ...styles.trigger.view,
                ...(disabled && styles.triggerDisabled.view),
              }),
            disabled,
          )
          .children(options.children),
        parts.open &&
          parts
            .portal(
              Modal(h, {
                onRequestClose: constUndefined,
                transparent: true,
                animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
                statusBarTranslucent: true,
              }),
            )
            .children(
              h.view.style({ flex: 1 }).children(
                parts.backdrop(h.view.style(styles.backdrop.view)),
                h.view
                  .prop('pointerEvents', 'box-none')
                  .style(styles.modal.view)
                  .children(
                    h.view
                      .prop('accessibilityViewIsModal', true)
                      .prop('accessibilityLabel', label)
                      .style(styles.menu.view)
                      .children(
                        ...options.items.map((item, index) => {
                          if (item.type === 'separator') {
                            return h.view
                              .key(item.id)
                              .style(styles.separatorWrap.view)
                              .children(h.view.style(styles.separator.view));
                          }
                          const isActive = parts.active === index && !item.disabled;
                          return parts
                            .item(
                              h.view
                                .key(item.id)
                                .prop('accessibilityLabel', item.label)
                                .prop('accessibilityState', { disabled: item.disabled === true })
                                .style({
                                  ...styles.item.view,
                                  ...(isActive && styles.itemActive.view),
                                  ...(item.disabled && styles.itemDisabled.view),
                                }),
                              index,
                              item.disabled === true,
                            )
                            .children(
                              h.text
                                .style({
                                  ...styles.itemLabel.text,
                                  ...(item.disabled && styles.itemLabelDisabled.text),
                                })
                                .children(item.label),
                              Boolean(item.shortcut) &&
                                h.text.style(styles.shortcut.text).children(item.shortcut),
                            );
                        }),
                      ),
                  ),
              ),
            ),
      ),
  });
}
