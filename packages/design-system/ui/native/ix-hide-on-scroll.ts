import { LayoutAnimation } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxHideOnScrollOptions } from '@repo/design-system/ui/ix-hide-on-scroll-options';
import * as IxHideOnScrollState from '@repo/design-system/ui/ix-hide-on-scroll-state';
import { ixHideOnScroll as ixHideOnScrollStyles } from '@repo/design-system/ui/native/styles/ix-hide-on-scroll';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';

const IxHideOnScrollControl = Native.component({
  ...IxHideOnScrollState.ixHideOnScrollSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ hidden: false, atTop: true, focusWithin: false, lastY: 0, accum: 0 }),
  update: {
    Scrolled: ($, sample) => {
      const next = IxHideOnScrollState.stepIxHideOnScroll($.model, $.props, sample);
      if (
        next.hidden === $.model.hidden &&
        next.atTop === $.model.atTop &&
        next.lastY === $.model.lastY &&
        next.accum === $.model.accum
      ) {
        return $.model;
      }
      const changed = next.hidden !== $.model.hidden;
      const evolved = $.evolve({
        hidden: next.hidden,
        atTop: next.atTop,
        lastY: next.lastY,
        accum: next.accum,
      });
      if (!changed) {
        return evolved;
      }
      const step = evolved.emit(
        IxHideOnScrollState.ixHideOnScrollEvents.HiddenChanged({ hidden: next.hidden }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    FocusedWithin: ($) => {
      const wasHidden = $.model.hidden;
      const evolved = $.evolve({ focusWithin: true, hidden: false, accum: 0 });
      if (!wasHidden) {
        return evolved;
      }
      const step = evolved.emit(
        IxHideOnScrollState.ixHideOnScrollEvents.HiddenChanged({ hidden: false }),
      );
      return $.reads.theme.reducedMotion ? step : step.viewTransition([LayoutAnimation.spring]);
    },
    BlurredWithin: ($) => $.evolve({ focusWithin: false }),
  },
  parts: (p, model) => ({
    hidden: model.hidden,
    atTop: model.atTop,
    region: p.part('scroll', (scroll) =>
      scroll.scrollEventThrottle(16).on('scroll', ({ y, contentHeight, height }) =>
        IxHideOnScrollState.ixHideOnScrollMessage.Scrolled({
          scrollTop: y,
          maxScroll: Math.max(0, contentHeight - height),
        }),
      ),
    ),
  }),
});

export function ixHideOnScroll<M, R = never>(
  h: ThemedH<M>,
  options: IxHideOnScrollOptions<M, Exclude<View.Content<M, R>, View.Text>>,
) {
  const styles = ixHideOnScrollStyles(h.reads.theme);
  const barHeight = options.barHeight ?? 44;
  const maxHeight = options.maxHeight ?? 320;
  const label = options.label ?? 'Scrollable content';

  return IxHideOnScrollControl(h, {
    key: options.key,
    props: {
      hideAfter: options.hideAfter ?? 14,
      revealAfter: options.revealAfter ?? 10,
      topGuard: options.topGuard ?? 24,
      pinned: options.pinned ?? false,
    },
    onEmit: {
      HiddenChanged: ({ hidden }) => options.onHiddenChange?.(hidden),
    },
    view: (parts) =>
      h.view.style(styles.card.view).children(
        h.view
          .key('bar')
          .prop('accessibilityElementsHidden', parts.hidden)
          .prop('importantForAccessibility', parts.hidden ? 'no-hide-descendants' : 'auto')
          .style({
            ...styles.bar.view,
            height: barHeight,
            transform: [{ translateY: parts.hidden ? -barHeight : 0 }],
          })
          .children(
            options.bar,
            h.view
              .key('line')
              .prop('pointerEvents', 'none')
              .prop('accessibilityElementsHidden', true)
              .style({
                ...styles.line.view,
                opacity: parts.atTop ? 0 : 1,
              }),
          ),
        parts
          .region(h.scroll.key('region').prop('accessibilityLabel', label).style({ maxHeight }))
          .children(
            h.view
              .key('spacer')
              .prop('accessibilityElementsHidden', true)
              .style({ height: barHeight }),
            options.children,
          ),
      ),
  });
}
