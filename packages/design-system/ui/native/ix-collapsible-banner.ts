import { LayoutAnimation, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as DisclosureState from '@repo/design-system/ui/disclosure-state';
import type { IxCollapsibleBannerOptions } from '@repo/design-system/ui/ix-collapsible-banner-options';
import * as IxCollapsibleBannerState from '@repo/design-system/ui/ix-collapsible-banner-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixCollapsibleBanner as ixCollapsibleBannerStyles } from '@repo/design-system/ui/native/styles/ix-collapsible-banner';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxBannerControl = Native.component({
  ...IxCollapsibleBannerState.ixCollapsibleBannerSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => ({ internal: $.props.defaultState }),
  update: {
    Toggled: ($) => {
      const current = IxCollapsibleBannerState.currentIxBannerState($.props, $.model);
      const next = IxCollapsibleBannerState.nextIxBannerToggleState(current);
      const step = ($.props.state === undefined ? $.evolve({ internal: next }) : $).emit(
        IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: next }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Folded: ($) => {
      const step = (
        $.props.state === undefined ? $.evolve({ internal: 'folded' as const }) : $
      ).emit(IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: 'folded' }));
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    Dismissed: ($) => {
      const step = ($.props.state === undefined ? $.evolve({ internal: 'dismissed' as const }) : $)
        .emit(
          IxCollapsibleBannerState.ixCollapsibleBannerEvents.StateChanged({ state: 'dismissed' }),
        )
        .emit(IxCollapsibleBannerState.ixCollapsibleBannerEvents.Dismissed());
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const state = IxCollapsibleBannerState.currentIxBannerState(p.props, model);
    return {
      state,
      titleId: p.id('title'),
      bodyId: p.id('body'),
      toggle: p.part('view', (view, expanded: boolean) =>
        Pressable(
          { view },
          { onPress: IxCollapsibleBannerState.ixCollapsibleBannerMessage.Toggled() },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { expanded }),
      ),
      dismiss: p.part('view', (view, label: string) =>
        Pressable(
          { view },
          { onPress: IxCollapsibleBannerState.ixCollapsibleBannerMessage.Dismissed() },
        )
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label),
      ),
    };
  },
});

export function ixCollapsibleBanner<M, R = never>(
  h: ThemedH<M>,
  options: IxCollapsibleBannerOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const dismissible = options.dismissible ?? true;
  const dismissLabel = options.dismissLabel ?? 'Dismiss notice';
  const dismissedMessage = options.dismissedMessage ?? 'Notice dismissed.';
  const hasBody = Boolean(options.description || options.children || options.action);
  const styles = ixCollapsibleBannerStyles(h.reads.theme);

  const renderTextOrNode = (
    content: Exclude<View.Content<M, R>, View.Text> | string,
    textStyle: Readonly<globalThis.Record<string, unknown>>,
  ) => (typeof content === 'string' ? h.text.style(textStyle).children(content) : content);

  return IxBannerControl(h, {
    key: options.key,
    props: {
      ...(options.state === undefined ? {} : { state: options.state }),
      defaultState: options.defaultState ?? 'open',
    },
    onEmit: {
      StateChanged: ({ state }) => options.onStateChange?.(state),
      Dismissed: () => options.onDismiss?.(),
    },
    view: (parts) => {
      const open = parts.state === 'open';
      const dismissed = parts.state === 'dismissed';
      const titleNode = h.view
        .prop('nativeID', parts.titleId)
        .style(styles.title.view)
        .children(renderTextOrNode(options.title, styles.title.text));

      return h.view.children(
        h.view
          .prop('accessibilityElementsHidden', dismissed)
          .prop('importantForAccessibility', dismissed ? 'no-hide-descendants' : 'auto')
          .style({
            ...styles.card.view,
            display: dismissed ? 'none' : 'flex',
          })
          .children(
            h.view.style(styles.header.view).children(
              h.view
                .prop('accessibilityElementsHidden', true)
                .style(styles.iconBadge.view)
                .children(
                  options.icon ??
                    icon(h, {
                      icon: IxCollapsibleBannerState.ixBannerNoticeIcon,
                      size: 15,
                      strokeWidth: 1.75,
                      color: h.reads.theme.fgMuted,
                    }),
                ),
              hasBody
                ? parts
                    .toggle(h.view, open)
                    .prop('aria-controls', parts.bodyId)
                    .style(styles.toggle.view)
                    .children(
                      titleNode,
                      h.view
                        .style({
                          ...styles.caret.view,
                          transform: [{ rotate: open ? '180deg' : '0deg' }],
                        })
                        .children(
                          icon(h, {
                            icon: DisclosureState.disclosureChevron,
                            size: 14,
                            strokeWidth: 1.75,
                            color: h.reads.theme.fgMuted,
                          }),
                        ),
                    )
                : titleNode,
              dismissible &&
                parts
                  .dismiss(h.view, dismissLabel)
                  .style(styles.dismiss.view)
                  .children(
                    icon(h, {
                      icon: IxCollapsibleBannerState.ixBannerCloseIcon,
                      size: 13,
                      strokeWidth: 1.75,
                      color: h.reads.theme.fgMuted,
                    }),
                  ),
            ),
            hasBody &&
              h.view
                .prop('nativeID', parts.bodyId)
                .prop('accessibilityElementsHidden', !open)
                .prop('importantForAccessibility', open ? 'auto' : 'no-hide-descendants')
                .style({
                  ...styles.bodyInner.view,
                  display: open ? 'flex' : 'none',
                })
                .children(
                  options.description !== undefined &&
                    renderTextOrNode(options.description, styles.description.text),
                  options.children ?? null,
                  options.action !== undefined &&
                    h.view.style(styles.action.view).children(options.action),
                ),
          ),
        dismissed &&
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({ opacity: 0, height: 0 })
            .children(dismissedMessage),
      );
    },
  });
}
