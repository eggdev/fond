import type { IxTabsOptions } from '@repo/design-system/ui/ix-tabs-options';
import * as IxTabsState from '@repo/design-system/ui/ix-tabs-state';
import { ixTabs as styles } from '@repo/design-system/ui/styles/ix-tabs';
import { ixNavOverlaysWeb as web } from '@repo/design-system/ui/web/internal/ix-nav-overlays.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const tabsEffectsArgs = {
  value: Schema.String,
  focusedIndex: Schema.Number,
  focusSeq: Schema.Number,
};

const TabsEffects = Mount.make(
  'IxTabsEffects',
  { args: tabsEffectsArgs },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      let current = first;
      const measure = () => {
        const tabs = [...node.querySelectorAll<HTMLElement>('[role="tab"]')];
        const active = tabs.find((tab) => tab.dataset['value'] === current.value);
        if (active === undefined) {
          node.style.removeProperty('--ix-tab-w');
          return;
        }
        const listRect = node.getBoundingClientRect();
        const tabRect = active.getBoundingClientRect();
        node.style.setProperty('--ix-tab-x', `${tabRect.left - listRect.left - node.clientLeft}px`);
        node.style.setProperty('--ix-tab-w', `${tabRect.width}px`);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      for (const tab of node.querySelectorAll('[role="tab"]')) {
        observer.observe(tab);
      }
      yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          const prev = current;
          current = next;
          measure();
          if (next.focusSeq !== prev.focusSeq) {
            const tabs = node.querySelectorAll<HTMLElement>('[role="tab"]');
            tabs[next.focusedIndex]?.focus();
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

function tabStateStyle(disabled: boolean, selected: boolean) {
  if (disabled) {
    return styles.tabDisabled;
  }
  return selected ? styles.tabSelected : styles.tabIdle;
}

const Control = Html.component(IxTabsState.ixTabsSpec).make({
  ...IxTabsState.ixTabsState,
  parts: (p, model) => {
    const value = p.props.value ?? model.internal;
    return {
      value,
      focusedIndex: model.focusedIndex,
      focusSeq: model.focusSeq,
      list: p.part('div', (div) =>
        div.onMount(
          TabsEffects({
            value,
            focusedIndex: model.focusedIndex,
            focusSeq: model.focusSeq,
          }),
        ),
      ),
      tab: p.part('button', (button, index: number) =>
        button
          .on('click', IxTabsState.ixTabsMessage.Selected({ index }))
          .on(
            'keydown',
            ({ key }) =>
              key === 'ArrowRight' ||
              key === 'ArrowLeft' ||
              key === 'Home' ||
              key === 'End' ||
              key === 'Enter' ||
              key === ' '
                ? IxTabsState.ixTabsMessage.PressedKey({ index, key })
                : undefined,
            { preventDefault: true },
          ),
      ),
    };
  },
});

/**
 * Interactive tabs with a sliding plateau indicator, automatic or manual
 * keyboard activation (ArrowLeft/ArrowRight/Home/End/Enter/Space), disabled
 * tab skipping, and accessible tabpanel association.
 */
export function ixTabs<M, R = never>(h: Html.H<M>, options: IxTabsOptions<M, View.Content<M, R>>) {
  const uid = h.id('ix-tabs', options.key);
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
      h.div.class(stylex.props(styles.root).className, options.className).children(
        parts
          .list(
            h.div
              .attrs({
                role: 'tablist',
                'aria-orientation': 'horizontal',
                'aria-label': label,
              })
              .class(stylex.props(styles.list, web.tabsListIndicator).className),
          )
          .children(
            ...options.items.map((item, index) => {
              const selected = item.value === parts.value;
              const tabStop = activation === 'manual' ? index === parts.focusedIndex : selected;
              const stateStyle = tabStateStyle(item.disabled === true, selected);
              let webStateStyle: typeof web.tabButtonDisabled | typeof web.tabButtonIdle | null =
                web.tabButtonIdle;
              if (item.disabled) {
                webStateStyle = web.tabButtonDisabled;
              } else if (selected) {
                webStateStyle = null;
              }
              return parts
                .tab(
                  h.button
                    .key(item.value)
                    .attrs({
                      id: `${uid}-tab-${item.value}`,
                      type: 'button',
                      role: 'tab',
                      'aria-selected': `${selected}`,
                      'aria-controls': `${uid}-panel-${item.value}`,
                      'aria-disabled': item.disabled ? 'true' : undefined,
                      tabindex: tabStop ? '0' : '-1',
                      'data-value': item.value,
                      'data-state': selected ? 'active' : 'inactive',
                    })
                    .class(
                      stylex.props(styles.tab, web.tabButton, stateStyle, webStateStyle).className,
                    ),
                  index,
                )
                .children(item.label);
            }),
          ),
        options.renderPanel !== undefined &&
          h.div
            .key(`panel-${parts.value}`)
            .attrs({
              id: `${uid}-panel-${parts.value}`,
              role: 'tabpanel',
              'aria-labelledby': `${uid}-tab-${parts.value}`,
              tabindex: '0',
            })
            .class(stylex.props(styles.panel, web.tabPanel).className, options.panelClassName)
            .children(options.renderPanel(parts.value)),
      ),
  });
}
