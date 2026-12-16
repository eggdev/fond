import type { TabsSubtleOptions, TabsSubtleParts } from '@repo/design-system/ui/tabs-options';
import { tabsView } from '@repo/design-system/ui/web/internal/tabs-view';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const icon = stylex.create({ box: { flexShrink: 0 } });

type Parts<M> = TabsSubtleParts<
  ReturnType<Html.H<M>['div']['attr']>,
  ReturnType<Html.H<M>['span']['attr']>,
  ReturnType<Html.H<M>['svg']['attr']>
>;
/**
 * Tabs with a pill that slides under the active tab, and a panel that fades
 * between tabs. A trigger takes an `icon` to draw before its label. Arrow keys
 * move focus and a press selects, as `activationMode` `manual` does, unless set.
 */
export function tabsSubtle<M, R = never>(
  h: Html.H<M>,
  options: TabsSubtleOptions<M, Parts<M>, View.Content<M, R>>,
) {
  return tabsView<M, R, Parts<M>>(
    h,
    { ...options, activationMode: options.activationMode ?? 'manual' },
    'subtle',
    (base) => ({
      ...base,
      trigger: (value, o = {}) =>
        h.span.forward((label) =>
          base
            .trigger(value, o)
            .children(
              o.icon !== undefined &&
                h.span.class(stylex.props(icon.box).className).children(o.icon),
              label,
            ),
        ),
    }),
  );
}
