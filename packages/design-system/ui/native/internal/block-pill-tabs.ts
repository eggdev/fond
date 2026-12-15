import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { blockActivityFeed } from '@repo/design-system/ui/native/styles/block-activity-feed';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as TabsState from '@repo/design-system/ui/tabs-state';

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

export type PillTab<M> = {
  readonly value: string;
  readonly label: string;
  readonly count: ReturnType<ThemedH<M>['text']['attr']>;
};

/** A row of pill tabs with a count after each label. A tap picks a tab. */
export function blockPillTabs<M>(
  h: ThemedH<M>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly value: string;
    readonly tabs: ReadonlyArray<PillTab<M>>;
    readonly onChange: (value: string) => M | undefined;
  },
) {
  const styles = blockActivityFeed(h.reads.theme);
  return Control(h, {
    ...TabsState.tabBindings(
      { key: options.key, value: options.value, tabs: options.tabs.map((t) => t.value) },
      options.onChange,
    ),
    view: (p) =>
      h.view
        .prop('accessibilityRole', 'tablist')
        .prop('accessibilityLabel', options.label)
        .style(styles.tabs.view)
        .children(
          options.tabs.map((tab) => {
            const on = p.value === tab.value;
            return p
              .trigger(h.view.key(tab.value), tab.value, false)
              .prop('accessibilityRole', 'tab')
              .prop('accessibilityLabel', tab.label)
              .prop('accessible', true)
              .prop('accessibilityState', { selected: on, disabled: false })
              .style({ ...styles.tab.view, ...(on && styles.tabOn.view) })
              .children(
                h.view
                  .style(styles.tabLabel.view)
                  .children(
                    h.text
                      .style({ ...styles.tab.text, ...(on && styles.tabOn.text) })
                      .children(tab.label),
                    tab.count,
                  ),
              );
          }),
        ),
  });
}
