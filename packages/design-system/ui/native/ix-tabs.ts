import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxTabsOptions } from '@repo/design-system/ui/ix-tabs-options';
import * as IxTabsState from '@repo/design-system/ui/ix-tabs-state';
import { ixTabs as ixTabsStyles } from '@repo/design-system/ui/native/styles/ix-tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...IxTabsState.ixTabsSpec, reads: Theme.nativeThemeReads }).make(
  {
    ...IxTabsState.ixTabsState,
    parts: (p, model) => {
      const value = p.props.value ?? model.internal;
      return {
        value,
        tab: p.part('view', (view, index: number, disabled: boolean) =>
          (disabled
            ? view
            : Pressable({ view }, { onPress: IxTabsState.ixTabsMessage.Selected({ index }) })
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'tab'),
        ),
      };
    },
  },
);

/**
 * Interactive tabs on native with an active tab indicator, disabled tab
 * handling, and controlled or uncontrolled panel rendering.
 */
export function ixTabs<M, R = never>(
  h: ThemedH<M>,
  options: IxTabsOptions<M, Native.NoTextInput<M, R>>,
) {
  const styles = ixTabsStyles(h.reads.theme);
  const label = options.label ?? 'Tabs';
  const activation = options.activation ?? 'automatic';

  return Control(h, {
    key: options.key,
    props: {
      items: options.items.map((item) => ({
        value: item.value,
        label: item.label,
        disabled: item.disabled,
      })),
      value: options.value,
      defaultValue: options.defaultValue,
      activation,
    },
    onEmit: {
      ValueChanged: ({ value }) => options.onValueChange?.(value),
    },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        h.view
          .prop('accessibilityRole', 'tablist')
          .prop('accessibilityLabel', label)
          .style(styles.list.view)
          .children(
            ...options.items.map((item, index) => {
              const selected = item.value === parts.value;
              const disabled = item.disabled === true;
              return parts
                .tab(
                  h.view
                    .key(item.value)
                    .prop('accessibilityLabel', item.label)
                    .prop('accessibilityState', { selected, disabled })
                    .style({
                      ...styles.tab.view,
                      ...(selected && styles.tabSelected.view),
                      ...(disabled && styles.tabDisabled.view),
                    }),
                  index,
                  disabled,
                )
                .children(
                  h.text
                    .style({
                      ...styles.tabLabel.text,
                      ...(selected && styles.tabLabelSelected.text),
                    })
                    .children(item.label),
                );
            }),
          ),
        options.renderPanel !== undefined &&
          h.view
            .key(`panel-${parts.value}`)
            .style(styles.panel.view)
            .children(options.renderPanel(parts.value)),
      ),
  });
}
