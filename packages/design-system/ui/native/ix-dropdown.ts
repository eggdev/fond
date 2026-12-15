import { Modal, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxDropdownOptions } from '@repo/design-system/ui/ix-dropdown-options';
import * as IxDropdownState from '@repo/design-system/ui/ix-dropdown-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixDropdown as ixDropdownStyles } from '@repo/design-system/ui/native/styles/ix-dropdown';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown } from 'lucide';

const Control = Native.component({
  ...IxDropdownState.ixDropdownSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...IxDropdownState.ixDropdownState,
  parts: (p, model) => {
    const selected = p.props.value === undefined ? model.internal : p.props.value;
    const selectedIndex = p.props.items.findIndex((item) => item.value === selected);
    return {
      open: model.open,
      active: model.active,
      selectedIndex,
      selectedItem: selectedIndex === -1 ? undefined : p.props.items[selectedIndex],
      trigger: p.part('view', (view, disabled: boolean) =>
        (disabled
          ? view
          : Pressable({ view }, { onPress: IxDropdownState.ixDropdownMessage.TriggerClicked() })
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button'),
      ),
      option: p.part('view', (view, index: number, disabled: boolean) =>
        (disabled
          ? view
          : Pressable({ view }, { onPress: IxDropdownState.ixDropdownMessage.Selected({ index }) })
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'menuitem'),
      ),
      backdrop: p.part('view', (view) =>
        Pressable(
          { view },
          { onPress: IxDropdownState.ixDropdownMessage.CloseRequested({ restore: false }) },
        ).prop('accessible', false),
      ),
      portal: p.part((builder) =>
        builder.on(
          'requestClose',
          IxDropdownState.ixDropdownMessage.CloseRequested({ restore: true }),
        ),
      ),
    };
  },
});

/**
 * A select-style dropdown menu on native. Tapping the trigger opens a modal
 * list of options; selecting an option emits `onChange` and closes the modal.
 */
export function ixDropdown<M>(h: ThemedH<M>, options: IxDropdownOptions<M>) {
  const styles = ixDropdownStyles(h.reads.theme);
  const label = options.label ?? 'Options';
  const placeholder = options.placeholder ?? 'Select an option';
  const emptyLabel = options.emptyLabel ?? 'Nothing to choose';
  const disabled = options.disabled === true;
  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) => ({
        value: item.value,
        label: item.label,
        hint: item.hint,
        disabled: item.disabled,
      })),
      value: options.value,
      defaultValue: options.defaultValue,
      disabled,
    },
    onEmit: { ValueChanged: ({ value }) => options.onChange?.(value) },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        parts
          .trigger(
            h.view
              .prop(
                'accessibilityLabel',
                `${label}: ${parts.selectedItem ? parts.selectedItem.label : placeholder}`,
              )
              .prop('accessibilityState', { expanded: parts.open, disabled })
              .style({
                ...styles.trigger.view,
                ...(parts.open && styles.triggerOpen.view),
                ...(disabled && styles.triggerDisabled.view),
              }),
            disabled,
          )
          .children(
            h.text.style(styles.triggerLabel.text).children(label),
            icon(h, { icon: ChevronDown, size: 14, color: h.reads.theme.fgMuted }),
          ),
        parts.open &&
          parts
            .portal(
              Modal(h, {
                onRequestClose: () => {
                  /* The owned portal part binds the hardware back handler. */
                },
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
                        h.view.style(styles.list.view).children(
                          ...options.items.map((item, index) => {
                            const picked = index === parts.selectedIndex;
                            const isActive = index === parts.active && !item.disabled;
                            return parts
                              .option(
                                h.view
                                  .key(item.value)
                                  .prop('accessibilityLabel', item.label)
                                  .prop('accessibilityState', {
                                    selected: picked,
                                    disabled: item.disabled === true,
                                  })
                                  .style({
                                    ...styles.option.view,
                                    ...(isActive && styles.optionActive.view),
                                    ...(item.disabled && styles.optionDisabled.view),
                                  }),
                                index,
                                item.disabled === true,
                              )
                              .children(
                                h.view
                                  .style(styles.optionBody.view)
                                  .children(
                                    h.text.style(styles.optionLabel.text).children(item.label),
                                    Boolean(item.hint) &&
                                      h.text.style(styles.optionHint.text).children(item.hint),
                                  ),
                                picked &&
                                  icon(h, { icon: Check, size: 14, color: h.reads.theme.fg }),
                              );
                          }),
                          options.items.length === 0 &&
                            h.view
                              .key('empty')
                              .style(styles.empty.view)
                              .children(h.text.style(styles.empty.text).children(emptyLabel)),
                        ),
                      ),
                  ),
              ),
            ),
      ),
  });
}
