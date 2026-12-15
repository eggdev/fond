import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { tabs, tabsNative } from '@repo/design-system/ui/native/styles/tabs';
import { tabsSubtle, tabsSubtleNative } from '@repo/design-system/ui/native/styles/tabs-subtle';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  CompoundTabsOptions,
  TabsSubtleTriggerOptions,
} from '@repo/design-system/ui/tabs-options';
import * as TabsState from '@repo/design-system/ui/tabs-state';
import type { View } from 'effect/ui';

const Control = Native.component(TabsState.tabSpec).make({
  ...TabsState.tabState,
  parts: (p, m) => ({
    value: TabsState.tabValue(p.props.value, m.value),
    trigger: p.part('view', (b, value: string, disabled: boolean) =>
      Pressable(
        { view: b },
        { props: { disabled }, onPress: TabsState.tabMessage.Pick({ value }) },
      ),
    ),
  }),
});

type Look = 'default' | 'underline' | 'subtle';
const looks = (theme: ThemedH<never>['reads']['theme'], look: Look) => {
  const base = { ...tabs(theme), ...tabsNative(theme) };
  const subtle = { ...tabsSubtle(theme), ...tabsSubtleNative(theme) };
  if (look === 'underline') {
    return {
      root: base.root,
      list: base.underlineList,
      tab: base.underlineTab,
      selected: base.underlineSelected,
      idle: base.underlineIdle,
      disabled: base.disabled,
      panel: base.underlinePanel,
    };
  }
  return look === 'subtle' ? subtle : base;
};

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
export type TabsParts<M> = {
  readonly value: string | null;
  readonly root: (options?: unknown) => Box<M>;
  readonly list: (options?: unknown) => Box<M>;
  readonly trigger: (
    value: string,
    options?: TabsSubtleTriggerOptions<Native.NoTextInput<M, never>>,
  ) => ReturnType<ThemedH<M>['text']['attr']>;
  readonly content: (value: string, options?: unknown) => Box<M> | undefined;
};
export type TabsSource<M, Parts, Content> = Omit<CompoundTabsOptions<M, Parts, Content>, 'variant'>;

/** The tabs of the native host, drawn in one of the looks. `Tabs` and `TabsSubtle` call it. */
export function tabsView<M, R, Parts>(
  h: ThemedH<M>,
  options: TabsSource<M, Parts, View.Content<M, R>>,
  look: Look,
  decorate: (base: TabsParts<M>) => Parts,
  labels: ReadonlyMap<string, string> = new Map(),
) {
  const styles = looks(h.reads.theme, look);
  const disabled = new Set(
    options.tabs.flatMap((t) => (typeof t !== 'string' && t.disabled ? [t.value] : [])),
  );
  return Control(h, {
    ...TabsState.tabBindings(options, options.onValueChange),
    view: (p) => {
      const groupId = h.id('tabs', options.key);
      const parts: TabsParts<M> = {
        value: p.value,
        root: () => h.view.style(styles.root.view),
        list: () => h.view.prop('accessibilityRole', 'tablist').style(styles.list.view),
        trigger: (value, o = {}) => {
          const active = p.value === value;
          const selection = active ? styles.selected : styles.idle;
          return h.text
            .style({
              ...styles.tab.text,
              ...selection.text,
              ...(disabled.has(value) && styles.disabled.text),
            })
            .forward((label) => {
              const trigger = p
                .trigger(h.view.key(value), value, disabled.has(value))
                .prop('nativeID', `${groupId}-${value}`)
                .prop('accessibilityRole', 'tab')
                .prop('accessibilityLabel', labels.get(value))
                .prop('accessible', true)
                .prop('accessibilityState', { selected: active, disabled: disabled.has(value) })
                .style({
                  ...styles.tab.view,
                  ...selection.view,
                  ...(disabled.has(value) && styles.disabled.view),
                });
              return o.icon === undefined
                ? trigger.children(label)
                : trigger.children(o.icon, label);
            });
        },
        content: (value) =>
          p.value === value
            ? h.view
                .key(`panel-${value}`)
                .prop('accessibilityLabelledBy', `${groupId}-${value}`)
                .style(styles.panel.view)
            : undefined,
      };
      return options.view(decorate(parts));
    },
  });
}
