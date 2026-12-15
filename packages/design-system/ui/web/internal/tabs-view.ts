import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { tabs } from '@repo/design-system/ui/styles/tabs';
import { tabsSubtle } from '@repo/design-system/ui/styles/tabs-subtle';
import type { CompoundTabsOptions, TabParts } from '@repo/design-system/ui/tabs-options';
import * as TabsState from '@repo/design-system/ui/tabs-state';
import { tabsIndicator } from '@repo/design-system/ui/web/internal/tabs-indicator';
import { tabsMotion } from '@repo/design-system/ui/web/internal/tabs-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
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

/** What each look of the tabs is drawn with. */
const looks = {
  default: {
    root: [tabs.root],
    list: [tabs.list],
    tab: [tabs.tab],
    selected: [tabs.selected],
    idle: [tabs.idle],
    panel: [tabs.panel],
    slides: false,
  },
  underline: {
    root: [tabs.root],
    list: [tabs.underlineList, tabsMotion.bar],
    tab: [tabs.underlineTab],
    selected: [tabs.underlineSelected],
    idle: [tabs.underlineIdle],
    panel: [tabs.underlinePanel],
    slides: true,
  },
  subtle: {
    root: [tabsSubtle.root],
    list: [tabsSubtle.list, tabsMotion.pill],
    tab: [tabsSubtle.tab],
    selected: [tabsSubtle.selected],
    idle: [tabsSubtle.idle],
    panel: [tabsSubtle.panel, tabsMotion.panel],
    slides: true,
  },
} as const;
type Look = keyof typeof looks;

export type TabsParts<M> = TabParts<
  ReturnType<Html.H<M>['div']['attr']>,
  ReturnType<Html.H<M>['button']['attr']>
>;
/** The options of the tabs without their look: the parts the caller draws with, and the content it returns. */
export type TabsSource<M, Parts, Content> = Omit<CompoundTabsOptions<M, Parts, Content>, 'variant'>;

/**
 * The tabs of the kit, drawn in one of the looks. `Tabs` and `TabsSubtle` call
 * it, and `decorate` turns the parts they share into the ones the caller gets.
 */
export function tabsView<M, R, Parts>(
  h: Html.H<M>,
  options: TabsSource<M, Parts, View.Content<M, R>>,
  look: Look,
  decorate: (base: TabsParts<M>) => Parts,
) {
  const style = looks[look];
  const disabled = new Set(
    options.tabs.flatMap((t) => (typeof t !== 'string' && t.disabled ? [t.value] : [])),
  );
  return Control(h, {
    ...TabsState.tabBindings(options, options.onValueChange),
    view: (p) => {
      const parts: TabsParts<M> = {
        value: p.value,
        root: (o: SurfacePartOptions = {}) =>
          p.root(h.div.class(stylex.props(style.root).className, o.className)).attr('dir', 'ltr'),
        list: (o: SurfacePartOptions = {}) => {
          const list = p
            .list(h.div.class(stylex.props(style.list).className, o.className))
            .attr('aria-orientation', p.orientation);
          return style.slides ? list.onMount(tabsIndicator({ active: p.value })) : list;
        },
        trigger: (value, o = {}) =>
          p
            .tab({
              value,
              element: h.button
                .key(value)
                .attr('type', 'button')
                .class(
                  stylex.props(
                    style.tab,
                    p.value === value ? style.selected : style.idle,
                    disabled.has(value) && tabs.disabled,
                  ).className,
                  o.className,
                ),
            })
            .disabled(disabled.has(value))
            .attr('data-value', value)
            .attr('data-state', p.value === value ? 'active' : 'inactive'),
        content: (value, o = {}) =>
          p.panel({
            value,
            element: h.div
              .key(`panel-${value}`)
              .class(stylex.props(style.panel).className, o.className),
          }),
      };
      return options.view(decorate(parts));
    },
  });
}
