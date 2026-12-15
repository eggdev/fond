import { LayoutAnimation, Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { slideToUnlock as slideToUnlockStyles } from '@repo/design-system/ui/native/styles/micro-craft';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SlideToUnlockOptions } from '@repo/design-system/ui/slide-to-unlock-options';
import * as SlideToUnlockState from '@repo/design-system/ui/slide-to-unlock-state';
import { Check, ChevronsRight } from 'lucide';

const SlideToUnlockControl = Native.component({
  ...SlideToUnlockState.slideToUnlockSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: ($) => SlideToUnlockState.slideToUnlockInit($.props),
  update: {
    Grabbed: ($) =>
      $.evolve(
        SlideToUnlockState.grabSlide(
          SlideToUnlockState.settleSlide($.props, $.model),
          $.props.disabled,
        ),
      ),
    Dragged: ($, { fraction }) =>
      $.evolve(
        SlideToUnlockState.dragSlide(SlideToUnlockState.settleSlide($.props, $.model), fraction),
      ),
    Panned: ($, { dx }) =>
      $.evolve(SlideToUnlockState.panSlide(SlideToUnlockState.settleSlide($.props, $.model), dx)),
    Measured: ($, { travel }) => $.evolve(SlideToUnlockState.measureSlide($.model, travel)),
    Released: ($) => {
      const step = SlideToUnlockState.releaseSlide(
        SlideToUnlockState.settleSlide($.props, $.model),
      );
      const base = $.evolve(step.model);
      const next =
        step.event === 'Unlocked'
          ? base.emit(SlideToUnlockState.slideToUnlockEvents.Unlocked())
          : base;
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Cancelled: ($) => {
      const next = $.evolve(
        SlideToUnlockState.cancelSlide(SlideToUnlockState.settleSlide($.props, $.model)),
      );
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Key: ($, { key }) => {
      const step = SlideToUnlockState.keySlide(
        SlideToUnlockState.settleSlide($.props, $.model),
        key,
        $.props.disabled,
      );
      const base = $.evolve(step.model);
      let next = base;
      if (step.event === 'Unlocked') {
        next = base.emit(SlideToUnlockState.slideToUnlockEvents.Unlocked());
      } else if (step.event === 'Reset') {
        next = base.emit(SlideToUnlockState.slideToUnlockEvents.Reset());
      }
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const derived = SlideToUnlockState.deriveSlideToUnlock(p.props, model);
    const handleSize = NativeTokens.nativeMetrics.spacing * SlideToUnlockState.SLIDE_HANDLE_STEPS;
    return {
      ...derived,
      travel: model.travel,
      track: p.part('view', (view) =>
        view.on('layout', ({ layout }) =>
          SlideToUnlockState.slideToUnlockMessage.Measured({ travel: layout.width - handleSize }),
        ),
      ),
      handle: p.part('view', (view) =>
        Pan(
          { view },
          {
            props: { axis: 'x', threshold: 2 },
            onStart: () =>
              derived.disabled || derived.unlocked
                ? undefined
                : SlideToUnlockState.slideToUnlockMessage.Grabbed(),
            onMove: (g) => SlideToUnlockState.slideToUnlockMessage.Panned({ dx: g.dx }),
            onEnd: () => SlideToUnlockState.slideToUnlockMessage.Released(),
            onCancel: () => SlideToUnlockState.slideToUnlockMessage.Cancelled(),
          },
        ).on('accessibilityAction', ({ actionName }) => {
          if (actionName === 'increment') {
            return SlideToUnlockState.slideToUnlockMessage.Key({ key: 'ArrowRight' });
          }
          if (actionName === 'decrement') {
            return SlideToUnlockState.slideToUnlockMessage.Key({ key: 'ArrowLeft' });
          }
          return SlideToUnlockState.slideToUnlockMessage.Key({
            key: derived.unlocked ? 'Home' : 'Enter',
          });
        }),
      ),
    };
  },
});

export function slideToUnlock<M>(h: ThemedH<M>, options: SlideToUnlockOptions<M>) {
  const { theme } = h.reads;
  const styles = slideToUnlockStyles(theme);
  const label = options.label ?? 'Slide to unlock';
  const unlockedLabel = options.unlockedLabel ?? 'Unlocked';
  return SlideToUnlockControl(h, {
    key: options.key,
    props: {
      label,
      unlockedLabel,
      ...(options.locked === undefined ? {} : { locked: options.locked }),
      disabled: options.disabled ?? false,
    },
    onEmit: {
      Unlocked: () => options.onUnlock?.(),
      Reset: () => options.onReset?.(),
    },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        parts
          .track(h.view)
          .key('track')
          .style(styles.track.view)
          .children(
            h.text
              .key('label')
              .prop('accessibilityElementsHidden', true)
              .style({ ...styles.label.view, ...styles.label.text, opacity: parts.labelOpacity })
              .children(label),
            h.view
              .key('done')
              .prop('pointerEvents', 'none')
              .prop('accessibilityElementsHidden', true)
              .style({ ...styles.done.view, opacity: parts.doneOpacity })
              .children(h.text.style(styles.done.text).children(unlockedLabel)),
            parts
              .handle(h.view)
              .key('handle')
              .prop('accessible', true)
              .prop('accessibilityRole', 'adjustable')
              .prop('accessibilityLabel', label)
              .prop('accessibilityValue', {
                min: 0,
                max: 100,
                now: parts.valueNow,
                text: parts.valueText,
              })
              .prop('accessibilityState', { disabled: parts.disabled })
              .prop('accessibilityActions', [
                { name: 'increment' },
                { name: 'decrement' },
                { name: 'activate' },
              ])
              .style({
                ...styles.handle.view,
                left: parts.progress * parts.travel,
                ...(parts.disabled && { opacity: 0.5 }),
              })
              .children(
                icon(h, {
                  icon: parts.unlocked ? Check : ChevronsRight,
                  size: 20,
                  color: theme.onAccent,
                }),
              ),
          ),
      ),
  });
}
