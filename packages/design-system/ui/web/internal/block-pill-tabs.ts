import { blockActivityFeed } from '@repo/design-system/ui/styles/block-activity-feed';
import * as TabsState from '@repo/design-system/ui/tabs-state';
import { blockActivityFeedWeb } from '@repo/design-system/ui/web/internal/block-activity-feed.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Tabs as Kit } from 'effect/ui/kit';

const Control = Html.component(TabsState.tabSpec).make({
  ...TabsState.tabState,
  parts: (p, m) =>
    p.child(Kit, {
      props: {
        value: TabsState.tabValue(p.props.value, m.value),
        tabs: p.props.tabs,
        orientation: p.props.orientation,
        activateOnFocus: p.props.automatic,
      },
      onEmit: { Selected: ({ value }) => TabsState.tabMessage.Pick({ value }) },
      parts: (kit) => kit,
    }),
});

export type PillTab<M> = {
  readonly value: string;
  readonly label: string;
  readonly count: ReturnType<Html.H<M>['span']['attr']>;
};

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false>) =>
  stylex.props(...styles).className;

/** A row of pill tabs with a count after each label. Arrow keys move between tabs. */
export function blockPillTabs<M>(
  h: Html.H<M>,
  options: {
    readonly key: string;
    readonly label: string;
    readonly value: string;
    readonly tabs: ReadonlyArray<PillTab<M>>;
    readonly onChange: (value: string) => M | undefined;
  },
) {
  return Control(h, {
    ...TabsState.tabBindings(
      { key: options.key, value: options.value, tabs: options.tabs.map((t) => t.value) },
      options.onChange,
    ),
    view: (p) =>
      p.root(h.div).children(
        p
          .list(h.div.class(css(blockActivityFeed.tabs)).attr('aria-label', options.label))
          .attr('aria-orientation', p.orientation)
          .children(
            options.tabs.map((tab) => {
              const on = p.value === tab.value;
              return p
                .tab({
                  value: tab.value,
                  element: h.button
                    .key(tab.value)
                    .attr('type', 'button')
                    .class(
                      css(
                        blockActivityFeed.tab,
                        blockActivityFeedWeb.tab,
                        on && blockActivityFeed.tabOn,
                      ),
                    ),
                })
                .attr('data-value', tab.value)
                .attr('data-state', on ? 'active' : 'inactive')
                .children(
                  h.span.class(css(blockActivityFeed.tabLabel)).children(tab.label, tab.count),
                );
            }),
          ),
      ),
  });
}
